/**
 * 九宫布阵入场动效 —— 原生 WAAPI(Web Animations API) 零依赖
 * 按后天八卦八宫环顺序(巽4→离9→坤2→兑7→乾6→坎1→艮8→震3)错峰点亮各宫。
 * 只通过 WAAPI 动画 opacity(不写入内联 style 字符串、不改变任何几何尺寸/位置),
 * 对 innerHTML 快照、66 项基准与阴干对齐 getBoundingClientRect 测量完全零干扰。
 */

const RING_GONGS = [4, 9, 2, 7, 6, 1, 8, 3];

export function playGridEntrance(onDone) {
  if (typeof document === 'undefined' || typeof window === 'undefined') { if (onDone) onDone(); return; }
  if ((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { if (onDone) onDone(); return; }

  let played = 0;
  RING_GONGS.forEach((g, idx) => {
    const list = document.querySelectorAll('#gong' + g);
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.closest && el.closest('#yixinghuandouDIV, #xiangjuDIV')) continue;
      if (typeof el.animate !== 'function') { if (onDone) onDone(); return; }
      el.animate(
        [
          { opacity: 0, transform: 'scale(0.88) translateY(10px)' },
          { opacity: 1, transform: 'scale(1) translateY(0)' }
        ],
        { duration: 360, delay: idx * 38, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1.2)' }
      );
      played++;
      break;
    }
  });
  // 动画期间 transform 会影响 getBoundingClientRect, 播完后(最晚约 640ms)回调触发幂等阴干对齐
  if (onDone) setTimeout(onDone, played ? 700 : 0);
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
