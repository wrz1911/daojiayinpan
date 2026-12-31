/**
 * 八字四柱 / 人元司令 / 流月流日流时 排盘引擎 —— 纯函数领域层(ESM)
 * 由 qimen_bazi.js 迁移(2026-12-31)，术数公式与 tyme 调用逐字未改。
 * 纯化项: 去掉 pillars/curFortune 上的 CSS 颜色字段(由 UI 按干支查 WX_OF 着色)、
 *         curYun 所需当前年改为显式参数 opts.nowYear(领域内部零 new Date() 读时钟)。
 */
import { tyme } from './calendar.js';
import { GAN, ZHI } from './constants.js';
import { shenShaOf, SHISHEN_ABBR } from './bazi-shensha.js';

const ZODIAC = '鼠牛虎兔龙蛇马羊猴鸡狗猪'.split('');
const YUE_NAME = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
const WX_SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const WX_KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  /* ── 人元司令（月令分野）────────────────────────────────────
     按月支给出"当令藏干"及其天数(自立节起算)，通行口径：
     如寅月立春后 戊7日 → 丙7日 → 甲16日。 */
  let RYSL = {
    '寅': [['戊', 7], ['丙', 7], ['甲', 16]],
    '卯': [['甲', 10], ['乙', 20]],
    '辰': [['乙', 9], ['癸', 3], ['戊', 18]],
    '巳': [['戊', 5], ['庚', 9], ['丙', 16]],
    '午': [['丙', 10], ['己', 9], ['丁', 11]],
    '未': [['丁', 9], ['乙', 3], ['己', 18]],
    '申': [['戊', 7], ['壬', 7], ['庚', 16]],
    '酉': [['庚', 10], ['辛', 20]],
    '戌': [['辛', 9], ['丁', 3], ['戊', 18]],
    '亥': [['戊', 7], ['甲', 7], ['壬', 16]],
    '子': [['壬', 10], ['癸', 20]],
    '丑': [['癸', 9], ['辛', 3], ['己', 18]]
  };
  /* 十二节在 SolarTerm.fromIndex 里的索引(实测 0=冬至, 3=立春, 每节 +2) */
  let JIE_IDX = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 1];

  /* 出生日距"最近一个不晚于它的十二节"的天数(当天记 1) */
  function jieDays(t, y, mo, d) {
    let bd = new Date(y, mo - 1, d), best = null;
    [y - 1, y, y + 1].forEach(function (yy) {
      for (let k = 0; k < 12; k++) {
        let term = t.SolarTerm.fromIndex(yy, JIE_IDX[k]);
        let st = term.getJulianDay().getSolarTime();
        let jd = new Date(st.getYear(), st.getMonth() - 1, st.getDay());
        if (jd <= bd && (!best || jd > best)) best = jd;
      }
    });
    return best ? Math.floor((bd - best) / 86400000) + 1 : 1;
  }
  /** 人元司令：返回当令的那个藏干(天干) */
  function siLingOf(t, y, mo, d, yueZhi) {
    let arr = RYSL[yueZhi];
    if (!arr) return '';
    let days = jieDays(t, y, mo, d), acc = 0;
    for (let i = 0; i < arr.length; i++) {
      acc += arr[i][1];
      if (days <= acc) return arr[i][0];
    }
    return arr[arr.length - 1][0];
  }

  /**
   * 小运：阳男阴女顺行、阴男阳女逆行；自**月柱**起，一年一位。
   * 传统上用于起运之前那些年(通常 1 岁到起运岁)。
   * @returns string[]  第 1 岁、第 2 岁… 的小运干支
   */
  export function baziXiaoYun(pillars, gender, cnt) {
    if (!pillars || pillars.length < 2) return [];
    let GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
    let yang = '甲丙戊庚壬'.indexOf(pillars[0].gan) >= 0;
    let fwd = (yang === (gender === '男'));
    /* 自**时柱**起(不是月柱) —— 依第三方数据实测: 该盘时柱甲子, 其 xiaoyun 首项即乙丑 */
    let g0 = GAN.indexOf(pillars[3].gan), z0 = ZHI.indexOf(pillars[3].zhi);
    let out = [];
    for (let i = 1; i <= (cnt || 10); i++) {
      let k = fwd ? i : -i;
      out.push(GAN[((g0 + k) % 10 + 10) % 10] + ZHI[((z0 + k) % 12 + 12) % 12]);
    }
    return out;
}

  /* ── 流月 / 流日 / 流时 ────────────────────────────────────────────
     口径对齐第三方验证（均在其前端本地计算）：
       · 流月：一年 12 个月，正月建寅（对应公历 2 月）；月干按五虎遁 ——
         即 tyme 直接给出的月柱，无需自算。
       · 流日：本"节"到下一"节"之间的日子，且**只保留月柱与该流月干支一致者**
         （节气在月中的那几天仍属上一月，第三方即以此过滤）。
       · 流时：五鼠遁 —— 即 tyme 直接给出的时柱。
     按需求：流月/流日**不施加神煞**。 */
  function jieOfMonth(t, year, month) {
    /* 公历 month 月所属的"节"：2月=立春(SolarTerm 索引 3)，每进一月 +2；
       索引 25 折回 1(小寒) 且仍在同一年 —— 实测 fromIndex(y,1)=小寒 y-01-05。 */
    let idx = 3 + 2 * ((month - 2 + 12) % 12);
    if (idx > 23) idx -= 24;
    let term = t.SolarTerm.fromIndex(year, idx);
    let st = term.getJulianDay().getSolarTime();
    return { y: st.getYear(), m: st.getMonth(), d: st.getDay(), name: term.getName() };
  }

  /** 流月：returns [{gan,zhi,gz,jie,jieY,jieM,jieD,solarY,solarM}] 自正月(寅)起 */
  export function baziLiuYue(year) {
    const t = tyme;
    let out = [];
    for (let i = 0; i < 12; i++) {
      let mm = i + 2, yy = year;
      if (mm > 12) { mm -= 12; yy = year + 1; }        // 丑月落在次年 1 月
      /* 注意年号用 yy 而非 year: 丑月的小寒落在**次年 1 月**,
         用 year 会取到上一年的小寒, 日期差一天。 */
      let jie = jieOfMonth(t, yy, mm);
      let st = t.SolarTime.fromYmdHms(yy, mm, 15, 12, 0, 0);   // 月中取月柱，避开交节当日
      let mGz = st.getLunarHour().getEightChar().getMonth();
      out.push({
        gan: mGz.getHeavenStem().getName(), zhi: mGz.getEarthBranch().getName(), gz: mGz.getName(),
        jie: jie.name, jieY: jie.y, jieM: jie.m, jieD: jie.d,
        solarY: yy, solarM: mm
      });
    }
    return out;
  }

  /** 流日：某节气月内的日子（月柱须与 monthGz 相同）。month 为公历月，monthGz 为该流月干支 */
  export function baziLiuRi(year, month, monthGz) {
    const t = tyme;
    let a = jieOfMonth(t, year, month);
    let ny = month === 12 ? year + 1 : year, nm = month === 12 ? 1 : month + 1;
    let b = jieOfMonth(t, ny, nm);
    let cur = new Date(a.y, a.m - 1, a.d);
    let end = new Date(b.y, b.m - 1, b.d);
    let out = [];
    while (cur < end) {
      let yy = cur.getFullYear(), mm = cur.getMonth() + 1, dd = cur.getDate();
      let st = t.SolarTime.fromYmdHms(yy, mm, dd, 12, 0, 0);
      let ec = st.getLunarHour().getEightChar();
      if (!monthGz || ec.getMonth().getName() === monthGz) {
        let dGz = ec.getDay();
        out.push({
          gan: dGz.getHeavenStem().getName(), zhi: dGz.getEarthBranch().getName(), gz: dGz.getName(),
          y: yy, m: mm, d: dd
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }

  /** 流时：该日 12 时辰（子时以 0 时为代表） */
  export function baziLiuShi(year, month, day) {
    const t = tyme;
    let out = [];
    for (let i = 0; i < 12; i++) {
      let hh = (i * 2) % 24;
      let st = t.SolarTime.fromYmdHms(year, month, day, hh, 0, 0);
      let hGz = st.getLunarHour().getEightChar().getHour();
      out.push({
        gan: hGz.getHeavenStem().getName(), zhi: hGz.getEarthBranch().getName(), gz: hGz.getName(),
        hour: hh
      });
    }
    return out;
  }

  /* 十神简称 → 全名：盘面显示用简称（印/劫/杀），点释义要用全名做键 */
  function tenFull(short) {
    if (!short) return short;
    if (SHISHEN_ABBR[short] !== undefined) return short;          // 本身已是全名
    for (let full in SHISHEN_ABBR) { if (SHISHEN_ABBR[full] === short) return full; }
    return short;
  }

  /* 纳音用字统一: tyme 作"霹雳火/砂中金", 本盘按通行写法作"霹雷火/沙中金" */
  let NAYIN_FIX = { '霹雳火': '霹雷火', '砂中金': '沙中金', '砂中土': '沙中土', '砂石金': '沙石金' };
  function naYin(sound) {
    let n = sound ? sound.getName() : '';
    return NAYIN_FIX[n] || n;
  }

  /* ══════════════ 排盘 ══════════════ */
  export function baziChart(o) {
    const t = tyme;
    const nowY = o.nowYear;
    if (!Number.isInteger(nowY)) throw new TypeError('baziChart(opts): 必须显式传入整数 opts.nowYear 以计算当前大运(curYun)');
    let y = o.year, mo = o.month, d = o.day, h = o.hour, mi = o.minute || 0;
    let st = t.SolarTime.fromYmdHms(y, mo, d, h, mi, 0);
    let lh = st.getLunarHour();
    /* 早晚子时: 默认晚子时日柱算次日; 开启后算当天(晚子时算当天)。
       tyme 的 LunarHour.getEightChar() 不接受参数, 只能临时改静态 provider, 用完还原。 */
    let ec;
    /* ⚠ 备用；当前无入口(全项目无调用): 没有任何调用方传 o.zaoWanZi, 故本分支恒不走。
       两口径确有差异(**不是等价写法**): tyme 默认(DefaultEightCharProvider)晚子时日柱算**次日**;
       走本分支(LunarSect2)才算**当天** —— 实测 5 例 23 点生辰日柱差一位, 早子时两口径相同。
       若要启用「晚子时算当天」, 需补 UI 入口把此参数传进来。勿误以为在用、勿误删。 */
    if (o.zaoWanZi) {
      let oldProvider = t.LunarHour.provider;
      t.LunarHour.provider = new t.LunarSect2EightCharProvider();
      try { ec = lh.getEightChar(); } finally { t.LunarHour.provider = oldProvider; }
    } else {
      ec = lh.getEightChar();
    }
    let SC = [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getHour()];
    let dayGan = SC[2].getHeavenStem();
    let gender = o.gender === '女' ? '女' : '男';

    function abbr(star) { return SHISHEN_ABBR[star] || star; }
    function tenOf(stem) { return abbr(dayGan.getTenStar(stem).getName()); }

    /* 四柱 */
    let pillars = SC.map(function (p) {
      let g = p.getHeavenStem(), z = p.getEarthBranch();
      return {
        gz: p.getName(), gan: g.getName(), zhi: z.getName(),
        shiShen: (p === SC[2]) ? '日元' : tenOf(g),
        cang: z.getHideHeavenStems().map(function (hs) {
          return { gan: hs.getHeavenStem().getName(), shen: tenOf(hs.getHeavenStem()) };
        }),
        naYin: naYin(p.getSound()),
        diShi: dayGan.getTerrain(z).getName(),              // 地势: 日干 vs 该柱地支
        ziZuo: g.getTerrain(z).getName(),                   // 自坐: 本柱天干 vs 本柱地支
        kong: p.getExtraEarthBranches().map(function (x) { return x.getName(); }).join(''),
        sha: []
      };
    });

    /* ── 神煞（第三方验证口径：以规则表 SS_RULES 统一判定，见上方引擎）── */
    let ssAll = shenShaOf(pillars, gender);
    pillars.forEach(function (p, i) { p.sha = ssAll[i]; });

    /* ── 旺相休囚死: 按"当月五行"推出 旺/相/休/囚/死 顺序的五行名 ── */
    let yueWx = SC[1].getEarthBranch().getElement().getName();
    let wangXiang = [yueWx, WX_SHENG[yueWx], shengWo(yueWx), keWo(yueWx), WX_KE[yueWx]];
    function shengWo(w) { for (let k in WX_SHENG) if (WX_SHENG[k] === w) return k; return ''; }
    function keWo(w) { for (let k in WX_KE) if (WX_KE[k] === w) return k; return ''; }

    /* ── 童限 / 大运 / 流年 ── */
    let cl = t.ChildLimit.fromSolarTime(st, gender === '男' ? 1 : 0);
    /* 出生所属干支年(立春为界): 童限给的是公历年, 需按年柱校正 */
    let birthGZYear = y;
    if (t.SixtyCycleYear.fromYear(y).getSixtyCycle().getName() !== SC[0].getName()) birthGZYear = y - 1;
    let startYear = cl.getEndSixtyCycleYear().getYear();       // 交运年
    let jiaoYun = {
      y: cl.getYearCount(), m: cl.getMonthCount(), d: cl.getDayCount(),
      year: startYear,
      gan: cl.getEndSixtyCycleYear().getSixtyCycle().getHeavenStem().getName(),
      month: cl.getEndTime().getMonth(), day: cl.getEndTime().getDay()
    };
    /* 第一柱固定为月柱(出生年 ~ 交运前一年), 之后是 tyme 的九步大运 */
    let dayun = [{ gz: pillars[1].gz, gan: pillars[1].gan, zhi: pillars[1].zhi,
                   year: birthGZYear, siShen: pillars[1].cang.map(function (c) { return c.shen; }).join('') }];
    /* 交运时刻所属干支年(tyme 给的是公历年, 立春前的要减 1) */
    let jyTime = cl.getEndTime();
    function gzYearAt(year) {
      try {
        let tt = t.SolarTime.fromYmdHms(year, jyTime.getMonth(), jyTime.getDay(), 12, 0, 0);
        return tt.getLunarHour().getEightChar().getYear().getName() ===
               t.SixtyCycleYear.fromYear(year).getSixtyCycle().getName() ? year : year - 1;
      } catch (e) {
        return year;
      }
    }
    let df = cl.getStartDecadeFortune();
    for (let i = 0; i < 9; i++) {
      let g2 = df.getSixtyCycle().getHeavenStem(), z2 = df.getSixtyCycle().getEarthBranch();
      dayun.push({
        gz: df.getSixtyCycle().getName(), gan: g2.getName(), zhi: z2.getName(),
        year: gzYearAt(jyTime.getYear() + i * 10),
        siShen: z2.getHideHeavenStems().map(function (hs) { return tenOf(hs.getHeavenStem()); }).join('')
      });
      df = df.next(1);
    }
    /* 每步大运覆盖的流年干支: 按干支年逐年查表(Fortune.getSixtyCycle 不可靠) */
    for (let k = 0; k < 9; k++) {
      let list = [];
      for (let j = 0; j < 10; j++) {
        let yr = dayun[k + 1].year + j;
        if (yr < startYear) list.push(t.SixtyCycleYear.fromYear(yr).getSixtyCycle().getName());
      }
      dayun[k + 1].liunian = list;
    }
    dayun[0].liunian = [];
    for (let yy = birthGZYear; yy < startYear; yy++) {
      dayun[0].liunian.push(t.SixtyCycleYear.fromYear(yy).getSixtyCycle().getName());
    }

    /* 当前大运下标(按本年) */
    let curYun = 0;
    for (let q = 0; q < dayun.length; q++) if (dayun[q].year <= nowY) curYun = q;

    /* 当前大运的十个流年: 直接以该运的干支年起算十年 */
    let curFortune = [];
    for (let e = 0; e < 10; e++) {
      let y2 = dayun[curYun].year + e;
      curFortune.push({ year: y2, gz: t.SixtyCycleYear.fromYear(y2).getSixtyCycle().getName(),
                        age: y2 - birthGZYear + 1 });
    }
    /* 流年十神 */
    curFortune.forEach(function (f2) {
      let sc2 = t.SixtyCycle.fromName(f2.gz);
      let g3 = sc2.getHeavenStem(), z3 = sc2.getEarthBranch();
      f2.gan = g3.getName(); f2.zhi = z3.getName();
      f2.siShen = z3.getHideHeavenStems().map(function (hs) { return tenOf(hs.getHeavenStem()); }).join('');
    });

    /* 节气文本: 出生时刻在相邻两节气之间的位置, 形如「大雪后3天16小时，冬至前11天2小时」 */
    let term = st.getTerm(), nextTerm = term.next(1);
    function fmtSpan(days) {
      let h = Math.round(days * 24);
      return Math.floor(h / 24) + '天' + (h % 24) + '小时';
    }
    let jieQi = term.getName() + '后' + fmtSpan(st.getJulianDay() - term.getJulianDay()) +
                '，' + nextTerm.getName() + '前' + fmtSpan(nextTerm.getJulianDay() - st.getJulianDay());

    let lunarMonth = lh.getMonth();
    return {
      name: o.name || '', gender: gender,
      zodiac: ZODIAC[SC[0].getEarthBranch().getIndex()],
      solar: { y: y, month: mo, day: d, hour: h, minute: mi },
      dateText: y + '年' + mo + '月' + d + '日 ' + hourText(h) + '时' + mi + '分' +
                '(' + (lunarMonth < 0 ? '闰' : '') + YUE_NAME[Math.abs(lunarMonth) - 1] +
                lh.getLunarDay().getName() + ')',
      jieQi: jieQi,
      pillars: pillars,
      zao: gender === '男' ? '乾造' : '坤造',
      taiYuan: ec.getFetalOrigin().getName(), taiYuanNaYin: naYin(ec.getFetalOrigin().getSound()),
      mingGong: ec.getOwnSign().getName(), mingGongNaYin: naYin(ec.getOwnSign().getSound()),
      shenGong: ec.getBodySign().getName(), shenGongNaYin: naYin(ec.getBodySign().getSound()),
      wangXiang: wangXiang.join(''),
      /* 人元司令: 月支中当令的藏干(按出生日距本月节气的天数分野) */
      siLing: siLingOf(t, y, mo, d, SC[1].getEarthBranch().getName()),
      birthGZYear: birthGZYear,
      jiaoYun: jiaoYun,
      dayun: dayun, curYun: curYun, curFortune: curFortune
    };
  }

  function hourText(h) { return ZHI[Math.floor(((h + 1) % 24) / 2)]; }

