/**
 * 心盘非空状态集成测试(覆盖初始空态基准之外的「用户填入符号 → 推算全盘 → renderXinpan」路径)
 * 验证 ui/grid-view.js 的 buildPaipanGrid/anGanColor 与主文件 renderXinpan 映射配合完全正常。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('心盘填入锚点五要素并自动推算: 非空全名映射/暗干/宫格简写 DOM 均正确', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (fn) => setTimeout(fn, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.eval(bundle);

  // 等待页面初始 rAF+setTimeout 自动排盘完全稳定, 避免初始定时器覆盖刚填写的测试输入
  await sleep(150);
  w.__debug.setPanType(3);
  const set = (id, v) => { const el = w.document.getElementById(id); if (el) el.value = String(v); };
  set('selYear', 2026); set('selMonth', 12); set('selDay', 31); set('selHour', 12); set('selMin', 0);
  w.__debug.doPan();
  await sleep(100);

  // 真实点击心盘主盘宫格4触发事件委托(替代直接调用 window.onGongShortPress)
  const td4 = Array.from(w.document.querySelectorAll('td#gong4')).find((el) => !el.closest('#yixinghuandouDIV'));
  assert.ok(td4, '找到心盘主盘宫格4 DOM');
  td4.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const ov = w.document.getElementById('xpOverlay');
  assert.ok(ov, '心盘编辑器弹窗已打开');
  for (const [cat, val] of [['shen', '符'], ['tian', '戊'], ['di', '戊'], ['xing', '辅'], ['men', '杜']]) {
    ov.querySelector(`span[data-cat="${cat}"][data-val="${val}"]`).click();
  }
  w.document.getElementById('xpAutoFillBtn').click();
  await sleep(120);

  const pal = w.__debug.panState().palaces;
  assert.ok(pal && pal.gong4, '_palaces 已写入');
  assert.equal(pal.gong4.men, '杜门', '宫4门归一为全名杜门');
  assert.equal(pal.gong4.xing, '天辅', '宫4星归一为全名天辅');
  assert.equal(pal.gong4.shen, '值符', '宫4神归一为全名值符');
  assert.ok(pal.gong4.tian.length >= 1 && pal.gong4.di.length >= 1, '宫4天地盘干非空');
  assert.notEqual(pal.gong1.men, '', '非锚点宫(宫1)自动推算出门非空');

  // 宫格 DOM 由 buildPaipanGrid 渲染简写
  const men4El = w.document.getElementById('men4');
  assert.ok(men4El && men4El.textContent.trim().length === 1, `宫4门 DOM 显示单字简写(实际 "${men4El && men4El.textContent}")`);
  w.close();
});

test('心盘编辑器与坤2选局二级弹窗: 返回键先关选局再关编辑器, CSS 层级严格递进高于底栏', async () => {
  const cssText = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.css'), 'utf8');
  const juZ = Number((cssText.match(/#xpJuSelect\s*\{\s*z-index:(\d+)\s*!important/) || [])[1]);
  const blockZ = Number((cssText.match(/#aboutDlg, #jkHelpDlg, #xnHelpDlg, #xpOverlay,[\s\S]*?z-index:(\d+)\s*!important/) || [])[1]);
  assert.ok(blockZ > 9999 && juZ > blockZ, `CSS 中编辑器层级(${blockZ})高于底栏(9999)、坤2选局层级(${juZ})高于编辑器`);

  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(150);

  w.__debug.setPanType(3);
  w.__debug.doPan();
  await sleep(80);
  const td2 = Array.from(w.document.querySelectorAll('td#gong2')).find((el) => !el.closest('#yixinghuandouDIV'));
  td2.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const ov = w.document.getElementById('xpOverlay');
  assert.equal(ov.style.display, 'flex', '坤2心盘编辑器打开');

  // 选择地盘干「戊」触发坤2选局二级弹窗
  ov.querySelector('span[data-cat="di"][data-val="戊"]').click();
  const ju = w.document.getElementById('xpJuSelect');
  assert.ok(ju, '坤2地盘戊弹出选局二级弹窗');

  // 第一次返回只关顶层坤2选局
  assert.equal(w.__uiHandleBack(), true);
  assert.ok(!w.document.getElementById('xpJuSelect'), '第一次返回关闭坤2选局');
  assert.equal(ov.style.display, 'flex', '第一次返回后底层心盘编辑器仍保持打开');

  // 第二次返回再关心盘编辑器(走 playDialogExit, jsdom 下同步 display='none')
  assert.equal(w.__uiHandleBack(), true);
  assert.equal(ov.style.display, 'none', '第二次返回关闭心盘编辑器');
  w.localStorage.removeItem('qimen_errlog');
  w.close();
});


test('心盘编辑器 WAAPI 退场竞态: 关闭后立即重开另一宫, 旧动画微任务与兜底回调不得隐藏新窗口', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.alert = () => {};
  // 模拟真实浏览器 WAAPI: cancel() 时异步(microtask)reject finished promise(模拟旧回调延迟触发)
  w.HTMLElement.prototype.animate = function () {
    let rej;
    const finished = new Promise((_, r) => { rej = r; });
    return { finished, cancel() { setTimeout(() => rej(new Error('AbortError')), 5); } };
  };
  w.eval(bundle);
  await sleep(150);

  w.__debug.setPanType(3);
  w.__debug.doPan();
  await sleep(80);
  const clickGong = (g) => {
    const td = Array.from(w.document.querySelectorAll('td#gong' + g)).find((el) => !el.closest('#yixinghuandouDIV'));
    td.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  };
  clickGong(2);
  await sleep(20);
  const ov = w.document.getElementById('xpOverlay');
  assert.equal(ov.style.display, 'flex');

  // 关闭后立即重开宫9
  w.document.getElementById('xpCloseBtn').click();
  clickGong(9);
  await sleep(400); // 跨越所有旧动画 reject 微任务与 setTimeout 兜底时刻

  assert.equal(ov.style.display, 'flex', '旧退场动画回调不得把重开的编辑器隐藏');
  assert.ok(w.document.getElementById('xpEditorCard').textContent.includes('离宫 编辑'), '当前显示的是后打开的离9宫编辑器');
  w.localStorage.removeItem('qimen_errlog');
  w.close();
});

test('心盘编辑器: 锚点缺项点推算给出动态引导提示且不关闭弹窗, 选齐自动消隐后正常推算成功', async (t) => {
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
  w.__debug.setPanType(3);
  await sleep(100);

  const td4 = Array.from(w.document.querySelectorAll('td#gong4')).find((el) => !el.closest('#yixinghuandouDIV'));
  td4.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(30);
  const ov = w.document.getElementById('xpOverlay');
  assert.equal(ov.style.display, 'flex', '编辑器弹窗打开');
  const hint0 = w.document.getElementById('xpFillHint');
  assert.equal(hint0.textContent, '', '初次打开编辑器不预显说教提示');

  // 缺全部三项时点推算: 弹窗不关、给出具体缺项提示
  w.document.getElementById('xpAutoFillBtn').click();
  await sleep(30);
  assert.equal(ov.style.display, 'flex', '缺项时点推算不关闭弹窗(留在编辑器继续点选)');
  assert.ok(hint0.textContent.includes('八神') && hint0.textContent.includes('天盘干') && hint0.textContent.includes('地盘干'), '提示列出全部三项缺项: ' + hint0.textContent);

  // 点选八神后实时少一项
  ov.querySelector('span[data-cat="shen"][data-val="符"]').click();
  await sleep(20);
  assert.ok(!hint0.textContent.includes('八神'), '补选八神后提示不再含八神');
  assert.ok(hint0.textContent.includes('天盘干') && hint0.textContent.includes('地盘干'), '提示仍含剩余天盘干与地盘干');

  // 再补天盘干、地盘干后提示自动清空
  ov.querySelector('span[data-cat="tian"][data-val="戊"]').click();
  ov.querySelector('span[data-cat="di"][data-val="戊"]').click();
  await sleep(20);
  assert.equal(hint0.textContent, '', '三项要素选齐后提示自动消隐');

  // 再次点推算: 正常起课并收起弹窗
  w.document.getElementById('xpAutoFillBtn').click();
  await sleep(200);
  const g4 = w.document.getElementById('gong4');
  assert.ok(g4 && g4.textContent.trim().length > 0, '选齐要素后正常推算出心盘内容');
  assert.equal(ov.style.display, 'none', '推算成功后弹窗正常关闭');

  // 关闭按钮为圆角胶囊样式
  td4.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(30);
  assert.ok(w.document.getElementById('xpCloseBtn').style.borderRadius.includes('999px'), '次级关闭按钮为圆角胶囊样式');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});

