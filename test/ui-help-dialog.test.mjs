/**
 * ui/help-dialog.js 与金口诀/玄女帮助数据模块守护测试(第 18 轮)
 * 覆盖此前只内嵌在主文件里、未被 core-baseline 覆盖的 14 章教材数据与帮助弹窗交互。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><html><body><button id="btnJinKou"></button></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
dom.window.alert = () => {};
globalThis.alert = () => {};

const { JK_HELP } = await import('../qimen_app/js/ui/help-jk-data.js');
const { XN_HELP } = await import('../qimen_app/js/ui/help-xn-data.js');
const { showHelpDialog, showJinKouHelp, showXuanNvHelp } = await import('../qimen_app/js/ui/help-dialog.js');

test('帮助数据模块: JK_HELP 14 章结构完整且总条目过万, XN_HELP 非空', () => {
  assert.equal(JK_HELP.title, '金口诀');
  assert.equal(JK_HELP.lazy, true);
  assert.equal(JK_HELP.toc, true);
  assert.equal(JK_HELP.blocks.length, 14, '金口诀教材必须为 14 章(13 章正文 + 课例班特别篇)');
  assert.equal(JK_HELP.blocks[0].t, '第一章　预测的原理与阴阳五行');
  assert.equal(JK_HELP.blocks[13].t, '课例班特别篇');
  const totalRows = JK_HELP.blocks.reduce((sum, b) => sum + b.rows.length, 0);
  assert.ok(totalRows > 11000, `总条目数应过万(实际 ${totalRows})`);
  for (const b of JK_HELP.blocks) {
    assert.ok(typeof b.t === 'string' && b.t.length > 0);
    assert.ok(Array.isArray(b.rows) && b.rows.length > 0);
  }

  assert.equal(XN_HELP.title, '玄女十六字诀');
  assert.ok(Array.isArray(XN_HELP.blocks) && XN_HELP.blocks.length > 0);
});

test('金口诀帮助弹窗: lazy 初始只渲染第 1 章, 目录点击切换到第 3 章, 按钮与遮罩关闭', () => {
  document.body.innerHTML = '';
  showJinKouHelp();
  const dlg = document.getElementById('jkHelpDlg');
  assert.ok(dlg, '弹窗已创建');
  const body1 = document.getElementById('jkHelpDlg-body').innerHTML;
  assert.ok(body1.includes('第一章　预测的原理与阴阳五行'));
  assert.ok(!body1.includes('第四章　用神与旺衰'), 'lazy 模式初始不应渲染后续章正文');

  const link3 = dlg.querySelector('[data-help-bi="2"]');
  assert.ok(link3, '目录第 3 项存在');
  link3.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const body3 = document.getElementById('jkHelpDlg-body').innerHTML;
  assert.ok(body3.includes('四位所属图'), '点击目录索引 2 后渲染 blocks[2](第三章 四位所属图)');
  assert.ok(body3.includes(JK_HELP.blocks[2].rows[1]), '正文包含第三章真实条目文本');
  assert.notEqual(body1, body3, '切章后正文 HTML 已变化');
  assert.equal(link3.getAttribute('data-help-on'), '1', '点击的目录项标记为当前章高亮');
  assert.equal(dlg.querySelectorAll('[data-help-on="1"]').length, 1, '目录中最多只有一个高亮章项');

  // 关闭按钮移除
  dlg.querySelector('[data-help-close]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(document.getElementById('jkHelpDlg'), null, '点关闭按钮后弹窗移除');

  // 再次打开后点击遮罩自身关闭
  showJinKouHelp();
  const dlg2 = document.getElementById('jkHelpDlg');
  dlg2.dispatchEvent(new window.MouseEvent('click', { bubbles: false }));
  assert.equal(document.getElementById('jkHelpDlg'), null, '点遮罩后弹窗移除');
});

test('玄女帮助弹窗: 非 lazy 全章渲染与目录滚动定位分支', () => {
  document.body.innerHTML = '';
  showXuanNvHelp();
  const dlg = document.getElementById('xnHelpDlg');
  assert.ok(dlg, '玄女弹窗已创建');
  assert.ok(dlg.outerHTML.includes('玄女十六字诀'));
  // 通用 showHelpDialog 非 lazy 分支显式验证
  const custom = {
    title: '测试非懒加载', head: '副标题', lazy: false, toc: true,
    blocks: [
      { t: '第一节', rows: ['甲'] },
      { t: '第二节', items: [{ z: '词', wx: '木', y: '本义说明' }] },
    ],
  };
  showHelpDialog('testHelpDlg', custom);
  const cdlg = document.getElementById('testHelpDlg');
  assert.ok(document.getElementById('testHelpDlg-s0') && document.getElementById('testHelpDlg-s1'), '非 lazy 渲染带 id 的所有章');
  assert.ok(cdlg.innerHTML.includes('本义说明'), 'items 分支渲染正常');
  const link2 = cdlg.querySelector('[data-help-bi="1"]');
  link2.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); // 非 lazy 分支不报错且不销毁弹窗
  assert.ok(document.getElementById('testHelpDlg'), '非 lazy 目录跳转后弹窗仍在');
  cdlg.querySelector('[data-help-close]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(document.getElementById('testHelpDlg'), null);
  // 清理前面的玄女弹窗
  document.getElementById('xnHelpDlg').querySelector('[data-help-close]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
});
