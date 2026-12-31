/**
 * ui/error-log.js 与 ui/format-util.js 独立单测
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.alert = () => {};

const { logErr, installErrorHandlers } = await import('../qimen_app/js/ui/error-log.js');
const { escHtml } = await import('../qimen_app/js/ui/format-util.js');

test('escHtml: 五种特殊字符全部转义, 防止备份导入 XSS', () => {
  assert.equal(escHtml('<script>alert("x")</script>&\''), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;');
  assert.equal(escHtml(null), '');
  assert.equal(escHtml(undefined), '');
  assert.equal(escHtml(123), '123');
});

test('logErr: localStorage 持久化、30 条滚动截断、角标创建与点击清空', () => {
  localStorage.clear();
  logErr('test', '第一条错误');
  const saved = JSON.parse(localStorage.getItem('qimen_errlog'));
  assert.equal(saved.length, 1);
  assert.ok(saved[0].endsWith('test: 第一条错误'));

  const badge = document.getElementById('errBadge');
  assert.ok(badge && badge.textContent === '⚠', '首次错误后创建 ⚠ 角标');

  for (let i = 0; i < 40; i++) logErr('loop', '错误' + i);
  const after40 = JSON.parse(localStorage.getItem('qimen_errlog'));
  assert.equal(after40.length, 30, '超过 30 条时截断保留最后 30 条');
  assert.ok(after40[29].endsWith('错误39'));

  // 点击角标清空日志与移除角标(clipboard 不存在时也能清本地)
  badge.click();
  assert.equal(localStorage.getItem('qimen_errlog'), null, '点击角标后清空 localStorage 日志');
  assert.equal(document.getElementById('errBadge'), null, '点击后角标自移除');
});

test('installErrorHandlers: 幂等安装 error 与 unhandledrejection 监听', () => {
  localStorage.clear();
  installErrorHandlers();
  installErrorHandlers(); // 二次调用不重复挂载(避免日志双写)
  window.dispatchEvent(new window.ErrorEvent('error', { message: '全局异常测试', filename: 'http://localhost/app.js', lineno: 42 }));
  const log = JSON.parse(localStorage.getItem('qimen_errlog'));
  assert.equal(log.length, 1, '只记录一次未重复挂载');
  assert.ok(log[0].includes('error: 全局异常测试 @app.js:42'));
});
