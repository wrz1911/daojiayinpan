/**
 * 星枢星云氛围背景 —— Canvas 2D 道家星象光晕与星宿连线层(纯原生无依赖)
 * 绘制内容: 青玉/暖金漂移星云径向光晕、北斗七星与南斗六星星宿细线连线、缓慢漂浮星尘。
 * 设计要点:
 *  - 不与九宫格强行对齐(竖屏圆环易被白底遮挡), 配合半透琉璃面板朦胧透出光影;
 *  - 每秒约 12 帧节流更新 + DPR 上限 1.5, 极低 CPU/GPU 开销, 绝不抢占主线程排盘渲染;
 *  - 页面隐藏自动暂停, prefers-reduced-motion 画一帧静态, 深浅色自动调亮度。
 */

// 北斗七星(勺形相对坐标)与南斗六星(斗形相对坐标)
const BEIDOU = [[0.00, 0.00], [0.14, -0.06], [0.28, -0.02], [0.42, 0.06], [0.62, 0.02], [0.64, 0.22], [0.44, 0.24]];
const NANDOU = [[0.00, 0.06], [0.16, 0.00], [0.28, 0.10], [0.22, 0.28], [0.06, 0.26], [0.02, 0.15]];

function drawConstellation(ctx, stars, ox, oy, scale, rot, lineColor, dotColor, glowColor, phase, tSec) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(rot);
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < stars.length; i++) {
    const x = stars[i][0] * scale, y = stars[i][1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (stars === BEIDOU || stars.length === 7) {
    ctx.closePath(); // 北斗勺口闭合
  }
  ctx.stroke();
  for (let i = 0; i < stars.length; i++) {
    const x = stars[i][0] * scale, y = stars[i][1] * scale;
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.1 + phase + i * 0.9);
    const r = (i === 0 || i === 3 ? 2.2 : 1.6) + pulse * 0.7;
    ctx.fillStyle = glowColor;
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dotColor;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCloud(ctx, ox, oy, scale, color) {
  // 如意祥云卷纹(贝塞尔曲线组合, 纯路径无字体依赖)
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.bezierCurveTo(8, 6, 24, 6, 28, 16);
  ctx.bezierCurveTo(32, 26, 20, 32, 14, 26);
  ctx.bezierCurveTo(10, 22, 14, 17, 18, 19);
  ctx.moveTo(28, 16);
  ctx.bezierCurveTo(36, 4, 54, 4, 58, 16);
  ctx.bezierCurveTo(62, 28, 50, 36, 42, 32);
  ctx.moveTo(58, 16);
  ctx.bezierCurveTo(68, 10, 80, 14, 84, 24);
  ctx.moveTo(-8, 36);
  ctx.bezierCurveTo(18, 40, 54, 40, 94, 34);
  ctx.stroke();
  ctx.restore();
}


// 流星池状态由调用方(initCompassBg 闭包)显式传入, 不放在模块级共享, 符合单一数据源与多实例隔离
function spawnMeteor(pool, tSec, w, h) {
  // 从顶部偏左/中上方斜向右下或左下划过(带随机种子确定性分布)
  const seed = Math.abs(Math.sin(tSec * 12.9898) * 43758.5453) % 1;
  const goRight = seed > 0.5;
  const sx = w * (0.15 + seed * 0.7);
  const sy = h * (0.06 + seed * 0.16);
  const vx = (goRight ? 1 : -1) * (420 + seed * 180);
  const vy = 210 + seed * 90;
  pool.list.push({ sx, sy, vx, vy, born: tSec, life: 0.95 });
}

function drawMeteors(ctx, pool, tSec, dark, vw, vh) {
  if (tSec - pool.lastSpawn > 4.2) { spawnMeteor(pool, tSec, vw, vh); pool.lastSpawn = tSec; }
  for (let i = pool.list.length - 1; i >= 0; i--) {
    const m = pool.list[i];
    const age = tSec - m.born;
    if (age > m.life) { pool.list.splice(i, 1); continue; }
    const t = age / m.life;
    const alpha = Math.sin(Math.PI * t) * (dark ? 0.85 : 0.62);
    const hx = m.sx + m.vx * age, hy = m.sy + m.vy * age;
    const tailLen = 0.24; // 尾迹对应的秒数长度
    const tx = hx - m.vx * tailLen, ty = hy - m.vy * tailLen;
    const g = ctx.createLinearGradient(hx, hy, tx, ty);
    const headCol = dark ? `rgba(255, 236, 170, ${alpha.toFixed(3)})` : `rgba(218, 162, 58, ${alpha.toFixed(3)})`;
    g.addColorStop(0, headCol);
    g.addColorStop(1, 'rgba(13, 194, 179, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = dark ? 2.2 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    // 流星头亮点
    ctx.fillStyle = headCol;
    ctx.beginPath(); ctx.arc(hx, hy, dark ? 2.2 : 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function renderNebula(ctx, meteorPool, w, h, tSec, dark) {
  ctx.clearRect(0, 0, w, h);

  // 1. 三团漂移星云径向光晕(青玉、暖金、淡青)
  const drift = Math.sin(tSec * 0.12);
  const blobs = dark ? [
    { x: w * (0.22 + 0.04 * drift), y: h * 0.28, r: w * 0.68, c: 'rgba(13, 186, 170, 0.28)' },
    { x: w * (0.82 - 0.03 * drift), y: h * 0.62, r: w * 0.64, c: 'rgba(232, 182, 96, 0.24)' },
    { x: w * (0.45 + 0.05 * drift), y: h * 0.88, r: w * 0.66, c: 'rgba(90, 140, 255, 0.20)' },
  ] : [
    { x: w * (0.20 + 0.05 * drift), y: h * 0.26, r: w * 0.70, c: 'rgba(13, 194, 179, 0.24)' },
    { x: w * (0.85 - 0.04 * drift), y: h * 0.58, r: w * 0.68, c: 'rgba(236, 182, 92, 0.26)' },
    { x: w * (0.42 + 0.05 * drift), y: h * 0.86, r: w * 0.70, c: 'rgba(92, 190, 226, 0.20)' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }

  // 2. 星宿连线(左上右下点缀北斗与南斗, 随滚动/位置固定于视口)
  const lineCol = dark ? 'rgba(240, 202, 124, 0.42)' : 'rgba(182, 128, 44, 0.32)';
  const dotCol = dark ? 'rgba(252, 228, 160, 0.95)' : 'rgba(176, 122, 34, 0.72)';
  const glowCol = dark ? 'rgba(232, 194, 120, 0.16)' : 'rgba(236, 186, 92, 0.22)';
  const sc = Math.min(w, h) * 0.28;
  const slowRot = Math.sin(tSec * 0.08) * 0.06;
  // 星座放置在边缘留白与面板朦胧下方, 缩小尺寸并降低光晕扩散避免干扰正文笔画
  drawConstellation(ctx, BEIDOU, w * 0.015, h * 0.32 + drift * 8, sc * 0.72, slowRot, lineCol, dotCol, glowCol, 0.4, tSec);
  drawConstellation(ctx, NANDOU, w * 0.82, h * 0.79 - drift * 10, sc * 0.78, -slowRot, lineCol, dotCol, glowCol, 2.1, tSec);

  // 2.4 流星划过天际
  drawMeteors(ctx, meteorPool, tSec, dark, w, h);

  // 2.5 道家祥云金线纹(置于左右两侧与下方留白处, 半透明不抢戏)
  const cloudCol = dark ? 'rgba(228, 188, 110, 0.18)' : 'rgba(186, 134, 52, 0.18)';
  drawCloud(ctx, w * 0.01 + Math.sin(tSec * 0.1) * 6, h * 0.88, 0.72, cloudCol);
  drawCloud(ctx, w * 0.74 + Math.cos(tSec * 0.09) * 6, h * 0.17, 0.72, cloudCol);
  drawCloud(ctx, w * 0.62, h * 0.87, 0.95, cloudCol);

  // 3. 漂浮星尘(确定性伪随机位置 + 缓慢漂移与明灭)
  for (let i = 0; i < 60; i++) {
    const s1 = (i * 137 + 41) % 101;
    const s2 = (i * 293 + 17) % 103;
    const px = ((s1 / 101) * w + Math.sin(tSec * 0.15 + i) * 14 + w) % w;
    const py = ((s2 / 103) * h + Math.cos(tSec * 0.12 + i * 0.7) * 18 + h) % h;
    const tw = 0.5 + 0.5 * Math.sin(tSec * (0.7 + (i % 4) * 0.2) + i);
    const alpha = (dark ? 0.65 : 0.36) * (0.3 + 0.7 * tw);
    ctx.fillStyle = dark ? `rgba(244, 222, 160, ${alpha.toFixed(3)})` : `rgba(190, 142, 66, ${alpha.toFixed(3)})`;
    const rad = i % 7 === 0 ? 1.9 : 1.15;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
    if (i % 9 === 0) {
      const arm = rad * (3.2 + tw * 1.4);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(px - arm, py); ctx.lineTo(px + arm, py);
      ctx.moveTo(px, py - arm); ctx.lineTo(px, py + arm);
      ctx.stroke();
    }
  }
}

let _inited = false;

export function initCompassBg() {
  if (_inited || typeof document === 'undefined' || !document.body) return;
  _inited = true;

  const canvas = document.createElement('canvas');
  canvas.id = 'qmCompassBg';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:0;display:block';
  document.body.insertBefore(canvas, document.body.firstChild);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0, h = 0, rafId = 0, startTs = 0, lastDrawTs = 0, pausedAt = 0;
  const MIN_FRAME_MS = 83; // 约 12fps 更新星云慢动画, 极低功耗不抢主线程
  const meteorPool = { list: [], lastSpawn: -10 }; // 流星池单一实例状态, 收在控制器闭包内
  // 缓存 MediaQueryList 实例, 避免每帧 matchMedia 分配新对象; 同时用于动态响应偏好变化
  const darkMq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const motionMq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const isReducedMotion = () => !!(motionMq && motionMq.matches);

  function resize() {
    const dpr = Math.min(1.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    w = window.innerWidth || document.documentElement.clientWidth || 400;
    h = window.innerHeight || document.documentElement.clientHeight || 800;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function isDark() {
    return !!(darkMq && darkMq.matches);
  }

  function drawNow(nowMs) {
    if (!startTs) startTs = nowMs - 3000;
    renderNebula(ctx, meteorPool, w, h, (nowMs - startTs) / 1000, isDark());
  }

  function frame(nowMs) {
    rafId = 0;
    if (document.hidden || isReducedMotion()) return;
    rafId = requestAnimationFrame(frame);
    if (nowMs - lastDrawTs < MIN_FRAME_MS) return;
    lastDrawTs = nowMs;
    drawNow(nowMs);
  }

  function stopLoop() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }
  function kick() { if (!rafId && !document.hidden && !isReducedMotion()) rafId = requestAnimationFrame(frame); }

  resize();
  drawNow(performance.now());
  kick();

  window.addEventListener('resize', () => { resize(); drawNow(performance.now()); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      pausedAt = performance.now();
    } else {
      if (pausedAt) { startTs += performance.now() - pausedAt; pausedAt = 0; }
      kick();
    }
  });

  // 运行期间用户中途切换「减少动态效果」: 开启时立即停止 rAF 只留一帧静态(零循环耗电), 关闭时恢复慢动画
  if (motionMq && motionMq.addEventListener) {
    motionMq.addEventListener('change', () => {
      stopLoop();
      drawNow(performance.now());
      kick();
    });
  }
  if (darkMq && darkMq.addEventListener) {
    darkMq.addEventListener('change', () => { drawNow(performance.now()); kick(); });
  }
}
