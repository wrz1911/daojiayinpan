/**
 * 自选局「非自动(手动固定局)」状态提醒 —— UI 层独立 ESM 小模块(零依赖轻量、不占主文件行数)
 * 背景: 原代码 onZxjChange 里往 #zxjLabel 写提示文字, 但 #zxjLabel 元素在旧 UI 重构时已从 HTML 删除,
 *       导致提示永远不显示; 用户手动指定固定局后若忘记切回「自动」, 换时辰会一直沿用固定局导致看错盘。
 * 实现原则:
 *  - 不新增 DOM 节点、不改任何文字内容与排盘逻辑, 只给现有 #zxjSpan 容器切换 data-manual="1" 属性由 CSS 高亮;
 *  - 监听 #selZxj change(手动改下拉) + #dateTime 文本变化/排盘 body class 变化的 MutationObserver
 *    (覆盖 panChange 上下局自动把 selZxj.value 重置为 '0'、存档回放等非 change 事件改值路径);
 *  - 纯事件与观察器驱动, 零定时轮询、零常驻 CPU 开销; 观察目标不含 #zxjSpan 自身属性, 绝不自触发循环。
 */
import { playSoftFadeIn } from './motion.js';

export function isManualJu(value) {
  const n = parseInt(value, 10);
  return !isNaN(n) && n > 0;
}

let _juIndicatorBound = false;

export function initManualJuIndicator() {
  if (_juIndicatorBound || typeof document === 'undefined' || !document.getElementById) return;
  const sel = document.getElementById('selZxj');
  const wrap = document.getElementById('zxjSpan');
  if (!sel || !wrap) return;
  _juIndicatorBound = true;

  const sync = () => {
    const manual = isManualJu(sel.value);
    if (manual) {
      if (wrap.getAttribute('data-manual') !== '1') wrap.setAttribute('data-manual', '1');
    } else if (wrap.hasAttribute('data-manual')) {
      wrap.removeAttribute('data-manual');
    }
  };

  sync();
  sel.addEventListener('change', () => {
    sync();
    if (isManualJu(sel.value)) playSoftFadeIn(wrap, 3, 180);
  });

  if (typeof MutationObserver === 'function') {
    // 只监听常驻容器 #panWrap 的子节点重绘(每次 doPan 重排 innerHTML 必触发);
    // sync 只改外部 #zxjSpan 的 data-manual 属性不改任何子节点, 绝不自触发循环
    const wrapPan = document.getElementById('panWrap');
    if (wrapPan) {
      new MutationObserver(sync).observe(wrapPan, { childList: true, subtree: true });
    }
  }
}
