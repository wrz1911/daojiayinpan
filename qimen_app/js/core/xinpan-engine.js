/**
 * 心盘自动推算纯计算引擎 —— 领域层(ESM)
 * 由 yinpan_app.js 的 autoFillXinpan 核心算法与 xpBuildFw 提取迁移(2026-12-31)，公式逐字未改。
 * 纯函数无副作用：不修改入参、不写全局 _xpData/_xpBgPalaces/_xpCalcJu、不操作 DOM。
 * 算法口径遵循 QIMEN-MANUAL 2.11(心盘锚点推演, 自动外盘干取旬首仪宫原始门相关心盘口径)。
 */

export function xpBuildFw(juGong, isYin) {
  let fw = []; let gp = juGong;
  for(let f = 0; f < 9; f++) {
    fw.push(gp);
    gp = isYin ? (gp === 1 ? 9 : gp - 1) : (gp === 9 ? 1 : gp + 1);
  }
  return fw;
}

/**
 * 根据锚点宫用户输入推算心盘整盘
 * @param {object} params
 * @param {object} params.anchorData 锚点宫数据({shen,tian,di,xing,men,tian2,di2,...})
 * @param {number} params.anchorGong 锚点宫号(1~9 外圈宫)
 * @param {boolean} params.bgIsYin 背景盘是否阴遁
 * @param {string} params.sizhuBg 背景四柱字符串(用于取时干起暗干)
 * @param {boolean} params.curIsYin 当前阴阳遁(供内部保留分支使用)
 * @returns {null | {juLabel: string, palaces: Object, anGanMap: Object}} 锚点数据不全返回 null
 */
export function computeXinpanFill(params) {
  const { anchorData, anchorGong, bgIsYin, sizhuBg, curIsYin } = params;
  const d = anchorData;
  if (!d || !d.di || !d.tian || !d.shen) return null;

  let anchorSaved = {shen:d.shen||'',tian:d.tian||'',tian2:d.tian2||'',di:d.di||'',di2:d.di2||'',xing:d.xing||'',men:d.men||''};
  let GAN = ['戊','己','庚','辛','壬','癸','丁','丙','乙'];

  // 从锚点地盘干反推局数, 再重算完整地盘(含寄干)
  let diGan = (anchorSaved.di||'')[0];
  let diIdx = GAN.indexOf(diGan);
  let calcJuGong = 0;
  if (diIdx >= 0) {
    calcJuGong = bgIsYin ? (diIdx + anchorGong) % 9 : (anchorGong - diIdx + 9) % 9;
    if (calcJuGong === 0) calcJuGong = 9;
  }
  if (calcJuGong < 1 || calcJuGong > 9) calcJuGong = anchorGong;
  const juLabel = (bgIsYin ? '阴遁' : '阳遁') + calcJuGong + '局';

  let fwDi = xpBuildFw(calcJuGong, bgIsYin);
  let diMap = {};
  let zhongGan = '';
  for(let fi = 0; fi < 9; fi++) {
    let fg = fwDi[fi];
    if (fg === 5) { zhongGan = GAN[fi]; }
    else { diMap[fg] = GAN[fi]; }
  }
  // 寄干: 中5干附加到坤2宫地盘干尾部
  if (zhongGan && diMap[2]) diMap[2] = diMap[2] + zhongGan;


  let BAGUA = [1,8,3,4,9,2,7,6]; // 八卦顺时针

  // === 先算八神(不依赖天盘/星/门) ===
  let GODS = ['符','蛇','阴','六','白','玄','地','天'];
  let SHUN_GOD = [1,8,3,4,9,2,7,6];
  let NI_GOD   = [1,6,7,2,9,4,3,8];
  let godOrder = bgIsYin ? NI_GOD : SHUN_GOD;
  let godIdx = GODS.indexOf(anchorSaved.shen || '');
  if (godIdx < 0) godIdx = 0;
  let godAnchorIdx = godOrder.indexOf(anchorGong);
  if (godAnchorIdx < 0) godAnchorIdx = 0;
  let godOffset = godIdx - godAnchorIdx;

  let godMap = {};
  for(let gi2 = 0; gi2 < 8; gi2++) {
    godMap[godOrder[gi2]] = GODS[(gi2 + godOffset + 8) % 8];
  }

  // === 值符宫(八神=符) ===
  let fuGong3 = 0;
  [1,2,3,4,6,7,8,9].forEach(g => { if (godMap[g] === '符') fuGong3 = g; });
  if (!fuGong3) fuGong3 = anchorGong;

  // === 星/门 ===
  let SM_ORDER = [1,8,3,4,9,2,7,6];
  let G2STAR_BG = {1:'蓬',8:'任',3:'冲',4:'辅',9:'英',2:'芮',7:'柱',6:'心'};
  let G2MEN_BG  = {1:'休',8:'生',3:'伤',4:'杜',9:'景',2:'死',7:'惊',6:'开'};
  let STAR_SEQ = SM_ORDER.map(g => {return G2STAR_BG[g];});
  let MEN_SEQ  = SM_ORDER.map(g => {return G2MEN_BG[g];});

  let starMap = {};
  let menMap = {};

  // 星门从锚点反推(伏吟不强制回原位,跟随锚点旋转)
  let anchorSmIdx = SM_ORDER.indexOf(anchorGong);
  let starIdx = STAR_SEQ.indexOf(anchorSaved.xing || '');
  if (starIdx < 0) starIdx = 0;
  let menIdx = MEN_SEQ.indexOf(anchorSaved.men || '');
  if (menIdx < 0) menIdx = starIdx;
  let starOffset = starIdx - anchorSmIdx;
  let menOffset = menIdx - anchorSmIdx;
  for(let si = 0; si < 8; si++) {
    let sgong = SM_ORDER[si];
    starMap[sgong] = STAR_SEQ[(si + starOffset + 8) % 8];
    menMap[sgong]  = MEN_SEQ[(si + menOffset + 8) % 8];
  }

  let diMapBg = {};


  // === 天盘: 顺时针复制地盘(含寄干), 不做任何额外计算 ===
  let tianMap = {};
  let tianG = (anchorSaved.tian||'')[0];
  let srcGong = 0;
  [1,2,3,4,6,7,8,9].forEach(gKey => {
    if (!srcGong && diMap[gKey] && diMap[gKey].indexOf(tianG) >= 0) srcGong = gKey;
  });
  if (!srcGong || srcGong === 5) srcGong = anchorGong;

  // 伏吟检测: 锚点天盘首字 = 锚点地盘首字
  let isFuYinLocal = !!(anchorSaved.tian && anchorSaved.di && anchorSaved.tian[0] === anchorSaved.di[0]);

  if (isFuYinLocal) {
    // 伏吟: 天盘=地盘(含寄干完全复制)
    for(let ti = 0; ti < 8; ti++) { let tg2 = BAGUA[ti]; tianMap[tg2] = diMap[tg2] || ''; }
  } else {
    // 正常BAGUA旋转
    let srcBw = BAGUA.indexOf(srcGong), dstBw = BAGUA.indexOf(anchorGong);
    if (srcBw < 0) srcBw = 0; if (dstBw < 0) dstBw = 0;
    for(let ti = 0; ti < 8; ti++) {
      let tg3 = BAGUA[ti];
      let bw = (srcBw + ti - dstBw + 8) % 8;
      tianMap[tg3] = diMap[BAGUA[bw]] || '';
    }
  }

  const outPalaces = {};
  // 全部8宫重新计算，锚点宫保留用户手动选的神/天干/地盘干/星/门
  [1,2,3,4,6,7,8,9].forEach(g => {
    outPalaces[g] = {shen:'',tian:'',di:'',tian2:'',di2:'',xing:'',men:'',ma:false,kong:false};
    if (g === anchorGong) {
      outPalaces[g].shen = anchorSaved.shen;
      outPalaces[g].xing = anchorSaved.xing;
      outPalaces[g].men  = anchorSaved.men;
      // 锚点天盘/地盘: 取自局推算的diMap/tianMap, 含完整寄干
      outPalaces[g].tian = (tianMap[g]||'')[0] || anchorSaved.tian;
      outPalaces[g].tian2 = anchorSaved.tian2 || (tianMap[g]||'')[1] || '';
      outPalaces[g].di   = (diMap[g]||'')[0] || anchorSaved.di;
      outPalaces[g].di2  = anchorSaved.di2 || (diMap[g]||'')[1] || '';
      return;
    }
    outPalaces[g].shen = godMap[g] || '';
    outPalaces[g].tian = (tianMap[g]||'')[0] || '';
    outPalaces[g].tian2 = (tianMap[g]||'')[1] || '';
    outPalaces[g].di   = (diMapBg[g]||diMap[g]||'')[0] || '';
    outPalaces[g].di2  = (diMapBg[g]||diMap[g]||'')[1] || '';
    outPalaces[g].xing = starMap[g] || '';
    outPalaces[g].men  = menMap[g] || '';
  });

  // === 暗干(阴干)计算 ===
  // 获取时干: 甲时→旬映射, 其他直接取
  let sizhuBG = sizhuBg ? sizhuBg.split(/\s+/) : [];
  let shiZhu = sizhuBG.length >= 4 ? sizhuBG[3] : '';
  let shiG = shiZhu ? shiZhu[0] : '';
  let XUN_MAP = {'子':'戊','戌':'己','申':'庚','午':'辛','辰':'壬','寅':'癸'};
  let anGanStart;
  if (shiG === '甲') { anGanStart = XUN_MAP[shiZhu.length>=2 ? shiZhu[1] : ''] || ''; }
  else { anGanStart = shiG; }

  let anGanMap = {};
  let isFuYin = false; // 暗干不强制伏吟,统一走BAGUA旋转

  // 值符宫
  let fuGong2 = 0;
  [1,2,3,4,6,7,8,9].forEach(g => { if (godMap[g] === '符') fuGong2 = g; });

  // 原始星门映射
  let G2MEN_ORIG2 = {1:'休',2:'死',3:'伤',4:'杜',6:'开',7:'惊',8:'生',9:'景'};
  // 值使门 = 值符宫的原始门
  let zhiShiMen = G2MEN_ORIG2[fuGong2] || '';
  // 值使门落宫 = menMap中值使门所在宫
  let zhiShiGong = 0;
  for(let gKey in menMap) {
    if (menMap[gKey] === zhiShiMen) { zhiShiGong = parseInt(gKey); break; }
  }

  // 时干在地盘中的来源宫
  let srcGong3 = 0;
  [1,2,3,4,6,7,8,9].forEach(gKey => {
    if (!srcGong3 && diMap[gKey] && diMap[gKey].indexOf(anGanStart) >= 0) srcGong3 = gKey;
  });
  const isYin = curIsYin;
  if (srcGong3 === 5) srcGong3 = isYin ? 2 : 8;

  // 伏吟:时干加中宫→寄坤,沿飞序排列暗干
  if (isFuYin) {
    let jiGong = 2; // 始终寄坤2
    let startGanIdx = GAN.indexOf(anGanStart);
    if (startGanIdx >= 0) {
      let zhongIdx2 = fwDi.indexOf(5); // 中宫在飞序中的位置
      let jiIdx2 = fwDi.indexOf(jiGong); // 寄宫在飞序中的位置
      let skipSteps = (jiIdx2 - zhongIdx2 + 9) % 9; // 中宫到寄宫的飞步数
      let jiFlyGan = GAN[(startGanIdx + skipSteps) % 9]; // 寄宫飞序分配值
      anGanMap[jiGong] = (jiFlyGan||'') + anGanStart; // 飞序值+寄干
      for(let ai = 1; ai < 9; ai++) {
        let agong = fwDi[(jiIdx2 + ai) % 9];
        if (agong === 5) continue;
        let gIdx = (startGanIdx + ai + skipSteps) % 9;
        anGanMap[agong] = GAN[gIdx];
      }
    }
  } else if (srcGong3 && zhiShiGong) {
    // 正常:时干加值使门落宫, BAGUA复制地盘(和天盘规则一致)
    let srcBw3 = BAGUA.indexOf(srcGong3); if (srcBw3 < 0) srcBw3 = 0;
    let dstBw3 = BAGUA.indexOf(zhiShiGong); if (dstBw3 < 0) dstBw3 = 0;
    for(let ti3 = 0; ti3 < 8; ti3++) {
      let tgong3 = BAGUA[ti3];
      let bwIdx3 = (srcBw3 + ti3 - dstBw3 + 8) % 8;
      let sGong3 = BAGUA[bwIdx3];
      anGanMap[tgong3] = diMap[sGong3] || '';
    }
  }



  return { juLabel, palaces: outPalaces, anGanMap };
}
