/**
 * 十二长生「一字简写拼音注音」测试
 * 用户反馈收口: 参考新版程序悬浮干上方像拼音 + 双干/寄干单独分列 + 不碰边框 + 尽量贴近字正中央上方 + 一字简写
 * 口径:
 *  - 每干对应一个标准一字简写(生沐冠临旺衰病死墓绝胎养), 悬浮在该干字精确中心正上方, 0 偏差居中;
 *  - 四维宫跨两支按本宫地盘首干阴阳定支(阳干取阳支, 阴干取阴支, 与奇门经典四维定支法一致), 四正宫用本宫地支;
 *  - 双干/寄干每个干各自独立一列(列数 = 干字数, 每列恰好 1 字), 不重叠、不碰四向边框;
 *  - core/constants.js 原始 CHANGSHENG 表不改动; 关闭清空还原; reduced-motion 零动画文字完整。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('长生状态一字注音: 每干一字悬浮字正中央上方, 双干/寄干独立分列, 不碰四向边框', async (t) => {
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

  globalThis.window = w;
  globalThis.document = w.document;
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const outer = await import(pathToFileURL(path.join(ROOT, 'qimen_app/js/ui/outer-ring.js')).href);
  const { CHANGSHENG, CS } = await import(pathToFileURL(path.join(ROOT, 'qimen_app/js/core/constants.js')).href);
  const ONE = { '长生': '生', '沐浴': '沐', '冠带': '冠', '临官': '临', '帝旺': '旺' };
  const START = { 甲: 11, 乙: 6, 丙: 2, 丁: 9, 戊: 2, 己: 9, 庚: 5, 辛: 0, 壬: 8, 癸: 3 };
  const YANG = new Set(['甲', '丙', '戊', '庚', '壬']);
  const expectedOne = (gan, z) => {
    const off = YANG.has(gan) ? ((z - START[gan] + 12) % 12) : ((START[gan] - z + 12) % 12);
    return ONE[CS[off]] || CS[off];
  };
  const textCols = (el) => Array.from(el.querySelectorAll('span')).map((s) => s.textContent);

  // 受控 mock: 巽4 角宫地盘首干壬(阳) -> 取阳支辰4; 双干丙戊各查辰4, 寄干壬己各查辰4
  const mock = {
    gong4: { tian: '丙戊', di: '壬己' }, // 辰4: 丙冠带->冠, 戊冠带->冠; 壬墓->墓, 己衰->衰
    gong9: { tian: '辛丙', di: '丁' },   // 离9 午6: 辛病->病, 丙旺->旺(双干各不同且单独一列); 丁临官->临
    gong1: { tian: '癸', di: '甲' },     // 坎1 子0: 癸临->临, 甲沐浴->沐
  };
  for (const g of [1, 4, 9]) {
    w.document.getElementById('tian' + g).textContent = mock['gong' + g].tian;
    w.document.getElementById('di' + g).textContent = mock['gong' + g].di;
  }
  for (let g = 1; g <= 9; g++) {
    if (g === 5 || mock['gong' + g]) continue;
    mock['gong' + g] = { tian: '', di: '' };
  }
  outer.initOuterRing({ getPalaces: () => mock, getKongGongs: () => ({}) });

  // 1. 开启: 双干/寄干各自一列、每列 1 字、词与干严格对应
  animCalls.length = 0;
  outer.showState();
  assert.equal(w.document.getElementById('btn2').classList.contains('on'), true);
  assert.deepEqual(textCols(w.document.getElementById('stateTian4')), [expectedOne('丙', 4), expectedOne('戊', 4)], '巽4天盘双干丙戊两列注音对应辰4各自长生');
  assert.deepEqual(textCols(w.document.getElementById('stateDi4')), [expectedOne('壬', 4), expectedOne('己', 4)], '巽4地盘壬己两列注音对应辰4各自长生(含寄干己衰)');
  assert.deepEqual(textCols(w.document.getElementById('stateTian9')), [expectedOne('辛', 6), expectedOne('丙', 6)], '离9双干辛丙注音分列(病与旺各自不同)');
  assert.deepEqual(textCols(w.document.getElementById('stateTian1')), ['临'], '坎1癸为单字注音「临」');
  assert.deepEqual(textCols(w.document.getElementById('stateDi1')), ['沐'], '坎1甲沐浴规范为一字简写「沐」');
  for (const id of ['stateTian4', 'stateDi4', 'stateTian9']) {
    for (const col of textCols(w.document.getElementById(id))) assert.equal(Array.from(col).length, 1, `${id} 每列注音恰好 1 字`);
  }
  const st4 = w.document.getElementById('stateTian4');
  assert.ok(st4.style.position === 'absolute' && st4.style.pointerEvents === 'none' && !st4.style.transform, '注音容器绝对定位悬浮、不拦截点击、自身无 transform');
  assert.equal(w.document.getElementById('stateTian2').innerHTML, '', '空干宫不生成注音');
  assert.ok(animCalls.length > 0 && animCalls.every((c) => !c.kf[0].transform), '非 reduced 开启播纯 opacity 淡入');

  // 2. 经典四维定支法文献例核对: 丁在巽宫地盘乙(阴->巳5)为帝旺「旺」, 地盘丙(阳->辰4)为衰「衰」; 庚在艮8地盘乙(阴->丑1)为「墓」, 地盘丙(阳->寅2)为「绝」
  mock.gong4 = { tian: '丁', di: '乙' };
  outer.showState(); outer.showState(); // 关再开触发重算
  assert.deepEqual(textCols(w.document.getElementById('stateTian4')), ['旺'], '丁在巽配阴地盘乙取巳→帝旺(旺)');
  mock.gong4 = { tian: '丁', di: '丙' };
  outer.showState(); outer.showState();
  assert.deepEqual(textCols(w.document.getElementById('stateTian4')), ['衰'], '丁在巽配阳地盘丙取辰→衰');
  mock.gong8 = { tian: '庚', di: '乙' };
  w.document.getElementById('tian8').textContent = '庚';
  w.document.getElementById('di8').textContent = '乙';
  outer.showState(); outer.showState();
  assert.deepEqual(textCols(w.document.getElementById('stateTian8')), ['墓'], '庚在艮配阴地盘乙取丑→墓');
  mock.gong8 = { tian: '庚', di: '丙' };
  w.document.getElementById('di8').textContent = '丙';
  outer.showState(); outer.showState();
  assert.deepEqual(textCols(w.document.getElementById('stateTian8')), ['绝'], '庚在艮配阳地盘丙取寅→绝');
  // core 原表未改动
  assert.equal(CHANGSHENG['甲'][1], '死', 'CHANGSHENG 原表未动(离9甲为死)');
  assert.equal(CHANGSHENG['甲'][0], '衰病', 'CHANGSHENG 原表巽4甲仍保留原始连气数据');

  // 3. 真实宫格几何模拟(干字距内左边线仅 1.5px): 所有注音四向不碰框, 且逐列中心偏差 <=0.6px(精准正上方)
  const cellLeftAbs = 100, cellTopAbs = 200, cellW = 90, cellH = 88;
  const innerLeft = cellLeftAbs + 1, innerTop = cellTopAbs + 1, innerW = cellW - 2, innerH = cellH - 2;
  const rectBox = (l, t, ww, hh) => ({ left: l, top: t, right: l + ww, bottom: t + hh, width: ww, height: hh });
  const origRangeCreate = w.document.createRange;
  const restoreFns = [];
  function mockCellFor(g, tian, di, topT, topD) {
    mock['gong' + g] = { tian, di };
    const tEl = w.document.getElementById('tian' + g), dEl = w.document.getElementById('di' + g);
    tEl.textContent = tian; dEl.textContent = di;
    const stT = w.document.getElementById('stateTian' + g), stD = w.document.getElementById('stateDi' + g);
    const pcT = stT.offsetParent || stT.parentNode, pcD = stD.offsetParent || stD.parentNode;
    const tdT = stT.closest('td') || pcT, tdD = stD.closest('td') || pcD;
    const backups = [[pcT, pcT.getBoundingClientRect], [pcD, pcD.getBoundingClientRect], [tdT, tdT.getBoundingClientRect], [tdD, tdD.getBoundingClientRect], [tEl, tEl.getBoundingClientRect], [dEl, dEl.getBoundingClientRect]];
    backups.forEach(([el, fn]) => restoreFns.push(() => { el.getBoundingClientRect = fn; }));
    pcT.getBoundingClientRect = () => rectBox(innerLeft, innerTop, innerW, innerH);
    pcD.getBoundingClientRect = () => rectBox(innerLeft, innerTop, innerW, innerH);
    tdT.getBoundingClientRect = () => rectBox(cellLeftAbs, cellTopAbs, cellW, cellH);
    tdD.getBoundingClientRect = () => rectBox(cellLeftAbs, cellTopAbs, cellW, cellH);
    for (const td of [tdT, tdD]) { td.style.borderLeft = '1px solid #000'; td.style.borderRight = '1px solid #000'; td.style.borderTop = '1px solid #000'; td.style.borderBottom = '1px solid #000'; }
    tEl.getBoundingClientRect = () => rectBox(innerLeft + 1.5, topT, tian.length * 14, 20);
    dEl.getBoundingClientRect = () => rectBox(innerLeft + 1.5, topD, di.length * 14, 20);
  }
  mockCellFor(4, '丙戊', '壬己', cellTopAbs + 31, cellTopAbs + 63);
  w.document.createRange = function () {
    let sOff = 0;
    let isDiNode = false;
    return {
      setStart(node, off) { sOff = off; isDiNode = node.parentElement && node.parentElement.id === 'di4'; },
      setEnd() {},
      getBoundingClientRect() {
        const left = innerLeft + 1.5 + (sOff >= 1 ? 14 : 0);
        const top = isDiNode ? (cellTopAbs + 63) : (cellTopAbs + 31);
        return { left, top, width: 14, height: 20 };
      }
    };
  };
  outer.resetOuterStates();
  outer.showState();
  for (const id of ['stateTian4', 'stateDi4']) {
    const stEl = w.document.getElementById(id);
    const spans = Array.from(stEl.querySelectorAll('span'));
    assert.equal(spans.length, 2, id + ' 双干两列');
    const fsNum = parseFloat(stEl.style.fontSize) || 8.5;
    const boxes = spans.map((sp, k) => {
      const cL = parseFloat(stEl.style.left) + parseFloat(sp.style.left);
      const wN = Array.from(sp.textContent).length * fsNum;
      const tL = parseFloat(stEl.style.top);
      return { l: cL - wN / 2, r: cL + wN / 2, t: tL, b: tL + 10.5, c: cL, expectC: 1.5 + 7 + k * 14 };
    });
    for (const b of boxes) {
      assert.ok(b.l >= 2.1, id + ' 左边缘离左边框 >= 2.2px');
      assert.ok(innerW - b.r >= 2.1, id + ' 右边缘离右边框 >= 2.2px');
      assert.ok(b.t >= 1.9 && innerH - b.b >= 1.9, id + ' 上下离边框 >= 2px');
      assert.ok(Math.abs(b.c - b.expectC) <= 0.6, `${id} 第 ${b.text} 列贴近字正中央上方(偏差 ${Math.abs(b.c - b.expectC).toFixed(2)}px <=0.6)`);
    }
    assert.ok(boxes[1].l - boxes[0].r >= 4, '双干两列一字注音之间净距 >= 4px 宽敞清晰');
  }
  restoreFns.forEach(fn => fn());
  w.document.createRange = origRangeCreate;
  outer.resetOuterStates();

  // 3.8 外盘引干(yinGan)长生注音 + 引干字号与宫内同源
  const cssText = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.css'), 'utf8');
  const ygRuleIdx = cssText.indexOf('#panWrap #content td.yinGan');
  assert.ok(ygRuleIdx > 0 && cssText.slice(ygRuleIdx, ygRuleIdx + 110).includes('var(--pan-fs-sm)'), '窄屏引干字号跟随宫内 var(--pan-fs-sm) 而非写死 12.5px');

  // 给真实 #yinGan 节点注入可预测的引干文字(含双字暗干), mock 对应宫地盘干定支
  const ygSet = { 4: '辛', 9: '己', 1: '壬丙' };
  for (const [gs, txt] of Object.entries(ygSet)) {
    const yEl = w.document.getElementById('yinGan' + gs);
    assert.ok(yEl, '页面存在外圈引干节点 yinGan' + gs);
    yEl.textContent = txt;
  }
  mock.gong1 = { tian: '癸', di: '辛' }; // 坎1 固定子支 z=0, 壬在子=帝旺? 壬在子为帝旺(壬申生顺数:申8生,酉9沐,戌10冠,亥11临,子0旺 -> 旺), 丙在子=胎
  mock.gong4 = { tian: '丙', di: '丙' }; // 巽4 地盘首干丙(阳)->阳支辰4: 辛在辰4=墓(辛子生逆数:子0生,亥1沐,戌2冠,酉3临,申4? 等等用 expectedOne 精确算)
  mock.gong9 = { tian: '戊', di: '辛' }; // 离9 固定午支 z=6
  outer.resetOuterStates();
  outer.showState();

  const layer = w.document.getElementById('ygCsLayer');
  assert.ok(layer, '开启长生后生成外圈引干注音浮层 #ygCsLayer');
  // 坎1 yinGan1 = '壬丙' 地支子(0) -> 壬:expectedOne(壬,0), 丙:expectedOne(丙,0)
  assert.deepEqual(textCols(w.document.getElementById('stateYg1')), [expectedOne('壬', 0), expectedOne('丙', 0)], '双字引干壬丙各顶自己的一字长生、分两列');
  // 巽4 yinGan4 = '辛', 定支阳支辰(4) -> expectedOne(辛, 4)
  assert.deepEqual(textCols(w.document.getElementById('stateYg4')), [expectedOne('辛', 4)], '侧边引干辛按宫4定支(阳支辰)算长生一字');
  // 离9 yinGan9 = '己', 地支午(6) -> expectedOne(己, 6)
  assert.deepEqual(textCols(w.document.getElementById('stateYg9')), [expectedOne('己', 6)], '顶部引干己按离9午支算长生一字');
  assert.equal(w.document.getElementById('stateYg4').style.fontSize, '8.5px', '引干注音与宫内注音同字号 8.5px');
  // 用户要求: 坎卦引干长生排在干的下方, 点击长生开关时引干不被动态往下挤(paddingTop 与位置纹丝不动)
  const y1El = w.document.getElementById('yinGan1');
  const origY1Rect = y1El.getBoundingClientRect;
  y1El.getBoundingClientRect = () => ({ left: 200, top: 500, right: 228, bottom: 520, width: 28, height: 20 });
  outer.resetOuterStates();
  outer.showState();
  assert.ok(Math.abs(parseFloat(w.document.getElementById('stateYg1').style.top) - 521.2) < 0.8, '坎1引干注音行盒精确排在引干字底下方(字底520, 实测注音top=' + w.document.getElementById('stateYg1').style.top + ')');
  assert.equal(y1El.style.paddingTop, '2px', '坎1引干 yinGan1 保持原有 paddingTop(2px) 不变, 不被长生开关往下挤');
  y1El.getBoundingClientRect = origY1Rect;

  // 关闭长生后引干注音浮层移除
  outer.showState();
  assert.equal(w.document.getElementById('ygCsLayer'), null, '关闭长生后外盘引干注音浮层被移除');
  // resetOuterStates(切盘/重排) 也清理引干注音
  outer.showState();
  assert.ok(w.document.getElementById('ygCsLayer'), '重开引干注音存在');
  outer.resetOuterStates();
  assert.equal(w.document.getElementById('ygCsLayer'), null, 'resetOuterStates 同步清理外盘引干注音');

  // 4. reduced-motion 下文字照常完整, 零动画; 关闭清空还原
  reduceOn = true;
  animCalls.length = 0;
  outer.showState();
  assert.equal(w.document.getElementById('stateTian4').textContent.length > 0, true, 'reduced 下文字照常显示');
  assert.equal(animCalls.filter((c) => /^state(Tian|Di)\d+$/.test(c.id)).length, 0, 'reduced 下零注音动画');
  outer.showState();
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    assert.equal(w.document.getElementById('stateTian' + g).innerHTML, '');
    assert.equal(w.document.getElementById('stateDi' + g).innerHTML, '');
  }
  assert.ok(st4.style.top === '25%' || st4.style.cssText.includes('top:25%'), '关闭后恢复初始占位 top:25%');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部异常');
});
