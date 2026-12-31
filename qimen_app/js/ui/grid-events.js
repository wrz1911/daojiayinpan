/**
 * 宫格短按事件委托模块 —— UI 层 ESM(第二阶段, 2026-12-31)
 * ------------------------------------------------------------------
 * 替代原先三套叠加的宫格点击机制:
 *   1. buildPaipanGrid 输出内联 onclick="onGongShortPress(g)";
 *   2. qimen_boot.js 的 MutationObserver(rebind)解析内联属性改挂 el.onclick;
 *   3. _bindActionButtons 再遍历所有 [id^="gong"](含副盘)补挂 g.onclick。
 *
 * 统一为单一 document 冒泡委托 + 盘型分发回调(onShortPress 由宿主注入 onGongShortPress):
 * - 零内联 onclick, 在 Tauri 桌面 CSP(禁 unsafe-inline)下原生工作;
 * - 与 _bindGridLongPress 长按抑制天然兼容: 长按后的 click 由长按模块在 document
 *   **捕获阶段**拦截并 stopPropagation, 本模块在**冒泡阶段**监听, 收不到被抑制的 click;
 * - 落实原 noClick 设计意图: 移星换斗预览副盘(#yixinghuandouDIV)与向角度选局 13 副盘
 *   (#xiangjuDIV)内的宫格不响应主盘短按(防止心盘模式下点副盘误写主盘 _xpData)。
 */

const SUB_PAN_SELECTOR = '#yixinghuandouDIV, #xiangjuDIV';
let _initialized = false;

/**
 * 初始化全局宫格短按事件委托(幂等, 重复调用不重复挂监听)
 * @param {{ onShortPress: (gong: number) => void }} handlers
 */
export function initGridEvents(handlers) {
  if (_initialized) return;
  _initialized = true;
  const onShortPress = handlers && handlers.onShortPress;
  if (typeof onShortPress !== 'function') throw new TypeError('initGridEvents: handlers.onShortPress 必须为函数');

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const td = target.closest('td[id^="gong"]');
    if (!td || !/^gong\d+$/.test(td.id)) return;
    // 排除副盘容器内的宫格(复用了主盘 id 的预览副盘)
    if (td.closest(SUB_PAN_SELECTOR)) return;
    const g = parseInt(td.id.slice(4), 10);
    if (g >= 1 && g <= 9) onShortPress(g);
  });
}
