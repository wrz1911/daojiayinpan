/**
 * 金口诀面板事件委托与局部刷新集成测试(第 20 轮)
 * 守护从主文件迁入 ui/jinkou-panel.js 的交互细节:
 *  - 点外圈宫格只局部更新中宫与 #jkInfo, 不整盘重建(输入区节点引用不变)
 *  - 报数输入只重绘 #jkAdvNum 内部并保留数值、自动恢复焦点到输入框
 *  - radio/下拉 change 经 data-jk-set 委托触发重排
 *  - 切往不支持金口诀的盘型时面板原地移除、开关态清零
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('金口诀面板: 点宫/报数局部刷新保持节点引用, radio 委托重排与切盘清理', async () => {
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
  w.__debug.setPanType(1);
  const set = (id, v) => { w.document.getElementById(id).value = String(v); };
  set('selYear', 2026); set('selMonth', 5); set('selDay', 23); set('selHour', 15); set('selMin', 0);
  w.__debug.doPan();
  await sleep(100);

  // 真实点击金口诀按钮打开
  w.document.getElementById('btnJinKou').click();
  await sleep(150);
  const jkDiv = w.document.getElementById('jinkoujueDIV');
  assert.ok(jkDiv && jkDiv.style.display === 'block');
  assert.equal(w.document.getElementById('btnJinKou').classList.contains('on'), true);
  assert.ok(!('buildDiBaShenMap' in w) && !('buildRenBaShenMap' in w), 'buildDi/RenBaShenMap 不再挂全局');

  // 1. 点外圈宫格: 中宫和 #jkInfo 内容更新, 输入区 select 节点保持同一引用
  const selBefore = w.document.getElementById('jkDifen');
  const centerBefore = w.document.getElementById('jkCenter').innerHTML;
  const anims = [];
  const prevAnimate = w.HTMLElement.prototype.animate;
  w.HTMLElement.prototype.animate = function (kf, opts) { anims.push({ id: this.id || this.getAttribute('data-jk') || this.tagName, kf }); return { finished: Promise.resolve(), cancel() {}, play() {} }; };
  const targetCell = jkDiv.querySelector('[data-jk="9"]');
  targetCell.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  w.HTMLElement.prototype.animate = prevAnimate;
  assert.ok(anims.some(a => a.id === 'jkCenter'), '点宫后中宫内容播放柔和过渡动画');
  assert.ok(anims.some(a => a.id === 'jkInfo'), '点宫后下方断语区播放柔和过渡动画');
  assert.ok(anims.some(a => a.id === '9' && a.kf[0] && a.kf[0].boxShadow), '新选中宫格播放青玉内环点亮微光动画');
  await sleep(30);
  const selAfter = w.document.getElementById('jkDifen');
  assert.equal(selBefore, selAfter, '点宫局部刷新未重建 #jkDifen 下拉节点');
  assert.equal(selAfter.value, '9', '点击的地分已同步到下拉框');
  assert.ok(jkDiv.querySelector('[data-jk="9"]').classList.contains('jk-sel'), '点击宫格加上 jk-sel 高亮类');
  assert.equal(w.document.querySelectorAll('#jinkoujueDIV .jk-sel').length, 1, '仅一个宫格高亮');
  assert.notEqual(w.document.getElementById('jkCenter').innerHTML, centerBefore, '中宫内容已随新地分更新');

  // 2. 报数输入: 只更新 #jkAdvNum 内部, 输入框不丢
  const cb = jkDiv.querySelector('input[type="checkbox"][data-jk-set]');
  cb.checked = true;
  cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  await sleep(40);
  // 切报数模式会调 toggle(true) 重排面板, 重新取最新 #jkNumInp
  const advBoxBefore = w.document.getElementById('jkAdvNum');
  const numInp = w.document.getElementById('jkNumInp');
  numInp.value = '15';
  numInp.dispatchEvent(new w.Event('input', { bubbles: true }));
  await sleep(20);
  const numInpAfter = w.document.getElementById('jkNumInp');
  assert.equal(w.document.getElementById('jkAdvNum'), advBoxBefore, '输入报数只刷新 #jkAdvNum 内部而不动外层容器');
  assert.equal(numInpAfter, numInp, '报数输入绝不销毁重建输入框节点(根治真机连续打字吞首字符 bug)');
  assert.equal(numInpAfter.value, '15', '输入框保留已输入报数 15');
  assert.equal(w.document.activeElement, numInpAfter, '输入框持续持有焦点不丢失');
  assert.ok(w.document.getElementById('jkAdvNum').innerHTML.includes('人元法'), '报数 15 起出人元法结果');

  // 防双层同名 ID 嵌套回归: 初始/报数后/点选宫后 #jkAdvNum 恒为单层且 DOM 全局唯一
  assert.equal(w.document.querySelectorAll('[id="jkAdvNum"]').length, 1, '报数后全文档仅一个 id=jkAdvNum(无嵌套同名节点)');
  assert.equal(w.document.getElementById('jkAdvNum').querySelector('[id="jkAdvNum"]'), null, '#jkAdvNum 内部不再嵌套同名子节点');
  w.document.querySelector('#jinkoujueDIV [data-jk="7"]').click();
  await sleep(30);
  assert.equal(w.document.querySelectorAll('[id="jkAdvNum"]').length, 1, '点选宫位局部刷新后 id=jkAdvNum 依然全局唯一');

  // 3. 切到不支持金口诀的盘型(穿壬=5): 面板节点原地移除且不留 window._jkShow
  w.__debug.setPanType(5);
  assert.equal(w.document.getElementById('jinkoujueDIV'), null, '切穿壬盘后金口诀面板已原地移除');
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全流程零内部错误日志');

  w.close();
});

test('jinkou-panel 结构守护: toggleJinKouJue 拆分后函数体不超过 45 行(不回流超长函数)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'qimen_app/js/ui/jinkou-panel.js'), 'utf8');
  const m = /function toggleJinKouJue\(noScroll\) \{[\s\S]*?\n\}/.exec(src);
  assert.ok(m, '找到 toggleJinKouJue 定义');
  assert.ok(m[0].split('\n').length <= 45, `toggleJinKouJue 函数体 ${m[0].split('\n').length} 行应 <= 45`);
});

test('报数输入聚焦防软键盘遮挡: 下沿超可视高度才上滚, 未遮挡不滚, reduced 用 auto 且用户触控取消', async (t) => {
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
  w.HTMLElement.prototype.scrollIntoView = function () {};
  const scrolls = [];
  w.scrollBy = (opts) => { scrolls.push(opts); };
  w.scrollTo = () => {};
  w.eval(bundle);
  await sleep(180);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);
  w.__debug.toggleJinKouJue(true);
  await sleep(50);

  const box = w.document.getElementById('jkAdvNum');
  const inp = w.document.getElementById('jkNumInp');
  const dispatchFocusIn = () => inp.dispatchEvent(new w.FocusEvent('focusin', { bubbles: true }));

  // 1. 模拟软键盘弹出可视高 600px, 输入框在 top=700..bottom=790(被遮挡) → 应上滚到目标位 (targetTop = round(600*0.36)=216, delta=700-216=484)
  const origIH = Object.getOwnPropertyDescriptor(w, 'innerHeight');
  Object.defineProperty(w, 'innerHeight', { configurable: true, value: 600 });
  let rect = { top: 700, bottom: 790, height: 90 };
  box.getBoundingClientRect = () => rect;
  dispatchFocusIn();
  await sleep(420);
  assert.equal(scrolls.length, 1, '遮挡时执行一次自动上滚');
  assert.equal(scrolls[0].top, 484, '上滚偏移精确为 r.top - targetTop(484)');
  assert.equal(scrolls[0].behavior, 'smooth', '普通模式平滑滚动');

  // 2. 模拟未遮挡(rect.bottom=400 < viewH-12) → 不应再滚
  scrolls.length = 0;
  rect = { top: 310, bottom: 400, height: 90 };
  dispatchFocusIn();
  await sleep(420);
  assert.equal(scrolls.length, 0, '输入框与结果已完全可见时不乱滚动');

  // 3. reduced-motion 下遮挡时用 auto 不平滑滚动
  reduce = true;
  rect = { top: 700, bottom: 790, height: 90 };
  dispatchFocusIn();
  await sleep(420);
  assert.equal(scrolls.length, 1, 'reduced 下遮挡依然上滚保证可见');
  assert.equal(scrolls[0].behavior, 'auto', 'reduced 下立即定位不平滑滚动');

  // 4. 延迟 320ms 窗口内用户手指碰屏(pointerdown) → 取消本次自动滚动
  reduce = false;
  scrolls.length = 0;
  dispatchFocusIn();
  await sleep(60);
  w.document.dispatchEvent(new w.Event('pointerdown', { bubbles: true }));
  await sleep(380);
  assert.equal(scrolls.length, 0, '延迟窗口内用户主动触控后取消自动上滚');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});

test('原生 --ime-height 通道: WebView innerHeight 不缩小时按真实键盘顶缘计算防遮挡并响应 qm-ime-change', async (t) => {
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
  const scrolls = [];
  w.scrollBy = (opts) => { scrolls.push(opts); };
  w.scrollTo = () => {};
  w.eval(bundle);
  await sleep(180);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);
  w.__debug.toggleJinKouJue(true);
  await sleep(50);

  // 模拟全面屏 Insets 透传: innerHeight 仍为 915, 但原生注入软键盘高 395px → 真实可视下沿为 915-395=520
  Object.defineProperty(w, 'innerHeight', { configurable: true, value: 915 });
  w.document.documentElement.style.setProperty('--ime-height', '395px');
  const box = w.document.getElementById('jkAdvNum');
  const inp = w.document.getElementById('jkNumInp');
  box.getBoundingClientRect = () => ({ top: 758, bottom: 797, height: 39 }); // 虽小于 915 但大于键盘顶 520, 被键盘挡住

  // 1. qm-ime-change 事件在输入框未聚焦时不滚
  w.dispatchEvent(new w.Event('qm-ime-change'));
  await sleep(120);
  assert.equal(scrolls.length, 0, '输入框未聚焦时键盘高度变化不触发滚动');

  // 2. 输入框聚焦(程序化 focus 使 activeElement 为输入框)后派发 qm-ime-change: 60ms 合并后自动上滚到键盘上方 36% 处
  inp.focus();
  scrolls.length = 0;
  w.dispatchEvent(new w.Event('qm-ime-change'));
  await sleep(150);
  // targetTop = max(56, round(520*0.36)) = max(56, 187) = 187; deltaY = 758 - 187 = 571
  assert.equal(scrolls.length, 1, '聚焦报数框且被键盘遮挡时 qm-ime-change 触发自动上滚');
  assert.equal(scrolls[0].top, 571, `滚动偏移精确为 758-187=571(实际 ${scrolls[0].top})`);
  assert.equal(w.document.documentElement.style.paddingBottom, '419px', '键盘弹出时临时补 395+24=419px 底部滚动余量');

  // 失焦后临时底部 padding 自动恢复
  inp.blur();
  inp.dispatchEvent(new w.FocusEvent('focusout', { bubbles: true }));
  await sleep(260);
  assert.equal(w.document.documentElement.style.paddingBottom, '', '失焦后临时底部 padding 已还原');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});

