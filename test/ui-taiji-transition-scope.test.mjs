/**
 * 中宫太极恒驻(taiji-core)作用域守护测试(用户反馈: 时/刻/心互切太极居中很好, 但切山向/命理等信息区多的盘太极悬停不自然)
 * 锁定:
 *  - 时(1)/刻(2)/心(3)三者互切: 不挂 taiji-hold-off, 太极保持恒驻中宫过渡;
 *  - 切往或切出山向(4)/穿壬(5)/命理(6): 新旧快照捕获阶段 body 均带 taiji-hold-off(禁用 taiji-core), vt.ready 后干净移除;
 *  - 连切竞态防护(旧 vt 的迟到回调不误删新 vt 的临时类)与无 startViewTransition 降级即时清理;
 *  - CSS 的 taiji-core 选择器确实受 body:not(.taiji-hold-off) 约束。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('中宫太极恒驻仅在时/刻/心互切生效, 切往/切出山向/穿壬/命理禁用防半空悬停', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.css'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  Object.defineProperty(w.navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36', configurable: true });

  const cssIdx = css.indexOf('view-transition-name:taiji-core');
  assert.ok(cssIdx > 0, 'CSS 含 taiji-core 规则');
  const blockStart = css.lastIndexOf('}', cssIdx) + 1;
  const selBlock = css.slice(blockStart, cssIdx);
  assert.equal((selBlock.match(/body:not\(\.taiji-hold-off\)\.mode-/g) || []).length, 3, 'taiji-core 三条选择器全部受 body:not(.taiji-hold-off) 约束');

  let hasOffBefore = null, hasOffAfter = null;
  const readyResolvers = [];
  w.document.startViewTransition = (updateCb) => {
    hasOffBefore = w.document.body.classList.contains('taiji-hold-off');
    updateCb();
    hasOffAfter = w.document.body.classList.contains('taiji-hold-off');
    const ready = new Promise((r) => readyResolvers.push(r));
    return { ready, finished: ready, skipTransition() {} };
  };

  w.eval(bundle);
  await sleep(160);

  const clickType = (val) => {
    hasOffBefore = null; hasOffAfter = null;
    const input = w.document.querySelector('input[name="panType"][value="' + val + '"]');
    input.onclick.call(input);
  };

  // 1. 时(1) -> 刻(2) -> 心(3) -> 时(1): 不挂 taiji-hold-off, 太极恒驻保留
  for (const target of [2, 3, 1]) {
    clickType(target);
    assert.equal(hasOffBefore, false, `切到 ${target} (时/刻/心内) 不挂 taiji-hold-off`);
    assert.equal(hasOffAfter, false, `切到 ${target} (时/刻/心内) 新快照不带 taiji-hold-off`);
  }

  // 2. 时(1) -> 山向(4) -> 时(1): 双向均禁用太极恒驻, vt.ready 后移除
  clickType(4);
  assert.equal(hasOffBefore, true, '时->山向 捕获旧快照前已挂 taiji-hold-off');
  assert.equal(hasOffAfter, true, '时->山向 新快照捕获时仍挂 taiji-hold-off');
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), true);
  readyResolvers.splice(0).forEach(r => r());
  await sleep(10);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), false, 'vt.ready 后临时类移除');

  clickType(1);
  assert.equal(hasOffBefore, true, '山向->时 旧盘快照禁用 taiji-core');
  assert.equal(hasOffAfter, true, '山向->时 新快照捕获完成前保持禁用');
  readyResolvers.splice(0).forEach(r => r());
  await sleep(10);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), false);

  // 3. 穿壬(5) 与 命理(6) 双向均禁用
  for (const special of [5, 6]) {
    clickType(special);
    assert.equal(hasOffAfter, true, `切到特殊盘 ${special} 禁用 taiji-core`);
    readyResolvers.splice(0).forEach(r => r());
    await sleep(10);
    clickType(2);
    assert.equal(hasOffBefore, true, `从特殊盘 ${special} 切到刻盘也禁用 taiji-core`);
    assert.equal(hasOffAfter, true);
    readyResolvers.splice(0).forEach(r => r());
    await sleep(10);
    assert.equal(w.document.body.classList.contains('taiji-hold-off'), false, `特殊盘 ${special} 往返后无残留类`);
  }

  // 4. 连切竞态: 新 vt 开始后旧 vt 的迟到回调不误删当前临时类
  clickType(4);
  clickType(5);
  const rs = readyResolvers.splice(0);
  rs[1]();
  await sleep(10);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), false, '最新 vt 完成正常移除');
  clickType(4);
  rs[0]();
  await sleep(10);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), true, '旧 vt 迟到回调不会误删当前切换的临时类');
  readyResolvers.splice(0).forEach(r => r());
  await sleep(10);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), false);

  // 5. 降级路径(无 startViewTransition)同步完成立即无残留
  w.document.startViewTransition = undefined;
  clickType(4);
  assert.equal(w.document.body.classList.contains('taiji-hold-off'), false, '降级路径同步完成后临时类立即清理');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});
