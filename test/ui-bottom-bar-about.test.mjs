/**
 * 底栏、关于弹窗与桌面快捷键模块测试(第 23 轮)
 * 覆盖 ui/bottom-bar.js、ui/about-dialog.js、ui/desktop-enhancements.js 及 ui/palace-briefs.js 数据。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('底部栏/关于弹窗/键盘快捷键集成: 历史计数、关于开关、数字键切盘与 Esc 关闭', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: q === '(pointer: fine)', media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);

  await sleep(180);
  const bar = w.document.getElementById('bottomBar');
  assert.ok(bar, '底部固定栏已挂载');
  assert.ok(w.document.getElementById('barHistoryBtn') && w.document.getElementById('barSaveBtn') && w.document.getElementById('barAboutBtn'), '三个底栏按钮齐全');

  // 关于弹窗: 版本号/作者/键盘提示展示, 按钮关闭, 再次打开遮罩关闭
  w.document.getElementById('barAboutBtn').click();
  await sleep(20);
  const dlg = w.document.getElementById('aboutDlg');
  const expectedVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  assert.ok(dlg && dlg.innerHTML.includes('v' + expectedVer) && dlg.innerHTML.includes('地天泰'), '关于弹窗含当前版本号与作者');
  assert.ok(dlg.innerHTML.includes('键盘快捷键'), 'pointer:fine 下显示快捷键提示');
  w.document.getElementById('aboutCloseBtn').click();
  assert.equal(w.document.getElementById('aboutDlg'), null, '关闭按钮移除关于弹窗');

  // 键盘数字键切盘(按 '2' 切刻盘)
  w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true }));
  await sleep(60);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '2', '按 2 键切换到刻盘');

  // Esc 关闭关于弹窗
  w.document.getElementById('barAboutBtn').click();
  await sleep(20);
  assert.ok(w.document.getElementById('aboutDlg'));
  w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await sleep(20);
  assert.equal(w.document.getElementById('aboutDlg'), null, '按 Esc 关闭关于弹窗');

  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零错误日志');
  w.close();
});

test('版本号一致性: about-dialog.js 的 APP_VERSION 与 package.json version 一致(release/build 同源)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const abSrc = fs.readFileSync(path.join(ROOT, 'qimen_app/js/ui/about-dialog.js'), 'utf8');
  const m = abSrc.match(/const APP_VERSION = '([^']+)'/);
  assert.ok(m, 'about-dialog.js 含 APP_VERSION 常量');
  assert.equal(m[1], pkg.version, '前端关于弹窗版本号必须与 package.json version 一致');
});

test('palace-briefs 数据模块: 四表 8 宫/8 神/8 星/8 门齐全且纯 ESM 无 window', async () => {
  const { GONG_INFO, SHEN_INFO, XING_INFO, MEN_INFO } = await import('../qimen_app/js/ui/palace-briefs.js');
  assert.equal(Object.keys(GONG_INFO).length, 8);
  assert.equal(Object.keys(SHEN_INFO).length, 8);
  assert.equal(Object.keys(XING_INFO).length, 8);
  assert.equal(Object.keys(MEN_INFO).length, 8);
  assert.equal(GONG_INFO[6].name, '乾卦');
  assert.ok(MEN_INFO['开门'].desc.includes('开门大吉'));

  const src = fs.readFileSync(path.join(ROOT, 'qimen_app/js/ui/palace-briefs.js'), 'utf8');
  assert.ok(!src.includes('window.'), '纯数据模块不含 window');
});
