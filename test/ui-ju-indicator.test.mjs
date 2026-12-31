/**
 * 自选局「非自动」提示模块单测: 纯函数边界 + 下拉手动改局高亮 + 非 change 途径重置自动局同步熄灭
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isManualJu, initManualJuIndicator } from '../qimen_app/js/ui/ju-indicator.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('isManualJu 纯函数: 仅正整数(1~18)判为手动局, 0/空/负/非数字均判自动', () => {
  assert.equal(isManualJu(0), false);
  assert.equal(isManualJu('0'), false);
  assert.equal(isManualJu(''), false);
  assert.equal(isManualJu(null), false);
  assert.equal(isManualJu(undefined), false);
  assert.equal(isManualJu(-1), false);
  assert.equal(isManualJu('abc'), false);
  assert.equal(isManualJu('1'), true);
  assert.equal(isManualJu(9), true);
  assert.equal(isManualJu('18'), true);
});

test('非自动局提示集成: 手动选局点亮 data-manual, 点上下局自动切回 0 值后自动熄灭且不污染节点', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(180);

  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(80);

  const sel = w.document.getElementById('selZxj');
  const wrap = w.document.getElementById('zxjSpan');
  assert.ok(sel && wrap);
  assert.equal(wrap.hasAttribute('data-manual'), false, '初始自动局无手动高亮属性');

  // 1. 用户手动选第 3 项(阳遁局) -> change 事件点亮
  sel.value = '3';
  sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(60);
  assert.equal(wrap.getAttribute('data-manual'), '1', '手动选非自动局后点亮 data-manual=1');
  assert.equal(sel.value, '3', '高亮逻辑不改变下拉选中的局数');

  // 2. 换时辰(点下局)原逻辑会自动把 selZxj.value 重置为 '0' 且不触发 change -> 观察器应同步熄灭提示
  w.document.getElementById('nextBtn').click();
  await sleep(120);
  assert.equal(sel.value, '0', '点下局后原 panChange 逻辑将自选局重置为自动(0)');
  assert.equal(wrap.hasAttribute('data-manual'), false, '重置为自动局后金铜高亮提示自动熄灭');

  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全流程零内部错误日志');
});
