/**
 * ui/gentle-scroll.js 温和自动滚动测试
 * 守护:
 *  1. 无干扰时延迟到期正常执行一次并清理监听;
 *  2. 延迟窗口内用户主动触控(pointerdown/touchstart/wheel)或按键(keydown)立即取消, 绝不强拽屏幕;
 *  3. groupKey 同组互斥只执行最后一次; 手动 cancel() 幂等;
 *  4. 完整应用集成: 金口诀展开在 prefers-reduced-motion 下以 behavior:'auto' 定位, 普通模式为 'smooth';
 *     展开后用户立即触屏滑动时自动取消延迟滚屏。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { scheduleGentleScroll, scrollBehavior } from '../qimen_app/js/ui/gentle-scroll.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function withFakeDoc(t, matchMediaImpl) {
  const dom = new JSDOM('<!doctype html><body><div id="box">目标</div></body>');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  t.after(() => { globalThis.document = prevDoc; globalThis.window = prevWin; dom.window.close(); });
  globalThis.document = dom.window.document;
  globalThis.window = dom.window;
  if (matchMediaImpl) dom.window.matchMedia = matchMediaImpl;
  else dom.window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  return dom.window;
}

test('scheduleGentleScroll 单元: 到期执行一次 / 触控滚轮按键取消 / 同组互斥 / 手动取消幂等', async (t) => {
  const w = withFakeDoc(t);
  const doc = w.document;

  // 1. 无干扰到期执行一次
  let n1 = 0;
  scheduleGentleScroll(() => { n1++; }, 20);
  await sleep(60);
  assert.equal(n1, 1, '无干扰时延迟到期正常执行一次');

  // 2. pointerdown 取消(用户手指碰屏)
  let n2 = 0;
  scheduleGentleScroll(() => { n2++; }, 40);
  await sleep(10);
  doc.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await sleep(60);
  assert.equal(n2, 0, '延迟窗口内 pointerdown 立即取消滚动');

  // 3. wheel 取消 + keydown 取消
  let n3 = 0, n4 = 0;
  scheduleGentleScroll(() => { n3++; }, 30);
  doc.dispatchEvent(new w.Event('wheel', { bubbles: true }));
  scheduleGentleScroll(() => { n4++; }, 30);
  doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: '2', bubbles: true }));
  await sleep(60);
  assert.equal(n3 + n4, 0, '滚轮与键盘输入均取消延迟自动滚动');

  // 4. 同组互斥: 只跑最后一次
  const ran = [];
  scheduleGentleScroll(() => ran.push('first'), 20, 'grp-x');
  scheduleGentleScroll(() => ran.push('second'), 25, 'grp-x');
  scheduleGentleScroll(() => ran.push('third'), 30, 'grp-x');
  await sleep(60);
  assert.deepEqual(ran, ['third'], '同组连续三次调度只执行最后一次');

  // 5. 手动 cancel() 幂等且阻止执行
  let n5 = 0;
  const cancel = scheduleGentleScroll(() => { n5++; }, 15, 'grp-manual');
  assert.equal(cancel(), true, '首次取消返回 true');
  assert.equal(cancel(), false, '重复取消幂等返回 false');
  await sleep(30);
  assert.equal(n5, 0, '手动取消后定时器不再触发');
});

test('scrollBehavior: reduced-motion 开启返回 auto, 关闭返回 smooth', (t) => {
  let reduce = true;
  withFakeDoc(t, (q) => ({ media: q, get matches() { return reduce && String(q).includes('prefers-reduced-motion'); }, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  assert.equal(scrollBehavior(), 'auto', '减弱动态模式下不平滑滚动');
  reduce = false;
  assert.equal(scrollBehavior(), 'smooth', '普通模式下平滑滚动');
});

test('集成: 金口诀展开自动滚屏尊重 reduced-motion 且用户立即触屏时不强拽屏幕', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); } catch {} try { w.close(); } catch {} });

  let reduce = false;
  w.matchMedia = (q) => ({ media: q, get matches() { return String(q).includes('prefers-reduced-motion') ? reduce : false; }, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.scrollTo = () => {};
  const sivCalls = [];
  w.HTMLElement.prototype.scrollIntoView = function (opt) { sivCalls.push(opt || null); };

  w.eval(bundle);
  await sleep(180);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);

  // 1. 普通模式无干扰展开金口诀: 120ms 后 smooth 滚入视野
  sivCalls.length = 0;
  w.__debug.toggleJinKouJue(); // 不传 noScroll → 走自动滚屏分支
  await sleep(200);
  assert.equal(sivCalls.length, 1, '普通模式金口诀展开自动滚入视野一次');
  assert.equal(sivCalls[0].behavior, 'smooth', '普通模式使用 smooth 平滑滚动');

  // 2. 关闭后开启 reduced 模式再展开: 仍定位但 behavior 为 auto(不平滑滚动)
  w.__debug.toggleJinKouJue(); // 关闭
  await sleep(40);
  reduce = true;
  sivCalls.length = 0;
  w.__debug.toggleJinKouJue(); // 展开
  await sleep(200);
  assert.equal(sivCalls.length, 1, 'reduced 模式下功能不变仍定位到面板');
  assert.equal(sivCalls[0].behavior, 'auto', 'reduced 模式下自动降级为 auto 不平滑滚动');

  // 3. 用户在展开后的 120ms 延迟窗口内立刻触屏滑动(派发 pointerdown/touchstart): 自动滚动被取消
  w.__debug.toggleJinKouJue(); // 关闭
  await sleep(40);
  sivCalls.length = 0;
  w.__debug.toggleJinKouJue(); // 展开
  await sleep(40); // 还在 120ms 窗口内
  w.document.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await sleep(160);
  assert.equal(sivCalls.length, 0, '延迟窗口内用户手指碰屏后绝不触发自动强拽滚动');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全流程零内部错误');
});
