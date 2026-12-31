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
