/**
 * 金口诀 / 辅助神煞盘映射 / 命理数据组装 领域层 node:test 单测
 * ------------------------------------------------------------------
 * 验证:
 *  1. 金口诀 jinkoujueChart 直接对拍 C++ 项目权威冻结基准 rule_oracle.json 全部 6 例(逐字段 100% 深等);
 *  2. 新 ESM 金口诀主课与高级起法 vs HEAD 原版 jsdom 参照 400 组随机对拍零差异;
 *  3. 地八神/人八神/玄女映射 vs HEAD 原版 300 组对拍零差异;
 *  4. mingliChart 纯函数无副作用(不污染全局 _palaces/_sizhuObj)、显式 nowYear 必填、与旧版输出契约一致。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORACLE_FILE = '/home/wrz/jing/yinpanqimen-qt/tests/data/rule_oracle.json';
const NOW_YEAR = 2026;

globalThis.window ??= globalThis;
const {
  jinkoujueChart, jinkoujueDun, jinkoujueDifenFrom, jinkoujueYinKe,
  jinkoujueLiuQin, jinkoujueXianQiRenYuan, jinkoujueXianQiGuiShen,
} = await import('../qimen_app/js/core/jinkou-engine.js');
const { buildDiBaShenMap, buildRenBaShenMap, buildXuanNvMap, buildXuanNv4Map } = await import('../qimen_app/js/core/aux-deities.js');
const { mingliChart } = await import('../qimen_app/js/core/mingli-engine.js');
const { computeBaZiDaYun } = await import('../qimen_app/js/core/bazi-dayun.js');

// 固定参照重构前最后一个旧版提交(dae7437), 不随 HEAD 前移失效(否则重构提交后 git HEAD 中已删旧文件导致测试失败)
const REF_COMMIT = 'dae743745be0b80395ed2ca5881f7930256f1ca7';
function gitShow(relPath) {
  return execFileSync('git', ['show', `${REF_COMMIT}:${relPath}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

// 用重构前基线提交 REF_COMMIT 的原版完整脚本在 jsdom 中启动一套「v1.5.1 参照环境」(FakeDate 固定 NOW_YEAR)
function bootHeadDom() {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  class FixedNowDate extends Date {
    constructor(...args) { if (!args.length) super(NOW_YEAR, 11, 14, 12, 0, 0); else super(...args); }
    static now() { return new FixedNowDate().getTime(); }
  }
  w.Date = FixedNowDate;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (fn) => setTimeout(fn, 16);
  const files = [
    'tyme4j-browser.js', 'qimen_boot.js', 'qimen_constants.js', 'qimen_engine_min.js',
    'qimen_chuanren.js', 'qimen_mingli.js', 'qimen_bazi.js',
    'qimen_click_tips.js', 'qimen_shensha_tips.js', 'qimen_term_tips.js', 'yinpan_app.js',
  ];
  for (const f of files) w.eval(gitShow(`qimen_app/js/${f}`));
  return w;
}

const refWin = bootHeadDom();
const toPlain = (v) => JSON.parse(JSON.stringify(v));
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('金口诀 vs 权威冻结 rule_oracle.json: 6 个工程样例全字段 100% 一致', () => {
  if (!fs.existsSync(ORACLE_FILE)) return; // 无 C++ 仓库环境下跳过外部文件对拍(内部对拍仍覆盖)
  const oracle = JSON.parse(fs.readFileSync(ORACLE_FILE, 'utf8'));
  assert.equal(oracle.jinkou.length, 6);
  const wxName = (n) => ['', '水', '木', '火', '土', '金'][n] || '';
  for (const item of oracle.jinkou) {
    const options = { year: item.year, month: item.month, day: item.day, hour: item.hour, minute: item.minute, jiang: item.yue_jiang_mode };
    if (item.difen !== null) options.difen = item.difen;
    const r = jinkoujueChart(options);
    const houses = r.houses.map((h) => ({
      di_fen_index: h.difenIdx, di_fen_zhi: h.difenZhi, di_fen_gan: h.difenGan,
      jiang_zhi_index: h.jiangZhiIdx, ren_yuan: h.renYuan, ren_wu_xing: wxName(h.renWx),
      ren_wang_shuai: h.renWs, gui_shen: h.guiShen, gui_gan_zhi: h.guiGanZhi, gui_cheng_zhi: h.guiChengZhi,
      gui_wu_xing: wxName(h.guiWx), gui_wang_shuai: h.guiWs,
      jiang_shen: h.jiangShen, jiang_gan_zhi: h.jiangGanZhi,
      jiang_wu_xing: wxName(h.jiangWx), jiang_wang_shuai: h.jiangWs,
      difen_wang_shuai: h.difenWs, yong_wei: h.yongwei,
    }));
    const actual = {
      si_zhu: r.siZhu, yue_jiang: r.yueJiang, yue_jiang_name: r.yueJiangName,
      day_night: r.dayNight, gui_ren_zhi: r.guiRenZhi, gui_ren_dir: r.guiRenDir,
      current_index: r.cur.difenIdx, wang_wu_xing: wxName(r.wangWx),
      kong4: r.kong4, wu_dong: r.wudong, san_dong: r.sandong, houses,
    };
    assert.deepStrictEqual(toPlain(actual), toPlain(item.expect), `金口诀 oracle 样例 ${item.id} 不一致`);
  }
});

test('金口诀主课与高级起法 vs HEAD 原版随机对拍 400 组', () => {
  const rand = rng(424242);
  const ri = (n) => Math.floor(rand() * n);
  for (let i = 0; i < 400; i++) {
    const opts = {
      year: 1930 + ri(170), month: 1 + ri(12), day: 1 + ri(28), hour: ri(24), minute: ri(60),
      jiang: rand() < 0.5 ? 0 : 1,
    };
    if (rand() < 0.5) opts.difen = ri(12);
    assert.deepStrictEqual(toPlain(jinkoujueChart(opts)), toPlain(refWin.jinkoujueChart(opts)), `主课 ${i} 组漂移`);

    if (i % 4 === 0) {
      assert.deepStrictEqual(toPlain(jinkoujueDun({ ...opts })), toPlain(refWin.jinkoujueDun({ ...opts })), `遁法 ${i} 漂移`);
      const kind = ['shengxiao', 'baoshu', 'bihua'][ri(3)];
      const n = 1 + ri(30);
      assert.deepStrictEqual(toPlain(jinkoujueDifenFrom(kind, n)), toPlain(refWin.jinkoujueDifenFrom(kind, n)), `地分 ${kind}/${n} 漂移`);
      assert.deepStrictEqual(toPlain(jinkoujueYinKe(opts)), toPlain(refWin.jinkoujueYinKe(opts)), `阴课 ${i} 漂移`);
      const qinKey = ['父母', '官鬼', '妻财', '子孙', '兄弟'][ri(5)];
      assert.deepStrictEqual(toPlain(jinkoujueLiuQin(opts, qinKey)), toPlain(refWin.jinkoujueLiuQin(opts, qinKey)), `六亲 ${qinKey} 漂移`);
      assert.deepStrictEqual(toPlain(jinkoujueXianQiRenYuan(opts, 3)), toPlain(refWin.jinkoujueXianQiRenYuan(opts, 3)), `先起人元 ${i} 漂移`);
      assert.deepStrictEqual(toPlain(jinkoujueXianQiGuiShen(opts, 5)), toPlain(refWin.jinkoujueXianQiGuiShen(opts, 5)), `先起贵神 ${i} 漂移`);
    }
  }
});

test('地八神/人八神/玄女 12 支与四维宫映射 vs HEAD 原版 300 组对拍', () => {
  const rand = rng(987654);
  const Z = '子丑寅卯辰巳午未申酉戌亥';
  const MEN = ['休门', '生门', '伤门', '杜门', '景门', '死门', '惊门', '开门'];
  for (let i = 0; i < 300; i++) {
    const hourZhi = Z[i % 12];
    const isYin = i % 2 === 1;
    assert.deepStrictEqual(toPlain(buildXuanNvMap(hourZhi, isYin)), toPlain(refWin.buildXuanNvMap(hourZhi, isYin)), `玄女 ${hourZhi}/${isYin} 漂移`);

    // 构造模拟 palaces 对象用于映射纯函数对拍
    const pals = {};
    for (let g = 1; g <= 9; g++) {
      pals['gong' + g] = {
        shen: ['值符', '螣蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'][(g + i) % 8],
        xing: ['天蓬', '天任', '天冲', '天辅', '天英', '天芮', '天柱', '天心'][g % 8],
        men: MEN[g % 8],
        tian: '甲乙丙丁戊己庚辛壬癸'[(g + i) % 10],
        di: '甲乙丙丁戊己庚辛壬癸'[(g * 2 + i) % 10],
      };
    }
    pals.gong1.shen = '值符'; // 保证地八神可找到起宫
    const zsMen = MEN[(i % 8)];
    assert.deepStrictEqual(toPlain(buildDiBaShenMap(pals, isYin)), toPlain(refWin.buildDiBaShenMap(pals, isYin)), `地八神 ${i} 漂移`);
    assert.deepStrictEqual(toPlain(buildRenBaShenMap(pals, isYin, zsMen)), toPlain(refWin.buildRenBaShenMap(pals, isYin, zsMen)), `人八神 ${i} 漂移`);
    assert.deepStrictEqual(toPlain(buildXuanNv4Map(pals, isYin)), toPlain(refWin.buildXuanNv4Map(pals, isYin)), `玄女四维 ${i} 漂移`);
  }
});

test('mingliChart 纯函数纪律: 不写全局 _palaces/_sizhuObj, 显式 nowYear 必填, 结果可重现', () => {
  const opts = { year: 1988, month: 8, day: 8, hour: 8, minute: 25, gender: '男', name: '张三', nowYear: NOW_YEAR };
  globalThis._palaces = undefined; globalThis._sizhuObj = undefined;
  const r1 = mingliChart(opts);
  assert.equal(globalThis._palaces, undefined, '领域 mingliChart 不得写全局 _palaces');
  assert.equal(globalThis._sizhuObj, undefined, '领域 mingliChart 不得写全局 _sizhuObj');
  assert.throws(() => mingliChart({ year: 1988, month: 8, day: 8, hour: 8 }), TypeError, '未传 nowYear 必须抛 TypeError');
  const r2 = mingliChart(opts);
  assert.deepStrictEqual(toPlain(r1), toPlain(r2), '相同输入两次调用结果必须完全一致');
  assert.equal(r1.sizhu.ri.length, 2);
  assert.equal(typeof r1.yunIdx, 'number');

  // 与 HEAD 参照对比同 minute 下的核心结构(除已拍板纯净化项外一致)
  const h = refWin.mingliChart(opts);
  assert.equal(r1.sizhu.nian, h.sizhu.nian);
  assert.equal(r1.sizhu.ri, h.sizhu.ri);
  assert.equal(r1.juLabel, h.juLabel);
  assert.equal(r1.yunIdx, h.yunIdx);
  assert.equal(r1.bzFull.pillars[0].gz, h.bzFull.pillars[0].gz);
  // HEAD(v1.5.1) 的 mingliChart 漏传 minute(已拍板修复), 故这里改为直接验证新 mingliChart 已把 minute 正确传入大运层:
  assert.equal(r1.bz.qiYunDay, computeBaZiDaYun({ ...opts }).qiYunDay);
});
