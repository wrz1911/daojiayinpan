/**
 * 过渡全局桥退役守护测试(第 24 轮)
 * 铁律一: 跨模块显式 import/export 禁 window 互传; 调试全局只集中在唯一 window.__debug 对象。
 * 守护已退役的三座桥不再复活: window.QM、window.__uiModules、window.tyme4j, 以及对应桥文件。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'qimen_app/js');

test('过渡桥与 IIFE 壳全部退役: 桥文件已删, LEGACY_ORDER 仅剩历法库且主文件为纯 ESM', async () => {
  assert.equal(fs.existsSync(path.join(JS_DIR, 'legacy-globals.js')), false);
  assert.equal(fs.existsSync(path.join(JS_DIR, 'qimen_boot.js')), false);
  const { LEGACY_ORDER } = await import('../scripts/bundle.mjs');
  assert.deepEqual(LEGACY_ORDER, ['tyme4j-browser.js']);
  const mainSrc = fs.readFileSync(path.join(JS_DIR, 'yinpan_app.js'), 'utf8');
  assert.ok(!mainSrc.includes("(function(){\n  'use strict';"), 'yinpan_app.js 外层 IIFE 壳已去除');
  assert.ok(/^import\s+/m.test(mainSrc), 'yinpan_app.js 使用顶层 ESM import');
});

test('bundle 运行后 window.QM / __uiModules / tyme4j 均不存在, 调试入口集中在 window.__debug', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(JS_DIR, 'qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.eval(bundle);
  await new Promise((r) => setTimeout(r, 160));

  assert.equal(w.QM, undefined, 'window.QM 已退役');
  assert.equal(w.__uiModules, undefined, 'window.__uiModules 已退役');
  assert.equal(w.tyme4j, undefined, 'window.tyme4j 别名已退役');
  assert.ok(w.__debug && typeof w.__debug === 'object', '唯一调试对象 window.__debug 存在');
  for (const fn of ['qimenChart', 'shanxiangChart', 'chuanRenChart', 'jinkoujueChart']) {
    assert.equal(typeof w.__debug[fn], 'function', `__debug.${fn} 可调用`);
  }
  assert.ok(w.tyme && w.tyme.SolarDay, '官方历法库 window.tyme 正常就绪');

  // 第 27 轮: 函数入口全部归口 __debug, 盘面共享状态全部收口 pan-state, window 上零散键清零
  for (const k of ['doPan', 'setPanType', 'toggleJinKouJue', 'toggleDiBaShen', 'toggleRenBaShen',
                   '_palaces', '_kongGongs', '_maPosId', '_sizhuObj', '_yueJiang', '_shiZhi', '_isYin', '_nongliFull', '_crLayoutPrev']) {
    assert.equal(w[k], undefined, `window.${k} 不再单独挂载(统一走 __debug 或 pan-state)`);
  }
  for (const fn of ['doPan', 'setPanType', 'toggleJinKouJue', 'toggleDiBaShen', 'toggleRenBaShen']) {
    assert.equal(typeof w.__debug[fn], 'function', `__debug.${fn} 可调用`);
  }
  assert.equal(typeof w.__debug.panState, 'function', '__debug.panState() 只读状态访问器可用');

  // 第 26 轮: 时间与命理数据双写键也已退出 window
  for (const k of ['Y', 'M', 'D', 'hr', 'mn', '_mlData']) {
    assert.equal(w[k], undefined, `window.${k} 状态双写已退役(走 session-time / getMingliData)`);
  }
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '启动零异常日志');
  w.close();
});
