/**
 * 上局/下局原生按住连发与分段控件测试
 * 守护: 短按只走原 onclick 一次; 长按超过阈值连续步进; 松手只吞落在同一按钮上的合成 click 不多跳一局;
 *       松手后立即点其他按钮不被误吞; 连发停止后无残留 timer 继续偷跑。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createHoldRepeater } from '../qimen_app/js/ui/haptics.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('createHoldRepeater 纯状态机: 短按不触发、长按周期步进、stop 返回 wasRepeating 且停止后零偷跑、回调内自停有效', async () => {
  let count = 0;
  const r = createHoldRepeater({ initialDelay: 120, interval: 60, onRepeat: () => { count++; } });

  // 1. 短按: 不到 initialDelay 就 stop
  r.start();
  await sleep(50);
  assert.equal(count, 0, '短按阈值内不触发连发');
  assert.equal(r.stop(), false, '短按 stop 返回 wasRepeating=false');
  await sleep(150);
  assert.equal(count, 0, '短按松开后无任何延迟触发');

  // 2. 长按: 120ms 首次 + 每 60ms 一次, 持续 320ms 约触发 4~5 次
  r.start();
  await sleep(330);
  assert.equal(r.isRepeating(), true);
  const beforeStop = count;
  assert.ok(beforeStop >= 3, `长按已周期步进多次(实际 ${beforeStop} 次)`);
  assert.equal(r.stop(), true, '长按后 stop 返回 wasRepeating=true');
  await sleep(200);
  assert.equal(count, beforeStop, 'stop 后定时器彻底清理无偷跑');

  // 3. 回调内自停: onRepeat 中同步 stop, 不应再排下一轮
  let selfCount = 0;
  let r2;
  r2 = createHoldRepeater({ initialDelay: 20, interval: 20, onRepeat: () => { selfCount++; r2.stop(); } });
  r2.start();
  await sleep(100);
  assert.equal(selfCount, 1, 'onRepeat 内自停立即生效不排下一轮');
});

test('上局/下局分段按钮集成: 普通单击正常, 长按连发后松手合成 click 被吞不多跳, 且不吞紧随的其他按钮点击', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); } catch {} try { w.close(); } catch {} });
  w.eval(bundle);
  await sleep(180);

  w.__debug.setPanType(1);
  w.document.getElementById('selHour').value = '10';
  w.__debug.doPan();
  await sleep(80);

  let nextBtn = w.document.getElementById('nextBtn');
  assert.ok(nextBtn && nextBtn.parentElement.classList.contains('pan-step-group'), '上局/下局已启用分段控件容器 class');
  assert.ok(!nextBtn.parentElement.textContent.includes('|'), '裸露的 | 死区字符已移除');

  // 1. 普通单击走原 onclick 精确推 1 个时辰(2 小时: 10 -> 12)
  nextBtn.click();
  await sleep(60);
  assert.equal(Number(w.document.getElementById('selHour').value), 12, '普通单击下局精确前进 2 小时');

  // 注意: doPan 重绘后按钮 DOM 节点已更新, 每次交互前重新取当前最新节点(模拟真实手指永远点屏幕当前按钮)
  nextBtn = w.document.getElementById('nextBtn');
  nextBtn.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  await sleep(470); // 450ms 已触发第 1 次连发并重绘按钮
  assert.ok(w.document.getElementById('nextBtn').classList.contains('qp-repeating'), '连发重绘后当前最新按钮保持 qp-repeating 高亮');
  await sleep(290); // 累计 760ms: 710ms 触发第 2 次连发(12 -> 14 -> 16)
  const hrAfterHold = Number(w.document.getElementById('selHour').value);
  assert.equal(hrAfterHold, 16, `长按连发步进 2 个时辰到 16 时(实际 ${hrAfterHold})`);

  windowDispatchUp(w);
  assert.equal(w.document.getElementById('nextBtn').classList.contains('qp-repeating'), false, '松手后连发高亮类立即移除');

  // 模拟浏览器松手时派发的合成 click(若未被吞会多跳到 18 时)
  nextBtn = w.document.getElementById('nextBtn');
  nextBtn.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  await sleep(60);
  assert.equal(Number(w.document.getElementById('selHour').value), 16, '松手合成 click 被吞掉, 不会多跳一局');

  // 3. 不吞其他按钮: 立即长按连发并松手后, 马上点「关于」按钮必须正常打开弹窗
  w.document.getElementById('nextBtn').dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  await sleep(520);
  windowDispatchUp(w);
  nextBtn = w.document.getElementById('nextBtn');
  nextBtn.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); // 吞掉这一下
  w.document.getElementById('barAboutBtn').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  await sleep(60);
  assert.ok(w.document.getElementById('aboutDlg'), '紧随其后的其他按钮点击不被误吞(关于弹窗正常打开)');
  w.__uiHandleBack(); // 关掉关于弹窗

  // 4. 不再有任何残留 timer 偷跑时辰
  const hrFinal = Number(w.document.getElementById('selHour').value);
  await sleep(450);
  assert.equal(Number(w.document.getElementById('selHour').value), hrFinal, '松手后无残留定时器继续推进时辰');
  w.localStorage.removeItem('qimen_errlog');
  w.close();
});

function windowDispatchUp(w) {
  w.dispatchEvent(new w.Event('pointerup', { bubbles: true }));
}
