/**
 * 穿壬外圈 4 层卡片间距回归测试(Bug 2 守护)
 * 原 layoutCrOuter 给四向卡片与宫格外框仅留 1px 间隙, 4 层字块紧贴青玉边框线甚至压线;
 * 现统一拉开为 6px 呼吸间距(容器两侧与上下均实测有富余空间, 不溢出/不撞三传表)。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('穿壬四向外盘卡片与宫格边框保持 6px 间距不贴框(上下左右四个方向一致)', async (t) => {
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
  w.eval(bundle);
  await sleep(180);

  w.document.querySelector('input[name="panType"][value="5"]').click();
  await sleep(250); // 等 rAF 与 120ms 定时器执行 layoutCrOuter

  // jsdom 中容器与宫格矩形宽高均为 0, 此时写进样式表的偏移值即为间隙常数本身(非 1px 贴边)
  const topCard = w.document.querySelector('.cr-card[data-side="top"]');
  const leftCard = w.document.querySelector('.cr-card[data-side="left"]');
  const rightCard = w.document.querySelector('.cr-card[data-side="right"]');
  const botCard = w.document.querySelector('.cr-card[data-side="bot"]');
  assert.ok(topCard && leftCard && rightCard && botCard, '穿壬外圈 12 张四层卡片已渲染');
  assert.equal(topCard.style.bottom, '6px', '上方卡片 bottom 间隙为 6px(不贴宫格顶框)');
  assert.equal(botCard.style.top, '6px', '下方卡片 top 间隙为 6px(不贴宫格底框)');
  assert.equal(leftCard.style.right, '6px', '左侧卡片 right 间隙为 6px(不贴宫格左框)');
  assert.equal(rightCard.style.left, '6px', '右侧卡片 left 间隙为 6px(不贴宫格右框)');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});
