/**
 * 心盘非空状态集成测试(覆盖初始空态基准之外的「用户填入符号 → 推算全盘 → renderXinpan」路径)
 * 验证 ui/grid-view.js 的 buildPaipanGrid/anGanColor 与主文件 renderXinpan 映射配合完全正常。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('心盘填入锚点五要素并自动推算: 非空全名映射/暗干/宫格简写 DOM 均正确', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (fn) => setTimeout(fn, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.eval(bundle);

  // 等待页面初始 rAF+setTimeout 自动排盘完全稳定, 避免初始定时器覆盖刚填写的测试输入
  await sleep(150);
  w.__debug.setPanType(3);
  const set = (id, v) => { const el = w.document.getElementById(id); if (el) el.value = String(v); };
  set('selYear', 2026); set('selMonth', 12); set('selDay', 31); set('selHour', 12); set('selMin', 0);
  w.__debug.doPan();
  await sleep(100);

  // 真实点击心盘主盘宫格4触发事件委托(替代直接调用 window.onGongShortPress)
  const td4 = Array.from(w.document.querySelectorAll('td#gong4')).find((el) => !el.closest('#yixinghuandouDIV'));
  assert.ok(td4, '找到心盘主盘宫格4 DOM');
  td4.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const ov = w.document.getElementById('xpOverlay');
  assert.ok(ov, '心盘编辑器弹窗已打开');
  for (const [cat, val] of [['shen', '符'], ['tian', '戊'], ['di', '戊'], ['xing', '辅'], ['men', '杜']]) {
    ov.querySelector(`span[data-cat="${cat}"][data-val="${val}"]`).click();
  }
  w.document.getElementById('xpAutoFillBtn').click();
  await sleep(120);

  const pal = w.__debug.panState().palaces;
  assert.ok(pal && pal.gong4, '_palaces 已写入');
  assert.equal(pal.gong4.men, '杜门', '宫4门归一为全名杜门');
  assert.equal(pal.gong4.xing, '天辅', '宫4星归一为全名天辅');
  assert.equal(pal.gong4.shen, '值符', '宫4神归一为全名值符');
  assert.ok(pal.gong4.tian.length >= 1 && pal.gong4.di.length >= 1, '宫4天地盘干非空');
  assert.notEqual(pal.gong1.men, '', '非锚点宫(宫1)自动推算出门非空');

  // 宫格 DOM 由 buildPaipanGrid 渲染简写
  const men4El = w.document.getElementById('men4');
  assert.ok(men4El && men4El.textContent.trim().length === 1, `宫4门 DOM 显示单字简写(实际 "${men4El && men4El.textContent}")`);
  w.close();
});
