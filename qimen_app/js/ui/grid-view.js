/**
 * 共享九宫格 HTML 渲染与四害/五行着色工具 —— UI 层 ESM 模块(第二阶段, 2026-12-31)
 * 由 yinpan_app.js 的 buildPaipanGrid 与 _siHaiSpan/_colorSpan/_wxSpan/_anGanColor 收口为显式 import 模块。
 * 本模块全部为纯字符串生成函数(只依赖注入的简写映射表与 core 常量表), 不读写 window, 不操作 DOM。
 */
import { KONG_ID, WX_OF } from '../core/constants.js';
import { MU_RULES, XING_RULES, XM_RULES } from '../core/palace-rules.js';

// 简写映射表由主文件初始化时注入(保持含「腾蛇→蛇」的原表引用, 与旧 window.SHEN_ABBR 完全一致)
let _maps = { SHEN_ABBR: {}, XING_ABBR: {}, MEN_ABBR: {} };
export function initGridViewMaps(maps) {
  _maps = { SHEN_ABBR: maps.SHEN_ABBR || {}, XING_ABBR: maps.XING_ABBR || {}, MEN_ABBR: maps.MEN_ABBR || {} };
}

/** 四害逐字着色 span(刑紫/墓棕/刑墓蓝) */
export function siHaiSpan(ch, isXing, isMu) {
  if (!ch) return '';
  if (isXing && isMu) return '<span class="cx-xingmu">' + ch + '</span>';
  if (isXing) return '<span class="cx-xing">' + ch + '</span>';
  if (isMu) return '<span class="cx-mu">' + ch + '</span>';
  return ch;
}

/** 门迫(红)/空亡(灰)/四害颜色标签 */
export function colorSpan(val, isXing, isMu, isPo, isKong) {
  if (!val) return '';
  if (isPo) return '<span class="cx-po">' + val + '</span>';
  if (isKong) return '<span class="cx-kong">' + val + '</span>';
  return siHaiSpan(val, isXing, isMu);
}

/** 五行单字表逐字着色(木绿/火红/土棕/金橙/水蓝, 走 CSS wx-* 类) */
export function wxSpan(s) {
  if (!s) return '';
  s = String(s);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const k = WX_OF[s[i]];
    out += k ? `<span class="wx-${k}">${s[i]}</span>` : s[i];
  }
  return out;
}

/** 暗干逐字四害着色(纯函数, 替代原全局 window._anGanColor 及其冷启动初始化补丁) */
export function anGanColor(ganStr, gong) {
  if (!ganStr) return '';
  let result = '';
  for (let ai = 0; ai < ganStr.length; ai++) {
    const ch = ganStr[ai];
    const isX = !!(XING_RULES[gong] && XING_RULES[gong].indexOf(ch) >= 0);
    const isM = !!(MU_RULES[gong] && MU_RULES[gong].indexOf(ch) >= 0);
    result += siHaiSpan(ch, isX, isM);
  }
  return result;
}

function buildPaipanGrid(palaces, kongGongs, maPosId, agColorFn, opts) {
  opts = opts || {};
  let colorSpan = opts.colorSpan || (v => {return v||'';});
  let xpEditGong = opts.xpEditGong || 0;
  let wrapperClass = opts.wrapperClass || '';
  let panClass = opts.panClass || '';
  let wrapperOpen = wrapperClass ? '<div class="'+wrapperClass+'">' : '<div id="content">';
  let panOpen = panClass ? '<TABLE id="pan" class="'+panClass+'">' : '<TABLE id="pan">';
  let ytLeft = wrapperClass ? ' class="yinTable"' : '';
  let ytRight = wrapperClass ? ' class="yinTable right"' : '';
  let mkTag = '<span class="cx-horse" style="font-size:18px">马</span>';

  function renderPalace(g) {
    let p = palaces['gong'+g];
    if (!p) return '<TD></TD>';
    let shenAbbr = (_maps.SHEN_ABBR||{})[p.shen] || p.shen || '';
    let xingAbbr = (_maps.XING_ABBR||{})[p.xing] || p.xing || '';
    let menAbbr = (_maps.MEN_ABBR||{})[p.men] || p.men || '';
    let kongMark = kongGongs[g] ? '○' : '';
    function spanGan(ch) { let isM=MU_RULES[g]&&MU_RULES[g].indexOf(ch)>=0; let isX=XING_RULES[g]&&XING_RULES[g].indexOf(ch)>=0; let isXM=XM_RULES[g]&&XM_RULES[g].indexOf(ch)>=0; return siHaiSpan(ch, isX||isXM, isM||isXM); }
    /* 逐字着色的 span 必须显式 float:none —— #tian/#di 自身是 .panItem 的行首 span,
       CSS 用**后代**选择器 .panItem span:nth-of-type(1){float:left}/(2){float:right} 做基线
       对齐, 会连这里塞进 #tian/#di 内部的 .cx-mu/.cx-xing span 一起 float 化:
         · 两字只第二个字带色(如 2026-10-12 12:23 时盘的巽4 "丁辛", 辛入墓)时, 那个字被
           float 到行首, "丁辛" 渲染成 "辛丁", 与宫格外侧的阴干紧贴成"四个字"的观感;
         · 两字都带色时, 内部第 2 个 span 又被 nth-of-type(2) float:right, 两字被推向两端。
       内部 span 只承担颜色, 压掉 float 后逐字顺序即等于 DOM 顺序。 */
    function charColor(str) { if(!str)return''; let r=''; for(let ci=0;ci<str.length;ci++)r+=spanGan(str[ci]).replace(/^<span /,'<span style="float:none" '); return r; }
    let hlt = (xpEditGong === g) ? 'box-shadow:0 0 0 2px var(--c-theme) inset;' : '';
    // noClick: 副盘(移星换斗的 7 个旋转盘、向角度选局的 13 个盘)不挂宫位点击 ——
    // 它们复用同一份宫位 id, 点击会被 showPalace 按"主盘"的数据解释(心盘模式下
    // 更会打开主盘宫位的编辑器并写回 _xpData)。原先靠在渲染后逐个清 onclick,
    // 漏一处就出错, 改为生成时就不挂。
    // 短按统一走 onGongShortPress —— 它按盘型分发(心盘→编辑器, 时/刻/命理→显式留白),
    // 这样"没反应"是刻意设计而非漏绑。长按另由 _bindGridLongPress 的委托处理,
    // 且长按成立后那次 click 会被它在捕获阶段拦掉, 两套机制互不干扰。
    // 宫格短按统一由 ui/grid-events.js 的 document 事件委托处理(自动排除副盘容器), 不输出内联 onclick
    return '<TD style="'+hlt+'" id="gong'+g+'">' +
      '<div class="pan-cell" style="display:grid;grid-template-rows:1fr 1fr 1fr;position:relative">' +
      '<div class="panItem top mid-row" style="align-self:start"><span id="shen'+g+'">'+colorSpan(shenAbbr)+'</span>'+(opts.diShen?'<span class="w4shen" id="w4'+g+'"></span>':'')+'<span id="kong'+KONG_ID[g]+'">'+kongMark+'</span></div>' +
      '<div class="panItem mid-row" style="align-self:center"><span id="tian'+g+'">'+charColor(p.tian)+'</span>'+(opts.diShen?'<span class="rshen" id="rshen'+g+'"></span>':'')+'<span id="xing'+g+'">'+colorSpan(xingAbbr)+'</span></div>' +
      '<div class="panItem mid-row" style="align-self:end"><span id="di'+g+'">'+charColor(p.di)+'</span>'+(opts.diShen?'<span class="dshen" id="dshen'+g+'"></span>':'')+'<span id="men'+g+'">'+colorSpan(menAbbr,false,false,p.isMenPo)+'</span></div>' +
      '<div class="state" id="stateTian'+g+'" style="position:absolute;top:25%;left:1px;font-size:10px;color:var(--c-text-3)"></div>' +
      '<div class="state" id="stateDi'+g+'" style="position:absolute;bottom:26%;left:1px;font-size:10px;color:var(--c-text-3)"></div>' +
      '</div></TD>';
  }

  let h = '';
  h += wrapperOpen + '<center><TABLE style="table-layout:fixed;width:100%">' +
    '<TR><TD id="ma1">'+(maPosId==='ma1'?mkTag:'')+'</TD><TD>' +
    '<TABLE style="width:100%"><TR>' +
    '<TD class="waipan1" id="waipan6"></TD><TD class="waipan2" id="waipan7"></TD><TD class="waipan1" id="waipan8"></TD>' +
    '</TR><TR>' +
    '<TD style="width:33%"></TD><TD style="width:34%;text-align:center;vertical-align:bottom;padding-bottom:2px" class="yinGan" id="yinGan9">'+agColorFn(9)+'</TD><TD style="width:33%"></TD>' +
    '</TR></TABLE></TD><TD id="ma2">'+(maPosId==='ma2'?mkTag:'')+'</TD></TR>' +
    '<TR><TD style="padding-left:5px"><TABLE id="leftTable"'+ytLeft+' style="width:50px">' +
    '<TR><TD class="waipan3"><div id="waipan5"></div></TD><TD class="yinGan" id="yinGan4">'+agColorFn(4)+'</TD></TR>' +
    '<TR><TD class="waipan3"><div id="waipan4"></div></TD><TD class="yinGan" id="yinGan3">'+agColorFn(3)+'</TD></TR>' +
    '<TR><TD class="waipan3"><div id="waipan3"></div></TD><TD class="yinGan" id="yinGan8">'+agColorFn(8)+'</TD></TR>' +
    '</TABLE></TD>' +
    '<TD><center>'+panOpen+'<TR>' +
    renderPalace(4) + renderPalace(9) + renderPalace(2) +
    '</TR><TR>' +
    renderPalace(3) + '<TD></TD>' + renderPalace(7) +
    '</TR><TR>' +
    renderPalace(8) + renderPalace(1) + renderPalace(6) +
    '</TR></TABLE></center></TD>' +
    '<TD><TABLE id="rightTable"'+ytRight+' style="width:50px">' +
    '<TR><TD class="yinGan" id="yinGan2">'+agColorFn(2)+'</TD><TD class="waipan4"><div id="waipan9"></div></TD></TR>' +
    '<TR><TD class="yinGan" id="yinGan7">'+agColorFn(7)+'</TD><TD class="waipan4"><div id="waipan10"></div></TD></TR>' +
    '<TR><TD class="yinGan" id="yinGan6">'+agColorFn(6)+'</TD><TD class="waipan4"><div id="waipan11"></div></TD></TR>' +
    '</TABLE></TD></TR>' +
    '<TR><TD id="ma3">'+(maPosId==='ma3'?mkTag:'')+'</TD><TD><TABLE style="width:100%"><TR>' +
    '<TD style="width:33%"></TD><TD style="width:34%;text-align:center;vertical-align:top;padding-top:2px" class="yinGan" id="yinGan1">'+agColorFn(1)+'</TD><TD style="width:33%"></TD>' +
    '</TR><TR>' +
    '<TD class="waipan1" id="waipan2"></TD><TD class="waipan2" id="waipan1"></TD><TD class="waipan1" id="waipan12"></TD>' +
    '</TR></TABLE></TD><TD id="ma4">'+(maPosId==='ma4'?mkTag:'')+'</TD></TR>' +
    '</TABLE></center></div>';
  return h;
}

export { buildPaipanGrid };
