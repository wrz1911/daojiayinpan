/**
 * 三宫通气标记与说明卡生命周期测试
 * 背景: #xhBar 说明卡插在 #panWrap 后面(兄弟节点), 切盘/重排只重绘 panWrap 不会自动清掉它,
 * 导致切到新盘后下方还挂着旧盘的「三宫通气」说明卡。现经 clearMark 在 doPan 重排与回放时统一清理。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('三宫标记与 #xhBar 说明卡在切盘、重排、回放时全部干净清理不残留旧盘说明', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(180);
  w.localStorage.removeItem('qimen_saved');

  const shortPressGong = async (g) => {
    const el = Array.from(w.document.querySelectorAll('td#gong' + g)).find(e => !e.closest('#yixinghuandouDIV'));
    el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    await sleep(30);
  };

  // 1. 时盘短按宫4 -> 出现三宫标记和说明卡
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);
  await shortPressGong(4);
  assert.ok(w.document.querySelector('#panWrap .xh-base'), '短按后出现本宫三宫标记');
  assert.ok(w.document.getElementById('xhBar')?.textContent.includes('4宫巽'), '出现本宫巽4的三宫说明卡');

  // 2. 切到刻盘 -> 三宫标记与 #xhBar 说明卡都消失, 不带入刻盘
  w.document.querySelector('input[name="panType"][value="2"]').click();
  await sleep(120);
  assert.equal(w.document.querySelectorAll('#panWrap .xh-base').length, 0, '切盘后无残留三宫底色标记');
  assert.equal(w.document.getElementById('xhBar'), null, '切到刻盘后旧三宫说明卡已被移除(不再挂在下方)');

  // 3. 切回时盘生成宫6说明卡, 再同盘重排 doPan -> 旧说明卡同样清掉
  w.document.querySelector('input[name="panType"][value="1"]').click();
  await sleep(100);
  await shortPressGong(6);
  assert.ok(w.document.getElementById('xhBar'), '再次短按生成三宫说明卡');
  w.__debug.doPan();
  await sleep(80);
  assert.equal(w.document.getElementById('xhBar'), null, '同盘重排后旧三宫说明卡也被清理');

  // 4. 说明卡开着时回放存档 -> 回放后也不残留旧说明卡
  await shortPressGong(1);
  assert.ok(w.document.getElementById('xhBar'), '回放前有三宫说明卡');
  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '三宫回放测试';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(80);
  await shortPressGong(3); // 换宫触发另一张说明卡
  assert.ok(w.document.getElementById('xhBar'), '回放前已有另一宫说明卡');
  await sleep(360);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn').click();
  await sleep(150);
  assert.equal(w.document.getElementById('xhBar'), null, '回放存档后无残留的三宫说明卡');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});
