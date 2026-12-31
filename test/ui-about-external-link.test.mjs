/**
 * 关于弹窗 GitHub 链接「在默认浏览器打开」测试
 * 锁定:
 *  - 关于弹窗内 GitHub 地址为可点击链接 #aboutRepoLink(保留 https://github.com/wrz1911/daojiayinpan 文本与 href);
 *  - Android Capacitor 桥存在 NativeShare.openExternal 时优先调原生方法(系统 ACTION_VIEW+CATEGORY_BROWSABLE 默认浏览器), 不调 WebView window.open;
 *  - 原生方法 reject(如旧版本插件未实现该方法)或无桥环境时安全降级 window.open('_blank', 'noopener,noreferrer');
 *  - 点击链接不冒泡误关关于弹窗; build-android.sh 模板确实含原生 openExternal 方法与回读校验。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('关于弹窗 GitHub 链接优先调原生默认浏览器打开, 失败安全降级新标签且不误关弹窗', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  const winOpenCalls = [];
  w.open = (...args) => { winOpenCalls.push(args); return null; };
  w.eval(bundle);
  await sleep(160);

  w.document.getElementById('barAboutBtn').click();
  await sleep(20);
  const link = w.document.getElementById('aboutRepoLink');
  assert.ok(link, '关于弹窗含可点击链接 #aboutRepoLink');
  assert.equal(link.tagName, 'A', '链接使用语义化 <a> 标签便于复制/无障碍');
  assert.equal(link.getAttribute('href'), 'https://github.com/wrz1911/daojiayinpan');
  assert.ok(link.textContent.includes('https://github.com/wrz1911/daojiayinpan'), '链接文字含完整 GitHub 地址');

  // 1. 原生 Capacitor 桥可用: 走 NativeShare.openExternal 打开系统默认浏览器
  const nativeUrls = [];
  w.Capacitor = { Plugins: { NativeShare: { openExternal(opts) { nativeUrls.push(opts.url); return Promise.resolve({ ok: true }); } } } };
  link.click();
  await sleep(20);
  assert.deepEqual(nativeUrls, ['https://github.com/wrz1911/daojiayinpan'], '原生 openExternal 收到正确仓库 URL');
  assert.equal(winOpenCalls.length, 0, '走原生默认浏览器时不调用 WebView window.open');
  assert.ok(w.document.getElementById('aboutDlg'), '点击链接不冒泡误关关于弹窗');

  // 2. 原生 openExternal reject(例如旧版插件无此方法): 自动降级新标签打开
  w.Capacitor = { Plugins: { NativeShare: { openExternal() { return Promise.reject(new Error('not implemented')); } } } };
  link.click();
  await sleep(20);
  assert.equal(winOpenCalls.length, 1, '原生方法 reject 后降级调用 window.open');
  assert.equal(winOpenCalls[0][0], 'https://github.com/wrz1911/daojiayinpan');
  assert.equal(winOpenCalls[0][1], '_blank');

  // 3. 无 Capacitor 环境(普通 Web): 直接新标签打开
  delete w.Capacitor;
  link.click();
  await sleep(20);
  assert.equal(winOpenCalls.length, 2, '无桥环境直接降级新标签打开');

  // 4. 构建脚本模板含原生默认浏览器实现与回读校验
  const bs = fs.readFileSync(path.join(ROOT, 'scripts/build-android.sh'), 'utf8');
  assert.ok(bs.includes('public void openExternal(PluginCall call)'), 'build-android.sh 含 NativeShare.openExternal 方法');
  assert.ok(bs.includes('new Intent(Intent.ACTION_VIEW, Uri.parse(url))'), '原生使用 ACTION_VIEW 交给系统默认浏览器');
  assert.ok(bs.includes('i.addCategory(Intent.CATEGORY_BROWSABLE)'), '加 CATEGORY_BROWSABLE 确保由浏览器而非第三方 App 打开');
  assert.ok(bs.includes("grep -q 'public void openExternal'"), '构建脚本回读校验覆盖 openExternal');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});
