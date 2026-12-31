/**
 * UI 层 ESM 组件独立测试: ui/palace-dialog.js
 * 特点: 不启动整个应用、不 eval bundle, 只起 jsdom 提供 document,
 * 直接 import 组件并注入 mock deps —— 验证第二阶段 UI 组件「可独立测试」的架构目标。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 组件源码静态纪律: 不读写 window, 不生成内联事件属性(onclick/onchange 等)
const componentSrc = fs.readFileSync(path.join(ROOT, 'qimen_app/js/ui/palace-dialog.js'), 'utf8');
test('palace-dialog 源码纯净性: 零 window 引用、零内联 on* 事件属性字符串', () => {
  const noComments = componentSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*$/gm, '');
  assert.ok(!/\bwindow\b/.test(noComments), '组件内不得直接引用 window(依赖一律由 deps 注入)');
  assert.ok(!/\son(?:click|change|keydown|load|error)=/.test(noComments), '组件模板内不得生成内联事件属性');
});

// 提供 jsdom DOM 环境后动态 import 组件(组件内部只使用 document, 不依赖 window 全局)
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.document = dom.window.document;
globalThis.CSS = dom.window.CSS;
const { createPalaceDialog } = await import('../qimen_app/js/ui/palace-dialog.js');

function makeDeps(overrides = {}) {
  const state = {
    panType: 1,
    xinpanOpened: [],
    lazyCallbacks: [],
    tables: { GONG_FULL: null, SHEN_FULL: { '值符': { text: '概念：值符测试文本\n1、首位标题。说明' } } },
  };
  const deps = {
    getPanType: () => state.panType,
    getPalace: (g) => (state.palaces ? state.palaces['gong' + g] : { shen: '值符', xing: '辅', men: '杜门', tian: '壬', di: '戊', anGan: '丁' }),
    openXinpanEditor: (g) => state.xinpanOpened.push(g),
    wxSpan: (s) => `<i class="wx">${s}</i>`,
    abbrMaps: {
      SHEN_ABBR: { '值符': '符' }, XING_ABBR: { '天辅': '辅' }, MEN_ABBR: { '杜门': '杜' },
    },
    briefs: {
      GONG_INFO: { 4: { name: '巽四宫', wx: '木', key: '风', desc: '简描述' } },
      SHEN_INFO: { '值符': { desc: '值符简介' } }, XING_INFO: {}, MEN_INFO: {},
    },
    ensureGongDetail: (cb) => state.lazyCallbacks.push(cb),
    getDataTable: (name) => state.tables[name],
    ...overrides,
  };
  return { deps, state };
}

function topOverlays() {
  return Array.from(document.body.children).filter((el) => el.style && el.style.position === 'fixed' && el.style.zIndex === '9999');
}

test('盘型守卫: 穿壬(5)不弹窗, 心盘(3)转调 openXinpanEditor', () => {
  document.body.innerHTML = '';
  const { deps, state } = makeDeps();
  const dlg = createPalaceDialog(deps);
  state.panType = 5; dlg.showPalace(4);
  assert.equal(topOverlays().length, 0);
  state.panType = 3; dlg.showPalace(4);
  assert.deepStrictEqual(state.xinpanOpened, [4]);
  assert.equal(topOverlays().length, 0);
});

test('弹窗渲染与交互: 零内联事件、tab 点击切换显隐、懒加载回填、×/遮罩关闭', () => {
  document.body.innerHTML = '';
  const { deps, state } = makeDeps();
  state.panType = 1;
  const dlg = createPalaceDialog(deps);
  dlg.showPalace(4);
  const overlays = topOverlays();
  assert.equal(overlays.length, 1);
  const modal = overlays[0];
  assert.equal(modal.hasAttribute('onclick'), false);
  assert.equal(modal.querySelectorAll('[onclick]').length, 0, '弹窗内不得有任何内联 onclick');

  // 初始 tab 为宫简介: 因 GONG_FULL 未就绪走懒加载提示分支
  const ptabGong = modal.querySelector('.ptab');
  assert.ok(ptabGong.textContent.includes('简描述'));

  // 点击「干支」tab → 只显示干支页
  const tabs = Array.from(modal.querySelectorAll('span[id^="tab_"]'));
  assert.equal(tabs.length, 6);
  tabs[4].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  const shown = Array.from(modal.querySelectorAll('.ptab')).filter((el) => el.style.display === 'block');
  assert.equal(shown.length, 1);
  assert.ok(shown[0].textContent.includes('天盘：'));

  // 点击「八神」tab(索引1) → 展示 SHEN_FULL 格式化内容
  tabs[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  const shenPanel = Array.from(modal.querySelectorAll('.ptab')).filter((el) => el.style.display === 'block')[0];
  assert.ok(shenPanel.textContent.includes('概念：'));
  assert.ok(shenPanel.innerHTML.includes('<b>值符测试文本</b>') || shenPanel.innerHTML.includes('值符测试文本'));

  // 懒加载回调: 模拟 GONG_FULL 加载完成后触发回调, 当前弹窗宫简介内容被回填更新
  state.tables.GONG_FULL = { 4: { text: '概念：完整宫位详解已加载' } };
  assert.equal(state.lazyCallbacks.length, 1);
  state.lazyCallbacks[0]();
  assert.ok(ptabGong.textContent.includes('完整宫位详解已加载'), '懒加载完成后应回填宫详解内容');

  // 点击内容区不关闭
  modal.querySelector('div').lastElementChild.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(topOverlays().length, 1);

  // 点 × 关闭按钮关闭
  const closeBtn = modal.querySelector('div').firstElementChild;
  closeBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(topOverlays().length, 0, '× 按钮应关闭弹窗');
  assert.equal(typeof dom.window.switchPalaceTab, 'undefined', '组件不得挂 window.switchPalaceTab');

  // 再开一次点遮罩背景关闭
  dlg.showPalace(4);
  const m2 = topOverlays()[0];
  m2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(topOverlays().length, 0, '点击遮罩背景应关闭弹窗');
});
