/**
 * ui/toast.js 轻提示单测: 非模态无障碍属性、单例复用、序号令牌防旧 timer 误关新提示与自动隐藏
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('toast: 非 DOM 安全跳过, DOM 下 role/aria-live 属性正确且纯文本防注入', async () => {
  const { showToast } = await import('../qimen_app/js/ui/toast.js?fresh=non-dom-' + Date.now());
  assert.doesNotThrow(() => showToast('无 DOM 环境测试'));

  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  const prevDoc = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const { showToast: show } = await import('../qimen_app/js/ui/toast.js?fresh=dom-' + Date.now());
    show('已保存 <b>测试</b>', 80);
    const el = dom.window.document.getElementById('qmToast');
    assert.ok(el, 'Toast 节点已创建');
    assert.equal(el.getAttribute('role'), 'status', 'role=status 供读屏软件自动播报');
    assert.equal(el.getAttribute('aria-live'), 'polite');
    assert.equal(el.style.pointerEvents, 'none', 'pointer-events:none 不拦截用户点击');
    assert.equal(el.style.display, 'flex');
    assert.equal(el.textContent, '已保存 <b>测试</b>', '消息按纯文本写入不解析为 HTML');
    assert.equal(el.querySelector('b'), null, '不生成注入的 HTML 标签');

    // 竞态测试: 在 20ms 后触发第二个停留 120ms 的新提示; 第一个(80ms)的计时点到来时绝不能误关第二个
    await sleep(20);
    show('第二条提示', 120);
    assert.equal(dom.window.document.querySelectorAll('#qmToast').length, 1, '单例复用只有一个 Toast 节点');
    assert.equal(el.textContent, '第二条提示');
    await sleep(70); // 累计 90ms > 第一条的 80ms
    assert.equal(el.style.display, 'flex', '旧提示的到期时间未误关新提示');
    await sleep(120); // 累计 210ms > 第二条总生命周期
    assert.equal(el.style.display, 'none', '新提示在自身生命周期结束后正常隐藏');
  } finally {
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    dom.window.close();
  }
});
