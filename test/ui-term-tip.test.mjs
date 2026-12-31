/**
 * ui/term-tip.js 独立单测(工厂注入 mock 数据表, 不加载任何全局 tips 文件)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('term-tip 源码纯净性: 零 window 引用', () => {
  const src = fs.readFileSync(path.join(ROOT, 'qimen_app/js/ui/term-tip.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*$/gm, '');
  assert.ok(!/\bwindow\b/.test(src), 'ui/term-tip.js 不得引用 window(QM 由 ESM import, 表由 getTable 注入)');
});

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.document = dom.window.document;
const { createTermTips } = await import('../qimen_app/js/ui/term-tip.js');

function mockGetTable(name) {
  const tables = {
    SHENSHA_TIPS: { '天乙贵人': { jx: '吉', c: '逢凶化吉', q: '甲戊庚见丑未', g: '甲戊庚牛羊' }, '国印贵人': { jx: '吉', c: '掌印信' } },
    SHISHEN_TIPS: { '正官': { c: '约束规范' } },
  };
  return tables[name] || null;
}

test('termSpan: 吉凶语义色、无释义标记、简称 label 与别名映射', () => {
  const t = createTermTips({ getTable: mockGetTable });
  const good = t.termSpan('神煞', '天乙贵人');
  assert.ok(good.includes('class="term-tap"') && good.includes('data-term-name="天乙贵人"'));
  assert.ok(good.includes('color:var(--sha-ji') && good.includes('font-weight:bold') && good.includes('title="吉·天乙贵人"'));

  // 简称 label 显示盘面简称但 data-term-name 保留全名查询键
  const labelSpan = t.termSpan('十神', '正官', '', '官');
  assert.ok(labelSpan.includes('data-term-name="正官"') && labelSpan.endsWith('>官</span>'));

  // 别名表内归一(国印 → 国印贵人)
  const aliasSpan = t.termSpan('神煞', '国印');
  assert.ok(aliasSpan.includes('title="吉·国印"'), '别名命中带吉凶 title');

  // 不存在词条: 标记 title="暂无释义" 不静默
  const missing = t.termSpan('神煞', '未知神');
  assert.ok(missing.includes('title="暂无释义"'));
});

test('showTermTip 与 install 事件委托: 弹窗内容、别名弹窗、缺失提示与三种关闭方式', () => {
  document.body.innerHTML = '';
  const t = createTermTips({ getTable: mockGetTable });
  t.install();
  t.install(); // 幂等验证(重复 install 不叠加委托, 避免每次点击执行两遍)
  t.showTermTip('神煞', '天乙贵人');
  const ov = document.getElementById('termTipOverlay');
  assert.equal(ov.style.display, 'flex');
  assert.ok(ov.innerHTML.includes('含义') && ov.innerHTML.includes('逢凶化吉') && ov.innerHTML.includes('查法') && ov.innerHTML.includes('古诀'));

  // 别名弹窗
  t.showTermTip('神煞', '国印');
  assert.ok(ov.innerHTML.includes('掌印信') && ov.innerHTML.includes('>国印</span>'), '弹窗标题显示用户点的原名, 内容取别名表');

  // 缺失提示
  t.showTermTip('神煞', '不存在');
  assert.ok(ov.innerHTML.includes('暂无「不存在」的释义'));

  // 点关闭按钮关闭
  document.getElementById('termTipClose').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(ov.style.display, 'none');

  // 点击词条委托触发(即使 install 两次也只开一个正确弹窗) + Esc 关闭
  const span = document.createElement('div');
  span.innerHTML = t.termSpan('十神', '正官');
  document.body.appendChild(span);
  span.firstChild.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(ov.style.display, 'flex');
  assert.ok(ov.innerHTML.includes('约束规范'));
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(ov.style.display, 'none');

  // 点背景关闭
  t.showTermTip('十神', '正官');
  ov.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(ov.style.display, 'none');
});

test('term-tip 返回键关闭栈: 单气泡不堆积, 叠在底层弹窗上时返回先关气泡再关底层', async () => {
  const { closeTopDismissLayer } = await import('../qimen_app/js/ui/dismiss-stack.js');
  while (closeTopDismissLayer()) { /* 清空测试前残留栈项 */ }

  // 底层模拟宫详情弹窗入栈一项
  let baseClosed = 0;
  const popBase = (await import('../qimen_app/js/ui/dismiss-stack.js')).pushDismissLayer(() => { baseClosed++; }, () => baseClosed === 0);

  const t = createTermTips({ getTable: mockGetTable });
  // 连续打开两次术语词条: 栈内只保留一个术语气泡
  t.showTermTip('十神', '正官');
  t.showTermTip('神煞', '天乙贵人');
  const ov = document.getElementById('termTipOverlay');
  assert.equal(ov.style.display, 'flex');

  // 第一次返回: 只关术语气泡, 底层弹窗未关
  assert.equal(closeTopDismissLayer(), true, '返回栈优先消费关闭术语气泡');
  assert.equal(ov.style.display, 'none');
  assert.equal(baseClosed, 0, '术语气泡关闭时底层弹窗保持不动');

  // 第二次返回: 关掉底层弹窗
  assert.equal(closeTopDismissLayer(), true, '第二次返回才关闭底层弹窗');
  assert.equal(baseClosed, 1);
  assert.equal(closeTopDismissLayer(), false, '栈已空不重复触发');
  popBase();
});

test('默认实例直接读取 ESM 数据表(不依赖 QM 挂载): 神煞吉凶与十神释义齐全', async () => {
  const mod = await import('../qimen_app/js/ui/term-tip.js');
  const coreMod = await import('../qimen_app/js/core/constants.js');
  const spanHtml = mod.termSpan('神煞', '天乙贵人');
  assert.ok(spanHtml.includes('title="吉·天乙贵人"'), '默认实例能直接读取 SHENSHA_TIPS 真实数据并标出吉');
  assert.ok(!('SHENSHA_TIPS' in coreMod.QM), 'QM 常量对象上不再挂载 SHENSHA_TIPS 文案表');
  assert.ok(!('SHISHEN_TIPS' in coreMod.QM), 'QM 常量对象上不再挂载 SHISHEN_TIPS 文案表');
});
