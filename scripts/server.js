/**
 * 本机 + 局域网点读服务 (scripts/server.js)
 * ----------------------------------------------------------------------
 * 用法：node scripts/server.js [端口] [--open]    --open 启动后自动打开扫码页
 * 用 node 而不用 python：这台电脑的防火墙放行了 node.exe，拦了 python.exe，用 python 手机会连不上。
 * /qr 是手机扫码页，二维码由下面的代码直接生成，不依赖外网。
 */

const { exec } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2]) || 8765;
const OPEN_BROWSER = process.argv.includes('--open');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function detectLanIps() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    if (!list) continue;
    const low = name.toLowerCase();
    if (low.includes('mihomo') || low.includes('clash') || low.includes('wsl') || low.includes('vethernet') || low.includes('loopback')) {
      continue;
    }
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const ip = iface.address;
        if (ip.startsWith('198.18.') || ip.startsWith('169.254.')) continue;
        candidates.push({ name, ip });
      }
    }
  }
  candidates.sort((a, b) => {
    const score = (x) => (x.ip.startsWith('192.168.') ? 0 : x.ip.startsWith('10.') ? 1 : 2);
    return score(a) - score(b);
  });
  return candidates.length > 0 ? candidates.map((c) => c.ip) : ['127.0.0.1'];
}

// ============================================================================
// 极简零依赖 QR Code (Byte mode, ECC Level L, Version 2..4 自适应) SVG 生成器
// ============================================================================
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}
function rsGenPoly(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}
function rsEncode(data, ecLen) {
  const gen = rsGenPoly(ecLen);
  const rem = new Array(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    for (let i = 0; i < ecLen; i++) {
      rem[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return rem;
}
// Version 3-L: size 29x29, 55 data codewords, 15 EC codewords (容纳最长 53 字节 URL)
// Version 4-L: size 33x33, 80 data codewords, 20 EC codewords (容纳最长 78 字节 URL)
const QR_SPECS = [
  { ver: 3, size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
  { ver: 4, size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
];

function makeQrSvg(text) {
  const bytes = Array.from(Buffer.from(text, 'utf8'));
  const spec = QR_SPECS.find((s) => bytes.length + 3 <= s.dataBytes) || QR_SPECS[1];
  const { size, dataBytes, ecBytes, align } = spec;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, dataBytes * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    codewords.push(v);
  }
  const pads = [0xec, 0x11];
  let pIdx = 0;
  while (codewords.length < dataBytes) {
    codewords.push(pads[pIdx++ % 2]);
  }
  const ec = rsEncode(codewords, ecBytes);
  const allBits = [];
  for (const cw of codewords.concat(ec)) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1);
  }

  const grid = Array.from({ length: size }, () => new Int8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));
  const setMod = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = val ? 1 : 0;
      reserved[r][c] = 1;
    }
  };
  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setMod(r0 + dr, c0 + dc, inOuter && (onBorder || inCore));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0);
    setMod(i, 6, i % 2 === 0);
  }
  // Alignment pattern
  for (const ar of align) {
    for (const ac of align) {
      if (reserved[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setMod(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }
  setMod(size - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          // Mask 0: (r + c) % 2 === 0
          grid[r][c] = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
        }
      }
    }
    upward = !upward;
  }

  // Format bits for ECC L (01) + Mask 0 (000) -> 0x77c4 (111011111000100)
  const fmt = 0x77c4;
  const fmtCoords1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < 15; i++) {
    const b = (fmt >>> (14 - i)) & 1;
    const [r1, c1] = fmtCoords1[i];
    grid[r1][c1] = b;
    if (i < 7) grid[size - 1 - i][8] = b;
    else grid[8][size - 15 + i] = b;
  }

  const pad = 3;
  const view = size + pad * 2;
  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) rects += `<rect x="${c + pad}" y="${r + pad}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}" shape-rendering="crispEdges" width="220" height="220"><rect width="${view}" height="${view}" fill="#FFFFFF"/><g fill="#17181C">${rects}</g></svg>`;
}

function renderQrPage(port, ips) {
  const url = `http://${ips[0]}:${port}/`;
  const qrSvg = makeQrSvg(url);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>手机扫码 · 单词点读</title>
<style>
  body { margin:0; padding:28px 16px; background:#F5F3EC; font-family:"PingFang SC","Microsoft YaHei",sans-serif; color:#17181C; display:flex; justify-content:center; }
  .card { max-width:440px; width:100%; background:#FFF; border:2px solid #DFDBD0; border-radius:22px; padding:24px 20px; text-align:center; box-shadow:0 5px 0 #DFDBD0; }
  .qr { display:inline-block; padding:12px; border:2px dashed #C9C3B4; border-radius:16px; margin:14px 0; background:#FFF; }
  .pill { display:inline-block; padding:8px 16px; border-radius:99px; background:#EFF6FF; color:#1D4ED8; font-weight:800; font-size:16px; text-decoration:none; }
  .tips { text-align:left; background:#FAF9F5; border:1px solid #EAE6DA; border-radius:14px; padding:12px 15px; font-size:13px; line-height:1.7; margin-top:14px; color:#3E424B; }
  .btn { display:inline-block; margin-top:16px; padding:10px 20px; background:#17181C; color:#FFF; border-radius:11px; font-weight:800; text-decoration:none; font-size:14px; }
</style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 4px;">📱 手机 / 平板扫码打开</h2>
    <p style="margin:0;font-size:13px;color:#6E7380;">手机和电脑连同一个 Wi-Fi，电脑上的黑色窗口不要关</p>
    <div class="qr">${qrSvg}</div>
    <div><a class="pill" href="${url}">${url}</a></div>
    <div class="tips">
      <strong>打不开时：</strong><br>
      1. 确认手机连的是和电脑同一个 Wi-Fi，不是手机流量；<br>
      2. 还不行，多半是路由器不让设备互相访问。把项目目录里的 <code>PEP三年级英语点读机_手机离线单页版.html</code> 发到手机，用浏览器打开，断网也能用。
    </div>
    <a class="btn" href="/">在电脑上直接进入点读机 →</a>
  </div>
</body>
</html>`;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body), ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const [rawPath, query = ''] = (req.url || '/').split('?');
  let urlPath;
  try {
    urlPath = decodeURIComponent(rawPath);
  } catch (_) {
    urlPath = '\0'; // 解不开的网址
  }
  if (urlPath.includes('\0')) { // 空字符会让 readFile 直接抛错，把整个服务带崩
    send(res, 400, 'Bad Request');
    return;
  }

  if (urlPath === '/qr' || urlPath === '/qr.html') {
    send(res, 200, renderQrPage(PORT, detectLanIps()), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return;
  }

  const filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(ROOT + path.sep)) {
    send(res, 403, 'Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      send(res, 404, 'Not Found');
      return;
    }
    send(res, 200, data, {
      'Content-Type': MIME_MAP[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      // 网址带 ?v=内容指纹 的音频可以一直缓存：内容变了网址就变。其余文件每次都取最新的
      'Cache-Control': /(^|&)v=/.test(query) ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
  });
});

function openQrPage() {
  if (OPEN_BROWSER) exec(`start "" "http://127.0.0.1:${PORT}/qr"`);
}

server.on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log(`端口 ${PORT} 已被占用，多半是点读服务已经开着，用之前那个窗口就行。`);
  openQrPage();
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('============================================================');
  console.log(' PEP 三年级英语单词点读已启动，用的时候不要关这个窗口');
  console.log(` 电脑打开: http://127.0.0.1:${PORT}/`);
  console.log(` 手机扫码: http://127.0.0.1:${PORT}/qr`);
  console.log(` 手机网址: http://${detectLanIps()[0]}:${PORT}/`);
  console.log('============================================================');
  openQrPage();
});
