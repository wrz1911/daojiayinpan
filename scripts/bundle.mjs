#!/usr/bin/env node
/**
 * 前端统一打包器(本地正式构建与 dev 热重载共用同一实现)
 * ------------------------------------------------------------------
 * 目标:
 *   1. 支持 ES Module `import/export` 依赖图打包(esbuild bundle), 同时兼容存量 IIFE 脚本按序执行;
 *   2. 输出仍为单个 IIFE 文件 `qimen_app/js/qimen_bundle.min.js` —— HTML 与 snapshot 测试加载方式不变;
 *   3. tyme4ts 浏览器库排在最前(boot 依赖 window.tyme 先就绪), 版权 banner 稳定前置;
 *   4. 按铁律二 target 为 `esnext`(现代内核原生透传新语法, 不做 es2020 降级)。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const ROOT_DEFAULT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 存量经典脚本(tyme4ts 官方 IIFE 浏览器包, 执行后挂 globalThis.tyme 供 core/calendar.js 复用):
// 置于 ESM 入口最前确保历法全局先就绪; ESM 同级静态 import 由 esbuild 保证严格按序执行
export const LEGACY_ORDER = [
  'tyme4j-browser.js',
];

export async function buildBundle({ root = ROOT_DEFAULT, log = true } = {}) {
  const t0 = Date.now();
  const htmlPath = path.join(root, 'qimen_app/yinpan.html');
  const jsDir = path.join(root, 'qimen_app/js');
  const cssDir = path.join(root, 'qimen_app/css');

  // CSP 防回归: HTML 不得有裸内联 <script>(剥离注释后检查)
  const html = fs.readFileSync(htmlPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  if (/<script>[^<]/.test(html)) {
    throw new Error('yinpan.html 含内联 <script>(CSP nonce 会废掉内联事件), 请移入 JS 文件');
  }

  // ESM 入口代码: 按 LEGACY_ORDER 依次导入历法 IIFE(最前就绪), 再导入 ui/index.js(安装错误捕获/术语委托/返回桥/__debug)与主装配入口;
  // 其余 core/ 与 ui/ 模块全部由显式 import 自动进入 esbuild 依赖图(tree-shaking 去死代码)
  const legacyImports = LEGACY_ORDER.map((f) => `import './${f}';`).join('\n');
  const entryCode = legacyImports + "\nimport './ui/index.js';\nimport './yinpan_app.js';\n";

  const result = await esbuild.build({
    stdin: { contents: entryCode, resolveDir: jsDir, loader: 'js', sourcefile: '__bundle_entry.js' },
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'esnext',
    charset: 'utf8',
    write: false,
  });

  // 版本号单一来源读 src-tauri/tauri.conf.json(CI 发版会把 tag 版本写入该文件; APP_VERSION 已迁至 ui/about-dialog.js 不再放主文件)
  const tauriConf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8'));
  const ver = String(tauriConf.version || 'unknown');
  const banner = `/*!
 * 道家阴盘奇门遁甲 v${ver} | MIT License
 * https://github.com/wrz1911/daojiayinpan
 * Copyright (c) 2026 地天泰
 *
 * 本产物含第三方开源组件:
 *   tyme4ts v1.5.7 — Copyright (c) 2024 6tail — MIT License
 *   https://github.com/6tail/tyme4ts
 * 完整许可文本见仓库根目录 LICENSE 与 licenses/tyme4ts-LICENSE。
 */
`;
  const bundleOut = banner + result.outputFiles[0].text.trim() + '\n';
  fs.writeFileSync(path.join(jsDir, 'qimen_bundle.min.js'), bundleOut, 'utf8');

  // CSS 压缩
  const cssIn = fs.readFileSync(path.join(cssDir, 'yinpan_app.css'), 'utf8');
  const cssRes = await esbuild.transform(cssIn, { minify: true, loader: 'css', charset: 'utf8' });
  const cssOut = cssRes.code.trim() + '\n';
  fs.writeFileSync(path.join(cssDir, 'yinpan_app.min.css'), cssOut, 'utf8');

  const stats = { jsBytes: Buffer.byteLength(bundleOut), cssBytes: Buffer.byteLength(cssOut), ms: Date.now() - t0 };
  if (log) {
    console.log(`   bundle 生成: qimen_app/js/qimen_bundle.min.js (${stats.jsBytes} bytes, ${stats.ms}ms)`);
    console.log(`   CSS 生成: qimen_app/css/yinpan_app.min.css (${stats.cssBytes} bytes)`);
  }
  return stats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildBundle().catch((e) => { console.error('前端 bundle 打包失败:', e); process.exit(1); });
}
