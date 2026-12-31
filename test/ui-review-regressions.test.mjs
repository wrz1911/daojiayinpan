/**
 * 整体代码 Review 修复的回归守护测试
 * 覆盖:
 *  1. 金口诀面板: 打开时点上下局保持开启且内容更新; 手动关闭后点上下局不被强行弹出; doPan 重排后 DOM 显隐与按钮 .on 态不脱节;
 *  2. playGridEntrance: 元素不支持 WAAPI animate 时 onDone 回调最多只执行一次(原实现在循环内误调致最多触发 9 次);
 *  3. Toast 连续快速触发时取消旧动画(防旧 fill:forwards 的 opacity:0 把新提示压成透明);
 *  4. renderMingli 对 data.gender 字段做 HTML 转义(防导入备份 params.gender 注入恶意标签)。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('金口诀联动回归: 关闭后切上下局不被强弹, 开启时切局保持开启, doPan 后显隐与按钮态同步', async (t) => {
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

  const btnJkGet = () => w.document.getElementById('btnJinKou');
  let btnJk = btnJkGet();
  const nextBtn = () => w.document.getElementById('nextBtn');

  // 1. 打开金口诀面板
  btnJkGet().click();
  await sleep(40);
  const panel = w.document.getElementById('jinkoujueDIV');
  assert.equal(panel.style.display, 'block', '金口诀已打开');
  assert.equal(btnJk.classList.contains('on'), true, '金口诀按钮 on 亮');

  // 2. 开启状态下点下局 -> 面板保持开启且按钮亮
  nextBtn().click();
  btnJk = btnJkGet();
  await sleep(80);
  assert.equal(panel.style.display, 'block', '开启金口诀时点下局面板保持开启');
  assert.equal(btnJk.classList.contains('on'), true, '开启金口诀切时辰后按钮保持 on');

  // 3. 手动点按钮关闭面板(display 变 none, 节点仍留在 DOM 里) -> 再点下局绝不被强行弹出
  btnJkGet().click();
  await sleep(40);
  assert.equal(panel.style.display, 'none', '手动关闭金口诀面板');
  assert.equal(btnJk.classList.contains('on'), false);
  nextBtn().click();
  btnJk = btnJkGet();
  await sleep(150); // 跨过旧 30ms 定时器时刻
  assert.equal(panel.style.display, 'none', '已手动关闭的金口诀面板不得被下局按钮重新弹出');
  assert.equal(btnJk.classList.contains('on'), false, '按钮保持未开启态');

  // 4. 开着面板时直接 doPan()(如下拉改时间) -> DOM 显隐与按钮 on 态同步(不残留「面板亮着按钮不亮」)
  btnJkGet().click();
  await sleep(40);
  assert.equal(panel.style.display, 'block');
  w.__debug.doPan();
  await sleep(40);
  assert.equal(panel.style.display, 'none', 'doPan 重置后金口诀面板同步隐藏');
  assert.equal(btnJk.classList.contains('on'), false, 'doPan 重置后按钮 on 同步移除');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误日志');
});

test('pan-anim playGridEntrance: 无 animate 环境下 onDone 至多回调一次(原 bug 最多触发 9 次)', async () => {
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const fakeCell = { querySelector: () => null, animate: undefined, closest: () => null };
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = { querySelectorAll: () => [fakeCell], querySelector: () => null };
  try {
    const { playGridEntrance } = await import('../qimen_app/js/ui/pan-anim.js?fresh=once-' + Date.now());
    let count = 0;
    playGridEntrance(() => { count++; });
    await sleep(30);
    assert.equal(count, 1, '8 宫无 animate 时 onDone 也只应被调用一次(由定时器统一兜底), 实际=' + count);
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
  }
});

test('toast: 连续快速显示时取消旧元素上残留的动画, 防旧 fill:forwards 压暗新提示', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  const prevDoc = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const { showToast } = await import('../qimen_app/js/ui/toast.js?fresh=anim-' + Date.now());
    showToast('第一条', 5000);
    const el = dom.window.document.getElementById('qmToast');
    let cancelled = 0;
    el.getAnimations = () => [{ cancel() { cancelled++; } }];
    showToast('第二条', 5000);
    assert.equal(el.textContent, '第二条');
    assert.ok(cancelled >= 1, '第二次 showToast 时主动取消了元素上残留的旧动画');
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    dom.window.close();
  }
});

test('renderMingli: 恶意 gender 字符串被 HTML 转义, 不生成可执行标签', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  globalThis.window = globalThis; // tyme4j-browser.js 顶层写 window.tyme, calendar.js 读 globalThis.tyme
  globalThis.document = dom.window.document; // qimen_mingli 顶层注册 document 点击委托
  try {
    const { mingliChart } = await import('../qimen_app/js/core/mingli-engine.js');
    const { renderMingli } = await import('../qimen_app/js/qimen_mingli.js');
    const data = mingliChart({ year: 2026, month: 5, day: 23, hour: 15, minute: 0, gender: '男', name: '测试', nowYear: 2026 });
    const cleanHtml = renderMingli(data, null);
    assert.ok(cleanHtml.includes('男'), '正常性别原样输出(HTML 字节兼容)');
    data.gender = '<img src=x onerror=alert(1)>';
    const dirtyHtml = renderMingli(data, null);
    assert.ok(!dirtyHtml.includes('<img src=x'), '恶意 gender 未被当标签输出');
    assert.ok(dirtyHtml.includes('&lt;img src=x'), '恶意尖括号已转义为 &lt;');
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    dom.window.close();
  }
});
