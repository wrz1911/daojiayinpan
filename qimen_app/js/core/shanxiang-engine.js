/**
 * 山向排盘引擎 —— 纯函数领域层(ESM)
 * 由 qimen_engine_min.js 的 shanxiangChart 迁移(2026-12-31)，公式逐字未改。
 * 纯虚拟干支推演，不依赖真实时钟与 DOM；与 QIMEN-MANUAL 2.12 规则一致。
 */
import {
  GAN, ZHI, GAN6, XING, MEN, SHEN_Y, SHEN_A, ZHUAN, FZHUAN, YIMA, ZHI2G, MP,
  SHAN_JU, XIANGZHI, TABLESHA, ZHI2G_OBJ, SX_NAMES, SG_MAP,
} from './constants.js';

const LIUYI = ['', '戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];

/**
 * 山向 13 副盘计算
 * @param {number} sxDeg 主向角度(0~359，注意：度数在前、年份在后)
 * @param {number} sxYear 公历年份(用于合成干支)
 * @returns {Array<object>} 固定 13 项(offset -30,-25,...,0,...,+30 步长 5°)，每项含角度范围、
 *   山向名 sxName、合成时柱 sxShiZhu、局名 juLabel、旬首/空亡/马星、值符值使、黄泉 sxHq、
 *   结构化八宫 palsT(中宫不参与, isMenPo 恒 false 由界面另算)、空亡宫集合 kongGongsT 等纯数据。
 */
export function shanxiangChart(sxDeg, sxYear) {
  const items = [];
  for (let offset = -30; offset <= 30; offset += 5) {
    const deg = ((sxDeg + offset) % 360 + 360) % 360;
    // 向角度选局使用 24 山查表算法
    let _duu = Math.floor(((deg % 360 + 360) % 360) / 5);
    const _du = Math.floor(_duu / 3);
    const _t = SHAN_JU[_du];
    const _tJ = (_t < 0) ? _t + 9 : _t + 8;
    let sxJu, sxIsYin;
    if (_tJ < 9) { sxJu = 9 - _tJ; sxIsYin = true; } else { sxJu = _tJ - 8; sxIsYin = false; }
    const _v = _duu % 3;
    if (sxIsYin) sxJu += _v * 3; else sxJu += 9 - _v * 3;
    if (sxJu > 9) sxJu -= 9;
    const degStart = Math.floor(deg / 5) * 5, degEnd = degStart + 4;

    // 山向排盘核心: 虚拟时柱 hCyl 驱动地盘飞步, 不依赖真实日历
    const _cY = (sxYear - 1864) % 60;
    let _hGan = _cY % 10; if (_hGan > 4) _hGan -= 5;
    const hCyl = _hGan * 12 + XIANGZHI[_du];
    const jiang = (13 - _cY % 12) % 12;
    const ju = sxJu, yy = sxIsYin ? '阴' : '阳';

    // 旬首/空亡/驿马
    const xunshou = Math.floor(hCyl / 10) * 10;
    const xunkong1 = (xunshou + 10) % 12, xunkong2 = (xunshou + 11) % 12;
    const maxing = YIMA[hCyl % 4]; // 三合驿马: 申子辰→寅 / 巳酉丑→亥 / 亥卯未→巳 / 寅午戌→申

    // 地盘
    const dg = Math.floor(xunshou / 10) + 1;
    const digan = {};
    let dgg = 0, sgg = 0;
    for (let i = 0; i < 9; i++) {
      let g = yy === '阴' ? ju - i : ju + i;
      if (g > 9) g -= 9; if (g < 1) g += 9;
      digan[g] = GAN6[i];
      if (i + 1 === dg) dgg = g;
      if (GAN6[i] === GAN[hCyl % 10]) sgg = g;
    }
    if (sgg === 0) sgg = dgg;
    // 中宫仪寄坤二宫
    if (digan[5] && digan[2]) digan[2] = digan[2] + digan[5];

    // 值符星/值使门
    let zhiFu = XING[FZHUAN[dgg]]; if (dgg === 5) zhiFu = '禽';
    const zhiShi = MEN[FZHUAN[dgg]];
    let mgg = yy === '阳' ? hCyl % 10 + dgg : dgg - (hCyl % 10);
    if (mgg < 1) mgg += 9; if (mgg > 9) mgg -= 9;

    // 星盘+天盘(八宫环)
    const xinpan = {}, tiangan = {};
    const v1 = FZHUAN[sgg] - FZHUAN[dgg];
    for (let j = 1; j <= 8; j++) {
      let k = j - v1; if (k < 1) k += 8; if (k > 8) k -= 8;
      xinpan[ZHUAN[j]] = XING[k];
      tiangan[ZHUAN[j]] = digan[ZHUAN[k]] || '';
    }
    // 八门(八宫环)
    const menpan = {};
    const v2 = FZHUAN[mgg] - FZHUAN[dgg];
    for (let j = 1; j <= 8; j++) {
      let k = j - v2; if (k < 1) k += 8; if (k > 8) k -= 8;
      menpan[ZHUAN[j]] = MEN[k];
    }
    // 八神(阳遁顺/阴遁逆, 与 SHEN_A/SHEN_Y 表对应)
    const shenpan = {};
    const v3 = FZHUAN[sgg] - 1;
    for (let j = 1; j <= 8; j++) {
      let kw = j - v3; if (kw < 1) kw += 8; if (kw > 8) kw -= 8;
      shenpan[ZHUAN[j]] = yy === '阳' ? SHEN_A[kw] : SHEN_Y[kw];
    }
    // 暗干(常规旋转 + 宫1三合伏吟重排)
    const angan = {};
    const v4 = FZHUAN[sgg] - FZHUAN[mgg];
    for (let j = 1; j <= 8; j++) {
      let kw = j + v4; if (kw < 1) kw += 8; if (kw > 8) kw -= 8;
      angan[ZHUAN[j]] = digan[ZHUAN[kw]] || '';
    }
    const _isFY = (angan[1] === tiangan[1] && angan[1] === digan[1]);
    if (_isFY) {
      let _vj;
      {
        const _ch = (hCyl % 10 === 0) ? LIUYI[Math.floor(hCyl / 10) + 1] : GAN[hCyl % 10];
        _vj = 1;
        for (let _k = 1; _k < 10; _k++) if (LIUYI[_k] === _ch) { _vj = _k; break; }
      }
      let _v2 = yy === '阳' ? _vj - 4 : _vj + 4;
      for (let _i = 1; _i < 10; _i++) {
        let _g = yy === '阳' ? _v2 + _i - 1 : _v2 - _i + 1;
        if (_g < 1) _g += 9; if (_g > 9) _g -= 9;
        angan[_i] = LIUYI[_g];
      }
      if (angan[1] === tiangan[1]) {
        const _gan = angan[2][0];
        for (_vj = 1; _vj < 10; _vj++) if (LIUYI[_vj] === _gan) break;
        _v2 = yy === '阳' ? _vj - 4 : _vj + 4;
        for (let _i = 1; _i < 10; _i++) {
          let _g = yy === '阳' ? _v2 + _i - 1 : _v2 - _i + 1;
          if (_g < 1) _g += 9; if (_g > 9) _g -= 9;
          angan[_i] = LIUYI[_g];
        }
      }
      if (angan[2] && angan[5]) angan[2] = angan[2][0] + angan[5][0];
      angan[5] = '';
    }

    // 结构化八宫(键为 'gong'+g, 保持存量调用兼容)
    const palsT = {}, _exp = {};
    for (let g = 1; g <= 9; g++) {
      if (g === 5) continue;
      palsT['gong' + g] = { shen: shenpan[g] || '', tian: (tiangan[g] || ''), di: (digan[g] || ''), xing: xinpan[g] || '', men: menpan[g] || '', anGan: (angan[g] || ''), isMenPo: false };
      _exp[g] = { shen: shenpan[g] || '', tian: (tiangan[g] || ''), di: (digan[g] || ''), xing: xinpan[g] || '', men: menpan[g] || '' };
    }

    const xunShouGZ = '甲' + ZHI[xunshou % 12];
    const kongWangStr = ZHI[xunkong1] + ZHI[xunkong2];
    const maStr = ZHI[maxing];
    const kongGongsT = {};
    kongGongsT[ZHI2G_OBJ[ZHI[xunkong1]]] = true;
    kongGongsT[ZHI2G_OBJ[ZHI[xunkong2]]] = true;
    const maGong = ZHI2G_OBJ[maStr] || 0, maPosId = MP[maGong] || '';

    // 黄泉: 原始公式 v = jiang - hCyl%12
    let _duSub = Math.floor(((deg % 360 + 360) % 360) / 5); _duSub = Math.floor(_duSub / 3);
    const _hCylSub = 2 * 12 + XIANGZHI[_duSub];
    const _vSub = (jiang || 0) - _hCylSub % 12;
    const sxHq = ZHI[TABLESHA[_duSub]] + ZHI2G[(TABLESHA[_duSub] - _vSub + 12) % 12];

    const sxName = SX_NAMES[Math.floor(deg / 15)];
    const sxYearGan = GAN[(sxYear - 4) % 10], sxYearZhi = ZHI[(sxYear - 4) % 12];
    const sxShiZhu = GAN[_cY % 10] + ZHI[_cY % 12] + ' ' + GAN[hCyl % 10] + ZHI[hCyl % 12];
    const juLabel = (sxIsYin ? '阴遁' : '阳遁') + sxJu + '局';

    items.push({
      deg, degStart, degEnd, sxName, sxYearGan, sxYearZhi,
      sxShiZhu, sxShiZhuParts: sxShiZhu.split(' '),
      juLabel, xunShouGZ, kongWangStr, maStr, maGong, maPosId,
      zhiFu, zhiShi, sxHq, palsT, kongGongsT, _exp,
    });
  }
  return items;
}

/**
 * 山向角度查表阴阳遁与局数(纯函数)
 * @param {number} deg 向角度
 * @returns {{ju: number, isYin: boolean}}
 */
export function shanJuYinYang(deg) {
  const duu = Math.floor(((deg % 360 + 360) % 360) / 5);
  const du = Math.floor(duu / 3);
  const t = SHAN_JU[du];
  const tJ = t < 0 ? t + 9 : t + 8;
  const isYin = tJ < 9;
  let ju = isYin ? 9 - tJ : tJ - 8;
  const vv = duu % 3;
  ju += isYin ? vv * 3 : 9 - vv * 3;
  if (ju > 9) ju -= 9;
  return { ju, isYin };
}

export function getJu(deg) { return shanJuYinYang(deg).ju; }
export function getIsYin(deg) { return shanJuYinYang(deg).isYin; }

/**
 * 黄泉煞地支(纯函数): 根据向度与公历年份计算
 */
export function getHuangQuanFull(deg, year) {
  const du = Math.floor(((deg % 360 + 360) % 360) / 15);
  const cY = (year - 1864) % 60;
  let hG = cY % 10; if (hG > 4) hG -= 5;
  const hCyl = hG * 12 + XIANGZHI[du];
  const jiang = (13 - cY % 12) % 12;
  const v = jiang - hCyl % 12;
  const t = TABLESHA[du];
  return ZHI[t] + ZHI2G[(t - v + 12) % 12];
}

// 兼容历史对象结构(全用统一常量表驱动, 不再内联重复数组字面量)
export const SHAN_XIANG_DATA = {
  getJu,
  getName(d) { return SX_NAMES[Math.floor(((d % 360 + 360) % 360) / 15)]; },
  getHuangQuan(d) {
    d = (d % 360 + 360) % 360;
    const HUANGQUAN = [[150, 194, '辰'], [15, 59, '卯'], [240, 284, '申'], [285, 329, '酉'], [105, 149, '午'], [60, 104, '巳'], [195, 239, '寅'], [330, 359, '亥'], [0, 14, '亥']];
    for (let i = 0; i < HUANGQUAN.length; i++) if (d >= HUANGQUAN[i][0] && d <= HUANGQUAN[i][1]) return HUANGQUAN[i][2];
    return '亥';
  },
  getShiZhu(deg, yg) {
    const zi = Math.floor(((deg % 360 + 360) % 360) / 30);
    const z = ZHI[zi + 1 > 11 ? zi + 1 - 12 : zi + 1];
    const zo = SG_MAP[yg] || 0;
    const zn = ZHI.indexOf(z) + 1;
    return GAN[(zo + zn - 1) % 10] + z;
  },
};
