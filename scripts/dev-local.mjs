#!/usr/bin/env node
/**
 * 本机快速调试入口（纯 Node 内置模块 + esbuild API，零新增依赖，不推内网）
 * ------------------------------------------------------------------
 * 用法:
 *   node scripts/dev-local.mjs            # 网页模式: 本地服务 + 自动重打包热刷新 (npm run dev)
 *   node scripts/dev-local.mjs --desktop  # 桌面模式: 同上 + Tauri debug 窗口热刷新 (npm run dev:desktop)
 *
 * 闭环原理:
 *   改 qimen_app/ 源码 → esbuild API 重打包 bundle/CSS (约 30ms) → 同步到 web/
 *   → 页面里的外链脚本 /dev-reload.js 轮询 /__dev_version → 自动 location.reload()
 *   (外链脚本走 CSP script-src 'self', 不触发 Tauri nonce 内联拦截; 源 HTML 文件本身不改)。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import { buildBundle } from './bundle.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const PORT = Number(process.env.QIMEN_DEV_PORT || 1450);
const DESKTOP = process.argv.includes('--desktop');

let buildVersion = 0;
let building = false;
let rebuildQueued = false;

async function buildAll() {
  if (building) { rebuildQueued = true; return; }
  building = true;
  try {
    const stats = await buildBundle({ root: ROOT, log: false });

    // 同步到 web/ (与 tauri.conf.json frontendDist 一致)
    const jsDir = path.join(ROOT, 'qimen_app/js');
    const cssDir = path.join(ROOT, 'qimen_app/css');
    fs.mkdirSync(path.join(WEB, 'qimen_app/css'), { recursive: true });
    fs.mkdirSync(path.join(WEB, 'qimen_app/js'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), path.join(WEB, 'qimen_app/yinpan.html'));
    fs.copyFileSync(path.join(cssDir, 'yinpan_app.min.css'), path.join(WEB, 'qimen_app/css/yinpan_app.css'));
    fs.copyFileSync(path.join(jsDir, 'qimen_bundle.min.js'), path.join(WEB, 'qimen_app/js/qimen_bundle.min.js'));
    fs.copyFileSync(path.join(jsDir, 'gong_detail_data.js'), path.join(WEB, 'qimen_app/js/gong_detail_data.js'));
    fs.writeFileSync(path.join(WEB, 'index.html'),
      '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0;url=qimen_app/yinpan.html"></head><body></body></html>\n');

    buildVersion++;
    console.log(`[${new Date().toTimeString().slice(0, 8)}] 构建完成 #${buildVersion} (${stats.ms}ms)`);
  } catch (err) {
    console.error('[构建失败]', (err && err.stack) ? err.stack : err);
  } finally {
    building = false;
    if (rebuildQueued) { rebuildQueued = false; setTimeout(buildAll, 30); }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const RELOAD_JS = `
(() => {
  let cur = null;
  async function tick() {
    try {
      const r = await fetch('/__dev_version', { cache: 'no-store' });
      const v = await r.text();
      if (cur !== null && v !== cur) { location.reload(); return; }
      cur = v;
    } catch (_) {}
    setTimeout(tick, 300);
  }
  tick();
})();
`;

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/__dev_version') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(String(buildVersion));
    return;
  }
  if (urlPath === '/dev-reload.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(RELOAD_JS);
    return;
  }
  const rel = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = path.resolve(WEB, '.' + rel);
  if (!filePath.startsWith(WEB + path.sep) && filePath !== WEB) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not Found: ' + rel); return; }
    const ext = path.extname(filePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (ext === '.html') {
      let html = data.toString('utf8');
      const tag = '<script src="/dev-reload.js"></script>';
      html = html.includes('</body>') ? html.replace('</body>', tag + '</body>') : html + tag;
      res.writeHead(200, headers);
      res.end(html);
    } else {
      res.writeHead(200, headers);
      res.end(data);
    }
  });
});

/** 补齐图形会话环境变量(解决 DSH 等后台 shell 不带 WAYLAND_DISPLAY 的问题) */
function buildGuiEnv() {
  const env = { ...process.env };
  const uid = process.getuid ? process.getuid() : 1000;
  if (!env.XDG_RUNTIME_DIR && fs.existsSync(`/run/user/${uid}`)) {
    env.XDG_RUNTIME_DIR = `/run/user/${uid}`;
  }
  if (!env.WAYLAND_DISPLAY && env.XDG_RUNTIME_DIR) {
    const wl = fs.readdirSync(env.XDG_RUNTIME_DIR)
      .filter((n) => /^wayland-\d+$/.test(n)).sort()[0];
    if (wl) env.WAYLAND_DISPLAY = wl;
  }
  if (!env.DISPLAY && fs.existsSync('/tmp/.X11-unix/X0')) {
    env.DISPLAY = ':0';
  }
  return env;
}

await buildAll();

// 监听源码变化(忽略构建产物防自触发循环)
const IGNORE_RE = /qimen_bundle\.min\.js$|yinpan_app\.min\.css$|(^|[/\\])\.#|~$|\.swp$/;
let timer = null;
function onFsEvent(_evt, filename) {
  if (!filename || IGNORE_RE.test(String(filename))) return;
  clearTimeout(timer);
  timer = setTimeout(buildAll, 60);
}
fs.watch(path.join(ROOT, 'qimen_app/js'), onFsEvent);
fs.watch(path.join(ROOT, 'qimen_app/css'), onFsEvent);
fs.watch(path.join(ROOT, 'qimen_app'), (_evt, f) => {
  if (f === 'yinpan.html') onFsEvent('change', f);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`本机调试服务: http://127.0.0.1:${PORT}/qimen_app/yinpan.html  (网页模式直接浏览器打开此地址)`);
  console.log('已开启源码自动重打包与页面热刷新; Ctrl-C 退出并清理子进程。');
});

let tauriChild = null;
let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (tauriChild && tauriChild.pid) {
    try { process.kill(-tauriChild.pid, 'SIGTERM'); } catch (_) {}
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

if (DESKTOP) {
  const cfg = JSON.stringify({ build: { devUrl: `http://127.0.0.1:${PORT}` } });
  const env = buildGuiEnv();
  console.log(`启动 Tauri 桌面 debug 调试 (devUrl=http://127.0.0.1:${PORT}, WAYLAND_DISPLAY=${env.WAYLAND_DISPLAY || '无'}) ...`);
  console.log('提示: 首次编译 debug 二进制需要约 1~2 分钟, 之后改 JS 不再重编 Rust, 窗口秒热刷新。');
  tauriChild = spawn('npx', ['tauri', 'dev', '-c', cfg], {
    cwd: ROOT, stdio: 'inherit', env, detached: true,
  });
  tauriChild.on('exit', (code) => {
    console.log(`Tauri 桌面进程退出 (code=${code})`);
    shutdown();
  });
}
