/**
 * 桌面端键盘快捷键与宽屏两栏左列居中增强 —— UI 层 ESM 模块(第 23 轮)
 * 原主文件两个自执行 IIFE 迁移为显式初始化函数, 由主文件原位置调用一次:
 *   - initKeyShortcuts(doPanFn): 1~6 切盘型、方向键调时辰、Ctrl+S/Ctrl+H、Esc 关浮层;
 *   - initWideCenter(): 监听 #panWrap 的 DOM 变更与窗口 resize, 宽屏两栏时左列垂直居中。
 */
import { logErr } from './error-log.js';
import { closeTopDismissLayer } from './dismiss-stack.js';
import { withViewTransition } from './motion.js';
import { initManualJuIndicator } from './ju-indicator.js';

export function initKeyShortcuts(doPanFn) {
  initManualJuIndicator();
try {
  // 关闭浮层弹窗。本项目现有两种不同实现, 判据需同时覆盖:
  //   a) 全屏遮罩 —— aboutDlg / jkHelpDlg / xnHelpDlg 是 z-index 10002 的
  //      全屏遮罩; 而排盘历史用 #sheetOverlay(z-index 200, 全屏) + #bottomSheet
  //      (z-index 10000, 仅 167px 高) 两个元素拼成;
  //   b) 高层级浮层 —— 面板本体(z-index >= 9999)。
  // 只处理 body 直属的 fixed 元素, 并排除顶栏 #topBar。
  function closeOverlays() {
    let n = 0;
    Array.prototype.slice.call(document.body.children).forEach(function (el) {
      if (el.id === 'topBar') return;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none') return;
      const r = el.getBoundingClientRect();
      const full = r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9;
      const highZ = parseInt(cs.zIndex, 10) >= 9999;
      if ((full || highZ) && el.parentNode) {
        el.parentNode.removeChild(el);
        n++;
      }
    });
    return n;
  }

  // 以"时"为单位前后移动, 越界自动跨日(到月边界即止)
  function stepHour(delta) {
    const h = document.getElementById('selHour'), d = document.getElementById('selDay');
    if (!h || !h.options.length) return;
    let i = h.selectedIndex + delta;
    if (i < 0 || i >= h.options.length) {
      if (!d || !d.options.length) return;
      const di = d.selectedIndex + (i < 0 ? -1 : 1);
      if (di < 0 || di >= d.options.length) return;
      d.selectedIndex = di;
      i = i < 0 ? h.options.length - 1 : 0;
    }
    h.selectedIndex = i;
    withViewTransition(doPanFn);
  }

  document.addEventListener('keydown', function (e) {
    // Esc: 关闭弹窗(输入框聚焦时也要响应, 故置于最前)
    // Esc 优先走统一关闭栈逐层关闭最顶层弹窗(干净注销并带退场动画); 栈空再兜底清理未入栈的 fixed 浮层
    if (e.key === 'Escape') { if (closeTopDismissLayer()) { e.preventDefault(); return; } if (closeOverlays()) e.preventDefault(); return; }
    // 文本类控件内不劫持按键(方向键要留给下拉框自身)
    const el = e.target, tag = el && el.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (el && el.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.shiftKey || e.altKey) return;
      const bid = { s: 'barSaveBtn', h: 'barHistoryBtn' }[String(e.key || '').toLowerCase()];
      if (bid) {
        const b = document.getElementById(bid);
        if (b) { b.click(); e.preventDefault(); }
      }
      return;
    }
    if (e.altKey) return;
    // 1-6 切换盘型
    if (e.key >= '1' && e.key <= '6') {
      const r = document.querySelector('input[name="panType"][value="' + e.key + '"]');
      if (r) { r.click(); e.preventDefault(); }
      return;
    }
    // 方向键调整排盘时间(±1 时辰)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { stepHour(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { stepHour(1); e.preventDefault(); }
  });
} catch (e) { logErr('keyShortcuts', e && e.message); }
}

export function initWideCenter() {
try {
  const wrap = document.getElementById('panWrap');
  if (!wrap) return;
  let timer = null;

  function center() {
    if (getComputedStyle(wrap).display !== 'grid') return;   // 窄屏单栏: 不动
    const all = Array.prototype.slice.call(wrap.children);
    const vis = el => getComputedStyle(el).display !== 'none';
    const left = all.filter(el => vis(el) && getComputedStyle(el).gridColumnStart === '1');
    const right = all.find(el => vis(el) && getComputedStyle(el).gridColumnStart === '2');
    // 每次重算前先还原, 保留元素原本的内联 margin-top
    left.forEach(el => {
      if (el.dataset.qmMt === undefined) el.dataset.qmMt = el.style.marginTop || '';
      el.style.marginTop = el.dataset.qmMt;
    });
    if (!left.length || !right) return;
    const rs = left.map(el => el.getBoundingClientRect());
    const leftH = Math.max.apply(null, rs.map(r => r.bottom)) - Math.min.apply(null, rs.map(r => r.top));
    const rightH = right.getBoundingClientRect().height;
    const pad = (rightH - leftH) / 2;
    // 左列比右列高时不偏移(负值无意义), 留 4px 死区避免抖动
    if (pad > 4) left[0].style.marginTop = (parseFloat(left[0].dataset.qmMt) || 0) + pad + 'px';
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(center, 130);   // 排盘会连续改 DOM, 合并抖动
  }

  new MutationObserver(schedule).observe(wrap, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  schedule();
} catch (e) { logErr('wideCenter', e && e.message); }
}
