/**
 * ui/grid-events.js 宫格事件委托独立单测(node --test + jsdom)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!DOCTYPE html><html><body>
  <div id="panWrap">
    <table><tr><td id="gong4"><div class="pan-cell"><span id="shen4">符</span></div></td></tr></table>
  </div>
  <div id="yixinghuandouDIV">
    <table><tr><td id="gong4"><span>副盘宫4</span></td></tr></table>
  </div>
  <div id="xiangjuDIV">
    <div class="xj-pan"><table><tr><td id="gong1">选局副盘宫1</span></td></tr></table></div>
  </div>
  <div id="otherDiv"><span id="gong9">非 td 的同 id 元素</span></div>
</body></html>`, { url: 'http://localhost/' });

globalThis.document = dom.window.document;
const { initGridEvents } = await import('../qimen_app/js/ui/grid-events.js');

test('grid-events: 事件委托只响应主盘宫格(排除副盘容器与非 td), 幂等只挂一次监听', () => {
  const calls = [];
  // 第一次初始化(带回调), 第二次重复调用应被幂等忽略(不叠加监听导致双触发)
  initGridEvents({ onShortPress: (g) => calls.push(g) });
  initGridEvents({ onShortPress: (g) => calls.push('第二次回调不应生效:' + g) });

  const fire = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

  // 主盘宫格内部子元素点击 → 冒泡委托触发宫号 4
  fire(document.getElementById('shen4'));
  assert.deepStrictEqual(calls, [4], '主盘宫格子元素点击应冒泡触发一次宫号 4');

  // 移星换斗副盘容器内宫格 → 忽略
  fire(document.querySelector('#yixinghuandouDIV td#gong4 span'));
  assert.deepStrictEqual(calls, [4], '移星换斗副盘宫格不应触发主盘回调');

  // 向角度选局副盘容器内宫格 → 忽略
  fire(document.querySelector('#xiangjuDIV td#gong1'));
  assert.deepStrictEqual(calls, [4], '向角度选局副盘宫格不应触发主盘回调');

  // 非 td 元素(id="gong9" 的 span) → 忽略
  fire(document.getElementById('gong9'));
  assert.deepStrictEqual(calls, [4], '非 td 宫格元素不应触发');

  // 参数校验: 未传合法回调的首次初始化会抛错(此处已初始化, 验证幂等保护生效)
  assert.doesNotThrow(() => initGridEvents());
});
