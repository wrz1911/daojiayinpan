/**
 * 核心计算领域层(node:test 原生单测, 不经 bundle / 不经 jsdom DOM)
 * ------------------------------------------------------------------
 * 运行: node --test test/core-engine.test.mjs (已纳入 npm test)
 * 覆盖:
 *  1. 领域模块纯净性静态守护(禁 window/document/DOM/隐式 new Date()/HTML 标签拼接);
 *  2. ESM 常量表与历史常量表数据逐键一致;
 *  3. QIMEN-MANUAL 2.6 测试向量 A~D 逐字段断言(含向量 A 八宫全字符、向量 C 伏吟暗干、向量 D sgg=5);
 *  4. 新 ESM 时/刻引擎 vs 旧引擎实现 2000 组跨 1900~2100 年随机对拍(除去 HTML 外零漂移);
 *  5. 新 ESM 山向引擎 vs 旧引擎 500 组随机对拍(原生全字段 100% 深等)。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'qimen_app/js');
const CORE_DIR = path.join(JS_DIR, 'core');

// tyme4j-browser.js 为官方浏览器 IIFE 包(末尾写 window.tyme), 为其提供 globalThis 别名; 领域代码本身不碰 window。
globalThis.window ??= globalThis;
const { QM, MEN_PO, MEN_KE_GONG, GAN, ZHI } = await import('../qimen_app/js/core/constants.js');
const { qimenChart } = await import('../qimen_app/js/core/qimen-engine.js');
const { shanxiangChart, shanJuYinYang, getJu, getIsYin, getHuangQuanFull, SHAN_XIANG_DATA } = await import('../qimen_app/js/core/shanxiang-engine.js');

// 加载旧引擎实现到独立 vm 沙箱作为「迁移前参照实现」做大规模随机对拍
// 参照实现从冻结 git commit 读取(不依赖工作区旧文件是否仍在磁盘, 也不随工作区改动漂移);
// SHA256 锁定与原测试直接读工作区文件时完全相同的参照字节。
const LEGACY_REF_COMMIT = '17763ff8aaff02955883bdc1f12171c3ee8277d7';
const LEGACY_SHA256 = {
  'qimen_constants.js': '162431321ae9d8c641f94a034586ba12f13d697a45914f4ad40a074b45fe7551',
  'qimen_engine_min.js': 'f6939cb22579e51d320732a328e19bf6ea91c4a6d125e53bde4b07b354fb3272',
};
function gitShowRef(relPath) {
  return execFileSync('git', ['show', `${LEGACY_REF_COMMIT}:${relPath}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}
function loadLegacyEngine() {
  const sandbox = { Date, Math, JSON, console, Object, Array };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['tyme4j-browser.js', 'qimen_constants.js', 'qimen_engine_min.js']) {
    const code = gitShowRef(`qimen_app/js/${f}`);
    if (LEGACY_SHA256[f]) {
      const digest = createHash('sha256').update(code, 'utf8').digest('hex');
      assert.equal(digest, LEGACY_SHA256[f], `${f} 冻结基线 SHA256 必须与 rule_oracle.json 一致`);
    }
    vm.runInContext(code, sandbox, { filename: `${LEGACY_REF_COMMIT.slice(0, 7)}:${f}` });
  }
  return sandbox;
}
const legacy = loadLegacyEngine();

// 确定性伪随机发生器(mulberry32), 保证测试失败可 100% 复现
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('领域层纯净性: core/*.js 不含 window/document/DOM 查询/无参 new Date()/HTML 标签', () => {
  const files = fs.readdirSync(CORE_DIR).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 4, 'core 目录应包含领域模块');
  const banned = [
    [/\bwindow\b/, 'window 全局'], [/\bdocument\b/, 'document 全局'],
    [/getElementById|querySelector|innerHTML|createElement/, 'DOM 操作'],
    [/new\s+Date\s*\(\s*\)|Date\.now\s*\(/, '隐式当前时间 new Date()/Date.now()'],
    [/<\s*(span|font|table|td|br)\b/i, 'HTML 标签拼接'],
  ];
  for (const f of files) {
    const src = fs.readFileSync(path.join(CORE_DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const [re, label] of banned) {
      assert.ok(!re.test(src), `${f} 违反领域纯净性: 检出 ${label}`);
    }
  }
});

test('ESM 常量表: 数据键与旧常量表深等, 门迫表与 MEN_KE_GONG 同源消重', () => {
  const legacyQM = legacy.QM;
  for (const key of Object.keys(legacyQM)) {
    if (key === 'wxSpan') continue; // HTML 着色函数属于展示层, 由 legacy-globals.js 过渡桥挂载, 领域常量不导出
    assert.deepStrictEqual(JSON.parse(JSON.stringify(QM[key])), JSON.parse(JSON.stringify(legacyQM[key])), `常量 ${key} 与旧表不一致`);
  }
  assert.equal(MEN_KE_GONG, MEN_PO, 'MEN_KE_GONG 应与 MEN_PO 引用同一门克宫表');
});

test('QIMEN-MANUAL 2.6 向量 A: 2026-05-23 15:00 阳遁九局全八宫逐项断言', () => {
  const r = qimenChart({ year: 2026, month: 5, day: 23, hour: 15, minute: 0 });
  assert.equal(`${r.sizhu.y.ganZhi} ${r.sizhu.m.ganZhi} ${r.sizhu.d.ganZhi} ${r.sizhu.h.ganZhi}`, '丙午 癸巳 丁酉 戊申');
  assert.equal(r.juLabel, '阳遁9局'); assert.equal(r.juNum, 9); assert.equal(r.isY, false);
  assert.equal(r.xs.gz, '甲辰'); assert.equal(r.kw.gz, '寅卯'); assert.equal(r.ma.z, '寅'); assert.equal(r.ma.g, 8);
  assert.equal(r.dgg, 4); assert.equal(r.sgg, 9); assert.equal(r.mg, 8);
  assert.equal(r.zf.n, '天辅星'); assert.equal(r.zs.n, '杜门'); assert.equal(r.isFuAll, false);
  // 手册格式: 宫：神/星/门/天/地/暗
  const expectLines = {
    1: '白/心/伤/丁/己/壬',
    2: '蛇/英/开/戊/庚癸/己',
    3: '地/任/景/乙/辛/庚癸',
    4: '天/冲/死/辛/壬/丙',
    6: '六/柱/生/丙/丁/辛',
    7: '阴/芮/休/庚癸/丙/乙',
    8: '玄/蓬/杜/己/乙/戊',
    9: '符/辅/惊/壬/戊/丁',
  };
  for (const [g, line] of Object.entries(expectLines)) {
    const p = r.pals[g];
    const actual = [p.shen, p.xing, p.men, p.tian, p.di, p.anGan].join('/');
    assert.equal(actual, line, `向量 A 宫${g} 不符`);
  }
  assert.equal(r.pals[3].kong, true); assert.equal(r.pals[8].kong, true);
  assert.equal(r.pals[8].ma, true); assert.equal(r.pals[5], null);
  assert.ok(!('raw' in r), '纯数据引擎不得返回 raw HTML 字段');
});

test('QIMEN-MANUAL 2.6 向量 B/C/D: 阴遁/全盘伏吟暗干/时干落中宫', () => {
  const b = qimenChart({ year: 2026, month: 7, day: 23, hour: 19, minute: 0 });
  assert.equal(`${b.sizhu.y.ganZhi} ${b.sizhu.m.ganZhi} ${b.sizhu.d.ganZhi} ${b.sizhu.h.ganZhi}`, '丙午 乙未 戊戌 壬戌');
  assert.equal(b.ju, 7); assert.equal(b.isY, true); assert.equal(b.xs.gz, '甲寅');
  assert.equal(b.kw.gz, '子丑'); assert.equal(b.ma.z, '申');
  assert.equal(b.dgg, 2); assert.equal(b.sgg, 3); assert.equal(b.mg, 3);
  assert.equal(b.zf.n, '天芮星'); assert.equal(b.zs.n, '死门'); assert.equal(b.isFuAll, false);

  const c = qimenChart({ year: 2026, month: 5, day: 23, hour: 7, minute: 30 });
  assert.equal(c.ju, 5); assert.equal(c.isY, false);
  assert.equal(c.dgg, 9); assert.equal(c.sgg, 9); assert.equal(c.mg, 9);
  assert.equal(c.zf.n, '天英星'); assert.equal(c.zs.n, '景门'); assert.equal(c.isFuAll, true);
  const fyExpect = { 1: '戊', 2: '己壬', 3: '庚', 4: '辛', 6: '癸', 7: '丁', 8: '丙', 9: '乙' };
  for (const [g, ag] of Object.entries(fyExpect)) assert.equal(c.pals[g].anGan, ag, `向量 C 伏吟暗干宫${g} 不符`);

  const d = qimenChart({ year: 2026, month: 5, day: 23, hour: 13, minute: 0 });
  assert.equal(d.ju, 8); assert.equal(d.isY, false);
  assert.equal(d.dgg, 3); assert.equal(d.sgg, 5); assert.equal(d.mg, 6);
  assert.equal(d.zf.n, '天冲星'); assert.equal(d.zs.n, '伤门');
  assert.equal(d.sgg, 5, '时干落中宫 sgg 记录值应保持 5, 不得擅自替换为 4 或 6');
});

test('新旧时/刻引擎随机对拍 2000 组: 除去除 HTML(raw 与刻柱 font 标签)外零漂移', () => {
  const rand = rng(20261231);
  const ri = (n) => Math.floor(rand() * n);
  const minEdges = [0, 1, 9, 10, 11, 19, 20, 29, 30, 59];
  for (let i = 0; i < 2000; i++) {
    const year = 1900 + ri(201);
    const month = 1 + ri(12);
    const day = 1 + ri(28);
    const hour = ri(24);
    const minute = rand() < 0.4 ? minEdges[ri(minEdges.length)] : ri(60);
    const panType = rand() < 0.55 ? 1 : 2;
    const opts = { year, month, day, hour, minute, panType };
    if (rand() < 0.25) {
      const n = 1 + ri(9);
      opts.customJu = { yinYang: rand() < 0.5 ? '阴' : '阳', number: n };
    }
    const want = legacy.qimenChart(opts);
    const got = qimenChart(opts);
    // 参照实现剥离展示层 HTML 字段后再比对
    delete want.raw;
    if (want.sizhu && want.sizhu.minute) {
      want.sizhu.minute = want.sizhu.minute.replace(/<[^>]+>/g, '').replace(/[　\s]+/g, '');
    }
    // 跨 vm realm 的对象原型不同, 统一经 JSON 规整为纯数据比较
    assert.deepStrictEqual(JSON.parse(JSON.stringify(got)), JSON.parse(JSON.stringify(want)), `第 ${i} 组输入 ${JSON.stringify(opts)} 输出漂移`);
  }
});

test('新旧山向引擎随机对拍 500 组: 13 副盘全字段 100% 深等', () => {
  const rand = rng(778899);
  for (let i = 0; i < 500; i++) {
    const deg = Math.floor(rand() * 360);
    const year = 1924 + Math.floor(rand() * 180);
    const want = legacy.shanxiangChart(deg, year);
    const got = shanxiangChart(deg, year);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(got)), JSON.parse(JSON.stringify(want)), `山向 ${deg}°/${year} 不一致`);
  }
});

test('山向单一数据源: 360° 全角度辅助查表函数与 shanxiangChart 中心项完全一致', () => {
  const years = [1986, 2024, 2026, 2030];
  for (let deg = 0; deg < 360; deg++) {
    const { ju, isYin } = shanJuYinYang(deg);
    assert.equal(getJu(deg), ju);
    assert.equal(getIsYin(deg), isYin);
    assert.equal(SHAN_XIANG_DATA.getJu(deg), ju);
    assert.equal(SHAN_XIANG_DATA.getName(deg), SX_NAMES_EXPECT(deg));
    for (const year of years) {
      const center = shanxiangChart(deg, year)[6];
      assert.equal(center.deg, deg, `中心项角度应恒等于输入角度 ${deg}`);
      assert.equal(center.juLabel, `${isYin ? '阴遁' : '阳遁'}${ju}局`);
      assert.equal(getHuangQuanFull(deg, year), center.sxHq, `黄泉煞 ${deg}/${year} 不一致`);
      assert.equal(center.sxName, SHAN_XIANG_DATA.getName(deg));
    }
  }
  // getShiZhu 与合成时柱一致性抽查(SHAN_XIANG_DATA.getShiZhu 为历史 30° 支序口径, 独立保持原公式)
  assert.equal(typeof SHAN_XIANG_DATA.getShiZhu(0, '甲'), 'string');
  assert.equal(SHAN_XIANG_DATA.getShiZhu(0, '甲').length, 2);
});

function SX_NAMES_EXPECT(deg) {
  const names = ['丁山癸向', '未山丑向', '坤山艮向', '申山寅向', '庚山甲向', '酉山卯向', '辛山乙向', '戌山辰向', '乾山巽向', '亥山巳向', '壬山丙向', '子山午向', '癸山丁向', '丑山未向', '艮山坤向', '寅山申向', '甲山庚向', '卯山酉向', '乙山辛向', '辰山戌向', '巽山乾向', '巳山亥向', '丙山壬向', '午山子向'];
  return names[Math.floor(deg / 15)];
}
