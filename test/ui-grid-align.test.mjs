/**
 * ui/grid-align.js 收口函数单元测试
 * 守护行高同步 syncPanRowHeights 与阴干对齐 alignYinGan 的精确样式契约:
 *  - 行高取 #pan 前三行高度回写 #leftTable/#rightTable;
 *  - 阴干 4/3/8 贴 #tian(right), 2/7/6 贴 #xing(left), 9/1 各有纵向对齐;
 *  - 主盘/向角度选局默认 15px/25px, 命理盘传 --pan-fs-sm/--pan-lh-sm, 移星换斗副盘只写 paddingTop。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { syncPanRowHeights, alignYinGan, fixYinGanAlign, scheduleYinGanAlign } from '../qimen_app/js/ui/grid-align.js';

function buildGridDom() {
  const dom = new JSDOM('<!doctype html><body><div id="root"><table id="pan"><tr></tr><tr></tr><tr></tr></table>'
    + '<table id="leftTable"><tr></tr><tr></tr><tr></tr></table><table id="rightTable"><tr></tr><tr></tr><tr></tr></table>'
    + '</div></body>');
  const d = dom.window.document;
  const root = d.getElementById('root');
  const tops = { gong: 100, tian: 130, xing: 145 };
  for (const g of [1, 2, 3, 4, 6, 7, 8, 9]) {
    const gong = d.createElement('div'); gong.id = 'gong' + g;
    const tian = d.createElement('span'); tian.id = 'tian' + g;
    const xing = d.createElement('span'); xing.id = 'xing' + g;
    gong.appendChild(tian); gong.appendChild(xing); root.appendChild(gong);
    gong.getBoundingClientRect = () => ({ top: tops.gong + g });
    tian.getBoundingClientRect = () => ({ top: tops.tian + g });
    xing.getBoundingClientRect = () => ({ top: tops.xing + g });
    const yin = d.createElement('div'); yin.id = 'yinGan' + g; root.appendChild(yin);
  }
  const trHeights = [40, 52, 61];
  root.querySelectorAll('#pan tr').forEach((tr, i) => { tr.getBoundingClientRect = () => ({ height: trHeights[i] }); });
  return { root, d, tops };
}

test('syncPanRowHeights: 将 #pan 前三行高度同步到左右外圈行', () => {
  const { root } = buildGridDom();
  syncPanRowHeights(root);
  const hs = (sel) => Array.from(root.querySelectorAll(sel + ' tr')).map((tr) => tr.style.height);
  assert.deepEqual(hs('#leftTable'), ['40px', '52px', '61px']);
  assert.deepEqual(hs('#rightTable'), ['40px', '52px', '61px']);
});

test('alignYinGan: 主盘默认样式 / 命理变量字号 / 副盘仅 paddingTop 三种模式精确正确', () => {
  // 1. 主盘默认
  let { root, d, tops } = buildGridDom();
  alignYinGan(root);
  let y4 = d.getElementById('yinGan4');
  assert.equal(y4.style.paddingTop, (tops.tian - tops.gong) + 'px');
  assert.equal(y4.style.textAlign, 'right');
  assert.equal(y4.style.fontSize, '15px');
  assert.equal(y4.style.lineHeight, '25px');
  let y2 = d.getElementById('yinGan2');
  assert.equal(y2.style.paddingTop, (tops.xing - tops.gong) + 'px');
  assert.equal(y2.style.textAlign, 'left');
  assert.equal(d.getElementById('yinGan9').style.verticalAlign, 'bottom');
  assert.equal(d.getElementById('yinGan1').style.verticalAlign, 'top');

  // 2. 命理变量字号
  ({ root, d, tops } = buildGridDom());
  alignYinGan(root, { fontSize: 'var(--pan-fs-sm)', lineHeight: 'var(--pan-lh-sm)' });
  assert.equal(d.getElementById('yinGan4').style.fontSize, 'var(--pan-fs-sm)');
  assert.equal(d.getElementById('yinGan4').style.lineHeight, 'var(--pan-lh-sm)');
  assert.equal(d.getElementById('yinGan9').style.fontSize, 'var(--pan-fs-sm)');
  assert.equal(d.getElementById('yinGan4').style.paddingTop, (tops.tian - tops.gong) + 'px');

  // 3. 移星换斗副盘(applyBaseStyle:false): 只写 paddingTop, 不写颜色/字号/对齐
  ({ root, d, tops } = buildGridDom());
  alignYinGan(root, { applyBaseStyle: false });
  y4 = d.getElementById('yinGan4');
  assert.equal(y4.style.paddingTop, (tops.tian - tops.gong) + 'px');
  assert.equal(y4.style.fontSize, '');
  assert.equal(y4.style.textAlign, '');
  assert.equal(y4.style.color, '');
  assert.equal(d.getElementById('yinGan9').style.verticalAlign, '');
});

test('性能守护: syncPanRowHeights/alignYinGan 内部批读批写(零写后重读)且输出样式与原交错算法逐像素一致', () => {
  // 用 Proxy 同步拦截 style 属性写入和 getBoundingClientRect 读取, 精确统计「写后立即读几何」次数
  function instrument(root) {
    const stats = { writeCount: 0, readCount: 0, writeThenRead: 0 };
    let lastOp = null;
    const wrapMap = new Map();
    const proxyEl = (el) => {
      if (wrapMap.has(el)) return wrapMap.get(el);
      const styleProxy = new Proxy(el.style, {
        set(target, prop, val) { stats.writeCount++; lastOp = 'write'; target[prop] = val; return true; },
      });
      Object.defineProperty(el, 'style', { get: () => styleProxy, configurable: true });
      const origRect = el.getBoundingClientRect.bind(el);
      el.getBoundingClientRect = () => {
        stats.readCount++;
        if (lastOp === 'write') stats.writeThenRead++;
        lastOp = 'read';
        return origRect();
      };
      wrapMap.set(el, el);
      return el;
    };
    const origQS = root.querySelector.bind(root);
    const origQSA = root.querySelectorAll.bind(root);
    root.querySelector = (sel) => { const r = origQS(sel); return r ? proxyEl(r) : null; };
    root.querySelectorAll = (sel) => Array.from(origQSA(sel)).map(proxyEl);
    return stats;
  }

  function snapshotStyles(root) {
    const out = {};
    root.querySelectorAll('[style]').forEach((el) => { out[el.id || el.tagName + '_' + el.parentElement.id] = el.getAttribute('style'); });
    return out;
  }

  // 原版「边读边写」参考算法(用于结果等价对照)
  function legacyAlign(root) {
    const pRows = root.querySelectorAll('#pan tr'), lRows = root.querySelectorAll('#leftTable tr'), rRows = root.querySelectorAll('#rightTable tr');
    for (let i = 0; i < 3 && i < pRows.length; i++) {
      const rh = pRows[i].getBoundingClientRect().height;
      if (rh > 0) { if (lRows[i]) lRows[i].style.height = rh + 'px'; if (rRows[i]) rRows[i].style.height = rh + 'px'; }
    }
    [4, 3, 8].forEach((g) => {
      const y = root.querySelector('#yinGan' + g), t = root.querySelector('#tian' + g), go = root.querySelector('#gong' + g);
      if (y && t && go) { y.style.paddingTop = Math.max(0, t.getBoundingClientRect().top - go.getBoundingClientRect().top) + 'px'; y.style.textAlign = 'right'; y.style.verticalAlign = 'top'; y.style.fontSize = '15px'; y.style.lineHeight = '25px'; y.style.color = 'var(--c-text)'; }
    });
    [2, 7, 6].forEach((g) => {
      const y = root.querySelector('#yinGan' + g), x = root.querySelector('#xing' + g), go = root.querySelector('#gong' + g);
      if (y && x && go) { y.style.paddingTop = Math.max(0, x.getBoundingClientRect().top - go.getBoundingClientRect().top) + 'px'; y.style.textAlign = 'left'; y.style.verticalAlign = 'top'; y.style.fontSize = '15px'; y.style.lineHeight = '25px'; y.style.color = 'var(--c-text)'; }
    });
    const y9 = root.querySelector('#yinGan9'), y1 = root.querySelector('#yinGan1');
    if (y9) { y9.style.verticalAlign = 'bottom'; y9.style.fontSize = '15px'; y9.style.color = 'var(--c-text)'; }
    if (y1) { y1.style.verticalAlign = 'top'; y1.style.fontSize = '15px'; y1.style.color = 'var(--c-text)'; }
  }

  // 旧算法跑一遍作基准
  const ref = buildGridDom();
  legacyAlign(ref.root);
  const expected = snapshotStyles(ref.root);

  // 1) 分别独立测量 syncPanRowHeights 与 alignYinGan, 各自内部应严格零写后重读
  const curA = buildGridDom(), rootA = curA.d.getElementById('root');
  let stats = instrument(rootA);
  syncPanRowHeights(rootA);
  assert.equal(stats.writeThenRead, 0, 'syncPanRowHeights 内部零写后重读');

  const curB = buildGridDom(), rootB = curB.d.getElementById('root');
  stats = instrument(rootB);
  alignYinGan(rootB);
  assert.equal(stats.writeThenRead, 0, 'alignYinGan 内部零写后重读');

  const curC = buildGridDom(), rootC = curC.d.getElementById('root');
  syncPanRowHeights(rootC);
  alignYinGan(rootC);
  assert.deepEqual(snapshotStyles(rootC), expected, '两个公开函数跑完后的样式与旧算法完全一致');

  // 2) 一次性组合入口 fixYinGanAlign: 行高+阴干全部先读完再统一写, 全程严格零写后重读
  const cur2 = buildGridDom();
  const realRoot2 = cur2.d.getElementById('root');
  stats = instrument(realRoot2.ownerDocument);
  // fixYinGanAlign 内部读取全局 document, 临时挂到 jsdom document 上测试
  const prevDoc = globalThis.document;
  globalThis.document = realRoot2.ownerDocument;
  try { fixYinGanAlign(); } finally { globalThis.document = prevDoc; }
  assert.equal(stats.readCount, 15, `fixYinGanAlign 几何读取精确为 3 行高 + 6宫×2坐标 = 15 次(实测 ${stats.readCount})`);

  assert.equal(stats.writeThenRead, 0, `fixYinGanAlign 全程零「写后重读」强制布局(实测 writeThenRead=${stats.writeThenRead}, 写入 ${stats.writeCount} 次/读取 ${stats.readCount} 次)`);
  assert.ok(stats.writeCount > 20, '确实执行了样式写入');
  assert.deepEqual(snapshotStyles(realRoot2), expected, 'fixYinGanAlign 批读批写后的全部内联样式键值与旧算法逐字节一致');
});

test('scheduleYinGanAlign: 连续排盘调度自动取消上一轮未到期延迟任务, resize 连续触发经 rAF 合帧只跑一次对齐', async (t) => {
  const dom = new JSDOM('<!doctype html><body><div id="x"></div></body>');
  const prevDoc = globalThis.document, prevWin = globalThis.window, prevRAF = globalThis.requestAnimationFrame;
  const prevST = globalThis.setTimeout, prevCT = globalThis.clearTimeout;
  t.after(() => {
    globalThis.document = prevDoc; globalThis.window = prevWin; globalThis.requestAnimationFrame = prevRAF;
    globalThis.setTimeout = prevST; globalThis.clearTimeout = prevCT;
    dom.window.close();
  });
  globalThis.document = dom.window.document;
  globalThis.window = dom.window;
  dom.window.document.fonts = null; // 不触发 fonts.ready 额外分支

  const pending = new Map();
  let nextId = 1, clearedCount = 0;
  globalThis.setTimeout = (fn, ms) => { const id = nextId++; pending.set(id, { fn, ms }); return id; };
  globalThis.clearTimeout = (id) => { if (pending.delete(id)) clearedCount++; };

  scheduleYinGanAlign();
  assert.equal(pending.size, 3, '首次调度排入 10/50/300ms 三个延迟对齐');
  const firstIds = Array.from(pending.keys());
  scheduleYinGanAlign();
  assert.equal(pending.size, 3, '连续第二次调度后待执行任务仍只有最新一组 3 个(不堆积)');
  assert.ok(firstIds.every((id) => !pending.has(id)), '第一次调度的旧延迟任务已被取消');
  assert.ok(clearedCount >= 3, 'clearTimeout 实际取消了旧任务');

  // resize 连续触发 5 次只合并为一个 rAF 回调
  const rafQ = [];
  globalThis.requestAnimationFrame = (cb) => { rafQ.push(cb); return rafQ.length; };
  for (let i = 0; i < 5; i++) dom.window.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(rafQ.length, 1, '同一帧内连续 5 次 resize 只排入 1 个 rAF 对齐任务(合帧节流生效)');
});

