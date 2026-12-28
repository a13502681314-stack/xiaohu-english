# -*- coding: utf-8 -*-
"""
把页面、样式、程序和全部录音打包成一个 HTML 文件，发到手机上断网也能用。
build_assets.py 结束时会自动运行；只改了页面或样式时，单独运行：python scripts/build_single_html.py
"""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_HTML = ROOT / "PEP三年级英语点读机_手机离线单页版.html"


def render() -> str:
    manifest = json.loads((ROOT / "data" / "deck_manifest.json").read_text(encoding="utf-8"))
    audio_b64 = {}
    for group in manifest["audio"].values():
        for meta in group.values():
            rel = meta["path"]
            if rel not in audio_b64:
                raw = (ROOT / rel).read_bytes()
                audio_b64[rel] = base64.b64encode(raw).decode("ascii")

    for clip in (ROOT / "assets/audio/coach").glob("*.mp3"):
        audio_b64[clip.relative_to(ROOT).as_posix()] = base64.b64encode(clip.read_bytes()).decode("ascii")

    css = (ROOT / "css" / "styles.css").read_text(encoding="utf-8")
    deck_js = (ROOT / "js" / "deck_data.js").read_text(encoding="utf-8")

    # Strip ES module import/export keywords so all modules run seamlessly inline in a single HTML file
    def strip_esm(src: str) -> str:
        lines = []
        for ln in src.splitlines():
            s = ln.strip()
            if s.startswith("import "):
                continue
            if ln.startswith("export const "):
                ln = ln.replace("export const ", "const ", 1)
            elif ln.startswith("export class "):
                ln = ln.replace("export class ", "class ", 1)
            elif ln.startswith("export function "):
                ln = ln.replace("export function ", "function ", 1)
            lines.append(ln)
        return "\n".join(lines)

    audio_js = strip_esm((ROOT / "js" / "audio_engine.js").read_text(encoding="utf-8"))
    fsm_js = strip_esm((ROOT / "js" / "sequencer_fsm.js").read_text(encoding="utf-8"))
    practice_js = strip_esm((ROOT / "js" / "practice_engine.js").read_text(encoding="utf-8"))
    app_js = strip_esm((ROOT / "js" / "app.js").read_text(encoding="utf-8"))

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'((?:css|js)/[\w.]+)\?v=[\w.-]+', r'\1', html)
    coach = ""
    for name in ("trail_content", "trail_art", "trail", "coach"):
        coach += (ROOT / f"js/{name}.js").read_text(encoding="utf-8") + "\n"
        html = html.replace(f'  <script src="js/{name}.js"></script>\n', '')
    # 隐藏单文件离线版里不需要的 /qr 服务器链接按钮
    css_extra = "\n#btn-mobile-qr { display: none !important; }\n"
    html = html.replace('<link rel="stylesheet" href="css/styles.css" />', f"<style>\n{css}\n{css_extra}</style>")

    inline_scripts = (
        f"<script>\nwindow.SPELL_OFFLINE_AUDIO = {json.dumps(audio_b64, separators=(',', ':'))};\n</script>\n"
        f"<script>\n{deck_js}\n{coach}\n</script>\n"
        f"<script>\n{audio_js}\n\n{fsm_js}\n\n{practice_js}\n\n{app_js}\n</script>"
    )
    return html.replace(
        '  <script src="js/deck_data.js"></script>\n  <script type="module" src="js/app.js"></script>',
        inline_scripts,
    )


def main() -> None:
    OUT_HTML.write_text(render(), encoding="utf-8")
    print(f"离线单页版已更新：{OUT_HTML.name}（{OUT_HTML.stat().st_size / 1048576:.1f} MB）", flush=True)


if __name__ == "__main__":
    main()
