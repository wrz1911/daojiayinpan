/**
 * UI 新红利模块测试: ui/dismiss-stack.js、ui/motion.js、ui/haptics.js 及与真实弹窗的联动
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('dismiss-stack: 后进先出、release 幂等注销、自动清理失效浮层与空栈返回 false', async () => {
  const { pushDismissLayer, closeTopDismissLayer } = await import('../qimen_app/js/ui/dismiss-stack.js');
  const closed = [];
  // 清空确保基线干净
  while (closeTopDismissLayer()) { /* 清空上一轮可能残留的测试项 */ }

  assert.equal(closeTopDismissLayer(), false, '空栈返回 false');
  const pop1 = pushDismissLayer(() => closed.push('底层弹窗'), () => true);
  pushDismissLayer(() => closed.push('顶层局数框'), () => true);
  assert.equal(closeTopDismissLayer(), true);
  assert.deepEqual(closed, ['顶层局数框'], '优先关闭最后打开的顶层浮层');
  assert.equal(closeTopDismissLayer(), true);
  assert.deepEqual(closed, ['顶层局数框', '底层弹窗']);
  assert.equal(closeTopDismissLayer(), false);

  // release 注销与幂等
  const relA = pushDismissLayer(() => closed.push('A'), () => true);
  relA(); relA();
  assert.equal(closeTopDismissLayer(), false, '已 release 的项不会被重复关闭');
  pop1();

  // 失效项(isOpen=false)自动清理跳过
  pushDismissLayer(() => closed.push('隐藏残留项'), () => false);
  pushDismissLayer(() => closed.push('有效弹窗'), () => true);
  assert.equal(closeTopDismissLayer(), true);
  assert.equal(closeTopDismissLayer(), false, '有效项关闭后隐藏的残留项被跳过且不触发其 close');
  assert.ok(!closed.includes('隐藏残留项'));
});

test('motion: 无 startViewTransition 时同步执行; 有原生 API 时走回调且连续触发跳过上一次', async () => {
  const { withViewTransition } = await import('../qimen_app/js/ui/motion.js');
  // Node 默认环境 document 为 undefined -> 直接同步执行
  let ran = false;
  withViewTransition(() => { ran = true; });
  assert.equal(ran, true, '非 DOM 环境同步立即执行');

  // mock window/document 支持 startViewTransition
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  const calls = [];
  let skipped = 0;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  globalThis.document = {
    startViewTransition(cb) {
      calls.push(cb);
      return { skipTransition() { skipped++; }, finished: Promise.resolve() };
    },
  };
  try {
    let v1 = false, v2 = false;
    withViewTransition(() => { v1 = true; });
    assert.equal(v1, false, '回调交由 transition 调度');
    calls[0]();
    assert.equal(v1, true, 'transition 回调执行后更新完成');
    withViewTransition(() => { v2 = true; });
    assert.equal(skipped, 1, '第二次触发时 skipTransition 跳过上一次未完成动画');
    calls[1]();
    assert.equal(v2, true);
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
});

test('motion: UA 纯函数与双端策略 — WebKitGTK/WKWebView 同步降级秒切, Chromium 走原生 View Transition', async () => {
  const { withViewTransition, isChromiumUA, shouldUseNativeViewTransition } = await import('../qimen_app/js/ui/motion.js');
  const UA_WKGTK = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 Tauri';
  const UA_WKWEBVIEW = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  const UA_ANDROID_WV = 'Mozilla/5.0 (Linux; Android 15; Pixel 6 Build/AP3A.240905.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.219 Mobile Safari/537.36';
  const UA_WIN_WEBVIEW2 = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';

  assert.equal(isChromiumUA(UA_WKGTK), false);
  assert.equal(isChromiumUA(UA_WKWEBVIEW), false);
  assert.equal(isChromiumUA(UA_ANDROID_WV), true);
  assert.equal(isChromiumUA(UA_WIN_WEBVIEW2), true);
  assert.equal(isChromiumUA(''), true);
  assert.equal(shouldUseNativeViewTransition(UA_WKGTK, false, true), false);
  assert.equal(shouldUseNativeViewTransition(UA_ANDROID_WV, true, true), false, '减少动态效果时即便 Chromium 也降级');
  assert.equal(shouldUseNativeViewTransition(UA_ANDROID_WV, false, false), false, '无原生 API 时降级');

  // 在 WebKitGTK UA 下即便环境存在 startViewTransition 也不调用, 同步立即执行
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setNav = (v) => Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: v });
  let calledSVT = 0;
  setNav({ userAgent: UA_WKGTK });
  globalThis.window = { navigator: globalThis.navigator, matchMedia: () => ({ matches: false }) };
  globalThis.document = { startViewTransition() { calledSVT++; return { finished: Promise.resolve() }; } };
  try {
    let syncRan = false;
    const ret = withViewTransition(() => { syncRan = true; });
    assert.equal(syncRan, true, 'WebKitGTK 下 updateFn 同步立即执行(切盘零延迟)');
    assert.equal(calledSVT, 0, 'WebKitGTK 下绝不调用 startViewTransition');
    assert.equal(ret, null);

    // Android WebView UA 下走原生 startViewTransition
    setNav({ userAgent: UA_ANDROID_WV });
    globalThis.window = { navigator: globalThis.navigator, matchMedia: () => ({ matches: false }) };
    globalThis.document = {
      startViewTransition(cb) { calledSVT++; cb(); return { finished: Promise.resolve(), skipTransition() {} }; }
    };
    let androidRan = false;
    const vtObj = withViewTransition(() => { androidRan = true; });
    assert.equal(calledSVT, 1);
    assert.equal(androidRan, true);
    assert.ok(vtObj);

    // prefers-reduced-motion 在 Android WebView UA 下也强制同步
    calledSVT = 0;
    globalThis.window = { navigator: { userAgent: UA_ANDROID_WV }, matchMedia: () => ({ matches: true }) };
    let reducedRan = false;
    withViewTransition(() => { reducedRan = true; });
    assert.equal(reducedRan, true);
    assert.equal(calledSVT, 0, 'reduced-motion 下不调用 startViewTransition');
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc); else delete globalThis.navigator;
  }
});

test('真实 bundle: __uiHandleBack 安装后按栈序关闭关于弹窗与历史抽屉, 空栈时不拦截返回', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(180);

  assert.equal(typeof w.__uiHandleBack, 'function', '__uiHandleBack 原生返回桥入口已安装');
  assert.equal(w.__uiHandleBack(), false, '无弹窗时 __uiHandleBack 返回 false(交回系统默认返回)');

  // 打开关于弹窗 -> 再打开金口诀帮助(叠在上面) -> 逐次 Back 应按后进先出顺序关闭
  w.document.getElementById('barAboutBtn').click();
  assert.ok(w.document.getElementById('aboutDlg'));
  // 通过 showHelpDialog 或长按开帮助弹窗叠在上面: 用 import 的 help-dialog? 在页面里触发金口诀长按较久, 直接用另一个弹窗(心盘编辑器叠关于):
  w.__debug.setPanType(3);
  w.__debug.doPan();
  await sleep(60);
  const td4 = Array.from(w.document.querySelectorAll('td#gong4')).find((el) => !el.closest('#yixinghuandouDIV'));
  td4.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(30);
  const ov = w.document.getElementById('xpOverlay');
  assert.equal(ov.style.display, 'flex', '心盘编辑器已叠在关于弹窗之上');

  assert.equal(w.__uiHandleBack(), true, '第一次返回消费成功');
  assert.equal(ov.style.display, 'none', '第一次返回只关掉最上层的心盘编辑器');
  assert.ok(w.document.getElementById('aboutDlg'), '底层关于弹窗仍保留未受影响');

  assert.equal(w.__uiHandleBack(), true, '第二次返回消费成功');
  assert.equal(w.document.getElementById('aboutDlg'), null, '第二次返回才关掉关于弹窗');
  assert.equal(w.__uiHandleBack(), false, '弹窗清空后返回 false 放行退后台');

  // 底部历史抽屉入栈与关闭注销验证
  w.document.getElementById('barHistoryBtn').click();
  await sleep(40);
  assert.equal(w.document.getElementById('bottomSheet').style.display, 'block');
  assert.equal(w.__uiHandleBack(), true, '返回键关闭底部抽屉');
  await sleep(320); // 等原有关闭动画 display:none 完成
  assert.equal(w.document.getElementById('bottomSheet').style.display, 'none');
  assert.equal(w.__uiHandleBack(), false, '抽屉关闭后已注销栈项, 不会二次触发空关闭');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null);

  w.close();
});

test('华丽视觉动效模块安全契约: 非 DOM/不支持 WAAPI 环境下初始化与播放安全不抛错', async () => {
  const { initCompassBg } = await import('../qimen_app/js/ui/compass-bg.js');
  const { playGridEntrance, playZhiFuAura, installRippleFx } = await import('../qimen_app/js/ui/pan-anim.js');
  assert.doesNotThrow(() => initCompassBg());
  let cbCalled = false;
  assert.doesNotThrow(() => playGridEntrance(() => { cbCalled = true; }));
  assert.equal(cbCalled, true, '无 DOM 时入场完成回调立即执行');
  assert.doesNotThrow(() => playZhiFuAura(4));
  assert.doesNotThrow(() => installRippleFx());
  // playTextFadeIn: 纯 opacity 关键帧绝不含 transform(不挪位置), 无 animate / reduced-motion 安全跳过
  {
    const { playTextFadeIn } = await import('../qimen_app/js/ui/motion.js');
    const prevWin = globalThis.window;
    assert.equal(playTextFadeIn(null), false);
    assert.equal(playTextFadeIn({}), false, '无 animate 环境返回 false 不报错');
    let capturedKf = null;
    const fakeEl = { animate(kf, opts) { capturedKf = { kf, opts }; return { finished: Promise.resolve() }; } };
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    try {
      assert.equal(playTextFadeIn(fakeEl, 175), true);
      assert.deepEqual(capturedKf.kf, [{ opacity: 0 }, { opacity: 1 }], '关键帧只含 opacity 绝不含 transform 位移');
      globalThis.window = { matchMedia: () => ({ matches: true }) };
      assert.equal(playTextFadeIn(fakeEl), false, 'prefers-reduced-motion 开启时跳过淡入动画');
    } finally {
      globalThis.window = prevWin;
    }
  }
});

test('compass-bg: reduced-motion 运行时切换零 rAF 空转、恢复动画、后台暂停与幂等注入', async () => {
  // 用带查询串的 ESM specifier 获取独立模块实例, 避开模块内单例 _inited 缓存
  const { initCompassBg } = await import('../qimen_app/js/ui/compass-bg.js?fresh=' + Date.now());
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  const w = dom.window;
  const d = w.document;

  let motionListeners = [];
  const motionMq = {
    matches: false,
    addEventListener(type, fn) { if (type === 'change') motionListeners.push(fn); },
  };
  const darkMq = { matches: false, addEventListener() {} };
  w.matchMedia = (q) => (q.includes('prefers-reduced-motion') ? motionMq : darkMq);

  // mock Canvas 2D context 记录绘制帧数
  let drawFrames = 0;
  const noop = () => {};
  const fakeCtx = new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }) }, {
    get(t, k) {
      if (k === 'clearRect') return () => { drawFrames++; };
      return t[k] || noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  w.HTMLCanvasElement.prototype.getContext = () => fakeCtx;

  // 可控 rAF 队列
  let rafSeq = 1;
  const rafQueue = new Map();
  const prev = {
    doc: globalThis.document, win: globalThis.window,
    raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame,
  };
  globalThis.document = d;
  globalThis.window = w;
  globalThis.requestAnimationFrame = (cb) => { const id = rafSeq++; rafQueue.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = (id) => { rafQueue.delete(id); };
  const flushFrames = (n, stepMs = 100) => {
    for (let i = 0; i < n; i++) {
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      const now = 1000 + i * stepMs;
      for (const [, cb] of entries) cb(now);
    }
  };

  try {
    initCompassBg();
    initCompassBg(); // 幂等
    assert.equal(d.querySelectorAll('#qmCompassBg').length, 1, '重复 init 只注入一张背景 canvas');
    assert.equal(motionListeners.length, 1, '注册了 reduced-motion change 监听');
    flushFrames(3);
    assert.ok(rafQueue.size >= 1, '正常模式下动画循环在 rAF 队列中持续调度');

    // 运行中开启 prefers-reduced-motion
    motionMq.matches = true;
    for (const fn of motionListeners) fn({ matches: true });
    assert.equal(rafQueue.size, 0, '开启减少动态效果后 rAF 队列立即清空停止循环');
    const staticFrames = drawFrames;
    flushFrames(5);
    assert.equal(drawFrames, staticFrames, '静态画面下多帧时钟推进不再重绘(零 rAF 空转耗电)');

    // 切后台 visibilitychange(非 reduce 下)与恢复
    motionMq.matches = false;
    for (const fn of motionListeners) fn({ matches: false });
    assert.ok(rafQueue.size > 0, '关闭减少动态效果后动画恢复调度');
    Object.defineProperty(d, 'hidden', { configurable: true, value: true });
    d.dispatchEvent(new w.Event('visibilitychange'));
    assert.equal(rafQueue.size, 0, '页面进入后台立即取消 rAF 暂停');
    Object.defineProperty(d, 'hidden', { configurable: true, value: false });
    d.dispatchEvent(new w.Event('visibilitychange'));
    assert.ok(rafQueue.size > 0, '回到前台恢复动画循环');
  } finally {
    if (prev.doc === undefined) delete globalThis.document; else globalThis.document = prev.doc;
    if (prev.win === undefined) delete globalThis.window; else globalThis.window = prev.win;
    if (prev.raf === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = prev.raf;
    if (prev.caf === undefined) delete globalThis.cancelAnimationFrame; else globalThis.cancelAnimationFrame = prev.caf;
    dom.window.close();
  }
});

test('真实 bundle: 换时辰/换日期下拉 onchange 在 jsdom(非 Chromium UA) 下同步触发排盘并更新盘面', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = (q) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(200);

  const dateEl = w.document.getElementById('dateTime');
  assert.ok(dateEl, '时盘存在 #dateTime 日期显示格');
  const beforeText = dateEl.textContent;
  const selHour = w.document.getElementById('selHour');
  assert.ok(selHour && typeof selHour.onchange === 'function', '小时下拉已绑定 onchange');
  // 选一个不同的小时值
  const nextIdx = (selHour.selectedIndex + 2) % selHour.options.length;
  selHour.selectedIndex = nextIdx;
  selHour.onchange();
  // jsdom 下 withViewTransition 走同步分支, 无需 sleep 即已更新盘面
  const afterText = w.document.getElementById('dateTime').textContent;
  assert.notEqual(afterText, beforeText, '改变小时下拉后盘面日期时辰文本立即变化');
  assert.ok(w.document.getElementById('panWrap').children.length >= 5, '换时辰后盘面宫格完整渲染');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '换时辰过程零未捕获错误');
  w.close();
});

test('motion: playDialogExit 无 animate 同步移除、WAAPI 完成后移除、重复调用幂等与超时兜底', async () => {
  const { playDialogExit } = await import('../qimen_app/js/ui/motion.js');
  // 1. 无 animate(jsdom 默认) -> 同步移除
  let syncCount = 0;
  const fakeSync = { isConnected: true };
  const r1 = playDialogExit(fakeSync, () => { syncCount++; });
  assert.equal(r1, false);
  assert.equal(syncCount, 1, '无 animate 环境同步立即移除');

  // 2. 有 animate 且非 reduced-motion -> 退场期间未移除, finished 后移除一次且防穿透
  const prevWin = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  try {
    let resolveFin;
    const finished = new Promise((res) => { resolveFin = res; });
    let animCount = 0;
    const child = { animate() { animCount++; return { finished }; } };
    const el = { isConnected: true, style: {}, firstElementChild: child, animate() { animCount++; return { finished }; } };
    let outCount = 0;
    const r2 = playDialogExit(el, () => { outCount++; }, 150);
    assert.equal(r2, true);
    assert.equal(el.style.pointerEvents, 'none', '退场期间禁用指针事件防误触下层');
    assert.equal(outCount, 0, '动画未完成前 DOM 未移除');
    // 重复调用幂等
    playDialogExit(el, () => { outCount += 100; }, 150);
    resolveFin();
    await sleep(10);
    assert.equal(outCount, 1, '退场完成后只移除一次, 重复调用不重复触发');
    assert.ok(animCount >= 2, '遮罩淡出与卡片回缩动画均已播放');

    // 3. finished 永不 resolve 时超时硬兜底保证移除
    const stuck = { isConnected: true, style: {}, firstElementChild: null, animate() { return { finished: new Promise(() => {}) }; } };
    let stuckCount = 0;
    playDialogExit(stuck, () => { stuckCount++; }, 20);
    assert.equal(stuckCount, 0);
    await sleep(130);
    assert.equal(stuckCount, 1, 'Promise 挂起时 setTimeout 硬兜底移除防隐形遮罩残留');
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
  }
});

test('motion: computeSourceTransform 纯函数几何与 playDialogEnter/Exit 来源展开收回动画', async () => {
  const { computeSourceTransform, playDialogEnter, playDialogExit } = await import('../qimen_app/js/ui/motion.js');
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = { documentElement: { clientHeight: 880 } };
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  try {
    const card = { left: 10, top: 200, width: 380, height: 500 }; // 中心 (200, 450)
    const origin = { left: 10, top: 100, width: 90, height: 90, bottom: 190 }; // 中心 (55, 145)
    const t = computeSourceTransform(card, origin);
    assert.equal(t.dx, -145, 'dx = 来源中心X - 卡片中心X = 55 - 200');
    assert.equal(t.dy, -305, 'dy = 来源中心Y - 卡片中心Y = 145 - 450');
    assert.equal(t.s, 0.2, '等比缩放下限保护为 0.2 不拉伸');

    assert.equal(computeSourceTransform(card, { ...origin, width: 0 }), null, '宽度为 0 返回 null');
    assert.equal(computeSourceTransform(card, { ...origin, top: 1200, bottom: 1290 }), null, '来源滚出屏幕底部返回 null');
    assert.equal(computeSourceTransform(card, { ...origin, top: -200, bottom: -110 }), null, '来源滚出屏幕顶部返回 null');

    // mock 卡片 WAAPI 与 CSS 动画取消
    let cancelled = 0, lastFrames = null;
    const fakeCard = {
      animate(frames) { lastFrames = frames; return { finished: new Promise(() => {}) }; },
      getBoundingClientRect: () => card,
      getAnimations: () => [{ animationName: 'ui-pop-fade', cancel() { cancelled++; } }, { animationName: 'other', cancel() { throw new Error('不应取消其他动画'); } }],
    };
    const overlay = { isConnected: true, style: {}, firstElementChild: fakeCard, animate: () => ({ finished: new Promise(() => {}) }) };
    assert.equal(playDialogEnter(overlay, origin), true, '有来源宫格时播放生长展开动画');
    assert.equal(cancelled, 1, '取消默认 CSS ui-pop-fade 防双动画重叠');
    assert.ok(lastFrames[0].transform.includes('translate(-145px, -305px) scale(0.2)'), '起始帧从来源宫格偏移位置缩放');

    // 退出时向来源宫缩回(传空 removeFn 无动作, 仅验证动画帧)
    playDialogExit(overlay, () => {}, 10, origin);
    assert.ok(lastFrames[1].transform.includes('translate(-145px, -305px) scale(0.2)'), '退场末帧缩回来源宫格位置');
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
  }
});

test('motion: playSoftFadeIn 无 animate 与 reduced-motion 安全跳过, 正常环境播放入场且不碰 display', async () => {
  const { playSoftFadeIn } = await import('../qimen_app/js/ui/motion.js');
  const prevWin = globalThis.window;
  try {
    assert.equal(playSoftFadeIn(null), false);
    assert.equal(playSoftFadeIn({ style: {} }), false, '无 animate 环境返回 false 不抛错');

    globalThis.window = { matchMedia: () => ({ matches: true }) };
    let called = 0;
    assert.equal(playSoftFadeIn({ animate() { called++; }, style: {} }), false, 'reduced-motion 下不播放');
    assert.equal(called, 0);

    globalThis.window = { matchMedia: () => ({ matches: false }) };
    let frames = null;
    const fakeEl = { style: { display: 'block' }, animate(f) { frames = f; return {}; } };
    assert.equal(playSoftFadeIn(fakeEl), true);
    assert.equal(fakeEl.style.display, 'block', '不修改元素 display 状态');
    assert.equal(frames[0].opacity, 0);
    assert.equal(frames[1].transform, 'translateY(0)');
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
  }
});

test('motion + pan-anim: 原生 View Transition 运行期间状态标志正确且跳过重复宫格入场, 超时兜底复位', async () => {
  const { withViewTransition, isNativeViewTransitionRunning } = await import('../qimen_app/js/ui/motion.js');
  const { playGridEntrance } = await import('../qimen_app/js/ui/pan-anim.js');
  const prevWin = globalThis.window, prevDoc = globalThis.document;
  let finishedResolvers = [];
  globalThis.window = { matchMedia: () => ({ matches: false }), navigator: { userAgent: 'Mozilla/5.0 Chrome/124.0.0.0 Safari/537.36' } };
  globalThis.document = {
    startViewTransition(cb) {
      cb();
      const finished = new Promise((res) => { finishedResolvers.push(res); });
      return { finished, skipTransition() {} };
    },
  };
  try {
    assert.equal(isNativeViewTransitionRunning(), false);
    withViewTransition(() => {});
    assert.equal(isNativeViewTransitionRunning(), true, '原生 VT 创建后立即标记运行中');

    // 运行期间 playGridEntrance 跳过 .pan-cell.animate 但同步执行 onDone
    let animatedCount = 0, doneCount = 0;
    const fakeGong = { closest: () => null, querySelector: () => ({ animate: () => { animatedCount++; } }), animate: () => {} };
    globalThis.document.querySelectorAll = () => [fakeGong];
    playGridEntrance(() => { doneCount++; });
    assert.equal(animatedCount, 0, '原生快照 VT 运行时不再叠加 WAAPI 宫格入场动画');
    assert.equal(doneCount, 1, '跳过入场时 onDone(阴干对齐保险)立即同步执行');

    // finished resolve 后标志复位并恢复入场动画
    finishedResolvers.forEach(r => r());
    await sleep(5);
    assert.equal(isNativeViewTransitionRunning(), false, 'transition finished 后运行标志复位');
    let frameAuraCount = 0, inlineStyleWrites = 0;
    const fakeStyle = {};
    Object.defineProperty(fakeStyle, 'boxShadow', { set() { inlineStyleWrites++; } });
    globalThis.document.querySelector = (sel) => (sel.includes('table#pan') ? { animate(kf) { if (kf[0] && kf[0].boxShadow) frameAuraCount++; return {}; }, style: fakeStyle } : null);
    playGridEntrance(() => { doneCount++; });
    assert.ok(animatedCount > 0, '非 VT 状态下正常播放宫格入场');
    assert.equal(doneCount, 1, '正常入场播放时不提前触发 onDone');
    assert.equal(frameAuraCount, 1, '非快照路径排盘时九宫铜框播放一次青玉内灵光消散动画');
    assert.equal(inlineStyleWrites, 0, '纯 WAAPI 动画不写入元素内联 style.boxShadow');

    // 超时兜底: finished 永不 resolve 时 600ms 后标志也复位
    withViewTransition(() => {});
    assert.equal(isNativeViewTransitionRunning(), true);
    await sleep(680);
    assert.equal(isNativeViewTransitionRunning(), false, 'finished 挂起时 600ms 超时兜底自动清理标志');
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
});

test('haptics: isHapticTriggerTarget 与 installHapticFeedback 仅在真实可信指针按下主按钮时触发 10ms 震动', async () => {
  const { isHapticTriggerTarget, installHapticFeedback } = await import('../qimen_app/js/ui/haptics.js');
  const dom = new JSDOM('<div id="topBar"><label><input type="radio">时盘</label></div><div class="btn" id="b1">移星换斗</div><div id="yixinghuandouDIV"><div class="btn" id="subBtn">副盘按钮</div></div><select id="sel"></select><div id="plain">普通文字</div>', { url: 'http://localhost/' });
  const doc = dom.window.document;
  assert.equal(isHapticTriggerTarget(doc.querySelector('#topBar label').firstChild.nodeType === 3 ? doc.querySelector('#topBar label') : doc.querySelector('#topBar label')), true);
  assert.equal(isHapticTriggerTarget(doc.getElementById('b1')), true);
  assert.equal(isHapticTriggerTarget(doc.getElementById('subBtn')), false, '移星换斗副盘按钮不重复震动');
  assert.equal(isHapticTriggerTarget(doc.getElementById('sel')), false, '系统下拉框不触发避免双震');
  assert.equal(isHapticTriggerTarget(doc.getElementById('plain')), false);
  assert.equal(isHapticTriggerTarget(null), false);

  // 模拟 document 委托与 navigator.vibrate
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const listeners = [];
  const fakeTarget = { nodeType: 1, closest: (sel) => (sel.includes('.btn') ? { tag: 'DIV' } : null) };
  const fakeNonBtn = { nodeType: 1, closest: () => null };
  let reduced = false;
  const vibes = [];
  globalThis.window = { matchMedia: () => ({ matches: reduced }) };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: (ms) => { vibes.push(ms); return true; } } });
  globalThis.document = { addEventListener: (type, fn) => { if (type === 'pointerdown') listeners.push(fn); } };
  try {
    installHapticFeedback();
    installHapticFeedback(); // 幂等
    assert.equal(listeners.length, 1, '多次初始化只注册一个 pointerdown 监听');
    const handler = listeners[0];

    handler({ isTrusted: false, target: fakeTarget });
    assert.equal(vibes.length, 0, '程序化/脚本事件(isTrusted=false)绝不触发震动');
    handler({ isTrusted: true, target: fakeNonBtn });
    assert.equal(vibes.length, 0, '非按钮区域真实点击不震动');
    handler({ isTrusted: true, target: fakeTarget });
    assert.deepEqual(vibes, [10], '真实用户按下主按钮触发一次 10ms 震动');

    reduced = true; // 开启减少动态效果
    handler({ isTrusted: true, target: fakeTarget });
    assert.equal(vibes.length, 1, 'prefers-reduced-motion 下不触发震动');
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc); else delete globalThis.navigator;
  }
});
