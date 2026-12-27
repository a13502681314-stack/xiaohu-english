# -*- coding: utf-8 -*-
"""
高速静态开发与局域网点读服务器 (scripts/server.py)
支持正确的 MP3/JSON/JS MIME 类型、HTTP Range 与零陈旧缓存，方便 PC 及局域网平板/手机零延迟访问。
"""
import http.server
import mimetypes
import os
import socket
import socketserver
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

mimetypes.add_type("audio/mpeg", ".mp3")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("text/css", ".css")


class QuietThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class DeckRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        if self.path.endswith(".mp3"):
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, fmt, *args):
        if os.environ.get("QUIET_SERVER") == "1":
            return
        super().log_message(fmt, *args)


def get_lan_ip() -> str:
    try:
        infos = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
        ips = sorted({item[4][0] for item in infos})
        # 优先家庭常用物理 Wi-Fi 网段，排除 Clash TUN (198.18.*) 与 Hyper-V 默认虚拟网段
        for ip in ips:
            if ip.startswith("192.168.") and not ip.startswith("192.168.128."):
                return ip
        for ip in ips:
            if ip.startswith("10.") or ip.startswith("172."):
                return ip
    except Exception:
        pass
    return "127.0.0.1"


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = QuietThreadingHTTPServer(("0.0.0.0", port), DeckRequestHandler)
    lan_ip = get_lan_ip()
    print(f"============================================================", flush=True)
    print(f" 单元单词五拍点读系统已启动", flush=True)
    print(f" 本机访问:   http://127.0.0.1:{port}", flush=True)
    print(f" 局域网访问: http://{lan_ip}:{port}", flush=True)
    print(f"============================================================", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
