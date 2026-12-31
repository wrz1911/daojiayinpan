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
let _ygaTimers = [];
let _ygaRafPending = false;

function _ygaOnResize() {
  // 手机地址栏伸缩/旋转屏幕会连续触发 resize, 用 rAF 合帧保证每帧至多执行一次对齐, 不连续重排
  if (_ygaRafPending) return;
  _ygaRafPending = true;
  requestAnimationFrame(() => { _ygaRafPending = false; fixYinGanAlign(); });
}

export function scheduleYinGanAlign() {
  // 快速连续切盘/步进时先取消上一轮未执行的延迟对齐, 避免多组定时器堆积造成抖动期重复重排
  for (let i = 0; i < _ygaTimers.length; i++) clearTimeout(_ygaTimers[i]);
  _ygaTimers = [setTimeout(fixYinGanAlign, 10), setTimeout(fixYinGanAlign, 50), setTimeout(fixYinGanAlign, 300)];
  // 中文字体就绪往往晚于以上三个时间点, 行高随之微变 → 阴干 paddingTop 失准, fonts.ready 后重算一次
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => fixYinGanAlign()).catch(() => {});
  }
  if (!_ygaBound) {
    _ygaBound = true;
    window.addEventListener('resize', _ygaOnResize, { passive: true });
  }
}

// 私有纯读/纯写原语: 供组合调用时做到「一次性全部读完 → 一次性全部写入」, 彻底消除写后重读强制布局
function _readRowHeights(scope) {
  const pRows = scope.querySelectorAll('#pan tr');
  const n = Math.min(3, pRows.length);
  const heights = [];
  for (let i = 0; i < n; i++) heights.push(pRows[i].getBoundingClientRect().height);
  return heights;
}

function _writeRowHeights(scope, heights) {
  const lRows = scope.querySelectorAll('#leftTable tr');
  const rRows = scope.querySelectorAll('#rightTable tr');
  for (let i = 0; i < heights.length; i++) {
    const rh = heights[i];
    if (rh > 0) {
      if (lRows[i]) lRows[i].style.height = rh + 'px';
      if (rRows[i]) rRows[i].style.height = rh + 'px';
    }
  }
}

function _readYinGanTasks(scope) {
  const tasks = [];
  const collect = (g, prefix, align) => {
    const yin = scope.querySelector('#yinGan' + g);
    const anchor = scope.querySelector(prefix + g);
    const gong = scope.querySelector('#gong' + g);
    if (!yin || !anchor || !gong) return;
    const aTop = anchor.getBoundingClientRect().top;
    const gTop = gong.getBoundingClientRect().top;
    tasks.push({ yin, pt: Math.max(0, aTop - gTop), align });
  };
  [4, 3, 8].forEach(g => collect(g, '#tian', 'right'));
  [2, 7, 6].forEach(g => collect(g, '#xing', 'left'));
  return tasks;
}

function _writeYinGanTasks(tasks, opts, scope) {
  const applyBase = opts.applyBaseStyle !== false;
  const fs = opts.fontSize || '15px';
  const lh = opts.lineHeight || '25px';
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    t.yin.style.paddingTop = t.pt + 'px';
    if (applyBase) {
      t.yin.style.textAlign = t.align;
      t.yin.style.verticalAlign = 'top';
      t.yin.style.fontSize = fs;
      t.yin.style.lineHeight = lh;
      t.yin.style.color = 'var(--c-text)';
    }
  }
  if (!applyBase) return;
  const y9 = scope.querySelector('#yinGan9'), y1 = scope.querySelector('#yinGan1');
  if (y9) { y9.style.verticalAlign = 'bottom'; y9.style.fontSize = fs; y9.style.color = 'var(--c-text)'; }
  if (y1) { y1.style.verticalAlign = 'top'; y1.style.fontSize = fs; y1.style.color = 'var(--c-text)'; }
}

export function syncPanRowHeights(scope) {
  _writeRowHeights(scope, _readRowHeights(scope));
}

/* 侧边阴干的纵向基准(已确认): 巽4 震3 艮8 对【天盘干】, 坤2 兑7 乾6 对【九星】;
   坎1 离9 各有上下定位。opts.applyBaseStyle=false 时只回写 paddingTop(供移星换斗副盘继承自身样式);
   主盘默认 fontSize 15px/lineHeight 25px, 命理盘传 var(--pan-fs-sm)/var(--pan-lh-sm)。
   读写分离: 先集中收集全部坐标与节点, 再统一回写样式, 消除每宫写后重读的布局抖动。 */
export function alignYinGan(scope, opts = {}) {
  _writeYinGanTasks(_readYinGanTasks(scope), opts, scope);
}

export function fixYinGanAlign() {
  // 主盘 + 移星换斗统一处理: 每个容器先一次性读完行高与阴干坐标, 再一次性写入全部样式(全程零写后重读)
  let containers = [document];
  let yxDIV = document.getElementById('yixinghuandouDIV');
  if (yxDIV && yxDIV.style.display === 'block') {
    yxDIV.querySelectorAll('#content').forEach(c => { containers.push(c); });
  }
  containers.forEach(scope => {
    const heights = _readRowHeights(scope);
    const tasks = _readYinGanTasks(scope);
    _writeRowHeights(scope, heights);
    _writeYinGanTasks(tasks, { applyBaseStyle: scope === document }, scope);
  });
}
