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

test('保存事项输入框: Enter 直接保存, 中文输入法 isComposing/keyCode 229 选字回车不误存', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { JSDOM, VirtualConsole } = await import('jsdom');
  const root = path.resolve(process.cwd());
  const html = fs.readFileSync(path.join(root, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(root, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(200);

  w.localStorage.removeItem('qimen_saved');
  // 1. 中文选字合成态下按 Enter: 不保存
  w.document.getElementById('barSaveBtn').click();
  await sleep(60);
  let inp = w.document.getElementById('sheetSaveName');
  assert.ok(inp);
  inp.value = 'chuxing';
  inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true }));
  inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: false, keyCode: 229 }));
  assert.equal(JSON.parse(w.localStorage.getItem('qimen_saved') || '[]').length, 0, '拼音选字中的回车绝不触发保存');
  assert.ok(w.document.getElementById('sheetSaveName'), '选字回车后输入框仍在未关抽屉');

  // 2. 确认输完文字后按 Enter 保存
  inp.value = '周末出行';
  inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: false, keyCode: 13 }));
  await sleep(360);
  const saved = JSON.parse(w.localStorage.getItem('qimen_saved') || '[]');
  assert.equal(saved.length, 1, '确认文字后回车立即保存一条记录');
  assert.equal(saved[0].title, '周末出行');
  assert.equal(w.document.getElementById('bottomSheet').style.display, 'none', '保存后抽屉正常关闭');
  w.localStorage.removeItem('qimen_saved');
  w.close();
});
