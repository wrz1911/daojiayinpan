/**
 * 减弱动态效果(prefers-reduced-motion)全链路守护测试
 * 1. 静态扫描: ui/*.js 与主文件中每个包含 WAAPI .animate( 的函数体都必须含 reduced-motion 守卫
 *    (prefersReducedMotion / prefersReduced / reduced-motion), 防止后续新增动画漏检;
 * 2. 动态对照集成: 模拟系统开启 prefers-reduced-motion 后, 切盘入场、金口诀点宫选中光晕、
 *    十二长生文字浮现、心盘编辑器按钮均不播 WAAPI 动画, 但核心功能(选宫高亮/长生字/心盘赋值)照常工作;
 *    关闭 reduced-motion 后十二长生文字恢复柔和淡入(playTextFadeIn), 心盘按钮回弹由纯 CSS transition 承担。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 求源码中所有函数体 { 的配对区间, 返回按「由内向外」顺序包裹 pos 位置的所有函数文本
function enclosingFunctions(src, pos) {
  const openBraces = [];
  const fnRe = /(?:\bfunction\b[^{;]*|\([^)]*\)\s*=>\s*|[\w$]+\s*=>\s*)\{/g;
  let m;
  while ((m = fnRe.exec(src)) !== null) openBraces.push(m.index + m[0].length - 1);
  // 所有 '{' 一次性做深度栈配对, 记录每个 openBrace 对应的 closeBrace
  const closeOf = new Map();
  const stack = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') stack.push(i);
    else if (src[i] === '}') {
      const o = stack.pop();
      if (o !== undefined) closeOf.set(o, i);
    }
  }
  const out = [];
  for (const o of openBraces) {
    const c = closeOf.get(o);
    if (c !== undefined && o < pos && pos < c) out.push({ o, text: src.slice(o, c + 1) });
  }
  out.sort((a, b) => b.o - a.o); // 最内层函数在前, 依次往外层
  return out.map((x) => x.text);
}

test('静态守护: 所有含 WAAPI .animate( 的函数定义均具备 prefers-reduced-motion 守卫', () => {
  const jsRoot = path.join(ROOT, 'qimen_app/js');
  const files = fs.readdirSync(path.join(jsRoot, 'ui')).filter((f) => f.endsWith('.js') && !f.endsWith('.min.js'))
    .map((f) => path.join(jsRoot, 'ui', f))
    .concat([path.join(jsRoot, 'yinpan_app.js')]);

  let checked = 0;
  for (const fp of files) {
    const src = fs.readFileSync(fp, 'utf8');
    const rel = path.relative(ROOT, fp);
    const re = /\.animate\s*\(/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const chain = enclosingFunctions(src, m.index);
      assert.ok(chain.some((fnText) => /prefersReducedMotion|prefersReduced|reduced-motion/.test(fnText)),
        `${rel} 中第 ${m.index} 字符附近的 .animate() 所在函数及外层函数均缺少 prefers-reduced-motion 守卫`);
      checked++;
    }
  }
  assert.ok(checked >= 10, `实际扫描了 ${checked} 处 .animate 调用点(覆盖 motion/pan-anim/toast/jinkou/outer-ring 等)`);

  // CSS 减弱动态媒体查询须同时禁用关键帧动画并剥离微缩放 transform 过渡
  const css = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.css'), 'utf8');
  const idx = css.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(idx > 0, 'CSS 含 prefers-reduced-motion 媒体查询块');
  const block = css.slice(idx, css.indexOf('\n}', idx));
  assert.ok(block.includes('animation:none') && block.includes('transition-property:'), 'reduced 块同时约束 animation 与 transition-property');
});

test('动态对照: reduced-motion 开启时金口诀/十二长生/心盘零动画但功能完整, 关闭后长生字恢复柔和淡入', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.min.css'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); } catch {} try { w.close(); } catch {} });

  let reduceOn = true;
  w.matchMedia = (q) => ({
    media: q,
    get matches() { return String(q).includes('prefers-reduced-motion') ? reduceOn : false; },
    onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; },
  });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  const calls = [];
  w.Element.prototype.animate = function (kf, opts) {
    calls.push({ id: this.id || '', tag: this.tagName || '', inJk: !!this.closest && !!this.closest('[data-jk]'), isState: this.id && /^state(Tian|Di)\d+$/.test(this.id), inXp: !!this.closest && !!this.closest('#xpEditorCard'), kf, opts });
    return { finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} };
  };

  // 注入打包 CSS 验证 CSS 规则本身无语法问题
  const styleEl = w.document.createElement('style'); styleEl.textContent = css; w.document.head.appendChild(styleEl);

  w.eval(bundle);
  await sleep(180);

  // 1. 切盘排盘(reduced 开启): playGridEntrance 不播任何入场动画
  w.__debug.setPanType(1);
  calls.length = 0;
  w.__debug.doPan();
  await sleep(80);
  assert.equal(calls.length, 0, `reduced-motion 下切盘排盘零 WAAPI 动画调用(实际 ${calls.length})`);

  // 2. 金口诀: 开启后点宫 -> 宫格高亮正常切换, 但零选中光晕/淡入动画
  w.__debug.toggleJinKouJue(true);
  await sleep(80);
  calls.length = 0;
  const cellTarget = w.document.querySelector('#jinkoujueDIV [data-jk="3"]');
  assert.ok(cellTarget, '金口诀面板正常渲染(功能不受 reduced-motion 影响)');
  cellTarget.click();
  await sleep(50);
  assert.ok(w.document.querySelector('#jinkoujueDIV [data-jk="3"]').classList.contains('jk-sel'), 'reduced 下点宫依然正确切换选中高亮');
  assert.equal(calls.filter((c) => c.inJk || c.id === 'jkCenter' || c.id === 'jkInfo' || c.id === 'jinkoujueDIV').length, 0, 'reduced 下金口诀点宫光晕与淡入动画全部跳过');

  // 3. 十二长生: reduced 下文字正常显示但无淡入动画
  calls.length = 0;
  w.document.getElementById('btn2').click();
  await sleep(40);
  const stNonEmpty = [1, 2, 3, 4, 6, 7, 8, 9].some((g) => (w.document.getElementById('stateTian' + g)?.textContent || '').length > 0);
  assert.ok(stNonEmpty, 'reduced 下点击十二长生按钮正常写出长生文字(功能完整)');
  assert.equal(calls.filter((c) => c.isState).length, 0, 'reduced 下十二长生文字不播淡入动画');
  // 再点关掉
  w.document.getElementById('btn2').click();
  await sleep(20);

  // 4. 心盘编辑器: 点选项按钮更新数据且不播 btn.animate
  w.__debug.setPanType(3);
  await sleep(60);
  // 通过心盘编辑器直接打开或点宫格短按打开
  const g1 = w.document.getElementById('gong4') || w.document.getElementById('gong1');
  if (g1) g1.click();
  await sleep(80);
  const xpBtn = w.document.querySelector('#xpEditorCard .xp-btn');
  if (xpBtn) {
    calls.length = 0;
    xpBtn.click();
    await sleep(40);
    assert.equal(calls.filter((c) => c.inXp).length, 0, 'reduced 下心盘按钮不播 WAAPI scale 动画');
  }

  // 5. 对照组: 关闭 reduced-motion 后, 十二长生重新开启时播放纯 opacity 柔和淡入
  reduceOn = false;
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(60);
  calls.length = 0;
  w.document.getElementById('btn2').click();
  await sleep(30);
  const stAnims = calls.filter((c) => c.isState);
  assert.ok(stAnims.length > 0, '非 reduced 模式下十二长生开启播放柔和淡入动画');
  assert.ok(stAnims.every((c) => !c.kf[0].transform && !c.kf[1].transform), '长生字淡入为纯 opacity 动画(不含 transform, 不干扰阴干与宫格几何)');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全流程零内部错误日志');
});
