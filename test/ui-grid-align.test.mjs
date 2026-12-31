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
import { syncPanRowHeights, alignYinGan } from '../qimen_app/js/ui/grid-align.js';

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
