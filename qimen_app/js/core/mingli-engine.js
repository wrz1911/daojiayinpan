/**
 * 命理奇门排盘数据组装 —— 纯函数领域层(ESM)
 * 由 qimen_mingli.js 的 mingliChart 迁移(2026-12-31)，纯数据组装(奇门九宫 + 大运 + 八字四柱)。
 * 纯函数无副作用：不修改任何页面全局状态，状态写入由 UI 控制器统一完成。
 * 显式要求 opts.nowYear 以保证纯函数可重现(由 UI 适配层传当前公历年)。
 */
import { qimenChart } from './qimen-engine.js';
import { computeBaZiDaYun } from './bazi-dayun.js';
import { baziChart } from './bazi-engine.js';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const SX = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const dec = (s) => String(s == null ? '' : s);

  function xunKongOf(gz) {
    gz = dec(gz);
    if (gz.length < 2) return '';
    let gi = GAN.indexOf(gz[0]), zi = ZHI.indexOf(gz[1]);
    if (gi < 0 || zi < 0) return '';
    let b = ((zi + (10 - (gi + 1))) % 12 + 12) % 12;
    return ZHI[(b + 1) % 12] + ZHI[(b + 2) % 12];
  }

  export function mingliChart(opts) {
    opts = opts || {};
    const nowYear = opts.nowYear;
    if (!Number.isInteger(nowYear)) throw new TypeError('mingliChart(opts): 必须显式传入整数 opts.nowYear');
    let year = opts.year, month = opts.month, day = opts.day, hour = opts.hour, minute = opts.minute || 0;
    let gender = opts.gender || '男';

    let qr = qimenChart({ year: year, month: month, day: day, hour: hour, minute: minute, panType: 1 });

    let bz = null;
    try { bz = computeBaZiDaYun({ year: year, month: month, day: day, hour: hour, minute: minute, gender: gender, nowYear: nowYear }); }
    catch (e) { bz = null; }

    /* 完整八字盘（含四柱 pillars 的纳音等）—— 大运/流年神煞要按"本命四柱 + 运年干支"
       一起判定，光有 computeBaZiDaYun 的结果不够；点击释义也需要 pillars。 */
    let bzFull = null;
    try {
      bzFull = baziChart({ year: year, month: month, day: day, hour: hour, minute: minute, gender: gender, nowYear: nowYear });
    } catch (e) { bzFull = null; }

    // 四柱 —— qimenChart 的 sizhu 是**对象**(与 chuanRenChart 的字符串不同)
    let gzOf = function (k) { return dec(qr.sizhu && qr.sizhu[k] && qr.sizhu[k].ganZhi); };
    let siZhu = { nian: gzOf('y'), yue: gzOf('m'), ri: gzOf('d'), shi: gzOf('h') };

    let kong = { nian: xunKongOf(siZhu.nian), yue: xunKongOf(siZhu.yue),
                 ri: xunKongOf(siZhu.ri), shi: xunKongOf(siZhu.shi) };

    // 纯函数无副作用: 全局与页面状态由 UI 控制器统一写入

    // 生肖: 按年支
    let shengXiao = SX[ZHI.indexOf(siZhu.nian[1])] || '';

    return {
      qr: qr, bz: bz, bzFull: bzFull, sizhu: siZhu, gender: gender, shengXiao: shengXiao,
      name: opts.name || '未知',
      kong: kong,
      yueJiang: dec(qr.yueJiang),
      juLabel: qr.juLabel,
      /** 当前外圈: 'none' | 1..4(神将) | 'tmdh' | 'state' | 1|3(移星换斗) */
      ringKind: 'none',
      /** 当前高亮的大运序号 */
      /* 用 baziChart 的 curYun —— 它与 DOM 的 dayun0..9 同基准(下标 0 = 小运段)。
         computeBaZiDaYun 的 curDY 没有小运段, 直接拿来索引会整体早一步(实测多数盘如此)。 */
      yunIdx: (bzFull && bzFull.curYun) || 0,
    };
  }
