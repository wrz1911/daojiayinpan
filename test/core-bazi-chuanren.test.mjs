/**
 * 八字 / 大运 / 神煞 / 流月日时 / 穿壬 领域层 node:test 单测
 * ------------------------------------------------------------------
 * 参照实现: 从 git HEAD(v1.5.1 冻结版本)读取旧 qimen_bazi.js / qimen_chuanren.js 放入独立 vm 沙箱,
 * 沙箱内 FakeDate 固定当前年为 NOW_YEAR(2026) 以对齐领域函数显式传入的 opts.nowYear。
 * 验证:
 *  1. 八字 baziChart / 大运 computeBaZiDaYun 各 300 组随机生辰对拍(除已纯化的颜色字段与 qiYunDesc 标签外零差异);
 *  2. 领域纯函数可重现性与错误显式(同输入多次调用一致、不传 nowYear 抛 TypeError 绝不偷读系统时钟);
 *  3. 流月/流日/流时/小运/运年神煞纯函数全字段对拍;
 *  4. 穿壬 chuanRenChart 500 组随机对拍(显式阳/阴贵与 HEAD 对齐, 覆盖时家/刻家/自选局/用神干支);
 *  5. 穿壬外圈四层与 QIMEN-MANUAL 2.13 工程向量(2026-05-23 15:00)逐字一致。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'qimen_app/js');
const NOW_YEAR = 2026;

globalThis.window ??= globalThis;
const { baziChart, baziXiaoYun, baziLiuYue, baziLiuRi, baziLiuShi } = await import('../qimen_app/js/core/bazi-engine.js');
const { baziYunShenSha } = await import('../qimen_app/js/core/bazi-shensha.js');
const { computeBaZiDaYun } = await import('../qimen_app/js/core/bazi-dayun.js');
const { chuanRenChart } = await import('../qimen_app/js/core/chuanren-engine.js');

// 固定参照重构前最后一个旧版提交(dae7437), 不随 HEAD 前移失效(否则重构提交后 git HEAD 中已删旧文件导致测试失败)
const REF_COMMIT = 'dae743745be0b80395ed2ca5881f7930256f1ca7';
function gitShow(relPath) {
  return execFileSync('git', ['show', `${REF_COMMIT}:${relPath}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

// 固定「当前时间」的 Date 子类, 使旧参照实现里的 new Date().getFullYear() 恒返回 NOW_YEAR
class FixedNowDate extends Date {
  constructor(...args) {
    if (args.length === 0) super(NOW_YEAR, 11, 14, 12, 0, 0);
    else super(...args);
  }
  static now() { return new FixedNowDate().getTime(); }
}

function loadHeadSandbox(files) {
  const sandbox = {
    Date: FixedNowDate, Math, JSON, console, Object, Array, Number, String, Boolean, RegExp, Error, TypeError, Set, Map,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const baseFiles = ['tyme4j-browser.js', 'qimen_constants.js', 'qimen_engine_min.js'];
  for (const f of [...new Set([...baseFiles, ...files])]) {
    // 优先用 HEAD 原版(本仓库未提交改动不影响参照纯度)
    const code = gitShow(`qimen_app/js/${f}`);
    vm.runInContext(code, sandbox, { filename: `${REF_COMMIT.slice(0,7)}:${f}` });
  }
  return sandbox;
}

const headBazi = loadHeadSandbox(['qimen_bazi.js', 'qimen_chuanren.js']); // computeBaZiDaYun 在 HEAD 中位于 chuanren 文件
// chuanren 在 bazi 之后加载(与生成器顺序一致: constants → engine → bazi → chuanren)
const headCr = (() => {
  const sandbox = { Date: FixedNowDate, Math, JSON, console, Object, Array, Number, String, Boolean, RegExp, Error, TypeError, Set, Map };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['tyme4j-browser.js', 'qimen_constants.js', 'qimen_engine_min.js', 'qimen_bazi.js', 'qimen_chuanren.js']) {
    vm.runInContext(gitShow(`qimen_app/js/${f}`), sandbox, { filename: `${REF_COMMIT.slice(0,7)}:${f}` });
  }
  return sandbox;
})();

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const toPlain = (v) => JSON.parse(JSON.stringify(v));

test('baziChart 300 组随机生辰对拍: 除去掉 ganColor/zhiColor 展示色字段外零差异', () => {
  const rand = rng(314159);
  const ri = (n) => Math.floor(rand() * n);
  for (let i = 0; i < 300; i++) {
    const opts = {
      year: 1920 + ri(180), month: 1 + ri(12), day: 1 + ri(28), hour: ri(24), minute: ri(60),
      gender: rand() < 0.5 ? '男' : '女', name: '测试',
    };
    const want = headBazi.baziChart({ ...opts });
    for (const p of want.pillars) { delete p.ganColor; delete p.zhiColor; }
    for (const f of want.curFortune) { delete f.ganColor; delete f.zhiColor; }
    const got = baziChart({ ...opts, nowYear: NOW_YEAR });
    assert.deepStrictEqual(toPlain(got), toPlain(want), `baziChart 第 ${i} 组 ${JSON.stringify(opts)} 漂移`);
  }
});

test('computeBaZiDaYun 300 组对拍: 纯文本契约与 UI 带色拼接双重等价, 不含函数属性', () => {
  const rand = rng(271828);
  const ri = (n) => Math.floor(rand() * n);
  for (let i = 0; i < 300; i++) {
    const opts = {
      year: 1930 + ri(90), month: 1 + ri(12), day: 1 + ri(28), hour: ri(24), minute: ri(60),
      gender: rand() < 0.5 ? '男' : '女',
    };
    const want = toPlain(headBazi.computeBaZiDaYun({ ...opts })); // toPlain 自动去掉旧版 wxSpanBZ 函数属性
    const got = computeBaZiDaYun({ ...opts, nowYear: NOW_YEAR });
    // 用新纯数据字段重拼带色 HTML, 应与旧版 qiYunDesc 逐字节一致
    const WX_CLASS = { 甲: 'mu', 乙: 'mu', 丙: 'huo', 丁: 'huo', 戊: 'tu', 己: 'tu', 庚: 'jin', 辛: 'jin', 壬: 'shui', 癸: 'shui' };
    const rebuiltHtml = got.qiYunDesc.replace(`每逢${got.jiaoYunGan}年`, `每逢<span class="wx-${WX_CLASS[got.jiaoYunGan]}">${got.jiaoYunGan}</span>年`);
    assert.equal(rebuiltHtml, want.qiYunDesc, `第 ${i} 组 UI 交运带色 HTML 重构不等价`);
    assert.equal(got.jiaoYunGan.length, 1);
    assert.equal(got.qiYunDesc.includes('<'), false, '领域 qiYunDesc 不得含 HTML 标签');
    assert.ok(Object.values(got).every((v) => typeof v !== 'function'), '领域返回值不得含函数属性');
    // 对齐 want 的纯文本与新字段后做全字段深等
    want.qiYunDesc = want.qiYunDesc.replace(/<[^>]+>/g, '');
    want.jiaoYunGan = got.jiaoYunGan; want.jiaoYunMonth = got.jiaoYunMonth; want.jiaoYunDay = got.jiaoYunDay;
    assert.deepStrictEqual(toPlain(got), want, `computeBaZiDaYun 第 ${i} 组字段漂移`);
  }
});

test('领域纯函数纪律: 显式 nowYear 必填错误显式, 多次调用结果完全可重现', () => {
  const base = { year: 1992, month: 11, day: 23, hour: 23, minute: 30, gender: '男' };
  assert.throws(() => baziChart(base), TypeError, 'baziChart 未传 nowYear 必须抛 TypeError');
  assert.throws(() => computeBaZiDaYun(base), TypeError, 'computeBaZiDaYun 未传 nowYear 必须抛 TypeError');
  const r1 = computeBaZiDaYun({ ...base, nowYear: NOW_YEAR });
  const r2 = computeBaZiDaYun({ ...base, nowYear: NOW_YEAR });
  assert.deepStrictEqual(toPlain(r1), toPlain(r2));
  // 不同 nowYear 只影响 curDY 索引, 不影响八字与起运结构
  const rOld = computeBaZiDaYun({ ...base, nowYear: 1995 });
  assert.equal(rOld.qiYunDay, r1.qiYunDay);
  assert.equal(rOld.dayun[0].year, r1.dayun[0].year);
});

test('流月/流日/流时/小运/运年神煞 纯函数全字段对拍', () => {
  const bz = baziChart({ year: 1988, month: 8, day: 8, hour: 8, minute: 25, gender: '女', nowYear: NOW_YEAR });
  assert.deepStrictEqual(toPlain(baziLiuYue(2026)), toPlain(headBazi.baziLiuYue(2026)));
  assert.deepStrictEqual(toPlain(baziLiuYue(2027)), toPlain(headBazi.baziLiuYue(2027)));
  const ly = baziLiuYue(2026);
  for (const m of [ly[0], ly[5], ly[11]]) {
    assert.deepStrictEqual(toPlain(baziLiuRi(m.solarY, m.solarM, m.gz)), toPlain(headBazi.baziLiuRi(m.solarY, m.solarM, m.gz)));
    assert.deepStrictEqual(toPlain(baziLiuShi(m.solarY, m.solarM, 15)), toPlain(headBazi.baziLiuShi(m.solarY, m.solarM, 15)));
  }
  assert.deepStrictEqual(toPlain(baziXiaoYun(bz.pillars, '女', 12)), toPlain(headBazi.baziXiaoYun(bz.pillars, '女', 12)));
  assert.deepStrictEqual(
    toPlain(baziYunShenSha(bz.pillars, '女', '甲子', '乙丑')),
    toPlain(headBazi.baziYunShenSha(headBazi.baziChart({ year: 1988, month: 8, day: 8, hour: 8, minute: 25, gender: '女' }).pillars, '女', '甲子', '乙丑')),
  );
});

test('chuanRenChart 500 组随机对拍: 与 HEAD 参照在外圈/三传/局头/pals 核心字段零差异', () => {
  const rand = rng(161803);
  const ri = (n) => Math.floor(rand() * n);
  const G = '甲乙丙丁戊己庚辛壬癸', Z = '子丑寅卯辰巳午未申酉戌亥';
  const gz60 = Array.from({ length: 60 }, (_, i) => G[i % 10] + Z[i % 12]);
  const grOptions = ['阳贵', '阴贵']; // HEAD 默认固定阳贵, 对拍显式指定阳/阴贵使两边规则一致
  const zjOptions = ['自动', '阳1', '阳5', '阳9', '阴1', '阴3', '阴9'];
  for (let i = 0; i < 500; i++) {
    const opts = {
      year: 1925 + ri(175), month: 1 + ri(12), day: 1 + ri(28), hour: ri(24), minute: ri(60),
      guiRen: grOptions[ri(grOptions.length)], yongShen: rand() < 0.4 ? '' : gz60[ri(60)],
      nianMing: Z[ri(12)], gender: rand() < 0.5 ? '男' : '女',
      ziJu: zjOptions[ri(zjOptions.length)], shiKe: rand() < 0.7 ? '时家' : '刻家',
    };
    const want = toPlain(headCr.chuanRenChart(opts));
    const got = toPlain(chuanRenChart(opts));
    // 内嵌九宫 qr 为缓存对象: 规范化已移除的 raw/刻柱标签/旧 mp 差异后比对局数与核心宫位星门神干
    for (const q of [want.qr, got.qr]) {
      if (!q) continue;
      delete q.raw;
      if (q.sizhu && q.sizhu.minute) q.sizhu.minute = String(q.sizhu.minute).replace(/<[^>]+>/g, '').replace(/[　\s]+/g, '');
      for (let g = 1; g <= 9; g++) {
        if (!q.pals || !q.pals[g]) continue;
        const p = q.pals[g];
        q.pals[g] = { shen: p.shen, tian: p.tian, di: p.di, xing: p.xing, men: p.men, anGan: p.anGan, kong: p.kong, ma: p.ma };
      }
    }
    // 显式阳/阴贵下核心字段一致, 且验证上轮拍板新增的 guiRen 自解释字段值正确
    assert.equal(got.guiRen.zhi, want.guiRen.zhi);
    assert.equal(got.guiRen.pos, want.guiRen.pos);
    assert.equal(got.guiRen.sun, want.guiRen.sun);
    assert.equal(got.guiRen.mode, opts.guiRen);
    assert.equal(got.guiRen.auto, false);
    assert.equal(got.guiRen.forward, want.guiRen.sun);
    const effZ = opts.shiKe === '刻家' ? Z.indexOf(got.keGzStr[1]) : got.shiZhi;
    assert.equal(got.guiRen.isDay, effZ >= 3 && effZ <= 8, 'isDay 应与有效时/刻支昼夜一致');
    want.guiRen = JSON.parse(JSON.stringify(got.guiRen)); // guiRen 已逐字段独立断言, 再纳入整体深等
    assert.deepStrictEqual(got, want, `chuanRenChart 第 ${i} 组 ${JSON.stringify(opts)} 漂移`);
  }
});

test('QIMEN-MANUAL 2.13 工程向量(2026-05-23 15:00 时家)与自动贵人逐项一致', () => {
  const d = chuanRenChart({ year: 2026, month: 5, day: 23, hour: 15, minute: 0 });
  assert.equal(d.tianPan.slice(1, 13).join(''), '子丑寅卯辰巳午未申酉戌亥');
  assert.equal(d.tianGans.slice(1, 13).join(''), '庚辛壬癸甲乙甲乙丙丁戊己');
  assert.equal(d.guiRen.mode, '阳贵'); assert.equal(d.guiRen.auto, true); assert.equal(d.guiRen.isDay, true);
  assert.equal(d.guiRen.zhi, '亥'); assert.equal(d.guiRen.pos, 12);
  assert.equal(d.tianJiangs.slice(1, 13).join(''), '腾朱六勾青空白常玄阴后贵');
  assert.equal(Array.from({ length: 12 }, (_, i) => d.dutyMap[d.tianPan[i + 1]]).join(''), '定执破危成收开闭建除满平');
});
