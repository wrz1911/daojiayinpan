/**
 * 山向向角度选局面板测试(第 22 轮)
 * 验证 ui/xiangju-panel.js 迁出后通过 #btnXiangJu 按钮点击展开的副盘渲染、度数/年份刷新与关闭。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('向角度选局: 展开副盘、更改度数与切换年份局部重绘、再点关闭', async () => {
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
  w.eval(bundle);

  await sleep(160);
  w.__debug.setPanType(4);
  w.document.getElementById('selShanXiangDeg').value = '123';
  w.__debug.doPan();
  await sleep(120);

  w.document.getElementById('btnXiangJu').click();
  await sleep(120);
  const div = w.document.getElementById('xiangjuDIV');
  assert.ok(div && div.style.display === 'block', '选局面板展开');
  const panCount = div.querySelectorAll('.xj-pan').length;
  assert.ok(panCount >= 10, `选局副盘数量充足(实际 ${panCount})`);
  assert.ok(w.document.getElementById('xjuDeg').value.length > 0, '度数输入框有值');

  const beforeHtml = div.innerHTML;
  w.document.getElementById('xjuDeg').value = '200';
  w.document.querySelector('[data-xj-refresh]').click();
  await sleep(60);
  assert.equal(w.document.getElementById('xjuDeg').value, '200', '点击更改后度数保留为 200');
  assert.notEqual(div.innerHTML, beforeHtml, '更改度数后选局副盘内容已更新');

  // 年份偏移 radio 选「明年」(value="1") 经 change 委托刷新
  const rNext = w.document.querySelector('input[name="xjuYear"][value="1"]');
  rNext.checked = true;
  rNext.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(60);
  assert.equal(w.document.querySelector('input[name="xjuYear"][value="1"]').checked, true, '重绘后明年 radio 保持选中');
  assert.equal(w.document.getElementById('xjuDeg').value, '200', '切年份后自定义度数仍保持 200');

  // 再点按钮关闭
  w.document.getElementById('btnXiangJu').click();
  await sleep(20);
  assert.equal(div.style.display, 'none', '再点选局按钮关闭面板');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零错误日志');

  w.close();
});

test('切盘隔离: 山向展开向角度选局后切到任何其它盘型(时/刻/心/穿壬/命理)都不带走选局副盘', async (t) => {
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

  // 对全部 5 种非山向目标盘型逐一验证: 先回山向展开选局, 再点击目标盘型 radio 真实切换
  for (const targetPt of [1, 2, 3, 5, 6]) {
    w.document.querySelector('input[name="panType"][value="4"]').click();
    await sleep(120);
    const btn = w.document.getElementById('btnXiangJu');
    assert.ok(btn, '山向盘有向角度选局按钮');
    btn.click();
    await sleep(80);
    const div = w.document.getElementById('xiangjuDIV');
    assert.ok(div && div.style.display === 'block' && div.querySelectorAll('.xj-pan').length > 0, `山向下成功展开向角度选局副盘(准备切往 ${targetPt})`);

    // 真实点击目标盘型顶栏胶囊切换
    w.document.querySelector('input[name="panType"][value="' + targetPt + '"]').click();
    await sleep(150);
    const xjAfter = w.document.getElementById('xiangjuDIV');
    const stillOpen = xjAfter && xjAfter.style.display === 'block' && xjAfter.innerHTML.trim().length > 0;
    assert.ok(!stillOpen, `切到盘型 ${targetPt} 后向角度选局面板已关闭(未被带到其它盘型)`);
    assert.ok(!xjAfter || xjAfter.innerHTML === '', `切到盘型 ${targetPt} 后 #xiangjuDIV 内容已清空不残留旧山向副盘`);
    assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, String(targetPt), `当前盘型确为 ${targetPt}`);
  }
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误日志');
  w.close();
});

