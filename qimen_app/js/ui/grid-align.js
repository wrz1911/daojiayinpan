/**
 * 宫位阴干对齐与量宽回写工具 —— UI 层 ESM 模块(第二阶段第 23 轮)
 * 由 yinpan_app.js 迁出 shanXiangDegKey / scheduleYinGanAlign / fixYinGanAlign(宫格正方形由 CSS aspect-ratio 原生保证)。
 * 幂等纯 DOM 布局调整, 不读写 window 业务全局(_ygaBound 改为模块私有)。
 */

export function shanXiangDegKey(ev) {
  if (ev && ev.key === 'Enter') { this.blur(); ev.preventDefault(); }
}

// ============ 颜色标记 + 阴干对齐 ============
/* 阴干对齐依赖宫内的行高, 而行高受字体影响: 中文首屏字体加载较慢, 原先只在
   10/50ms 各跑一次, 很可能跑在字体就绪之前 —— 按 fallback 字体算出的 paddingTop
   就偏了, 表现为侧边阴干与宫内那一行错开。这里补上字体就绪、更晚的延时点
   以及窗口尺寸变化(手机地址栏伸缩也算)时的重算; 函数本身幂等, 多跑几次无妨。 */
let _ygaBound = false;
export function scheduleYinGanAlign() {
  setTimeout(fixYinGanAlign, 10);
  setTimeout(fixYinGanAlign, 50);
  setTimeout(fixYinGanAlign, 300);
  // 中文字体就绪往往晚于以上三个时间点, 行高随之微变 → 阴干 paddingTop 失准
  // (2026-09-28 补: fonts.ready 后重算一次, AGENTS.md 219 行老问题的收口)
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => fixYinGanAlign()).catch(() => {});
  }
  if (!_ygaBound) {
    _ygaBound = true;
window.addEventListener('resize', () => fixYinGanAlign(), { passive: true });
  }
}

export function syncPanRowHeights(scope) {
  const pRows = scope.querySelectorAll('#pan tr');
  const lRows = scope.querySelectorAll('#leftTable tr');
  const rRows = scope.querySelectorAll('#rightTable tr');
  for (let i = 0; i < 3 && i < pRows.length; i++) {
    const rh = pRows[i].getBoundingClientRect().height;
    if (rh > 0) {
      if (lRows[i]) lRows[i].style.height = rh + 'px';
      if (rRows[i]) rRows[i].style.height = rh + 'px';
    }
  }
}

/* 侧边阴干的纵向基准(已确认): 巽4 震3 艮8 对【天盘干】, 坤2 兑7 乾6 对【九星】;
   坎1 离9 各有上下定位。opts.applyBaseStyle=false 时只回写 paddingTop(供移星换斗副盘继承自身样式);
   主盘默认 fontSize 15px/lineHeight 25px, 命理盘传 var(--pan-fs-sm)/var(--pan-lh-sm)。 */
export function alignYinGan(scope, opts = {}) {
  const applyBase = opts.applyBaseStyle !== false;
  const fs = opts.fontSize || '15px';
  const lh = opts.lineHeight || '25px';
  const alignOne = (g, prefix, align) => {
    const yin = scope.querySelector('#yinGan' + g);
    const anchor = scope.querySelector(prefix + g);
    const gong = scope.querySelector('#gong' + g);
    if (!yin || !anchor || !gong) return;
    yin.style.paddingTop = Math.max(0, anchor.getBoundingClientRect().top - gong.getBoundingClientRect().top) + 'px';
    if (applyBase) {
      yin.style.textAlign = align;
      yin.style.verticalAlign = 'top';
      yin.style.fontSize = fs;
      yin.style.lineHeight = lh;
      yin.style.color = 'var(--c-text)';
    }
  };
  [4, 3, 8].forEach(g => alignOne(g, '#tian', 'right'));
  [2, 7, 6].forEach(g => alignOne(g, '#xing', 'left'));
  if (!applyBase) return;
  const y9 = scope.querySelector('#yinGan9'), y1 = scope.querySelector('#yinGan1');
  if (y9) { y9.style.verticalAlign = 'bottom'; y9.style.fontSize = fs; y9.style.color = 'var(--c-text)'; }
  if (y1) { y1.style.verticalAlign = 'top'; y1.style.fontSize = fs; y1.style.color = 'var(--c-text)'; }
}

export function fixYinGanAlign() {
  // 主盘 + 移星换斗统一处理(行高同步与阴干对齐逻辑单源复用上方函数)
  let containers = [document];
  let yxDIV = document.getElementById('yixinghuandouDIV');
  if (yxDIV && yxDIV.style.display === 'block') {
    yxDIV.querySelectorAll('#content').forEach(c => { containers.push(c); });
  }
  containers.forEach(scope => {
    syncPanRowHeights(scope);
    alignYinGan(scope, { applyBaseStyle: scope === document });
  });
}
