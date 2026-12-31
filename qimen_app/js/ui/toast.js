/**
 * 轻提示 Toast —— 非模态、穿透点击、可自动播报的原生轻反馈(纯原生 ESM 零依赖)
 * 特性:
 *  - role="status" + aria-live="polite": 屏幕阅读器自动朗读提示, 符合现代无障碍规范;
 *  - pointer-events:none: 提示显示期间绝不拦截或遮挡用户任何点击;
 *  - 单例复用 + 序号令牌防竞态: 连续快速触发时旧的延时隐藏绝不会误关新提示;
 *  - 位置用 CSS 变量 --bottombar-h 自动贴合底栏上方(兼容 Android 全屏安全区, 桌面默认 44px);
 *  - prefers-reduced-motion 与无 WAAPI 环境(jsdom)直接同步显隐, 不播放动画。
 */

let _el = null;
let _hideTimer = null;
let _seq = 0;

function prefersReduced() {
  return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function ensureEl() {
  if (_el && _el.isConnected) return _el;
  const el = document.createElement('div');
  el.id = 'qmToast';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.style.cssText = 'position:fixed;left:0;right:0;margin-inline:auto;width:max-content;max-width:88vw;box-sizing:border-box;' +
    'bottom:calc(var(--bottombar-h, 44px) + 14px);z-index:10050;pointer-events:none;display:none;' +
    'align-items:center;justify-content:center;padding:9px 18px;border-radius:999px;' +
    'white-space:pre-line;line-height:1.45;' +
    'background:rgba(15, 56, 52, 0.93);color:#ffffff;font-size:13.5px;font-weight:500;letter-spacing:0.3px;' +
    'box-shadow:0 6px 24px rgba(10, 80, 74, 0.28), 0 0 0 1px rgba(222, 173, 104, 0.45);text-align:center;';
  document.body.appendChild(el);
  _el = el;
  return el;
}

/**
 * 显示一条轻提示(纯文本赋值 textContent, 不拼 innerHTML 防注入)。
 * @param {string} message 提示文字
 * @param {number} [duration=1900] 停留毫秒数
 */
export function showToast(message, duration = 1900) {
  if (typeof document === 'undefined' || !document.body) return;
  const el = ensureEl();
  if (typeof el.getAnimations === 'function') {
    for (const a of el.getAnimations()) { try { a.cancel(); } catch { /* 忽略取消异常 */ } }
  }
  if (_hideTimer) { clearTimeout(_hideTimer); _hideTimer = null; }
  const mySeq = ++_seq;

  const setTimer = (fn, delay) => {
    const t = setTimeout(fn, delay);
    if (t && typeof t.unref === 'function') t.unref();
    return t;
  };

  el.textContent = String(message == null ? '' : message);
  el.style.display = 'flex';
  const hide = () => {
    if (mySeq !== _seq) return; // 已有更新的 Toast 接管, 旧定时器不得误关新提示
    if (_hideTimer) { clearTimeout(_hideTimer); _hideTimer = null; }
    el.style.display = 'none';
  };

  const ms = Math.max(0, Number(duration) || 0);
  const dur = Math.min(360, Math.max(120, ms)); // 退场动画时长自适应不超过停留时间

  if (typeof el.animate === 'function' && !prefersReduced()) {
    try {
      el.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: Math.min(220, dur), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      // 退场动画在停留结束时开始播放, 播完或兜底 timer 触发隐藏
        _hideTimer = setTimer(() => {
        if (mySeq !== _seq) return;
        _hideTimer = null;
        try {
          const anim = el.animate(
            [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(6px)' }],
            { duration: 180, easing: 'ease-in', fill: 'forwards' }
          );
          if (anim && anim.finished && typeof anim.finished.then === 'function') anim.finished.then(hide, hide);
        } catch { /* 退场动画失败不影响隐藏 */ }
        _hideTimer = setTimer(hide, 240);
      }, ms);
      return;
    } catch { /* WAAPI 异常走下方同步计时隐藏 */ }
  }
  _hideTimer = setTimer(hide, ms);
}
