/**
 * 辅助神煞盘映射(地八神 / 人八神 / 玄女十六字诀 12 支与四维宫) —— 纯函数领域层(ESM)
 * 由 yinpan_app.js 迁移(2026-12-31)，排布规则逐字未改，返回纯对象映射(宫号或地支→字符)。
 */
import { QM } from './constants.js';

function _layBaShen(startG, isYin) {
  const HUAN = QM.ZHUAN, FZ = QM.FZHUAN, SO = isYin ? QM.SHEN_Y : QM.SHEN_A;
  if (!HUAN || !FZ || !SO || !startG) return null;
  if (startG === 5) startG = 2;
  const vSh = FZ[startG] - 1, map = {};
  for (let i = 1; i < 9; i++) {
    let j = i - vSh;
    if (j < 1) j += 8;
    if (j > 8) j -= 8;
    map[HUAN[i]] = SO[j];
  }
  return map;
}

export function buildDiBaShenMap(palaces, isYin) {
  try {
    if (!palaces) return null;
    const HUAN = QM.ZHUAN, FZ = QM.FZHUAN, SO = isYin ? QM.SHEN_Y : QM.SHEN_A;
    if (!HUAN || !FZ || !SO) return null;
    // 1) 值符落宫
    let zfG = 0;
    for (let g = 1; g <= 9; g++) {
      const p = palaces['gong' + g];
      if (p && p.shen && QM.SHEN_ABBR[p.shen] === '符') { zfG = g; break; }
    }
    if (!zfG) return null;
    // 2) 该宫的天盘干
    const tg = (palaces['gong' + zfG].tian || '')[0];
    if (!tg) return null;
    // 3) 这个干在地盘上的落宫
    let startG = 0;
    for (let g = 1; g <= 9; g++) {
      const d = palaces['gong' + g] ? palaces['gong' + g].di : '';
      if (d && d.indexOf(tg) >= 0) { startG = g; break; }
    }
    if (!startG) return null;
    // 4) 起符, 阳顺阴逆
    return _layBaShen(startG, isYin);
  } catch (e) { return null; }
}

/* 人八神: 起宫换成【值使门落宫】, 其余与地八神完全一致 */
export function buildRenBaShenMap(palaces, isYin, zhiShiMen) {
  try {
    if (!palaces || !zhiShiMen) return null;
    const abbr = QM.MEN_ABBR || {};
    let startG = 0;
    for (let g = 1; g <= 9; g++) {
      const m = palaces['gong' + g] ? palaces['gong' + g].men : '';
      if (m && ((abbr[m] || m) === zhiShiMen || m === zhiShiMen)) { startG = g; break; }
    }
    if (!startG) return null;
    return _layBaShen(startG, isYin);
  } catch (e) { return null; }
}

export function buildXuanNvMap(hourZhi, isYin) {
  try {
    const Z12 = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    const ZI12 = ['进','曲','狱','丰','空','泣','欹','劫','散','破','灵','吾'];
    const si = Z12.indexOf(hourZhi);
    if (si < 0) return null;
    const HE = QM.HE || [];      // 六合表(索引式): 子→丑 寅→亥 卯→戌 辰→酉 巳→申 午→未
    const start = HE[si];
    if (start === undefined) return null;
    const step = isYin ? -1 : 1;                // 阳顺阴逆
    const map = {};
    for (let i = 0; i < 12; i++) map[Z12[((start + step * i) % 12 + 12) % 12]] = ZI12[i];
    return map;
  } catch (e) { return null; }
}

/* 四维宫那四个字(雷火风豹): 以【天冲星】起 —— 从天冲所在宫的地支出发,
   沿十二地支阳顺阴逆走, 遇到的第一个四维宫起"雷", 再按同方向依次落到
   其余三个四维宫上。四维宫 = 巽4 坤2 乾6 艮8。 */
export function buildXuanNv4Map(palaces, isYin) {
  try {
    const Z12 = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    const Z2G = {子:1, 丑:8, 寅:8, 卯:3, 辰:4, 巳:4, 午:9, 未:2, 申:2, 酉:7, 戌:6, 亥:6};
    const SI4 = ['雷','火','风','豹'], WEI = [4, 2, 6, 8];
    if (!palaces) return null;
    // 找天冲星落宫
    let g0 = 0;
    const abbr = QM.XING_ABBR || {};
    for (let g = 1; g <= 9; g++) {
      const x = palaces['gong' + g] ? palaces['gong' + g].xing : '';
      if (x && ((abbr[x] || x) === '冲' || x === '天冲')) { g0 = g; break; }
    }
    if (!g0) return null;
    const step = isYin ? -1 : 1;
    // 天冲宫的地支(四维宫取其一即可, 因为起点必落在本宫)
    const zs = Object.keys(Z2G).filter(z => Z2G[z] === g0);
    if (!zs.length) return null;
    const map = {};
    let n = 0;
    for (let i = 0; i < 24 && n < 4; i++) {
      const z = Z12[((Z12.indexOf(zs[0]) + step * i) % 12 + 12) % 12];
      const g = Z2G[z];
      if (WEI.indexOf(g) >= 0 && map[g] === undefined) { map[g] = SI4[n++]; }
    }
    return map;
  } catch (e) { return null; }
}

