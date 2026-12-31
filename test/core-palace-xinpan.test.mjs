/**
 * 宫位四害/门迫标记、移星换斗旋转与心盘推算纯函数单测(node --test)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
// tyme4j-browser.js 浏览器包挂 window.tyme, 先提供 globalThis 别名再动态 import 领域模块
globalThis.window ??= globalThis;
const { MU_RULES, XING_RULES, XM_RULES, recalcPalaceMarks, rotatePalaces } = await import('../qimen_app/js/core/palace-rules.js');
const { xpBuildFw, computeXinpanFill } = await import('../qimen_app/js/core/xinpan-engine.js');
const { qimenChart } = await import('../qimen_app/js/core/qimen-engine.js');

const toPlain = (v) => JSON.parse(JSON.stringify(v));

function makeBasePalaces() {
  const q = qimenChart({ year: 2026, month: 5, day: 23, hour: 15, minute: 0 });
  const out = {};
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    const p = q.pals[g];
    out['gong' + g] = { shen: p.shen, tian: p.tian, di: p.di, xing: p.xing, men: p.men, anGan: p.anGan, isMenPo: false };
  }
  return out;
}

test('palace-rules: 门克宫 isMenPo 与入墓/击刑标记正确, 门名全简写等价', () => {
  const p = {
    gong1: { men: '生门', tian: '戊', di: '辛' },  // 生门(土)在坎1(水)为门克宫; 辛墓在巽4, 坎1不入墓
    gong2: { men: '杜', tian: '乙', di: '癸' },     // 癸墓未在坤2宫 → 地盘入墓 isDiMu
    gong9: { men: '休', tian: '辛', di: '戊' },     // 休门(水)在离9(火)门克宫; 辛在离9击刑
  };
  recalcPalaceMarks(p);
  assert.equal(p.gong1.isMenPo, true);
  assert.equal(p.gong9.isMenPo, true);
  assert.equal(p.gong2.isMenPo, true); // 杜门(木)在坤2(土)同为门克宫
  assert.equal(p.gong9.isTianXing, true);
  assert.equal(p.gong9.isTianXing1, true);
  assert.equal(p.gong2.isDiMu, true);
  assert.equal(p.gong1.isDiMu, false);
  assert.deepStrictEqual(MU_RULES[4], ['辛', '壬']); // 壬墓在巽4
  assert.deepStrictEqual(XING_RULES[4], ['壬', '癸']);
  assert.ok(XM_RULES[8].includes('庚'));
});

test('rotatePalaces: 不可变不改入参, 沿八宫环顺转 8 次完全回到原点', () => {
  const orig = makeBasePalaces();
  const snapshot = JSON.stringify(orig);
  const once = rotatePalaces(orig);
  assert.equal(JSON.stringify(orig), snapshot, 'rotatePalaces 不得修改入参对象');
  assert.equal(once.gong8.men, orig.gong1.men, '宫1内容应顺转至宫8');
  assert.equal(once.gong1.men, orig.gong6.men, '末位宫6内容应顺转至宫1');

  let cur = orig;
  for (let i = 0; i < 8; i++) cur = rotatePalaces(cur);
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    assert.equal(cur['gong' + g].men, orig['gong' + g].men, `转 8 次后宫${g}门应复原`);
    assert.equal(cur['gong' + g].tian, orig['gong' + g].tian, `转 8 次后宫${g}天盘应复原`);
  }
});

test('xinpan-engine: xpBuildFw 阴阳遁飞步序列正确', () => {
  assert.deepStrictEqual(toPlain(xpBuildFw(1, false)), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepStrictEqual(toPlain(xpBuildFw(9, true)), [9, 8, 7, 6, 5, 4, 3, 2, 1]);
  const fw = toPlain(xpBuildFw(5, false));
  assert.equal(new Set(fw).size, 9, '飞步序列应覆盖 1~9 各一次');
});

test('computeXinpanFill: 纯函数不改入参/不写全局, 覆盖阴阳遁/伏吟/各锚点共 200 组确定性可重现', () => {
  globalThis._xpData = undefined; globalThis._xpCalcJu = undefined;
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const G = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];
  for (let i = 0; i < 200; i++) {
    const anchorGong = pick([1, 8, 3, 4, 9, 2, 7, 6]);
    const anchorData = { shen: pick(['符', '蛇', '阴', '六', '白', '玄', '地', '天']), tian: pick(G), di: pick(G), xing: pick(['蓬', '任', '冲', '辅', '英', '芮', '柱', '心']), men: pick(['休', '生', '伤', '杜', '景', '死', '惊', '开']) };
    const params = { anchorData: { ...anchorData }, anchorGong, bgIsYin: i % 2 === 0, sizhuBg: '丙午 癸巳 丁酉 戊申', curIsYin: i % 2 === 0 };
    const snapIn = JSON.stringify(params);
    const r1 = computeXinpanFill(params);
    const r2 = computeXinpanFill(params);
    assert.equal(JSON.stringify(params), snapIn, 'computeXinpanFill 不得修改入参');
    assert.deepStrictEqual(toPlain(r1), toPlain(r2), '相同输入两次计算结果必须一致');
    assert.ok(r1 && typeof r1.juLabel === 'string' && r1.juLabel.endsWith('局'));
    assert.equal(Object.keys(r1.palaces).length, 8, '心盘推算应输出 8 个外圈宫(中宫不直接排)');
    assert.equal(globalThis._xpData, undefined, '不得写全局 _xpData');
    assert.equal(globalThis._xpCalcJu, undefined, '不得写全局 _xpCalcJu');
  }
  assert.equal(computeXinpanFill({ anchorData: { tian: '戊' }, anchorGong: 1, bgIsYin: true }), null, '锚点缺神/地盘干时显式返回 null');
});
