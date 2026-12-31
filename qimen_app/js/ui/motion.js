/**
 * 现代视图过渡工具 —— 原生 View Transition API 封装(UI 新红利, 无 polyfill 无依赖)
 * 仅在真实用户交互事件(radio 切盘、上局/下局)中调用:
 *  - 支持 startViewTransition 且用户未开启「减少动态效果」时走原生 60fps 快照淡入淡出;
 *  - 否则(含 jsdom 测试环境/旧内核/减少动态效果偏好)直接同步执行 updateFn, 行为与原来一致。
 */
let _activeVT = null;

export function prefersReducedMotion() {
  return !!(typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function withViewTransition(updateFn) {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function' || prefersReducedMotion()) {
    updateFn();
    return null;
  }
  if (_activeVT && typeof _activeVT.skipTransition === 'function') {
    try { _activeVT.skipTransition(); } catch { /* 已完成则忽略 */ }
  }
  const vt = document.startViewTransition(() => { updateFn(); });
  _activeVT = vt;
  if (vt && vt.finished && typeof vt.finished.finally === 'function') {
    vt.finished.finally(() => { if (_activeVT === vt) _activeVT = null; }).catch(() => {});
  }
  return vt;
}
