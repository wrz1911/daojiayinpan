/**
 * 心盘子系统单例模块(状态 + 九宫渲染 + 自动推算 + 编辑器联动 + 存档读写适配) —— 第二阶段第 22 轮
 * 原散落在主文件的 11 个 _xpData/_xpManual/_xpBg* 闭包状态、initXpData、clearXinpan、renderXinpan、
 * autoFillXinpan、xpGetYinYang 及 _xinpanEditor 接线统一收口到本模块。
 * window._xpEditGong 临时全局已收为模块私有变量 _xpEditGong。
 * 排盘后共享盘面字段(palaces/kongGongs/shiZhi/isYin)写入 ui/pan-state.js 单一数据源供外圈等读取; 其余跨模块动作(时间/映射表/底部栏/按钮绑定/对齐)由 initXinpanPanel 注入。
 */
import { QM } from '../core/constants.js';
import { recalcPalaceMarks } from '../core/palace-rules.js';
import { computeXinpanFill } from '../core/xinpan-engine.js';
import { buildPaipanGrid, colorSpan, wxSpan, anGanColor } from './grid-view.js';
import { logErr } from './error-log.js';
import { setPanState } from './pan-state.js';
import { createXinpanEditor } from './xinpan-editor.js';

const ZHI2G = QM.ZHI2G_OBJ;
const MA_POS = QM.MP;

let _xpData = {};
let _xpManual = {};
let _xpBgSizhu = '';
let _xpBgNongli = '';
let _xpBgKongWang = '';
let _xpBgMaXing = '';
let _xpBgJu = '';
let _xpBgXunShou = '';
let _xpBgPalaces = {};
let _xpCalcJu = '';
let _xpBgIsYin = true;
let _xpEditGong = 0;
let SHEN_ABBR = {}, XING_ABBR = {}, MEN_ABBR = {};
let _deps = {};

[1,2,3,4,6,7,8,9].forEach(g => {
  _xpData[g] = {shen:'', tian:'', di:'', xing:'', men:'', ma:false, kong:false};
  _xpManual[g] = false;
});

export function initXinpanPanel(deps) {
  _deps = deps || {};
  SHEN_ABBR = _deps.SHEN_ABBR || {};
  XING_ABBR = _deps.XING_ABBR || {};
  MEN_ABBR = _deps.MEN_ABBR || {};
}

export function clearXinpan() {
  [1,2,3,4,6,7,8,9].forEach(g => {
    _xpData[g] = {shen:'', tian:'', di:'', xing:'', men:'', ma:false, kong:false};
    _xpManual[g] = false;
  });
  renderXinpan(true);
}

export function resetXinpanBg() {
  _xpBgSizhu = ''; _xpBgNongli = ''; _xpBgPalaces = {}; _xpBgKongWang = ''; _xpBgMaXing = ''; _xpBgJu = ''; _xpBgXunShou = ''; _xpCalcJu = '';
}

export function hasXpBgPalaces() { return Object.keys(_xpBgPalaces).length > 0; }

export function applyXpBgResult(bgResult) {
	              let sz = bgResult.sizhu;
	              _xpBgSizhu = sz.y.ganZhi+' '+sz.m.ganZhi+' '+sz.d.ganZhi+' '+sz.h.ganZhi;
	              _xpBgNongli = bgResult.nongli;
	              _xpBgKongWang = bgResult.kw.gz;
	              _xpBgMaXing = bgResult.ma.z;
	              _xpBgJu = bgResult.juLabel;
	              _xpBgXunShou = bgResult.xs.gz;
	              _xpBgIsYin = bgResult.yinYang === '阴';
              let bgPalaces = {};
              let pals = bgResult.pals;
              for(let g = 1; g < 10; g++) {
                if (g === 5) continue;
                let p = pals[g];
                bgPalaces[g] = { shen:p.shen, tian:p.tian, di:p.di, xing:p.xing, men:p.men, anGan:'' };
              }
              _xpBgPalaces = bgPalaces;
	            
}

export function getXpRecord() {
  return ({
    _xpData: JSON.parse(JSON.stringify(_xpData)),
    _xpBgSizhu: _xpBgSizhu,
    _xpBgPalaces: JSON.parse(JSON.stringify(_xpBgPalaces)),
    _xpCalcJu: _xpCalcJu,
    _xpBgKongWang: _xpBgKongWang,
    _xpBgMaXing: _xpBgMaXing,
    _xpBgXunShou: _xpBgXunShou,
    _xpBgNongli: _xpBgNongli,
    _xpBgIsYin: _xpBgIsYin,
  });
}

export function restoreXp(r) {

    _xpData = JSON.parse(JSON.stringify(r._xpData));
    _xpBgSizhu = r._xpBgSizhu || '';
    _xpBgPalaces = r._xpBgPalaces || {};
    _xpCalcJu = r._xpCalcJu || '';
    _xpBgKongWang = r._xpBgKongWang || '';
    _xpBgMaXing = r._xpBgMaXing || '';
    _xpBgXunShou = r._xpBgXunShou || '';
    if (r._xpBgNongli !== undefined) _xpBgNongli = r._xpBgNongli;
    if (r._xpBgIsYin !== undefined) _xpBgIsYin = r._xpBgIsYin;
  
}

export function renderXinpan(useBg) {
  try {
  let palaces = {};
  let kongGongs = {};
  let maGong = 0;
  // 简写/全名输入统一归一为全名(与下方 SHEN_ABBR[p.shen]==='符' 判断同源)
  const SHEN_LOOKUP = {}; for (let k in SHEN_ABBR) { SHEN_LOOKUP[k] = k; SHEN_LOOKUP[SHEN_ABBR[k]] = k; }
  const P = {}; for (let k in XING_ABBR) { P[k] = k; P[XING_ABBR[k]] = k; }
  const MEN_LOOKUP = {}; for (let k in MEN_ABBR) { MEN_LOOKUP[k] = k; MEN_LOOKUP[MEN_ABBR[k]] = k; }
  [1,2,3,4,6,7,8,9].forEach(g => {
    let d = _xpData[g] || {};
    let tianFull = (d.tian || '') + (d.tian2 || '');
    let diFull = (d.di || '') + (d.di2 || '');
    palaces['gong' + g] = {
      shen: SHEN_LOOKUP[d.shen] || d.shen || '',
      tian: tianFull,
      di: diFull,
      xing: P[d.xing] || d.xing || '',
      men: MEN_LOOKUP[d.men] || d.men || '',
      anGan: useBg && _xpBgPalaces[g] ? (_xpBgPalaces[g].anGan||'') : '',
      isTianXing: false, isTianMu: false, isDiXing: false, isDiMu: false, isMenPo: false,
      isTianXing1: false, isTianMu1: false, isTianXing2: false, isTianMu2: false,
      isDiXing1: false, isDiMu1: false, isDiXing2: false, isDiMu2: false
    };
    // 空亡: 旬首→空亡地支→对应宫位标记◎马星从背景计算
    if (useBg && _xpBgKongWang) {
      if (_xpBgKongWang.length >= 2) {
        kongGongs[ZHI2G[_xpBgKongWang[0]]] = true;
        kongGongs[ZHI2G[_xpBgKongWang[1]]] = true;
      }
    }
    if (useBg && _xpBgMaXing) {
      maGong = ZHI2G[_xpBgMaXing] || 0;
    }
  });
  recalcPalaceMarks(palaces);
  setPanState({ palaces, kongGongs });
  let maPosId = MA_POS[maGong] || '';
  // 当前编辑宫位高亮
  _xpEditGong = _xpEditGong || 0;



  let mkTag = '<span class="cx-horse" style="font-size:18px">马</span>';
  let sizhuParts = _xpBgSizhu ? _xpBgSizhu.split(/\s+/) : [];
  // 玄女16诀(外盘四角)排布要用时支与阴阳遁(阳顺阴逆)。原先这两值只在 renderPan 里赋值,
  // 心盘没设 → 用户 2026-09-22 要求把玄女16诀也放进心盘, 故在此补齐, 否则取到 undefined。
  let _xpShiGz = sizhuParts[3] || '';
  setPanState({ shiZhi: _xpShiGz.length >= 2 ? _xpShiGz[1] : '' });
  setPanState({ isYin: !!_xpBgIsYin });
  let sizhuHTML = '';
  for(let si = 0; si < 4; si++) { let gz = sizhuParts[si] || '—'; sizhuHTML += '<TD class="sizhu sizhu-v">'+(gz.length>=2?gz[0]+'<br>'+gz[1]:gz)+'</TD>'; }
  let wxSpanBg = wxSpan;
  let sizhuColorHTML = '';
  for(let si2 = 0; si2 < 4; si2++) { let gz2 = sizhuParts[si2] || '——'; sizhuColorHTML += '<TD class="sizhu sizhu-v">'+wxSpanBg(gz2[0]||'')+'<br>'+wxSpanBg(gz2[1]||'')+'</TD>'; }
  const { Y, M, D } = _deps.getTime();
  let dStr = Y+'-'+String(M).padStart(2,'0')+'-'+String(D).padStart(2,'0');
  let nongliStr = _xpBgNongli || '';

  // 暗干颜色函数
  let agColor = g => {
    let ag = palaces['gong'+g] ? palaces['gong'+g].anGan : '';
    return ag ? (anGanColor)(ag, g) : '';
  };
  // 自动计算值符和值使门
  let G2STAR_ORIG = {1:'蓬',2:'芮',3:'冲',4:'辅',6:'心',7:'柱',8:'任',9:'英'};
  let G2MEN_ORIG  = {1:'休',2:'死',3:'伤',4:'杜',6:'开',7:'惊',8:'生',9:'景'};
  let zhiFuVal = '—', zhiShiVal = '—';
  [1,2,3,4,6,7,8,9].forEach(g => {
    let p = palaces['gong'+g];
    if (p && p.shen && SHEN_ABBR[p.shen] === '符') {
      zhiFuVal = '天' + (G2STAR_ORIG[g] || '') + '星';
      zhiShiVal = (G2MEN_ORIG[g] || '') + '门';
    }
  });
  let gridHTML = buildPaipanGrid(palaces, kongGongs, maPosId, agColor, {colorSpan: colorSpan, xpEditGong: _xpEditGong||0});
  let html =
    '<div id="panHead"><TABLE class="pan" id="headTable">' +
    '<TR><TD id="itemTitle" style="border:none">心盘</TD><TD colspan="4" style="line-height:30px;border:none">点击宫位编辑符号</TD></TR>' +
    '<TR><TD id="dTitle">日期</TD><TD colspan="4">'+dStr+(nongliStr?' ('+nongliStr+')':'')+'</TD></TR>' +
    '<TR><TD>局数</TD><TD colspan="4">'+(_xpCalcJu||_xpBgJu||'心盘')+'</TD></TR>' +
    '<TR id="tdTitle"><TD>旬首</TD><TD>值符</TD><TD>值使</TD><TD>马星</TD><TD>空亡</TD></TR>' +
    '<TR><TD>' + (_xpBgXunShou?wxSpanBg(_xpBgXunShou):'—') + '</TD><TD>' + zhiFuVal + '</TD><TD>' + zhiShiVal + '</TD><TD>' + (_xpBgMaXing?wxSpanBg(_xpBgMaXing):(maGong?'马[宫'+maGong+']':'—')) + '</TD><TD>' + (_xpBgKongWang?wxSpanBg(_xpBgKongWang):'—') + '</TD></TR>' +
    '<TR><TD rowspan=2 style="color:var(--c-gold)">四柱</TD>' +
    '<TD class="sizhuTitle">年柱</TD><TD class="sizhuTitle">月柱</TD><TD class="sizhuTitle">日柱</TD><TD class="sizhuTitle">时柱</TD></TR>' +
    '<TR>' + (sizhuParts.length>=4 ? sizhuColorHTML : sizhuHTML) + '</TR>' +
    '</TABLE></div>' +
    gridHTML +
    '<div id="Tip">颜色说明：<span class="cx-mu">入墓</span>、<span class="cx-xing">击刑</span>、<span class="cx-po">门迫</span>、<span class="cx-xingmu">刑+墓</span></div>' +
    '<TABLE id="btnTable1"><TR>' +
    '<TD><div class="btn" id="btn1">移星换斗</div></TD>' +
    '<TD><div class="btn" id="btn3">天门地户</div></TD>' +
    '<TD><div class="btn" id="btn2">长生状态</div></TD>' +
    '</TR></TABLE>' +
    // 心盘: 金口诀 + 玄女16诀 **并列**(用户 2026-09-22 要求把玄女16诀也放到心盘, 与时盘一致)。
    // 地八神/人八神仍不加(时盘专用)。玄女16诀所依赖的 window._shiZhi / window._isYin
    // 已在本函数上方补齐(见 sizhuParts 处), 否则按钮点了也排不出。
    '<TABLE id="btnTable3"><TR>' +
    '<TD><div class="btn" id="btnXuanNv">玄女16诀</div></TD>' +
    '<TD><div class="btn" id="btnJinKou">金口诀</div></TD>' +
    '</TR></TABLE>' +
    '<div id="yixinghuandouDIV"></div>';

  document.getElementById('panWrap').innerHTML = html;
  document.getElementById('result').style.display = 'block';
  const _tipDom = document.getElementById('tip'); if (_tipDom) _tipDom.innerHTML = '';
  _deps.renderBottomBar();
  _deps.bindActionButtons();
  setTimeout(_deps.bindActionButtons, 50);
  _deps.scheduleAlign();
  } catch(e){ logErr('renderXinpan', e && e.message); }
}

function autoFillXinpan(anchorGong) {
  try {
    const res = computeXinpanFill({
      anchorData: _xpData[anchorGong],
      anchorGong: anchorGong,
      bgIsYin: _xpBgIsYin,
      sizhuBg: _xpBgSizhu,
      curIsYin: xpGetYinYang()
    });
    if (!res) return;
    _xpCalcJu = res.juLabel;
    Object.assign(_xpData, res.palaces);
    const agMap = res.anGanMap || {};
    for (let ag in agMap) { if (_xpBgPalaces[ag]) _xpBgPalaces[ag].anGan = agMap[ag]; }

    let ov = document.getElementById('xpOverlay');
    if (ov) ov.style.display = 'none';
    _xpEditGong = 0;
    renderXinpan(true);
  } catch (e) { logErr('autoFillXinpan', e && e.message); }
}

// 地盘/天盘干变更时自动计算寄干

// 获取当前阴遁/阳遁
function xpGetYinYang() {
  if (typeof _xpBgIsYin !== 'undefined') return _xpBgIsYin;
  if (_xpBgJu && _xpBgJu.length > 0) return _xpBgJu.charAt(0) === '阴';
  return true;
}

const _xinpanEditor = createXinpanEditor({
  getXpData: () => _xpData,
  getXpManual: () => _xpManual,
  getYinYang: () => xpGetYinYang(),
  setCalcJu: (label) => { _xpCalcJu = label; },
  setEditGong: (v) => { _xpEditGong = v; },
  onRerender: () => renderXinpan(true),
  onAutoFill: (g) => autoFillXinpan(g)
});

export function openXinpanEditor(g) { _xinpanEditor.open(g); }
