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
 * 安装主交互轻触震动委托(幂等):
 * 使用捕获阶段 pointerdown(手指/鼠标按下瞬间震动, 手感比 click 更跟手), 并严格要求 e.isTrusted === true ——
 * 只响应浏览器输入管线派发的真实用户操作, 测试脚本/程序调用 el.click() 或 dispatchEvent 一律不震动。
 */
export function installHapticFeedback() {
  if (_hapticFeedbackBound || typeof document === 'undefined' || !document.addEventListener) return;
  _hapticFeedbackBound = true;
  document.addEventListener('pointerdown', (e) => {
    if (!e || e.isTrusted !== true) return;
    let target = e.target || null;
    if (target && target.nodeType !== 1 && target.parentElement) target = target.parentElement;
    if (isHapticTriggerTarget(target)) lightTap();
  }, { capture: true, passive: true });
}
