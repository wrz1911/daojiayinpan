/**
 * 温和延迟自动滚动 —— UI 层纯工具 ESM 模块
 * 解决原 6 处 setTimeout + scrollTo/scrollIntoView 的两个移动端原生手感痛点:
 *  1. 延迟窗口内用户已主动滑屏/点别处/按键切盘, 旧定时器到期仍会强行把页面拽回目标位置;
 *  2. 硬编码 behavior:'smooth' 在 prefers-reduced-motion(系统减弱动态效果)下仍播放滚动位移动画。
 * 策略: 延迟期间监听 pointerdown/touchstart/wheel/keydown, 任一用户主动输入立即取消;
 *       支持 groupKey 同组互斥(只滚最后一次); 监听在到期或取消时同步清理, 零泄漏零残留。
 */
import { prefersReducedMotion } from './motion.js';

/** 供 scrollIntoView / scrollTo 使用的行为值: 减弱动态模式下返回 'auto'(立即定位不平滑滚动) */
export function scrollBehavior() {
  return prefersReducedMotion() ? 'auto' : 'smooth';
}

const _groups = new Map(); // groupKey -> cancel 函数(同组新调度自动取消上一次未执行的滚动)

/**
 * 安排一次「可被用户主动输入即时取消」的延迟自动滚动
 * @param {Function} scrollFn 到期执行的滚动函数(内部建议用 scrollBehavior())
 * @param {number} delay 延迟毫秒数(保持原有节奏, 默认 60ms)
 * @param {string} [groupKey] 可选互斥组名(同组新调度取消上一次未执行项)
 * @returns {Function} 手动取消函数(幂等, 返回是否实际取消了待执行项)
 */
export function scheduleGentleScroll(scrollFn, delay = 60, groupKey = '') {
  if (groupKey && _groups.has(groupKey)) {
    const prevCancel = _groups.get(groupKey);
    _groups.delete(groupKey);
    prevCancel();
  }

  let done = false;
  const doc = typeof document !== 'undefined' ? document : null;
  const cancel = () => {
    if (done) return false;
    done = true;
    clearTimeout(timer);
    if (doc) {
      doc.removeEventListener('pointerdown', cancel, true);
      doc.removeEventListener('touchstart', cancel, true);
      doc.removeEventListener('wheel', cancel, true);
      doc.removeEventListener('keydown', cancel, true);
    }
    if (groupKey && _groups.get(groupKey) === cancel) _groups.delete(groupKey);
    return true;
  };

  const ms = Math.max(0, Number(delay) || 0);
  const timer = setTimeout(() => {
    if (done) return;
    cancel();
    try { if (typeof scrollFn === 'function') scrollFn(); } catch { /* 滚动异常不影响主流程 */ }
  }, ms);
  if (timer && typeof timer.unref === 'function') timer.unref();

  if (doc) {
    doc.addEventListener('pointerdown', cancel, { capture: true, passive: true });
    doc.addEventListener('touchstart', cancel, { capture: true, passive: true });
    doc.addEventListener('wheel', cancel, { capture: true, passive: true });
    doc.addEventListener('keydown', cancel, true);
  }
  if (groupKey) _groups.set(groupKey, cancel);
  return cancel;
}
