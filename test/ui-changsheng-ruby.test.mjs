/**
 * 十二长生「拼音式注音」测试(用户反馈: 参考新版原生 yinpanqimen 悬浮在天干上方, 双干/寄干单独分列)
 * 锁定:
 *  - 注音写入 stateTian/stateDi 绝对定位悬浮层(不占宫格行高, 容器不施加 transform)
 *  - 单干一列居中, 双干/寄干拆成各自独立的 span 列, 每列词与对应干字一一对应(顺序正确, 不混串)
 *  - 关闭后 innerHTML 清空且恢复初始占位样式; reduced-motion 下文字照常显示且零动画
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('长生状态拼音式注音: 悬浮干上方不占行高, 双干/寄干单独分列一一对应, 关闭清空', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.close(); } catch {} });
  let reduceOn = false;
  w.matchMedia = (q) => ({ media: q, get matches() { return String(q).includes('prefers-reduced-motion') ? reduceOn : false; }, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  const animCalls = [];
  w.HTMLElement.prototype.animate = function (kf, opts) { animCalls.push({ id: this.id, kf, opts }); return { finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} }; };
  w.eval(bundle);
  await sleep(160);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(80);

  // 在宿主 document 上渲染宫格 DOM, 再加载独立 ESM 实例以注入双干/寄干受控 palaces
  globalThis.window = w;
  globalThis.document = w.document;
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const outer = await import(pathToFileURL(path.join(ROOT, 'qimen_app/js/ui/outer-ring.js')).href);
  const { CHANGSHENG, CS_IDX } = await import(pathToFileURL(path.join(ROOT, 'qimen_app/js/core/constants.js')).href);

  // 构造含单干、双干天盘、寄干地盘的受控数据, 先让 DOM 文本与 mock 对齐以便字宽推算
  const mock = {
    gong4: { tian: '丙戊', di: '壬己' },
    gong9: { tian: '庚', di: '辛癸' },
    gong1: { tian: '癸', di: '丁' },
  };
  for (const g of [4, 9, 1]) {
    const m = mock['gong' + g];
    w.document.getElementById('tian' + g).textContent = m.tian;
    w.document.getElementById('di' + g).textContent = m.di;
  }
  // 其余宫在 mock 中置空干, 验证空干宫不报错且注音层收起
  for (let g = 1; g <= 9; g++) {
    if (g === 5 || mock['gong' + g]) continue;
    mock['gong' + g] = { tian: '', di: '' };
  }
  outer.initOuterRing({
    getPalaces: () => mock,
    getKongGongs: () => ({}),
  });

  // 1. 开启长生: 双干丙戊 → 两列独立 span, 各对应 CHANGSHENG[丙]/CHANGSHENG[戊] 在巽4 的状态
  animCalls.length = 0;
  outer.showState();
  assert.equal(w.document.getElementById('btn2').classList.contains('on'), true, 'btn2 开启高亮');

  const st4 = w.document.getElementById('stateTian4');
  const sd4 = w.document.getElementById('stateDi4');
  const tSpans = st4.querySelectorAll('span');
  const dSpans = sd4.querySelectorAll('span');
  assert.equal(tSpans.length, 2, '天盘双干丙戊拆成 2 个独立注音列');
  assert.equal(dSpans.length, 2, '地盘寄干壬己拆成 2 个独立注音列');
  assert.equal(tSpans[0].textContent, CHANGSHENG['丙'][CS_IDX[4]], '第1列对应天盘第1干「丙」的长生');
  assert.equal(tSpans[1].textContent, CHANGSHENG['戊'][CS_IDX[4]], '第2列对应天盘第2干「戊」的长生');
  assert.equal(dSpans[0].textContent, CHANGSHENG['壬'][CS_IDX[4]], '第1列对应地盘第1干「壬」的长生');
  assert.equal(dSpans[1].textContent, CHANGSHENG['己'][CS_IDX[4]], '第2列对应寄干「己」的长生');
  assert.notEqual(tSpans[0].style.left, tSpans[1].style.left, '两列分列中心位置不同不重叠');

  // 单干一列; 容器为绝对定位悬浮、无 transform 干扰字位
  assert.equal(w.document.getElementById('stateTian9').querySelectorAll('span').length, 1, '单干庚为 1 列');
  assert.equal(w.document.getElementById('stateDi9').querySelectorAll('span').length, 2, '寄干辛癸为 2 列');
  assert.ok(st4.style.position === 'absolute' && st4.style.pointerEvents === 'none', '注音层绝对定位悬浮且不拦截点击');
  assert.ok(!st4.style.transform, '注音容器自身不带 transform(与位置计算互不干扰)');
  assert.ok(!st4.style.bottom || st4.style.bottom === '', '注音 top 由干字位置动态计算而非写死底部百分比');
  assert.equal(w.document.getElementById('stateTian1').querySelector('span').textContent, CHANGSHENG['癸'][CS_IDX[1]], '坎1 癸长生词查表正确');
  assert.equal(w.document.getElementById('stateTian2').innerHTML, '', '空干宫不生成多余注音');
  assert.ok(animCalls.length > 0 && animCalls.every((c) => /^state(Tian|Di)\d+$/.test(c.id) && !c.kf[0].transform), '开启时注音容器播放纯 opacity 柔和淡入');

  // 2. 关闭长生: 全部清空并恢复初始占位样式
  outer.showState();
  assert.equal(w.document.getElementById('btn2').classList.contains('on'), false);
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    assert.equal(w.document.getElementById('stateTian' + g).innerHTML, '', '关闭后 stateTian 清空');
    assert.equal(w.document.getElementById('stateDi' + g).innerHTML, '', '关闭后 stateDi 清空');
  }
  assert.ok(st4.style.cssText.includes('top:25%') || st4.style.top === '25%', '关闭后 stateTian 恢复初始占位定位');

  // 3. reduced-motion 下重新开启: 文字与分列照常完整, 零 WAAPI 动画
  reduceOn = true;
  animCalls.length = 0;
  outer.showState();
  assert.equal(st4.querySelectorAll('span').length, 2, 'reduced 下双干注音照常完整显示');
  assert.equal(animCalls.filter((c) => /^state(Tian|Di)\d+$/.test(c.id)).length, 0, 'reduced 下零注音动画');
  outer.showState();

  // 4. 模拟真实宫格几何: 干字紧贴宫格左边框(距内左边线仅 1.5px), 注音绝不碰左/右/上/下边框且两列互不重叠
  reduceOn = false;
  const cellLeftAbs = 100, cellTopAbs = 200, cellW = 90, cellH = 88;
  const tdEl = st4.closest('td') || st4.parentNode;
  const opEl = st4.offsetParent || st4.parentNode; // 与产品代码 _renderCsRuby 相同的定位祖先口径
  const origTdRect = tdEl.getBoundingClientRect;
  const origOpRect = opEl.getBoundingClientRect;
  const rectBox = (l, t, w, h) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
  tdEl.getBoundingClientRect = () => rectBox(cellLeftAbs, cellTopAbs, cellW, cellH);
  opEl.getBoundingClientRect = () => rectBox(cellLeftAbs, cellTopAbs, cellW, cellH); // 宫格 td 即定位盒(与真实布局一致)
  const origRangeCreate = w.document.createRange;
  const origThRect = w.document.getElementById('tian4').getBoundingClientRect;
  const origDhRect = w.document.getElementById('di4').getBoundingClientRect;

  const mkRangeFor = (topBase) => function () {
    let sOff = 0;
    return {
      setStart(node, off) { sOff = off; },
      setEnd() {},
      getBoundingClientRect() {
        const left = cellLeftAbs + 1.5 + (sOff >= 1 ? 14 : 0); // 干字左边缘距宫格内左边线仅 1.5px
        return { left, top: topBase, width: 14, height: 20 };
      }
    };
  };

  for (const [kind, topBase] of [['tian', cellTopAbs + 31], ['di', cellTopAbs + 63]]) {
    const host = kind === 'tian' ? w.document.getElementById('tian4') : w.document.getElementById('di4');
    host.getBoundingClientRect = () => rectBox(cellLeftAbs + 1.5, topBase, 28, 20);
    w.document.createRange = mkRangeFor(topBase);
    outer.resetOuterStates(); // 复位开关确保下一次 showState 为开启
    outer.showState();
    const stEl = w.document.getElementById((kind === 'tian' ? 'stateTian' : 'stateDi') + '4');
    const spans = Array.from(stEl.querySelectorAll('span'));
    assert.equal(spans.length, 2, kind + ' 双干生成 2 个注音列');
    // 统一换算到宫格内框局部坐标: anchor 在 stEl.style.left/top(相对 opEl 即宫格左上角), 子 span 中心相对 anchor 偏移 left
    const leftB = 0, rightB = cellW, topB = 0, bottomB = cellH;
    const boxes = spans.map(sp => {
      const centerLocal = parseFloat(stEl.style.left) + parseFloat(sp.style.left);
      const wNote = Array.from(sp.textContent).length * 8.5;
      const tLocal = parseFloat(stEl.style.top);
      return { l: centerLocal - wNote / 2, r: centerLocal + wNote / 2, t: tLocal, b: tLocal + 10.5, text: sp.textContent };
    });
    for (const b of boxes) {
      assert.ok(b.l - leftB >= 3.4, `注音「${b.text}」左边缘离宫格左边框 >= 3.5px(实测 ${(b.l - leftB).toFixed(2)})`);
      assert.ok(rightB - b.r >= 3.4, `注音「${b.text}」右边缘离宫格右边框 >= 3.5px(实测 ${(rightB - b.r).toFixed(2)})`);
      assert.ok(b.t - topB >= 1.9, `注音「${b.text}」顶边离宫格上边框 >= 2px(实测 ${(b.t - topB).toFixed(2)})`);
      assert.ok(bottomB - b.b >= 1.9, `注音「${b.text}」底边离宫格下边框 >= 2px(实测 ${(bottomB - b.b).toFixed(2)})`);
    }
    assert.ok(boxes[1].l - boxes[0].r >= 0.9, '两列注音词互不重叠且有净间距(实测缝 ' + (boxes[1].l - boxes[0].r).toFixed(2) + 'px)');
    // 位置贴近性守护: 左列中心必须贴近第1干中心(1.5+7=8.5), 右列贴近第2干中心(22.5), 禁止因坐标系错误飞偏到宫格远端
    const c0 = boxes[0].l + (boxes[0].r - boxes[0].l) / 2;
    const c1 = boxes[1].l + (boxes[1].r - boxes[1].l) / 2;
    assert.ok(Math.abs(c0 - 8.5) <= 6, `左列注音中心贴近第1干中心(干中心8.5, 实测注音中心${c0.toFixed(1)})`);
    assert.ok(Math.abs(c1 - 22.5) <= 11, `右列注音中心贴近第2干中心(干中心22.5, 实测注音中心${c1.toFixed(1)})`);
    // 再补验单干场景: 单干双字词在紧贴左边线时也不碰框
    mock.gong4.tian = kind === 'tian' ? '丙' : mock.gong4.tian;
    if (kind === 'tian') {
      w.document.getElementById('tian4').getBoundingClientRect = () => rectBox(cellLeftAbs + 1.5, topBase, 14, 20);
      outer.resetOuterStates();
      outer.showState();
      const stOne = w.document.getElementById('stateTian4');
      const spOne = stOne.querySelector('span');
      const wNote = Array.from(spOne.textContent).length * 8.5;
      const centerLocal = parseFloat(stOne.style.left) + parseFloat(spOne.style.left);
      assert.ok(centerLocal - wNote / 2 >= 3.4, '单干双字注音左边缘离左边框 >= 3.5px');
      assert.ok(cellW - (centerLocal + wNote / 2) >= 3.4, '单干双字注音右边缘离右边框 >= 3.5px');
      mock.gong4.tian = '丙戊'; // 还原
    }
    outer.showState();
  }
  tdEl.getBoundingClientRect = origTdRect;
  opEl.getBoundingClientRect = origOpRect;
  w.document.getElementById('tian4').getBoundingClientRect = origThRect;
  w.document.getElementById('di4').getBoundingClientRect = origDhRect;
  w.document.createRange = origRangeCreate;
  outer.resetOuterStates();

  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部异常日志');
});
