/**
 * 奇门时盘 / 刻盘核心排盘引擎 —— 纯函数领域层(ESM)
 * ------------------------------------------------------------------
 * 由 qimen_engine_min.js 的 qimenChart 迁移(2026-12-31)：
 * - 术数公式逐字未改；去除 HTML 拼接（原 buildRaw/buildGrid 与 <font> 刻柱标签），返回纯数据对象；
 * - 不再读写 window.QM / window.tyme，依赖全部显式 import；
 * - 领域层不标 UI 颜色；门迫 isMenPo 为门克宫纯事实(见 QM.MEN_PO)，其余四害布尔为数据标记。
 */
import {
  GAN, ZHI, GAN6, XING, MEN, SHEN_Y, SHEN_A, ZHUAN, FZHUAN, YIMA, ZHI2G,
  HE, STN, MNM, DNM, XING_G, MU_G, MEN_PO, MP, TMS, DHS,
} from './constants.js';
import { tyme } from './calendar.js';

const pad = (n) => (n < 10 ? '0' + n : '' + n);

/**
 * 排时盘或刻盘(纯函数，相同输入必得相同输出，不读取系统当前时间)
 * @param {object} opts
 * @param {number} opts.year 公历年
 * @param {number} opts.month 公历月(1-12)
 * @param {number} opts.day 公历日
 * @param {number} opts.hour 公历小时(0-23)；23 点起晚子时按次日日柱进位
 * @param {number} [opts.minute=0] 分钟(0-59)
 * @param {number} [opts.panType=1] 1=时盘，2=刻盘(按 10 分钟一刻起刻柱)
 * @param {{yinYang: string, number: number}} [opts.customJu] 自选局覆盖(阴阳与局数)，缺省自动定局
 * @param {boolean} [opts.tmdh=false] 天门地户标记透传
 * @returns {object} 纯数据结构：含四柱 sizhu、juLabel、xs/kw/ma/zf/zs、八宫 pals(1..9, 5 为 null)、
 *   外圈月将建除 tianmen/dihu、伏吟标记 isFuAll 等；不含任何 HTML 字符串。
 */
export function qimenChart(opts) {
  const { year, month, day, hour, minute = 0, panType = 1, customJu } = opts;
  const pt = panType;
  const mi = minute;
  // 子时(23点起)算次日: 日期推进1天, 时归0(子时)
  const origHour = hour;
  let calYear = year, calMonth = month, calDay = day, calHour = hour;
  if (origHour >= 23) {
    const d = new Date(year, month - 1, day, 23, mi, 0);
    d.setDate(d.getDate() + 1);
    calYear = d.getFullYear(); calMonth = d.getMonth() + 1; calDay = d.getDate();
    calHour = 0;
  }
  const st = tyme.SolarTime.fromYmdHms(calYear, calMonth, calDay, calHour, mi, 0);
  const sch = st.getSixtyCycleHour();
  const yGz = sch.getYear(), mGz = sch.getMonth(), dGz = sch.getDay(), hGz = sch.getSixtyCycle();
  const yI = yGz.getIndex(), mI = mGz.getIndex(), dI = dGz.getIndex(), hI = hGz.getIndex();
  const hG = hGz.getHeavenStem().getIndex(), hZ = hGz.getEarthBranch().getIndex();
  const lh = st.getLunarHour(), ld = lh.getLunarDay(), lm = ld.getLunarMonth();
  const lY = lm.getLunarYear().getYear();
  const lMr = lm.getMonthWithLeap();
  const lM = Math.abs(lMr), lD = ld.getDay(), isLeap = lMr < 0;
  const tt = st.getTerm(), ti = (tt.getIndex() % 24 + 24) % 24;
  let isY = ti >= 12;
  // 月将按中气取: 节气序号 0=冬至(中气), 偶数皆中气 → 月将支索引 = floor(ti/2)
  const yueZhi = Math.floor(ti / 2);
  const jiang = HE[yueZhi];
  const jz = ZHI[jiang];
  let v = lM;
  if (v === 0) v = 12;

  // 局数计算: 自动公式 或 自选局直接指定
  let juN;
  if (customJu) {
    juN = customJu.number;
  } else {
    juN = (yI % 12 + 1) + v + lD + (hI % 12 + 1);
    juN = juN % 9;
    if (juN === 0) juN = 9;
  }
  if (customJu) { isY = customJu.yinYang === '阴'; }

  // 刻盘: 刻柱干支计算(纯干支字符串, 不包 HTML)
  const isKePan = pt === 2;
  let keGzStr = null, hCyl = hI, keGanIdx = hG, cMin = hI;
  if (isKePan) {
    // 使用子时修正前的原始小时判断奇偶
    const tMin = (origHour % 2 === 0) ? 60 + mi : mi;
    let keG = hCyl % 10;
    if (keG > 4) keG -= 5;
    const kz = Math.floor(tMin / 10);
    cMin = (keG * 12 + kz) % 60;
    const keGan = cMin % 10;
    const keZhi = cMin % 12;
    keGzStr = GAN[keGan] + ZHI[keZhi];
    keGanIdx = keGan;
  }
  // 刻盘局数公式: v+lD+(hCyl%12+1)+(cMin%12+1)+cY%12+1
  let ju;
  if (customJu) {
    ju = customJu.number;
  } else if (isKePan) {
    ju = v + lD + (hCyl % 12 + 1) + (cMin % 12 + 1) + (yI % 12 + 1);
  } else {
    ju = (yI % 12 + 1) + v + lD + (hCyl % 12 + 1);
  }
  if (!customJu) { ju = ju % 9; if (ju === 0) ju = 9; }
  if (isKePan) { hCyl = cMin; }

  // 地盘飞步: 阴遁逆排/阳遁顺排六仪, 找旬首落宫(dgg)和时干落宫(sgg)
  const xs = Math.floor(hCyl / 10) * 10;
  const xsG = GAN[xs % 10], xsZ = ZHI[xs % 12];
  const xk1 = (xs + 10) % 12, xk2 = (xs + 11) % 12;
  const maZ = YIMA[(isKePan ? hCyl : hI) % 4], maG = ZHI2G[maZ];
  const di = {};
  let dgg = 0, sgg = 0;
  const hiddenIdx = (xs / 10 % 6) + 4;
  for (let i = 0; i < 9; i++) {
    let g = isY ? ju - i : ju + i;
    if (g > 9) g -= 9;
    if (g < 1) g += 9;
    const gan = GAN6[i];
    if (g !== 5) di[g] = gan;
    if (gan === GAN[hiddenIdx]) dgg = g;
    if (gan === GAN[isKePan ? keGanIdx : hI % 10]) sgg = g;
  }
  if (sgg === 0) sgg = dgg;
  // 保留 dgg=5(中宫), 值符/值使特殊处理天禽星, 不改变 dgg 值

  let zg = '';
  for (let i = 0; i < 9; i++) {
    let g = isY ? ju - i : ju + i;
    if (g > 9) g -= 9;
    if (g < 1) g += 9;
    if (g === 5) { zg = GAN6[i]; break; }
  }
  if (di[2] && zg) di[2] = di[2][0] + zg;

  // 值符/值使: 旬首落宫→查 FZHUAN 表→对应星/门
  const zfI = FZHUAN[dgg], zfN = dgg === 5 ? '禽' : XING[zfI];
  const zsN = MEN[FZHUAN[dgg]];
  const effGan = isKePan ? keGanIdx : hI % 10;
  let mg = dgg;
  if (isY) mg = dgg - effGan;
  else mg = effGan + dgg;
  if (mg < 1) mg += 9;
  if (mg > 9) mg -= 9;

  // 星盘+天盘: 八宫环转(非宫号直飞)
  const xingM = {}, tianM = {};
  const vS = FZHUAN[sgg] - FZHUAN[dgg];
  for (let i = 1; i < 9; i++) {
    let j = i - vS;
    if (j < 1) j += 8;
    if (j > 8) j -= 8;
    const g = ZHUAN[i];
    xingM[g] = XING[j];
    tianM[g] = (di[ZHUAN[j]] || '').slice(0, 2);
  }

  // 门盘: 值使门→八宫环转八门
  const menM = {};
  const vM = FZHUAN[mg] - FZHUAN[dgg];
  for (let i = 1; i < 9; i++) {
    let j = i - vM;
    if (j < 1) j += 8;
    if (j > 8) j -= 8;
    menM[ZHUAN[i]] = MEN[j];
  }

  // 神盘: 值符起八神, 阳遁顺排/阴遁逆排
  const shenM = {};
  const vSh = FZHUAN[sgg] - 1;
  const so = isY ? SHEN_Y : SHEN_A;
  for (let i = 1; i < 9; i++) {
    let j = i - vSh;
    if (j < 1) j += 8;
    if (j > 8) j -= 8;
    shenM[ZHUAN[i]] = so[j];
  }

  // 暗干: 先正常旋转排布, 再检查宫1暗干=天干=地盘的三合伏吟条件决定是否重排
  const agM = {};
  let isFuAll = false;
  const vA = FZHUAN[sgg] - FZHUAN[mg];
  for (let i = 1; i < 9; i++) {
    let j = i + vA;
    if (j < 1) j += 8;
    if (j > 8) j -= 8;
    agM[ZHUAN[i]] = di[ZHUAN[j]] || '';
  }
  agM[5] = '';
  const ag1 = agM[1] || '', tian1 = (tianM[1] || '')[0] || '', di1 = (di[1] || '')[0] || '';
  if (ag1 === tian1 && ag1 === di1 && ag1 !== '') {
    isFuAll = true;
    const liuyi = [0, 4, 5, 6, 7, 8, 9, 3, 2, 1];
    let v6 = hCyl % 10;
    if (v6 === 0) v6 = liuyi[Math.floor(hCyl / 10) + 1];
    let j6 = 1;
    for (; j6 < 10; j6++) if (v6 === liuyi[j6]) break;
    if (isY) v6 = j6 + 4; else v6 = j6 - 4;
    for (let i = 1; i < 10; i++) {
      let g;
      if (isY) g = v6 - i + 1; else g = v6 + i - 1;
      if (g < 1) g += 9;
      if (g > 9) g -= 9;
      agM[i] = GAN[liuyi[g]];
    }
    if (agM[1] === tian1) {
      const gan2 = agM[2] ? agM[2][0] : '';
      for (j6 = 1; j6 < 10; j6++) if (gan2 === GAN[liuyi[j6]]) break;
      if (isY) v6 = j6 + 4; else v6 = j6 - 4;
      for (let i = 1; i < 10; i++) {
        let g;
        if (isY) g = v6 - i + 1; else g = v6 + i - 1;
        if (g < 1) g += 9;
        if (g > 9) g -= 9;
        agM[i] = GAN[liuyi[g]];
      }
    }
    if (agM[2] && agM[5]) agM[2] = agM[2] + agM[5];
    agM[5] = '';
  }

  // 构建 pals 宫位纯数据对象(键 1..9, 中宫 5 为 null)
  const pals = {};
  for (let g = 1; g < 10; g++) {
    if (g === 5) { pals[g] = null; continue; }
    const tg = (tianM[g] || '')[0], dg1 = (di[g] || '')[0];
    const dg2 = (di[g] || '').length > 1 ? (di[g] || '')[1] : '';
    let tx = false, tm = false, dx = false, dm = false;
    if (XING_G[tg] === g) tg === '庚' ? (tm = true) : (tx = true);
    if (XING_G[dg1] === g) dg1 === '庚' ? (dm = true) : (dx = true);
    if (MU_G[tg] === g) tm = true;
    if (MU_G[dg1] === g) dm = true;
    if (dg2 && MU_G[dg2] === g) dm = true;
    const mn = menM[g] || '';
    const isMenPo = !!(mn && MEN_PO[mn] && MEN_PO[mn].includes(g));
    pals[g] = {
      shen: shenM[g] || '', tian: tianM[g] || '', di: di[g] || '',
      xing: xingM[g] || '', men: menM[g] || '', anGan: agM[g] || '',
      kong: g === ZHI2G[xk1] || g === ZHI2G[xk2], ma: g === maG,
      tx, tm, dx, dm, isMenPo,
    };
  }

  // 天门地户(外圈月将与建除): 月将加时支顺排十二神
  const tianmen = {}, dihu = {};
  const startPos = hZ;
  for (let i = 0; i < 12; i++) {
    const pos = (startPos + i) % 12;
    tianmen[pos] = TMS[(jiang + i) % 12];
    dihu[pos] = DHS[i];
  }

  return {
    gongli: `${calYear}年${calMonth}月${calDay}日${calHour}时${pad(mi)}分`,
    nongli: `${lY}年${isLeap ? '闰' : ''}${MNM[lM % 12]}${DNM[lD]}日`,
    yinYang: isY ? '阴' : '阳', juNum: ju,
    juLabel: `${isY ? '阴遁' : '阳遁'}${ju}局`,
    customJu: customJu || false,
    jieqi: `${STN[ti]}～${STN[(ti + 1) % 24]}`,
    yueJiang: jz,
    sizhu: {
      y: { ganZhi: yGz.getName() }, m: { ganZhi: mGz.getName() },
      d: { ganZhi: dGz.getName() }, h: { ganZhi: hGz.getName() },
      minute: keGzStr, // 刻盘纯干支字符串(如 '甲子'), 非刻盘为 null
    },
    xs: { gz: xsG + xsZ },
    kw: { gz: ZHI[xk1] + ZHI[xk2] },
    ma: { z: ZHI[maZ], g: maG, p: MP[maG] || 'ma2' },
    zf: { n: `天${zfN}星`, s: zfN, g: sgg },
    zs: { n: `${zsN}门`, s: zsN, g: mg },
    pals, agM, tianmen, dihu,
    isFuAll, isY, ju, dgg, sgg, mg, hCyl, jiang,
    _tmdh: opts.tmdh || false,
  };
}
