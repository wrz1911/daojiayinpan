/**
 * 宫位四害/门迫标记与移星换斗旋转规则 —— 纯函数领域层(ESM)
 * 由 yinpan_app.js 的 recalcColors / applyZhuan 与 MU_RULES/XING_RULES/XM_RULES 迁移(2026-12-31)。
 * 只处理纯数据对象，不碰 DOM、不读写 window。
 */
import { QM, MEN_ABBR } from './constants.js';

// 入墓规则(宫号→干列表): 比 QM.MU_G 多包含「壬墓辰在 4 宫」(界面山向/副盘显示需要)
export const MU_RULES = { 2: ['癸'], 6: ['戊', '丙', '乙'], 8: ['庚', '丁', '己'], 4: ['辛', '壬'] };
// 击刑规则(宫号→干列表): 由 QM.XING_G(干→宫)反向派生
export const XING_RULES = Object.keys(QM.XING_G).reduce((acc, gan) => {
  const g = QM.XING_G[gan];
  (acc[g] = acc[g] || []).push(gan);
  return acc;
}, {});
export const XM_RULES = QM.XM_G;

/**
 * 计算并写入各宫位的四害(击刑/入墓, 分第一/第二干)与门迫标记
 * @param {Object<string, object>} palaces 键为 'gong1'..'gong9' 的宫位对象
 * @returns {Object} 同一 palaces 引用(标记已更新)
 */
export function recalcPalaceMarks(palaces) {
  const menKeGong = QM.MEN_PO; // 唯一门克宫数据源

  function getMenShort(men) {
    if (!men) return '';
    const s = MEN_ABBR[men] || '';
    if (s) return s;
    if (menKeGong[men]) return men;
    return '';
  }
  for (let g = 1; g <= 9; g++) {
    const p = palaces['gong' + g]; if (!p) continue;
    p.isTianXing = false; p.isTianMu = false; p.isDiXing = false; p.isDiMu = false; p.isMenPo = false;
    p.isTianXing1 = false; p.isTianMu1 = false; p.isTianXing2 = false; p.isTianMu2 = false;
    p.isDiXing1 = false; p.isDiMu1 = false; p.isDiXing2 = false; p.isDiMu2 = false;
    const menShort2 = getMenShort(p.men);
    if (menShort2 && menKeGong[menShort2] && menKeGong[menShort2].indexOf(g) >= 0) p.isMenPo = true;
    if (!p.tian) continue;
    for (let ti = 0; ti < p.tian.length; ti++) {
      const tg = p.tian[ti];
      const isM = MU_RULES[g] && MU_RULES[g].indexOf(tg) >= 0;
      const isX = XING_RULES[g] && XING_RULES[g].indexOf(tg) >= 0;
      const isXM = XM_RULES[g] && XM_RULES[g].indexOf(tg) >= 0;
      if (ti === 0) {
        if (isXM) { p.isTianXing1 = true; p.isTianMu1 = true; p.isTianXing = true; p.isTianMu = true; }
        else { if (isM) { p.isTianMu1 = true; p.isTianMu = true; } if (isX) { p.isTianXing1 = true; p.isTianXing = true; } }
      } else {
        if (isXM) { p.isTianXing2 = true; p.isTianMu2 = true; p.isTianXing = true; p.isTianMu = true; }
        else { if (isM) { p.isTianMu2 = true; p.isTianMu = true; } if (isX) { p.isTianXing2 = true; p.isTianXing = true; } }
      }
    }
    // 逐字检查地盘干(含寄干)
    if (p.di) {
      for (let di = 0; di < p.di.length; di++) {
        const dg = p.di[di];
        const isM = MU_RULES[g] && MU_RULES[g].indexOf(dg) >= 0;
        const isX = XING_RULES[g] && XING_RULES[g].indexOf(dg) >= 0;
        const isXM = XM_RULES[g] && XM_RULES[g].indexOf(dg) >= 0;
        if (di === 0) {
          if (isXM) { p.isDiXing1 = true; p.isDiMu1 = true; p.isDiXing = true; p.isDiMu = true; }
          else { if (isM) { p.isDiMu1 = true; p.isDiMu = true; } if (isX) { p.isDiXing = true; p.isDiXing1 = true; } }
        } else {
          if (isXM) { p.isDiXing2 = true; p.isDiMu2 = true; p.isDiXing = true; p.isDiMu = true; }
          else { if (isM) { p.isDiMu2 = true; p.isDiMu = true; } if (isX) { p.isDiXing2 = true; p.isDiXing = true; } }
        }
      }
    }
    if (p.men) {
      const menShort3 = getMenShort(p.men);
      if (menShort3 && menKeGong[menShort3] && menKeGong[menShort3].indexOf(g) >= 0) p.isMenPo = true;
    }
  }
  return palaces;
}

// 八宫顺时针环序
const ZHUAN_ORDER = [1, 8, 3, 4, 9, 2, 7, 6];

/**
 * 移星换斗顺转一格(不可变纯函数: 不修改入参 palaces, 返回旋转并重算标记后的新对象)
 * 原宫1→宫8、宫8→宫3…沿 ZHUAN_ORDER 环移动一位
 */
export function rotatePalaces(palaces) {
  const old = {};
  for (let g = 1; g <= 9; g++) old['gong' + g] = { ...(palaces['gong' + g] || {}) };
  const next = { ...palaces };
  const n = ZHUAN_ORDER.length, last = ZHUAN_ORDER[n - 1];
  for (let i = n - 1; i > 0; i--) {
    const dst = ZHUAN_ORDER[i], src = ZHUAN_ORDER[i - 1];
    next['gong' + dst] = { ...old['gong' + src] };
  }
  next['gong1'] = { ...old['gong' + last] };
  return recalcPalaceMarks(next);
}
