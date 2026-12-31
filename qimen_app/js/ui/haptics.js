/**
 * 轻触震动反馈 —— 原生 Vibration API 极轻触感(UI 新红利)
 * 仅在具备振动能力且系统未开启「减少动态效果」时触发 10ms 微震;
 * 桌面浏览器(无 vibrate 实现)或非 Android 环境自动无动作, 零报错。
 */
export function lightTap() {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(10);
  } catch { /* 个别内核要求用户手势或拒绝震动, 静默忽略不影响交互 */ }
}

/**
 * 判断元素是否属于触发轻触震动的主交互控件(纯函数便于单测):
 *  - 覆盖: 顶栏盘型切换 label、三排功能按钮(.btn, 但排除移星换斗/选局副盘内按钮)、底部栏三个操作按钮、关于关闭钮;
 *  - 不覆盖: <select>/<input>(系统原生下拉自身有震动反馈, 避免叠加双震)、外圈 waipan(outer-ring.js 已单独调 lightTap)、宫格三宫标记(xianhou-mark.js 已调)。
 */
export function isHapticTriggerTarget(el) {
  if (!el || typeof el.closest !== 'function') return false;
  if (el.closest('#yixinghuandouDIV, #xiangjuDIV')) return false;
  if (el.closest('select, input, textarea')) return false;
  return !!el.closest('#topBar label, .btn, #barHistoryBtn, #barSaveBtn, #barAboutBtn, #aboutCloseBtn');
}

let _hapticFeedbackBound = false;

/**
 * 按住连发步进纯状态机(不依赖 DOM, 便于单测):
 * 按下 start() 后前 initialDelay 毫秒内不触发任何步进(短按交由原生 click 处理一次);
 * 超过 initialDelay 仍未松手则进入连发态: 立即步进一次, 之后按 interval 周期步进直至 stop()。
 * stop() 返回本次按压是否已进入过连发态(wasRepeating), 供调用方决定是否吞掉松手合成 click。
 */
export function createHoldRepeater(opts) {
  const o = opts || {};
  const initialDelay = typeof o.initialDelay === 'number' ? o.initialDelay : 450;
  const interval = typeof o.interval === 'number' ? o.interval : 260;
  let timer = null;
  let repeating = false;
  function clearTimer() {
    if (timer !== null) { clearTimeout(timer); timer = null; }
  }
  function scheduleNext() {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      if (!repeating) return;
      if (typeof o.onRepeat === 'function') o.onRepeat();
      // 回调内若触发 stop()(例如切后台), 不继续排下一轮
      if (repeating) scheduleNext();
    }, interval);
    if (timer && typeof timer.unref === 'function') timer.unref();
  }
  return {
    start() {
      clearTimer();
      repeating = false;
      timer = setTimeout(() => {
        timer = null;
        repeating = true;
        if (typeof o.onRepeat === 'function') o.onRepeat();
        if (repeating) scheduleNext();
      }, initialDelay);
      if (timer && typeof timer.unref === 'function') timer.unref();
    },
    stop() {
      const was = repeating;
      repeating = false;
      clearTimer();
      return was;
    },
    isRepeating() { return repeating; }
  };
}

/**
 * 「上局 / 下局」分段按钮的原生按住连续步进处理器(由 installHapticFeedback 唯一的 pointerdown 委托调用, 不额外占 document pointerdown 监听):
 *  - 短按(450ms 内松开): 完全交给原 #preBtn/#nextBtn onclick, 行为零变化;
 *  - 长按进入连发后: 自动同步到每次重绘后的最新按钮节点保持高亮, 通过 click() 复用原有 panChange + ViewTransition 逻辑并轻震;
 *  - 松手时若处于连发态, 只精准吞掉落在该按钮上的合成 click(防松手多跳一局), 绝不吞点其他按钮的点击;
 *  - pointercancel / 窗口 blur / 切后台立即停表, 长按屏蔽 contextmenu 防系统菜单打断。
 */
function createStepHoldHandler() {
  let activeBtn = null;
  let activePointerId = null;
  let swallowCleanup = null;

  const repeater = createHoldRepeater({
    initialDelay: 450,
    interval: 260,
    onRepeat: () => {
      if (!activeBtn) return;
      activeBtn.classList.add('qp-repeating');
      lightTap();
      try { activeBtn.click(); } catch { /* 单次步进异常不打断节奏 */ }
      // click() 内 doPan 会重绘替换按钮节点, 重绘完成后把高亮同步到当前最新 DOM 节点上直到松手
      const after = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
        ? document.getElementById(activeBtn.id) : null;
      if (after) after.classList.add('qp-repeating');
    }
  });

  function clearSwallow() {
    if (swallowCleanup) { const fn = swallowCleanup; swallowCleanup = null; fn(); }
  }

  function armSwallowClick(btn) {
    clearSwallow();
    let timer = null;
    // 按唯一 id(preBtn/nextBtn)匹配而非旧 DOM 引用: 连发过程中 doPan 重绘已替换按钮节点, 松手合成 click 落在重绘后的新节点上
    const btnId = btn && btn.id ? btn.id : '';
    const sel = btnId === 'preBtn' || btnId === 'nextBtn' ? ('#' + btnId) : null;
    const onClick = (e) => {
      if (!sel) return;
      const hit = (e.target === btn) || (e.target && typeof e.target.closest === 'function' && e.target.closest(sel));
      if (hit) {
        e.preventDefault();
        e.stopImmediatePropagation();
        cleanup();
      }
    };
    function cleanup() {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('click', onClick, true);
      }
      if (swallowCleanup === cleanup) swallowCleanup = null;
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('click', onClick, true);
    }
    timer = setTimeout(cleanup, 350);
    if (timer && typeof timer.unref === 'function') timer.unref();
    swallowCleanup = cleanup;
  }

  function stopPress(pointerId) {
    if (activeBtn === null) return;
    if (pointerId !== undefined && pointerId !== null && activePointerId !== null && pointerId !== activePointerId) return;
    const btn = activeBtn;
    activeBtn = null;
    activePointerId = null;
    const wasRepeating = repeater.stop();
    btn.classList.remove('qp-repeating');
    const cur = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
      ? document.getElementById(btn.id) : null;
    if (cur && cur !== btn) cur.classList.remove('qp-repeating');
    if (wasRepeating) armSwallowClick(btn);
  }

  const safeAdd = (target, type, fn, opts) => {
    if (target && typeof target.addEventListener === 'function') target.addEventListener(type, fn, opts);
  };
  safeAdd(typeof window !== 'undefined' ? window : null, 'pointerup', (e) => stopPress(e && e.pointerId), { capture: true, passive: true });
  safeAdd(typeof window !== 'undefined' ? window : null, 'pointercancel', (e) => stopPress(e && e.pointerId), { capture: true, passive: true });
  safeAdd(typeof window !== 'undefined' ? window : null, 'blur', () => stopPress(), { passive: true });
  safeAdd(typeof document !== 'undefined' ? document : null, 'contextmenu', (e) => {
    const el = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('#preBtn, #nextBtn') : null;
    if (el) e.preventDefault();
  }, { passive: false });
  safeAdd(typeof document !== 'undefined' ? document : null, 'visibilitychange', () => { if (document.hidden) stopPress(); }, { passive: true });

  return function onStepPointerDown(e) {
    if (!e || !e.target || typeof e.target.closest !== 'function') return;
    if (activeBtn) stopPress(activePointerId);
    const el = e.target.closest('#preBtn, #nextBtn');
    if (!el) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activeBtn = el;
    activePointerId = e.pointerId !== undefined && e.pointerId !== null ? e.pointerId : null;
    repeater.start();
  };
}

/**
 * 安装主交互轻触震动委托(幂等):
 * 使用捕获阶段 pointerdown(手指/鼠标按下瞬间震动, 手感比 click 更跟手), 并严格要求 e.isTrusted === true ——
 * 只响应浏览器输入管线派发的真实用户操作, 测试脚本/程序调用 el.click() 或 dispatchEvent 一律不震动。
 * 同一 pointerdown 监听顺带驱动「上局/下局」按住连发步进处理器, 不额外增加 document pointerdown 监听。
 */
export function installHapticFeedback() {
  if (_hapticFeedbackBound || typeof document === 'undefined' || !document.addEventListener) return;
  _hapticFeedbackBound = true;
  const stepHold = createStepHoldHandler();
  document.addEventListener('pointerdown', (e) => {
    try { stepHold(e); } catch { /* 连发处理异常不影响震动与业务 */ }
    if (!e || e.isTrusted !== true) return;
    let target = e.target || null;
    if (target && target.nodeType !== 1 && target.parentElement) target = target.parentElement;
    if (isHapticTriggerTarget(target)) lightTap();
  }, { capture: true, passive: true });
}
