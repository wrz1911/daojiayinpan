/**
 * 九宫布阵入场动效 —— 原生 WAAPI(Web Animations API) 零依赖
 * 按后天八卦八宫环顺序(巽4→离9→坤2→兑7→乾6→坎1→艮8→震3)错峰点亮各宫。
 * 关键纪律: 绝不直接对 <td> 播 transform —— 对 table-cell 加 transform 会把它提升为独立合成层,
 * 破坏 border-collapse 表格边框并导致相邻宫格背景/光晕层错位重绘(实测深色系下离9宫出现光晕错位块)。
 * 改为只对宫格内部的普通内容容器(.pan-cell div)播入场动画: 表格骨架、宫格边框与位置纹丝不动。
 * 若当前正处于原生 View Transition 快照过渡中(motion.js), 跳过本入场动画 —— 避免新快照截到半透明宫格导致发灰。
 */
import { isNativeViewTransitionRunning } from './motion.js';

const RING_GONGS = [4, 9, 2, 7, 6, 1, 8, 3];

export function playGridEntrance(onDone) {
  let doneCalled = false;
  const doneOnce = () => {
    if (doneCalled) return;
    doneCalled = true;
    if (onDone) onDone();
  };
  if (typeof document === 'undefined' || typeof window === 'undefined'
      || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      || isNativeViewTransitionRunning()) {
    doneOnce();
    return;
  }

  let played = 0;
  RING_GONGS.forEach((g, idx) => {
    const list = document.querySelectorAll('#gong' + g);
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.closest && el.closest('#yixinghuandouDIV, #xiangjuDIV')) continue;
      // 优先作用于宫格内普通 div(.pan-cell), 避免 <td> transform 合成层副作用
      const target = (el.querySelector && el.querySelector('.pan-cell')) || null;
      const animEl = target && typeof target.animate === 'function' ? target : el;
      if (typeof animEl.animate !== 'function') { doneOnce(); return; }
      if (animEl === el) {
        // 兜底无 .pan-cell 时只对 td 播 opacity, 绝不加 transform
        animEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: idx * 36, easing: 'ease-out' });
      } else {
        animEl.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 340, delay: idx * 36, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      }
      played++;
      break;
    }
  });
  playFrameAura();
  // 内容容器动画不影响 td 几何, 播完后回调再保险做一次幂等阴干对齐
  if (onDone) { const t = setTimeout(doneOnce, played ? 660 : 0); if (t && typeof t.unref === 'function') t.unref(); }
}

/**
 * 九宫铜框青玉内灵光消散(纯 WAAPI 一次性动画, 不写入内联 style, 不循环):
 * inset 内阴影按 CSS 绘制顺序位于文字层之下, 不会遮挡任何宫位符号; 随 playGridEntrance 仅在非快照路径播放。
 */
function playFrameAura() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const frame = document.querySelector('#panWrap > #content table#pan');
  if (!frame || typeof frame.animate !== 'function') return;
  try {
    frame.animate(
      [
        { boxShadow: 'inset 0 0 0 2px rgba(13, 194, 179, 0.42), inset 0 0 34px 6px rgba(13, 194, 179, 0.22)' },
        { boxShadow: 'inset 0 0 0 1px rgba(222, 173, 104, 0.26), inset 0 0 12px 3px rgba(222, 173, 104, 0.10)', offset: 0.42 },
        { boxShadow: 'inset 0 0 0 rgba(13, 194, 179, 0), inset 0 0 0 rgba(222, 173, 104, 0)' }
      ],
      { duration: 880, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  } catch { /* 动效失败不影响排盘 */ }
}

// 起局值符宫光环点缀: 在主盘布阵淡入后, 给值符所在宫播一次柔和青金内光晕呼吸
export function playZhiFuAura(zhiFuGong) {
  if (typeof document === 'undefined' || !zhiFuGong) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const list = document.querySelectorAll('#gong' + zhiFuGong);
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (el.closest && el.closest('#yixinghuandouDIV, #xiangjuDIV')) continue;
    if (typeof el.animate !== 'function') return;
    el.animate([
      { boxShadow: 'inset 0 0 0 rgba(13, 194, 179, 0)' },
      { boxShadow: 'inset 0 0 26px 2px rgba(13, 194, 179, 0.34)', offset: 0.35 },
      { boxShadow: 'inset 0 0 34px 4px rgba(222, 173, 104, 0.24)', offset: 0.7 },
      { boxShadow: 'inset 0 0 0 rgba(13, 194, 179, 0)' }
    ], { duration: 1600, delay: 260, easing: 'ease-in-out' });
    break;
  }
}

// 宫格灵力波纹: 真实点击主盘宫格时在宫格内泛起一圈青金光环扩散(纯 WAAPI 不写 DOM style)
let _rippleInstalled = false;
export function installRippleFx() {
  if (_rippleInstalled || typeof document === 'undefined') return;
  _rippleInstalled = true;
  document.addEventListener('click', (e) => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = e.target && e.target.closest ? e.target.closest('td#gong1, td#gong2, td#gong3, td#gong4, td#gong6, td#gong7, td#gong8, td#gong9') : null;
    if (!t || (t.closest && t.closest('#yixinghuandouDIV, #xiangjuDIV'))) return;
    if (typeof t.animate !== 'function') return;
    t.animate([
      { boxShadow: 'inset 0 0 0 0 rgba(13, 194, 179, 0.0), 0 0 0 0 rgba(222, 173, 104, 0.45)' },
      { boxShadow: 'inset 0 0 24px 3px rgba(13, 194, 179, 0.32), 0 0 0 2px rgba(222, 173, 104, 0.35)', offset: 0.3 },
      { boxShadow: 'inset 0 0 0 0 rgba(13, 194, 179, 0.0), 0 0 14px 4px rgba(222, 173, 104, 0)' }
    ], { duration: 560, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }, true); // 捕获阶段触发, 不受长按 click 抑制器拦截(手指点下立刻有灵力反馈)
}
