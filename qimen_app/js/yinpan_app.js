// 奇门遁甲排盘引擎  作者: 地天泰  微信/手机: 18626256203
// 项目地址: https://github.com/wrz1911/daojiayinpan
// 开源依赖: tyme4ts (MIT) https://github.com/6tail/tyme4ts
// 开源依赖: Tauri (MIT) https://github.com/tauri-apps/tauri
import { qimenChart as _qimenChart } from './core/qimen-engine.js';
import { QM } from './core/constants.js';
import { tyme as _tyme } from './core/calendar.js';
import { createPalaceDialog } from './ui/palace-dialog.js';
import { createGongInteraction } from './ui/xianhou-mark.js';
import { logErr as _logErr } from './ui/error-log.js';
import { createStoragePanel } from './ui/storage-panel.js';
import { createJinKouPanel } from './ui/jinkou-panel.js';
import * as _outerRing from './ui/outer-ring.js';
import { initXinpanPanel, clearXinpan, openXinpanEditor, resetXinpanBg, hasXpBgPalaces, applyXpBgResult, getXpRecord, restoreXp } from './ui/xinpan-panel.js';
import { toggleXiangJu as _toggleXiangJu, getXju, setXju, clearXjuDegSaved } from './ui/xiangju-panel.js';
import { fixYinGanAlign, scheduleYinGanAlign, shanXiangDegKey, needJsSquare } from './ui/grid-align.js';
import { showAbout } from './ui/about-dialog.js';
import { renderBottomBar } from './ui/bottom-bar.js';
import { initKeyShortcuts, initWideCenter } from './ui/desktop-enhancements.js';
import { GONG_INFO, SHEN_INFO, XING_INFO, MEN_INFO } from './ui/palace-briefs.js';
import { renderChuanRen, renderChuanRenInputs } from './qimen_chuanren.js';
import { renderMingli, renderMingliInputs, mingliYun, mingliFixLayout, mingliBtn, mingliState, getMingliData, setMingliData } from './qimen_mingli.js';
import { setSessionTime } from './ui/session-time.js';
import { withViewTransition } from './ui/motion.js';
import { initCompassBg } from './ui/compass-bg.js';
import { playGridEntrance, playZhiFuAura, installRippleFx } from './ui/pan-anim.js';
import { installHapticFeedback } from './ui/haptics.js';
import { panState, setPanState } from './ui/pan-state.js';
import { shanxiangChart as _shanxiangChart } from './core/shanxiang-engine.js';
import { chuanRenChart as _chuanRenChart } from './core/chuanren-engine.js';
import { mingliChart as _mingliChartCore } from './core/mingli-engine.js';
import { recalcPalaceMarks as _recalcPalaceMarks } from './core/palace-rules.js';
import { buildPaipanGrid, colorSpan, wxSpan, anGanColor, initGridViewMaps } from './ui/grid-view.js';

// ============ DOM初始化: 填充年月日时分下拉选择器 ============
let selY = document.getElementById('selYear');
let selM = document.getElementById('selMonth');
let selD = document.getElementById('selDay');
let selH = document.getElementById('selHour');
let selI = document.getElementById('selMin');

let tip = document.getElementById('tip');
let now = new Date();
for(let y = 1950; y <= 2050; y++) selY.appendChild(new Option(y, y));
for(let m = 1; m <= 12; m++) selM.appendChild(new Option(m, m));
for(let d = 1; d <= 31; d++) selD.appendChild(new Option(d, d));
for(let h = 0; h <= 23; h++) selH.appendChild(new Option(String(h).padStart(2,'0'), h));
for(let mi = 0; mi <= 59; mi++) selI.appendChild(new Option(String(mi).padStart(2,'0'), mi));

function adjDays() {
  let y = parseInt(selY.value) || 2026, m = parseInt(selM.value) || 1;
  let maxD = new Date(y, m, 0).getDate(), cur = parseInt(selD.value) || 1;
  selD.innerHTML = '';
  for(let d = 1; d <= maxD; d++) selD.appendChild(new Option(d, d));
  selD.value = Math.min(cur, maxD);
}

let Y=now.getFullYear(), M=now.getMonth()+1, D=now.getDate(), hr=now.getHours(), mn=now.getMinutes();
selY.value = Y; selM.value = M; selD.value = D; selH.value = hr; selI.value = mn;

// 排盘类型: 1=时盘 2=刻盘 3=心盘 4=山向 5=穿壬
let panType = 1;
let _saveMode = 'shi';

// 共享常量 QM 直接从 ./core/constants.js 导入(不再经 window 桥接)
const ZHI2G = QM.ZHI2G_OBJ;   // 地支→宫位(对象版)
const MA_POS = QM.MP;         // 马星位置
const KONG_ID = QM.KONG_ID;   // 空亡序号

setPanType(1);
// 绑定模式切换和日期选择器: 用程序化事件确保Tauri兼容
document.querySelectorAll('input[name="panType"]').forEach(r => {
  r.onclick = function() { const t = parseInt(this.value, 10); withViewTransition(() => { setPanType(t); doPan(); }); };
});
// 换日期/时辰接入 View Transition(Chromium 原生快照过渡; WebKitGTK/jsdom 由 withViewTransition 自动同步降级)
// 注: adjDays 放外层同步先跑, 确保月份切换时日下拉选项立即合法, 再包过渡排盘
[selY, selH, selI].forEach(s => { if (s) s.onchange = function() { withViewTransition(() => doPan()); }; });
if (selM) selM.onchange = function() { adjDays(); withViewTransition(() => doPan()); };
if (selD) selD.onchange = function() { withViewTransition(() => doPan()); };
// 山向输入绑定
let sxYear=document.getElementById('selShanXiangYear'), sxDeg=document.getElementById('selShanXiangDeg');
if (sxYear) sxYear.onchange = doPan;
if (sxDeg) { sxDeg.onchange = function() { let v=parseInt(this.value); if(isNaN(v)||v<0) this.value=0; else if(v>359) this.value=359; doPan(); }; }
if (sxDeg) sxDeg.onkeydown = shanXiangDegKey; // 替代原 HTML 内联 onkeydown(this 绑定为输入框自身)
// 自选局绑定
(function(){ let zxj=document.getElementById('selZxj'); if(zxj) zxj.onchange = onZxjChange; })();
// 自动排盘: 用setTimeout包裹rAF避免Tauri webview在IIFE完成前触发rAF导致TDZ
let _iifeReady = false;
requestAnimationFrame(() =>{ requestAnimationFrame(() =>{ if(_iifeReady) doPan(); else setTimeout(()=>doPan(),50); }); });

// 山向查表/阴阳遁/黄泉计算已统一收口至 core/shanxiang-engine.js(由过渡桥挂载 window.getJu 等)
// 山向年份下拉初始化
(function initSXYear(){
  let sy=document.getElementById('selShanXiangYear');
  if(!sy)return;let cy=new Date().getFullYear();
  for(let yi=1900;yi<=2100;yi++)sy.appendChild(new Option(yi,yi));
  sy.value=cy;
})();

function setPanType(t) {
  // 归一化为数字: 调用方既有 parseInt 过的数字, 也有从存档/会话里取回的字符串,
  // 而下游大量使用 `panType === N` 的严格比较 —— 类型不一致会让分支静默失效。
  t = parseInt(t, 10);
  if (!t || t < 1 || t > 6) t = 1;
  // 金口诀仅在时盘(1)与心盘(3)可用: 切往其它盘型时原地移除金口诀面板节点并重置其状态,
  // 替代旧的 location.reload() 整页刷新(避免白屏闪烁、丢失已选时间与 sessionStorage 二次跳盘)
  if (t !== 1 && t !== 3) _closeJinKouPanel();
  panType = t;
  _saveMode = t===1?'shi':t===2?'ke':t===3?'xin':t===4?'shanxiang':t===5?'chuanren':'mingli';
  _renderBottomBar();
  let sxIn=document.getElementById('shanxiangInputs');
  if(sxIn)sxIn.style.display=(t===4)?'flex':'none';
  let crIn=document.getElementById('crInputs');
  if(crIn)crIn.style.display=(t===5)?'block':'none';
  let mlIn=document.getElementById('mlInputs');
  if(mlIn)mlIn.style.display=(t===6)?'block':'none';
  // 自选局显隐 —— 2026-09-22 修 bug:
  // 原来整块包在 if(zxjRow) 里, 但 #zxjRow 容器已删(getElementById 得 null) → 整块永不执行,
  // 显隐彻底失效。表现为: 进过穿壬/命理(doChuanRen/doMingli 会把 #zxjSpan 设为 none)后,
  // 再切回时/刻, 自选局选择器不恢复显示 —— 即用户报的"自选局平白无故丢失"。
  // 隐藏范围: 心盘(3)/山向(4)/穿壬(5)/命理(6) —— **心盘是用户自定义的局, 本就不该有自选局**
  // (用户 2026-09-22 明确); 只有 时盘(1)/刻盘(2) 显示自选局。
  let zs=document.getElementById('zxjSpan');
  if(zs) zs.style.display=(t===3||t===4||t===5||t===6)?'none':'flex';
  let tr=document.getElementById('timeRow');
  if(tr)tr.style.display=(t===4)?'none':'flex';
  document.body.className = document.body.className.replace(/mode-\w+/g,'');
  document.body.classList.add(t===2?'mode-ke':t===3?'mode-xin':'mode-shi');
  /* 命理另挂一个专属标识, 便于给它独立配色/尺寸, 不影响时盘/山向/穿壬 */
  document.body.classList.toggle('mode-mingli', t===6);
  let isXin = (t === 3);
  document.getElementById('selGroup').style.display = '';
  if (isXin) {
    resetXinpanBg();
    // 计算背景参考(四柱/马星/空亡/局数), 但网格留空等用户编辑
    doPan();
  }
}

// 自选局: 读取selZxj下拉值, 构建customJu参数初始化
let selZxj = document.getElementById('selZxj');
const ZXJ_NAMES = QM.ZXJ_NAMES;
selZxj.appendChild(new Option('自动', 0));
for(let zi = 1; zi <= 18; zi++) {
  selZxj.appendChild(new Option(ZXJ_NAMES[zi-1], zi));
}
function onZxjChange() {
  let v = parseInt(selZxj.value);
  let lbl = document.getElementById('zxjLabel');
  if (lbl) { lbl.innerHTML = (v === 0) ? '' : '已选: '+ZXJ_NAMES[v-1]; }
  doPan();
}

// ============ SHEN/XING/MEN映射表: 简写↔全名互转 ============
// HTML解析时使用: 简写(符/蓬/休) → 全名(值符/天蓬/休门)
let SHEN = {'符':'值符','蛇':'腾蛇','阴':'太阴','六':'六合','白':'白虎','玄':'玄武','地':'九地','天':'九天'};
let XING = {'蓬':'天蓬','任':'天任','冲':'天冲','辅':'天辅','英':'天英','芮':'天芮','柱':'天柱','心':'天心'};
let MEN = {'休':'休门','生':'生门','伤':'伤门','杜':'杜门','景':'景门','死':'死门','惊':'惊门','开':'开门'};
// 宫格渲染时使用: 全名(值符/天蓬/休门) → 简写(符/蓬/休)
let SHEN_ABBR = {}; for(let k in SHEN) SHEN_ABBR[SHEN[k]] = k;
const XING_ABBR = QM.XING_ABBR; // 与 QM.XING_ABBR 相等(注意局部 XING 为映射对象, 与 QM.XING 数组同名不同义)
const MEN_ABBR = QM.MEN_ABBR;
initGridViewMaps({ SHEN_ABBR, XING_ABBR, MEN_ABBR });
// 四害/五行/颜色着色函数已统一收口至 ./ui/grid-view.js(siHaiSpan/colorSpan/wxSpan)
// 十天干与十二地支列表, 用于干支转换与查找
let GAN_LIST = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
let ZHI_LIST = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

// ============ 主排盘: doPan统一入口, 分发到各模式 ============
// === 山向模式: 24山向度→局数→全盘渲染 ===
// 山向主盘渲染(直接消费 core/shanxiang-engine.js 的中心项纯数据, 不再二次重算暗干/地盘)
function renderShanXiangPan2(it, sxYear){
  try{
  const palaces = {};
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    const p = it.palsT['gong' + g] || {};
    palaces['gong' + g] = { shen: p.shen || '', tian: p.tian || '', di: p.di || '', xing: p.xing || '', men: p.men || '', anGan: p.anGan || '', isMenPo: false };
  }
  _recalcPalaceMarks(palaces);
  const kongGongs = {};
  const kw = it.kongWangStr || '';
  if (kw.length >= 2) { kongGongs[ZHI2G[kw[0]]] = true; kongGongs[ZHI2G[kw[1]]] = true; }
  const maPosId = it.maPosId || '';

  const agColor = g => { const ag = palaces['gong' + g] ? palaces['gong' + g].anGan : ''; return ag ? anGanColor(ag, g) : ''; };
  const gridHTML = buildPaipanGrid(palaces, kongGongs, maPosId, agColor, { colorSpan: colorSpan, noClick: true });
  const degStart = it.degStart, degEnd = it.degEnd;
  const shiZhuParts = it.sxShiZhuParts || it.sxShiZhu.split(' ');
  const html = '<style>.xj-head #tdTitle td{color:var(--c-gold)}.xj-head #itemTitle{color:var(--c-gold);line-height:30px}.xj-head #dTitle{width:16%;color:var(--c-gold)}</style>' +
    '<div id="panHead"><TABLE class="pan xj-head" id="headTable">' +
    '<TR><TD id="itemTitle">山向</TD><TD colspan="3">' + it.sxName + ' ' + degStart + '～' + degEnd + '°</TD><TD>' + sxYear + '年</TD></TR>' +
    '<TR><TD id="dTitle">干支</TD><TD class="sizhu">' + wxSpan(shiZhuParts[0]) + '</TD><TD class="sizhu" style="font-weight:bold">' + wxSpan(shiZhuParts[1]) + '</TD><TD>黄泉<b>' + it.sxHq + '</b></TD><TD>' + it.juLabel + '</TD></TR>' +
    '<TR id="tdTitle"><TD>旬首</TD><TD>值符</TD><TD>值使</TD><TD>空亡</TD><TD>马星</TD></TR>' +
    '<TR><TD>' + wxSpan(it.xunShouGZ || '—') + '</TD><TD>天' + it.zhiFu + '</TD><TD>' + it.zhiShi + '门</TD><TD>' + wxSpan(it.kongWangStr || '—') + '</TD><TD>' + wxSpan(it.maStr || '—') + '</TD></TR>' +
    '</TABLE></div>' + gridHTML +
    '<TABLE id="btnTable1"><TR>' +
    '<TD><div class="btn" id="btnXiangJu">向角度选局</div></TD>' +
    '</TR></TABLE>' +
    '<div id="yixinghuandouDIV"></div>';
  document.getElementById('panWrap').innerHTML = html;
  document.querySelectorAll('[id^="gong"]').forEach(x => { x.onclick = null; x.style.cursor = 'default'; });
  let xjBtn = document.getElementById('btnXiangJu');
  if (xjBtn) { xjBtn.onclick = () => { try { toggleXiangJu(); } catch (e) { tip.style.display = 'block'; tip.innerHTML = '<span style=color:red>选局错误:' + e.message + '</span>'; } }; }
  let xjDeg = document.getElementById('xjuDeg'); if (xjDeg) xjDeg.blur();
  document.getElementById('result').style.display = 'block';
  setPanState({ palaces });
  _renderBottomBar();
  _bindActionButtons(); setTimeout(_bindActionButtons, 50); scheduleYinGanAlign(); // 同步首绑消除空窗, 定时器幂等复查
  } catch (e) { tip.style.display = 'block'; tip.innerHTML = '<span style=color:red>山向错误:' + e.message + '</span>'; }
}

function doNewPan(zxjus) { let o={year:Y,month:M,day:D,hour:hr,minute:mn,panType:panType}; if(zxjus){let i=parseInt(selZxj.value)||0;if(i>0){let t=i-1;o.customJu=t<9?{yinYang:"阴",number:9-t}:{yinYang:"阳",number:t-8};}} return _qimenChart(o); }
function doPan() {
  // 非时盘/心盘不保留金口诀面板(原地移除并继续正常排盘, 不再 location.reload 中断)
  if (panType !== 1 && panType !== 3) _closeJinKouPanel();

  // 从DOM下拉框读取用户选择的年月日时分
  Y = parseInt(selY.value) || now.getFullYear();
  M = parseInt(selM.value) || 6;
  D = parseInt(selD.value) || 27;
  hr = parseInt(selH.value) || 0;
  mn = parseInt(selI.value) || 0;
  /* 命理盘的八字区块(qimen_mingli.js / qimen_bazi.js)读的是 window.Y 等, 而这里
     改的是 IIFE 闭包变量 —— 不同步的话, 用户改完时间后四柱行会更新, 而同屏的
     十神/藏干/神煞/胎元/大运仍按"打开页面的那一刻"计算, 两处自相矛盾。 */
  setSessionTime(Y, M, D, hr, mn);
  /* 切盘时清掉三个开关的残留状态: 下面各盘型分支会提前 return, 不在这里清的话
     (比如)时盘开过"年神将"→切命理→切回时盘, 按钮要点两次才生效。 */
  _outerRing.resetOuterStates();
  if (_jkPanel) _jkPanel.resetToggles();

        // 山向模式: 单一数据源调用 core/shanxiang-engine.js(中心项 items[6] 对应输入角度主盘)
        if (panType === 4) {
          try{
            clearXjuDegSaved();
            let sxDeg=parseInt(document.getElementById('selShanXiangDeg').value)||0;
            sxDeg=((sxDeg%360)+360)%360;
            let sxYear=parseInt(document.getElementById('selShanXiangYear').value)||Y;
            let it=_shanxiangChart(sxDeg, sxYear)[6];
            document.getElementById('shanXiangLabel').innerHTML=it.sxName+' '+it.juLabel;
            renderShanXiangPan2(it, sxYear);
          }catch(e){let em=e.message||e;let tipEl=document.getElementById('tip');if(tipEl){tipEl.style.display='block';tipEl.innerHTML='<span style=color:red>山向错误:'+em+'</span>';}}
          return;
        }

	        // 心盘模式: 提取背景数据(四柱/马星/空亡/局数), 宫位留空等用户手动编辑
	        if (panType === 3) {
	          document.getElementById('result').style.display = 'none';
	          if (hasXpBgPalaces()) { clearXinpan(); return; }
          let bgResult = null;
	          try {
	            bgResult = doNewPan(false);
	            applyXpBgResult(bgResult);
	          } catch(e){ _logErr('xinpanBg', e && e.message); }
          if (bgResult) _outerRing.setQrData(bgResult); // 缓存结构化数据供tianmenDihu复用
	          clearXinpan();
	          return;
	        }
	      
	        
          if (panType === 5) { doChuanRen(); return; }
          if (panType === 6) { doMingli(); return; }
        
	        // 清空天门地户缓存(新排盘后需重新点击)
	        _outerRing.setQrData(null);

  tip.innerHTML = '计算中...';
  document.getElementById('result').style.display = 'none';

  // 自选局: 读取selZxj下拉值, 构建customJu参数
  let zxjIdx = parseInt(selZxj.value) || 0;
  let zxjus = zxjIdx > 0;


  // 调用纯数据排盘引擎 qimenChart → 直接消费结构化结果(不再生成/反抠 HTML)
  try {
    let copts2={year:Y,month:M,day:D,hour:hr,minute:mn,panType:panType};
    if(zxjus){let i3=parseInt(selZxj.value)||0;if(i3>0){let t3=i3-1;copts2.customJu=t3<9?{yinYang:'阴',number:9-t3}:{yinYang:'阳',number:t3-8};}}
    let qr=_qimenChart(copts2);
    if (!qr || !qr.pals || !qr.sizhu) {
      tip.innerHTML = '<span style="color:red">排盘失败，请检查日期</span>';
      return;
    }
    setPanState({ sizhuObj: qr.sizhu });
    // 缓存本次排盘结构化数据(tianmen/dihu引擎无条件计算, 供tianmenDihu即时显示)
    _outerRing.setQrData(qr);

    renderPan(qr);
    tip.innerHTML = '';
    document.getElementById('result').style.display = 'block';
    _renderBottomBar();
  } catch(e) {
    tip.style.display='block'; tip.innerHTML = '<span style="color:red">错误: ' + e.message + '</span>';
  }
}

// ============ renderPan: 消费引擎纯数据 → 构建 UI 宫位视图模型 → 渲染九宫格 ============
function renderPan(engineData) {
  let nongli = engineData.nongli || '';
  let xunShou = engineData.xs.gz;
  let kongWang = engineData.kw.gz;
  let maXing = engineData.ma.z;

  // 四柱与刻柱直接取结构化干支(刻盘 sizhu.minute 已是纯干支字符串, 无需剥 HTML 标签)
  const sz = engineData.sizhu;
  let nianGz = sz.y.ganZhi, yueGz = sz.m.ganZhi, riGz = sz.d.ganZhi, shiGz = sz.h.ganZhi;
  let keGz = sz.minute || '';

  // 节气时间区间: 引擎 jieqi 为节气名对(如「冬至～小寒」), 不含公历日期数字;
  // 沿用时盘原节气时刻文本逻辑(SolarDay.getTerm/next)保证盘头显示逐字不变。
  let jieqi = '';
  try {
    if (_tyme && _tyme.SolarDay) {
      let sd = _tyme.SolarDay.fromYmd(Y, M, D), term = sd.getTerm(), nextTerm = term.next(1);
      let tJD = term.getJulianDay(), tST = tJD.getSolarTime(), tD = tJD.getSolarDay();
      let nJD = nextTerm.getJulianDay(), nST = nJD.getSolarTime(), nD = nJD.getSolarDay();
      let pad2 = v => (v < 10 ? '0' + v : v);
      jieqi = term.getName() + ' ' + tD.getMonth() + '.' + tD.getDay() + ' ' + pad2(tST.getHour()) + ':' + pad2(tST.getMinute());
      jieqi += '~' + nextTerm.getName() + ' ' + nD.getMonth() + '.' + nD.getDay() + ' ' + pad2(nST.getHour()) + ':' + pad2(nST.getMinute());
    }
  } catch (e) { _logErr('jieqi', e && e.message); }

  let yueJiang = engineData.yueJiang || '';
  let isYin = !!engineData.isY;
  let juNum = engineData.juNum;
  let yinYang = engineData.yinYang || (isYin ? '阴' : '阳');
  // 值符/值使简写直接取引擎 s 字段(原代码从「天辅星」「杜门」剥前后缀, 结果恒等于 zf.s / zs.s)
  let zhiFuShort = engineData.zf.s;
  let zhiShiShort = engineData.zs.s;

  // 直接由引擎 pals 结构化字段构建视图模型(简写→全名映射沿用本模块 SHEN/XING/MEN 表),
  // 替代原先 GONG_POS/ANG_POS 硬编码 td 下标正则反抠 HTML 的做法。
  let palaces = {};
  [4, 9, 2, 3, 7, 8, 1, 6].forEach(gong => {
    let ep = engineData.pals[gong] || {};
    palaces['gong' + gong] = {
      shen: (ep.shen && SHEN[ep.shen]) || '',
      tian: ep.tian || '',
      di: ep.di || '',
      xing: (ep.xing && XING[ep.xing]) || '',
      men: (ep.men && MEN[ep.men]) || '',
      anGan: ep.anGan || '',
      isTianXing: false, isTianMu: false, isDiXing: false, isDiMu: false, isMenPo: false,
      isTianXing1: false, isTianMu1: false, isTianXing2: false, isTianMu2: false,
      isDiXing1: false, isDiMu1: false, isDiXing2: false, isDiMu2: false
    };
  });

  // 马星外圈位置标记
  let ZHI_LIST = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  let ZHI2GONG = [1, 8, 8, 3, 4, 4, 9, 2, 2, 7, 6, 6];
  let maIdx2 = ZHI_LIST.indexOf(maXing);
  let maGongNum = maIdx2 >= 0 ? ZHI2GONG[maIdx2] : 0;
  let maPosId = MA_POS[maGongNum] || '';
  setPanState({ maPosId });

  // 空亡宫位标记
  let kongGongs2 = {};
  if (kongWang && kongWang.length >= 2) {
    kongGongs2[ZHI2G[kongWang[0]]] = true;
    kongGongs2[ZHI2G[kongWang[1]]] = true;
  }
  setPanState({ kongGongs: kongGongs2 });

  // 四害与门迫标记统一由 recalcColors 计算(门克宫表)
  _recalcPalaceMarks(palaces);
  setPanState({ palaces });
  setPanState({ yueJiang });
  setPanState({ shiZhi: shiGz.length >= 2 ? shiGz[1] : '' });
  setPanState({ isYin });   // 玄女十六字诀排布要用(阳顺阴逆)

  // 阴干颜色计算(逐字处理寄干): 委托顶层 _siHaiSpan

  // 空亡: 旬首→空亡地支→对应宫位标记◎标记ID映射: 固定编号体系

  // 空亡: 旬首→空亡地支→对应宫位标记◎宫位: 地支→宫位映射
  let kongGongs = {};
  if (kongWang.length >= 2) {
    kongGongs[ZHI2G[kongWang[0]]] = true;
    kongGongs[ZHI2G[kongWang[1]]] = true;
  }

  // 如果只有天盘干有标记,同时标记地盘干(两者同干同标记)
  // 合并 isTianXing 和 isDiMu 到最终的标记

  // 构造日期(显示格式: YYYY-MM-DD HH:MM:SS)
  let agColor = g => {
    let ag = palaces['gong'+g] ? palaces['gong'+g].anGan : '';
    return ag ? anGanColor(ag, g) : '';
  };
  // diShen: 只有时盘需要地八神占位(其余盘型不输出该 span, 布局完全不受影响)
  let gridHTML = buildPaipanGrid(palaces, kongGongs, maPosId, agColor, {colorSpan: colorSpan, diShen: panType===1});

  let dStr = Y+'-'+String(M).padStart(2,'0')+'-'+String(D).padStart(2,'0')+' '+
             String(hr).padStart(2,'0')+':'+String(mn).padStart(2,'0')+':00';
  // 农历显示成"八月十三"式: 去年份前缀(公历与顶部选择器已有年份) + 去末尾"日"字(用户要求)
  let nongliShort = String(nongli||'').replace(/^\d+年/,'').replace(/日$/,'');
  setPanState({ nongliFull: nongli });
  let keCols = panType===2 ? 5 : 4;
  let ziXuanMark = engineData.customJu ? '<span class="cx-zixuan">自选 </span>' : '';
  let html =
    '<div id="panHead">' +
    '<TABLE class="pan" id="headTable">' +
    // 日期行: 公历 + 农历(无括号) + 月将。月将一个月才换一次(比局数稳定得多),
    // 所以从局数行挪到这里跟农历放一起(用户 2026-09-22 要求)。
    '<TR><TD id="dTitle">日期</TD><TD colspan="'+keCols+'" id="dateTime">'+dStr+' '+nongliShort+'【月将<B id="yueJiang">'+wxSpan(yueJiang)+'</B>】</TD></TR>' +
    // 节气与局数回到同一行(用户 2026-09-22: 月将挪去日期行后位置腾出来了, 不必占两行)。
    // 此前分行是因为"节气 + 农历 + 月将 + 局数"一行放不下(实测会换行到 43px);
    // 现在这行只剩"节气区间 + [自选] + 阴遁X局", 实测放得下。
    '<TR><TD style="color:var(--c-gold)">节气</TD><TD colspan="'+keCols+'">' +
    '<span id="jieqi">'+(jieqi||'节气')+'</span> ' + ziXuanMark +
    '<font id="yinYang">'+yinYang+'</font>遁<B id="juNum">'+juNum+'</B>局</TD></TR>' +
    '<TR id="tdTitle"><TD>旬首</TD><TD>值符</TD><TD>值使</TD><TD>马星</TD>'+(panType===2?'<TD colspan=2>空亡</TD>':'<TD>空亡</TD>')+'</TR>' +
    '<TR><TD id="xunShou">'+wxSpan(xunShou)+'</TD><TD>天<font id="zhiFu">'+zhiFuShort+'</font></TD>' +
    '<TD><font id="zhiShi">'+zhiShiShort+'</font>门</TD>' +
    '<TD id="maXing">'+wxSpan(maXing)+'</TD>'+(panType===2?'<TD colspan=2 id="kongWang">'+wxSpan(kongWang)+'</TD>':'<TD id="kongWang">'+wxSpan(kongWang)+'</TD>')+'</TR>' +
    '<TR><TD style="color:var(--c-gold)" rowspan=2>'+(panType===2?'五柱':'四柱')+'</TD>' +
    '<TD class="sizhuTitle">年柱</TD><TD class="sizhuTitle">月柱</TD>' +
    '<TD class="sizhuTitle">日柱</TD><TD class="sizhuTitle">时柱</TD>' +
    (panType===2?'<TD class="sizhuTitle">刻柱</TD>':'') + '</TR>' +
    // 四柱横排(干支同行)而非竖排: 原来天干+<br>+地支占两行, 每行 49px;
    // 横排后单行约 25px, 一行省 24px。字号不变, 每格 71px 宽足够容纳两字。
    '<TR><TD class="sizhu sizhu-v" id="nianzhu">'+wxSpan(nianGz[0]||'')+'<br>'+wxSpan(nianGz[1]||'')+'</TD>' +
    '<TD class="sizhu sizhu-v" id="yuezhu">'+wxSpan(yueGz[0]||'')+'<br>'+wxSpan(yueGz[1]||'')+'</TD>' +
    '<TD class="sizhu sizhu-v" id="rizhu">'+wxSpan(riGz[0]||'')+'<br>'+wxSpan(riGz[1]||'')+'</TD>' +
    '<TD class="sizhu sizhu-v" id="shizhu">'+wxSpan(shiGz[0]||'')+'<br>'+wxSpan(shiGz[1]||'')+'</TD>' +
    (panType===2 ? '<TD class="sizhu sizhu-v" id="kezhu">'+wxSpan(keGz[0]||'')+'<br>'+wxSpan(keGz[1]||'')+'</TD>' : '') +
    '</TR></TABLE></div>' +
    gridHTML +
    '<div id="Tip">颜色说明：<span class="cx-mu">入墓</span>、<span class="cx-xing">击刑</span>、<span class="cx-po">门迫</span>、<span class="cx-xingmu">刑+墓</span></div>' +
    '<TABLE id="btnTable1"><TR>' +
    '<TD><div class="btn" id="btn1">移星换斗</div></TD>' +
    '<TD><div class="btn" id="btn3">天门地户</div></TD>' +
    '<TD><div class="btn" id="btn2">长生状态</div></TD>' +
    '<TD><div class="btn pan-step-group"><span id="preBtn">上局</span><span id="nextBtn">下局</span></div></TD>' +
    '</TR></TABLE>' +
    // 刻盘用不到年月日时神将(多了刻柱, 神将只按年月日时四支取, 排出来没有意义)
    (panType===2 ? '' :
    '<TABLE id="btnTable2"><TR>' +
    '<TD><div class="btn" id="btn4">年神将</div></TD>' +
    '<TD><div class="btn" id="btn5">月神将</div></TD>' +
    '<TD><div class="btn" id="btn6">日神将</div></TD>' +
    '<TD><div class="btn" id="btn7">时神将</div></TD>' +
    '</TR></TABLE>') +
    // 地八神: 时盘专用, 排在年神将下方
    ((panType===1 || panType===3) ?
    '<TABLE id="btnTable3"><TR>' +
    '<TD><div class="btn" id="btnDiShen">地八神</div></TD>' +
    '<TD><div class="btn" id="btnRenShen">人八神</div></TD>' +
    '<TD><div class="btn" id="btnXuanNv">玄女16诀</div></TD>' +
    '<TD><div class="btn" id="btnJinKou">金口诀</div></TD>' +
    '</TR></TABLE>' : '') +
    '<div id="yixinghuandouDIV"></div>';

  document.getElementById('panWrap').innerHTML = html;
  // 地八神符号先算好放着(默认不显示), 点按钮才写到宫格里
  if (panType === 1) {
    _outerRing.updateXuanNv4Map(palaces, isYin);
    if (_jkPanel) _jkPanel.updateBaShen(palaces, isYin, zhiShiShort);
  }

  // 清空waipan(新排盘后天门地户需重新点击)
  for(let wp = 1; wp <= 12; wp++) {
    let el = document.getElementById('waipan'+wp);
    if (el) { el.innerHTML = ''; el.style.fontSize = ''; el.style.lineHeight = ''; }
  }
  _bindActionButtons(); setTimeout(_bindActionButtons, 10); // 同步首绑消除空窗
  scheduleYinGanAlign();
  playGridEntrance(() => { try { scheduleYinGanAlign(); } catch { /* 忽略 */ } });
  try {
    let _zfG = 0;
    if (panType === 1 || panType === 2) {
      for (let g = 1; g <= 9; g++) {
        const sp = panState().palaces && panState().palaces['gong' + g];
        if (sp && sp.shen && SHEN_ABBR[sp.shen] === '符') { _zfG = g; break; }
      }
    }
    if (_zfG) playZhiFuAura(_zfG);
  } catch { /* 动效点缀失败不影响盘面 */ }
}

/* ══════════════════ 地八神 (时盘) ══════════════════
   天八神是盘面自带的那一圈; 地八神不显示在盘上, 需另排:

     起宫: 值符落宫的【天盘干】→ 该干在【地盘】上的落宫, 从该宫起"符"
     排布: 沿绕宫环 ZHUAN=[坎1,艮8,震3,巽4,离9,坤2,兑7,乾6] 阳遁顺行、阴遁逆序,
           顺序固定为 符 蛇 阴 六 白 玄 地 天

   这里刻意复用引擎排天八神用的同一个环与同一组顺序表(QM.ZHUAN / QM.SHEN_A / QM.SHEN_Y),
   免得两处口径走岔。中宫没有环位, 起宫落在中宫时寄坤二。
   两个特例按文档口径处理: 天盘干取首字(第二字是中宫寄干, 不作依据)。 */
let _jkPanel = null;   // 金口诀与八神控制器(下方初始化)

/* 给定起宫, 沿环把八个神铺到八宫 —— 地八神与人八神只有"起宫"不同, 排布共用这里。
   中宫没有环位, 起宫落在中宫时寄坤二。 */

/* 开关型按钮的"已开启"态与各开关的实际状态保持同步(描边由 CSS .btn.on 给)。
   移星换斗看面板显隐, 其余三个看各自的标志位。 */
function _syncToggleBtns() { return _outerRing.syncToggleBtns(); }
function shen12(t) { return _outerRing.shen12(t); }
function showState() { return _outerRing.showState(); }

/* ══════════════ 金口诀 · 文字资料 ══════════════
   长按"金口诀"按钮弹出。据讲义(特训班/提高班)整理,
   起例部分按讲义原文与课例逐条核对过。 */
/* ══════ 金口诀 · 内置教材 ══════
   由 13 章正文 + 课例班特别篇合成; 条数上万, 采用按章懒渲染(lazy)。
   凡讲义未给起例者, 文中如实注明, 不代拟规则。 */

/* ══════ 金口诀 · 神煞（起例表按讲义原文，并逐条以课例校验） ══════
   按来源分五类：月令 / 季节 / 年支 / 日支 / 旬。
   再按四位落位：人元位只取天干神煞(shen10)，地分位只取地支神煞(shen12)，
   贵神/将神位干支皆取 —— 即界面上的 人煞 / 贵煞 / 将煞 / 地煞。
   入参: yue=月支索引, gzDay=日干支序(0-59), gan/zhi=四柱干支索引数组(1=年..4=时),
         kg/kz=四位(1人元 2贵神 3将神 4地分)的干/支索引 */

/* ══════ 金口诀 · 面板（仿主盘：宫格连体；点周围十二宫更新中宫） ══════ */
_jkPanel = createJinKouPanel({
  getTime: () => ({ year: Y, month: M, day: D, hour: hr, minute: mn }),
  syncToggleBtns: () => _syncToggleBtns(),
  consumeXnLongPress: _outerRing.consumeXnLongPress,
});
_outerRing.initOuterRing({
  getJinKouOpen: () => !!(_jkPanel && _jkPanel.isOpen()),
  getPalaces: () => panState().palaces,
  getKongGongs: () => panState().kongGongs,
  getMaPosId: () => panState().maPosId,
  getSizhuObj: () => panState().sizhuObj,
  getYueJiang: () => panState().yueJiang,
  getShiZhi: () => panState().shiZhi,
  getIsYin: () => !!panState().isYin,
});
function toggleJinKouJue(noScroll) { return _jkPanel.toggle(noScroll); }
function toggleDiBaShen() { return _jkPanel.toggleDiBaShen(); }
function toggleRenBaShen() { return _jkPanel.toggleRenBaShen(); }
function _closeJinKouPanel() { _jkPanel.closePanel(); }
// 以下三个 window 薄桥仅保留给验收脚本 scripts/core-baseline.js 的开关基准调用

// ============ 底部按钮功能 ============

// === 移星换斗 ===

// 从 paipan raw 输出提取宫位数据(八神/天干/地盘干/九星/八门/暗干)

// === 心盘渲染 ===

// ============ 共享九宫格渲染 ============
/* CSS 的 aspect-ratio 已保证宫位正方; 仅在旧环境才需 JS 量宽回写 */

initXinpanPanel({
  getTime: () => ({ Y, M, D }),
  SHEN_ABBR, XING_ABBR, MEN_ABBR,
  renderBottomBar: () => _renderBottomBar(),
  bindActionButtons: () => _bindActionButtons(),
  scheduleAlign: scheduleYinGanAlign,
});

function showYixing() { return _outerRing.showYixing(); }
function tianmenDihu() { return _outerRing.tianmenDihu(); }

/* ══════════════ 玄女十六字诀 · 文字资料 ══════════════
   长按"玄女16诀"按钮弹出。据《玄女十六字诀》两天讲课记录整理, 尽量不丢细节:
   排法、十六字逐条的断法与布局、布局通用法、两个凶格、符咒化解、喝水疗法。
   材料中的应验案例属讲课人个人经验叙述, 此处只作转述。 */
/* ══════ 玄女十六字诀 · 内置资料 ══════
   据第一天、第二天讲课记录重写: 问答改为叙述, 图片文字已并入正文。
   十六字: 十二字沿地支排, 四字(雷火风豹)排四维宫。 */

/* ══════════════ 玄女十六字诀(盘外盘) ══════════════
   用"排法二": 以【时支的六合】起"进"字, 沿十二地支阳顺阴逆铺开十二字:
     进 曲 狱 丰 空 泣 欹 劫 散 破 灵 吾
   例(讲义图例): 时支酉 → 六合辰 → 阴遁逆排 → 辰=进, 卯=曲 … 巳=吾。

   与天门地户共用外圈那 12 个位置(waipan1~12), 所以两者必须互斥;
   切换时互相清场, 见各自的入口。 */

/* 必须显式挂到 window: 长按绑定走的可能是内联 onclick, 它在全局作用域求值, 
   IIFE 内的函数声明不可见(此前为消 eslint no-undef 只留了函数声明, 导致全局找不到) */

function xuanNv16() { return _outerRing.xuanNv16(); }

// === 上局/下局 (直接切换时辰) ===
function panChange(dir) {
  let d = new Date(Y, M-1, D, hr, mn, 0);
  if (panType === 2) {
    // 刻盘模式: 切换一个刻(10分钟)
    d.setMinutes(d.getMinutes() + dir * 10);
  } else {
    // 其他模式: 切换一个时辰(2小时)
    d.setHours(d.getHours() + dir * 2);
  }
  Y = d.getFullYear(); M = d.getMonth() + 1; D = d.getDate();
  hr = d.getHours(); mn = d.getMinutes();
  selY.value = Y; selM.value = M; selD.value = D; selH.value = hr; selI.value = mn;
  adjDays();
  // 重置自选局为自动
  selZxj.value = 0;
  let lbl = document.getElementById('zxjLabel');
  if (lbl) lbl.innerHTML = '';
  // 必须在 doPan 之前取: doPan 会重建 panWrap 并把 _jkShow 重置为 false,
  // 之后再判断就永远是 false, 联动代码不会执行(这正是"上下局不联动"的原因)
  const jkWasOpen = !!document.getElementById('jinkoujueDIV');
  withViewTransition(() => doPan());
  // 上局/下局改了时间, 金口诀面板若原先开着就重新排一次(noScroll 避免跳回顶部)
  if (jkWasOpen) setTimeout(() => { try { toggleJinKouJue(true); } catch (e) { _logErr('panChange.jk', e && e.message); } }, 30);
}

// ============ 辅助功能 ============
function editTitle() {
  let el = document.getElementById('title');
  if (el.getAttribute('contenteditable') === 'true') {
    el.setAttribute('contenteditable', 'false');
    el.style.border = '';
    el.style.padding = '';
  } else {
    el.setAttribute('contenteditable', 'true');
    el.style.border = '1px dashed var(--c-text-6)';
    el.style.padding = '2px 6px';
    el.focus();
  }
}

const _storagePanel = createStoragePanel({
  getTime: () => ({ Y, M, D, hr, mn }),
  getPanType: () => panType,
  setPanType: (t) => setPanType(t),
  restoreTime: (p) => {
    if (p.year) { Y=p.year; selY.value=p.year; }
    if (p.month!=null) { M=p.month; selM.value=p.month; adjDays(); }
    if (p.day) { D=p.day; selD.value=p.day; }
    if (p.hour!=null) { hr=p.hour; selH.value=p.hour; }
    if (p.minute!=null) { mn=p.minute; selI.value=p.minute; }
  },
  getSaveMode: () => _saveMode,
  setSaveMode: (m) => { _saveMode = m; },
  getXju, setXju,
  getMlVals: () => _mlVals,
  setMlVals: (v) => { _mlVals = v; },
  getXpRecord, restoreXp,
  getNongliFull: () => panState().nongliFull,
  getPalaces: () => panState().palaces,
  getShenAbbr: () => SHEN_ABBR,
  renderBottomBar: () => _renderBottomBar(),
  bindActionButtons: () => _bindActionButtons(),
  fixAlign: fixYinGanAlign,
  mingliChart: _mingliChartCore,
  renderMingli, renderMingliInputs, mingliYun, mingliFixLayout, setMingliData,
});

// 命理盘(panType 6)的 #btn1/#btn3/#btn2 处理函数 —— 见 _bindActionButtons 的分派
/* ⚠️ 必须走 window.mingliBtn: 它负责 ringKind 记账(移星换斗/天门地户的互斥态)、
   切换时收起八字盘、以及 clearWaipan 前置。此前这里被时盘的 showYixing/showState/
   tianmenDihu 顶掉, 于是 qimen_mingli.js 的 mingliBtn 永不执行、ringKind 恒为 'none'。 */
function _mingliYixingBtn() {
  showYixing();
  mingliBtn(1, getMingliData());
}
function _mingliStateBtn() {
  mingliState();
  mingliBtn(2, getMingliData());
}
function _mingliTianmenBtn() {
  mingliBtn(3, getMingliData());
}

// 修复动态innerHTML中的onclick: 用事件委托绑定
function _bindActionButtons() {
  // 底部操作按钮 —— 按盘型分派: 命理盘走 mingliBtn 路径, 其余盘型走各自的全局函数。
  /* ⚠️ 这里是**唯一**一处程序化绑定点(覆盖 qimen_boot.js 的 rebind 所接管的版本):
     命理盘按钮的内联属性写的是 showYixing();mingliBtn(1,getMingliData()),
     rebind 解析后挂上的也是这条路 —— 若此处再按时盘的 showYixing 覆盖,
     命理盘的按钮逻辑(ringKind 记账等)就整块变死代码。 */
  let btns = {
    '#btn1': showYixing, '#btn2': showState, '#btn3': tianmenDihu,
    '#btn4': ()=>shen12(1), '#btn5': ()=>shen12(2), '#btn6': ()=>shen12(3), '#btn7': ()=>shen12(4),
    '#btnXiangJu': ()=>{try{toggleXiangJu();}catch(e){tip.style.display='block';tip.innerHTML='<span style=color:red>选局错误:'+e.message+'</span>';}},
    '#preBtn': ()=>panChange(-1), '#nextBtn': ()=>panChange(1),
    '#btnDiShen': ()=>toggleDiBaShen(), '#btnRenShen': ()=>toggleRenBaShen(),
    '#btnXuanNv': ()=>xuanNv16(), '#btnJinKou': ()=>toggleJinKouJue()
  };
  /* 命理盘按钮的判据是**按钮自己所属的表格**(qimen_mingli.js 渲染时挂的 .ml-btns),
     而不是 panType: 时盘/心盘/命理盘都有 #btn1..#btn3 同名同 id 的按钮, 而本函数每次
     排盘后都会重跑 —— 只看 panType 时, "排过命理盘再切回时盘"会把命理盘的处理器留在
     时盘按钮上(getMingliData() 还在, 两个盘就串了; 实测踩过)。
     ⚠️ 归属必须与处理器**在同一处**决定: 若先绑时盘表、再按"归属没变就跳过"补命理盘,
        命理盘的 #btn1 会被时盘的 showYixing 抢先绑上且再也不会纠正。 */
  let isMl = !!(document.querySelector('.ml-btns #btn1') && getMingliData());
  let mlBtns = {
    '#btn1': _mingliYixingBtn, '#btn2': _mingliStateBtn, '#btn3': _mingliTianmenBtn,
    '#btnXiangJu': btns['#btnXiangJu'],
    '#preBtn': btns['#preBtn'], '#nextBtn': btns['#nextBtn']
  };
  const ownerOf = el => {
    /* 最内层的 table[id] 祖先: 命理盘渲染时挂了 .ml-btns, 是命理盘的唯一判据 */
    let tbl = el.closest ? el.closest('table[id]') : null;
    return tbl ? (tbl.id + (tbl.classList.contains('ml-btns') ? '#ml' : '')) : 'standalone';
  };
  const bind = (id, fn) => {
    let el = document.querySelector(id);
    if (!el) return;
    let own = ownerOf(el);
    /* ⚠️ el._bound 的"一次性"语义不够: 只打标记、不记归属, 换了盘型不会重绑, 旧处理器
       会被永久锁住 —— 故记下**绑定时的归属**, 归属变了就重绑(同一渲染内则不重复绑) */
    if (el._bound && el._boundOwner === own) return;
    el.onclick = (isMl && own.indexOf('#ml') > 0 && mlBtns[id]) ? mlBtns[id] : fn;
    el._bound = true; el._boundOwner = own;
  };
  for (let id in btns) bind(id, btns[id]);
  _outerRing.bindOuterHelpLongPress();
  // 宫格短按已由 ui/grid-events.js 在启动时统一事件委托(覆盖主盘, 排除副盘), 此处不再逐元素绑 onclick。
  // 标题编辑
  let titleSpans = document.querySelectorAll('#title');
  titleSpans.forEach(s => { if (!s._bound) { s.onclick = editTitle; s._bound = true; } });
}

// === 底部固定 Bar ===
function _renderBottomBar() {
  renderBottomBar({
    getSaveMode: () => _saveMode,
    onHistory: () => _storagePanel.toggleHistory(),
    onSave: () => _storagePanel.openSave(),
    onAbout: showAbout,
  });
}

// === 桌面端键盘快捷键 (2026-09-16) ===
// 全部经 DOM 事件复用既有逻辑(盘型 radio 的 onclick、底栏按钮的 click、doPan),
// 不直接调用 IIFE 内部函数, 避免与既有绑定脱节。
// 不做设备判断: 触屏设备没有物理键盘不会误触, 外接键盘时同样受益。
initKeyShortcuts(doPan);

// === 宽屏两栏:让左列内容相对右列高度垂直居中 (2026-09-16) ===
// 纯 CSS 做不到: 左列区块是 #panWrap 的平级 grid item, 无法作为"一整组"居中
// (逐元素 align-self:center 只在其所在行内居中, 而行高恰等于内容高, 无余量)。
// 故按实测高度给左列首个元素补一个上偏移, 使左列内容块在右列高度内居中。
// 仅在两栏生效时运行(以 #panWrap 的 display:grid 判定), 窄屏完全不介入。
initWideCenter();

// Tauri启动时从文件同步记录
(async function _initStorage() {
  await _storagePanel.syncFromFile();
})();

// === 宫位详解数据 ===

// === 宫位详解数据 ===

// 宫位解释弹窗实例(由 ui/palace-dialog.js ESM 组件提供, 此处注入主文件数据与回调)
const _palaceDialog = createPalaceDialog({
  getPanType: () => panType,
  getPalace: (g) => (panState().palaces ? panState().palaces['gong' + g] : null),
  openXinpanEditor,
  wxSpan: (s) => wxSpan(s),
  abbrMaps: { SHEN_ABBR, XING_ABBR, MEN_ABBR },
  briefs: { GONG_INFO, SHEN_INFO, XING_INFO, MEN_INFO },
  ensureGongDetail: (cb) => ensureGongDetail(cb),
  getDataTable: (name) => ({
    GAN_FULL: window.GAN_FULL,
    GEJU_81: window.GEJU_81,
    GONG_FULL: window.GONG_FULL,
    MEN_FULL: window.MEN_FULL,
    SHEN_FULL: window.SHEN_FULL,
    WUCHENG_GANKEYING: window.WUCHENG_GANKEYING,
    WUCHENG_MEN: window.WUCHENG_MEN,
    WUCHENG_SANQI: window.WUCHENG_SANQI,
    WUCHENG_SHEN: window.WUCHENG_SHEN,
    WUCHENG_XING: window.WUCHENG_XING,
    XING_FULL: window.XING_FULL
  })[name] || undefined
});
function showPalace(g) { _palaceDialog.showPalace(g); }

let _yinRT = null; // resize 防抖定时器(局部变量, 不挂 window)
window.addEventListener('resize', () =>{
	  clearTimeout(_yinRT);
	  _yinRT = setTimeout(() =>{
	    if (panType === 5) {
	      doChuanRen();
	    } else {
	      fixYinGanAlign();
	    }
	  }, 300);
	});

function toggleXiangJu(noScroll) { return _toggleXiangJu(noScroll); }

let _mlVals={name:'',gender:'男'};
function doMingli(){
  try{
    let tip=document.getElementById("tip");if(tip)tip.innerHTML="";
    let sxIn=document.getElementById("shanxiangInputs");if(sxIn)sxIn.style.display="none";
    let crIn=document.getElementById("crInputs");if(crIn)crIn.style.display="none";
    let zxj2=document.getElementById("zxjSpan");if(zxj2)zxj2.style.display="none";
    let xp=document.getElementById("xinpanPanel");if(xp)xp.style.display="none";
    document.getElementById("result").style.display="block";
    // 输入面板(出生时间复用顶部选择器, 这里只放性别/年命)
    if(!document.getElementById("mlInputs")){
      let d=document.createElement("div");d.id="mlInputs";
      let pw=document.getElementById("panWrap");
      if(pw&&pw.parentNode)pw.parentNode.insertBefore(d,pw);
    }
    let box=document.getElementById("mlInputs");
    box.style.display="block";
    // ★ 先取走现有输入再重建面板 —— 否则重建会把用户正在输入的内容清空
    //   (穿壬的 crInputs 也是这个模式, 照它写)
    {
      let pN=document.getElementById("mlName"), pG=document.getElementById("mlGender");
      if(pN) _mlVals.name=pN.value;
      if(pG) _mlVals.gender=pG.value;
    }
    box.innerHTML=renderMingliInputs(_mlVals);
    ['mlName','mlGender'].forEach(id=>{const el=document.getElementById(id);if(el)el.onchange=doMingli;});
    let gEl=document.getElementById("mlGender"),nEl=document.getElementById("mlName");
    _mlVals={name:nEl?nEl.value:'',gender:gEl?gEl.value:'男'};
    let data=_mingliChartCore({year:Y,month:M,day:D,hour:hr,minute:mn,
      name:_mlVals.name,gender:_mlVals.gender,nowYear:new Date().getFullYear()});
    // UI 控制器状态写入(原 mingliChart 纯化前移至此): 供 shen12 / tianmenDihu / showState 外圈按钮读取
    setPanState({ sizhuObj: (data.qr && data.qr.sizhu) ? data.qr.sizhu : null });
    const _mlPals = {};
    for (let g = 1; g <= 9; g++) { if (g !== 5) _mlPals['gong' + g] = (data.qr && data.qr.pals && data.qr.pals[g]) || null; }
    setPanState({ palaces: _mlPals });
    setMingliData(data);   // 写入 qimen_mingli.js 模块内单一数据源
    document.getElementById("panWrap").innerHTML=renderMingli(data,null);
    // 首屏填充当前大运的流年(进入页面即显示当前运对应的 10 个流年)
    mingliYun(data.yunIdx||0, data);
    _renderBottomBar();
    _bindActionButtons(); setTimeout(_bindActionButtons,50); // 同步首绑消除空窗
    // 宫位正方形 + 外圈行高同步 + 阴干对齐(照时盘/山向)
    /* 同穿壬: 宫格尺寸受字体加载影响, 在多个时机重算(fixLayout 幂等) */
    [0,120,400,900].forEach(function(t){ setTimeout(function(){ mingliFixLayout(); }, t); });
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){ mingliFixLayout(); }).catch(function(){});
  }catch(e){
    let pw=document.getElementById("panWrap");
    if(pw)pw.innerHTML='<span style="color:red">命理错误:'+(e&&e.message)+'</span>';
    _logErr('doMingli',e&&e.message);
  }
}
let _crLayoutPrev = null;
function doChuanRen(){
  let tip=document.getElementById("tip");if(tip)tip.innerHTML="";
  let sxIn=document.getElementById("shanxiangInputs");if(sxIn)sxIn.style.display="none";
  let zxj2=document.getElementById("zxjSpan");if(zxj2)zxj2.style.display="none";
  document.getElementById("xinpanPanel").style.display="none";
  document.getElementById("result").style.display="block";
  // Create persistent穿壬 inputs if not exist
  if(!document.getElementById("crInputs")){
    let inpDiv=document.createElement("div");inpDiv.id="crInputs";
    let pw=document.getElementById("panWrap");
    if(pw&&pw.parentNode)pw.parentNode.insertBefore(inpDiv,pw);
  }
  document.getElementById("crInputs").style.display="block";
  // 保存当前输入值
  let _crVals={};
  let _crEls=document.getElementById("crInputs").querySelectorAll('select');
  if(_crEls.length){
    _crVals.yongShen=document.getElementById("crYongShen")?document.getElementById("crYongShen").value:"";
    _crVals.guiRen=document.getElementById("crGuiRen")?document.getElementById("crGuiRen").value:"自动";
    _crVals.nianMing=document.getElementById("crNianMing")?document.getElementById("crNianMing").value:"子";
    _crVals.gender=document.getElementById("crGender")?document.getElementById("crGender").value:"男";
    _crVals.ziJu=document.getElementById("crZiJu")?document.getElementById("crZiJu").value:"道家";
    _crVals.shiKe=document.getElementById("crShiKe")?document.getElementById("crShiKe").value:"时家";
  }
  document.getElementById("crInputs").innerHTML=renderChuanRenInputs(_crVals);
  // 程序化绑定穿壬输入事件(Tauri兼容)
  ['crYongShen','crGuiRen','crNianMing','crGender','crZiJu','crShiKe'].forEach(id=>{let el=document.getElementById(id);if(el)el.onchange=doChuanRen;});
  try{
    let nm=document.getElementById("crNianMing");let nianMing=nm?nm.value:_crVals.nianMing||"子";
    let gr=document.getElementById("crGuiRen");let guiRen=gr?gr.value:_crVals.guiRen||"自动";
    let ys=document.getElementById("crYongShen");let yongShen=ys?ys.value:_crVals.yongShen||"";
    let gd=document.getElementById("crGender");let gender=gd?gd.value:_crVals.gender||"男";
    let zj=document.getElementById("crZiJu");let ziJu=zj?zj.value:_crVals.ziJu||"道家";
    let sk=document.getElementById("crShiKe");let shiKe=sk?sk.value:_crVals.shiKe||"时家";
    let data=_chuanRenChart({year:Y,month:M,day:D,hour:hr,minute:mn,nianMing:nianMing,guiRen:guiRen,yongShen:yongShen,gender:gender,ziJu:ziJu,shiKe:shiKe});
    // Only update display, keep inputs persistent
    document.getElementById("panWrap").innerHTML=renderChuanRen(data,null);
    _renderBottomBar();
    _bindActionButtons(); setTimeout(_bindActionButtons, 50); // 同步首绑消除空窗
    function layoutCrOuter(){
      let crW=document.querySelector('.cr-grid-wrap');if(!crW)return;
      let pans=crW.querySelectorAll('#pan');if(!pans.length)return;
      let pan=pans[0];
      // 1. 正方化宫格: 批量读宽度再批量写高度, 避免读写交替强制布局
      let gongs = Array.from(pan.querySelectorAll('[id^=gong]'));
      if(needJsSquare()){
        let widths = gongs.map(el => el.getBoundingClientRect().width);
        gongs.forEach((el, i) => { let w = widths[i]; if (w > 0) el.style.height = w + 'px'; });
      }
// 2. 阴干移入宫内, 隐藏外圈yinGan
      pan.querySelectorAll('[id^="gong"]').forEach(go => {
        let g=parseInt(go.id.replace('gong',''));if(g===5)return;
        let yg=document.getElementById('yinGan'+g);if(!yg)return;
        let agText=yg.textContent.replace(/\s/g,'').trim();
        yg.style.display='none';yg.textContent='';if(!agText)return;
        let topRow=go.querySelector('.panItem.top');if(!topRow)return;
        let kw=topRow.querySelector('[id^=kong]');
        let old=topRow.querySelector('.cr-anGan');if(old)old.remove();
        let wrap=document.createElement('span');wrap.className='cr-anGan';wrap.style.cssText='float:right;white-space:nowrap;margin-left:4px';
        if(kw&&kw.textContent.replace(/\s/g,'').trim()=='○'){let ks=document.createElement('span');ks.textContent='○';ks.style.cssText='font-weight:bold;color:var(--c-text);margin-right:1px';wrap.appendChild(ks);kw.style.display='none';}
        let ag=document.createElement('span');ag.textContent=agText;ag.style.cssText='color:var(--c-text-3);font-size:100%';wrap.appendChild(ag);
        topRow.appendChild(wrap);
      });
      // 3. 12地支卡片: 预读全部宫格 rect 再统一写样式, 消除每卡一次强制布局
      let wr2=crW.getBoundingClientRect();
      let gRectMap = {};
      [1,2,3,4,6,7,8,9].forEach(g => { let el = pan.querySelector('#gong'+g); if (el) gRectMap[g] = el.getBoundingClientRect(); });
      crW.querySelectorAll('.cr-card').forEach(card => {
        let side=card.getAttribute('data-side');
        let gref=parseInt(card.getAttribute('data-gref'))||1;
        let gr=gRectMap[gref];if(!gr)return;
        card.style.position='absolute';
        if(side==='top'){
          card.style.bottom=(wr2.bottom-gr.top+1)+'px';
          card.style.left=(gr.left-wr2.left+gr.width/2)+'px';
          card.style.transform='translateX(-50%)';
        } else if(side==='bot'){
          card.style.top=(gr.bottom-wr2.top+1)+'px';
          card.style.left=(gr.left-wr2.left+gr.width/2)+'px';
          card.style.transform='translateX(-50%)';
        } else if(side==='left'){
          card.style.right=(wr2.right-gr.left+1)+'px';
          card.style.top=(gr.top-wr2.top+gr.height/2)+'px';
          card.style.transform='translateY(-50%)';
        } else if(side==='right'){
          card.style.left=(gr.right-wr2.left+1)+'px';
          card.style.top=(gr.top-wr2.top+gr.height/2)+'px';
          card.style.transform='translateY(-50%)';
        }
      });

      // 移除宫位点击(穿壬不需要)
      document.querySelectorAll('[id^=yinGan]').forEach(y => {y.onclick=null;y.style.cursor='default';});
      document.querySelectorAll('[id^=gong]').forEach(x => {x.onclick=null;x.style.cursor='default';});
    }
    /* 外圈布局(宫格正方化 + 卡片定位)依赖宫格实际尺寸, 而尺寸受字体影响:
       web 端中文字体首次加载较慢, 只算一次会按 fallback 字体定位从而错位,
       故在字体就绪、若干延时点、窗口尺寸变化时都重算一次(函数幂等, 可重复调用) */
    requestAnimationFrame(layoutCrOuter);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(layoutCrOuter).catch(function(){});
    [120,400,900].forEach(function(t){setTimeout(layoutCrOuter,t);});
    if(_crLayoutPrev)window.removeEventListener('resize',_crLayoutPrev);
    _crLayoutPrev=layoutCrOuter;
    window.addEventListener('resize',layoutCrOuter,{passive:true});
  }catch(e){
    document.getElementById("panWrap").innerHTML="<span style=\"color:red\">穿壬错误:"+e.message+"</span>";
  }
}

// 暴露到全局

setSessionTime(Y, M, D, hr, mn);

// gong_detail_data.js(258KB)懒加载: 未加载时首次需要注入脚本, 完成后执行回调(重绘详情)
// 定义在 IIFE 顶层, 供 showPalace 内部调用与下方空闲预取共用
var _gongDetailLoading = false;
var _gongDetailPending = [];
function ensureGongDetail(cb) {
  if (window.GONG_FULL) { if (cb) cb(); return; }
  if (cb) _gongDetailPending.push(cb);
  if (_gongDetailLoading) return;
  _gongDetailLoading = true;
  var sc = document.createElement('script');
  sc.src = 'js/gong_detail_data.js';
  sc.onload = function() {
    _gongDetailLoading = false;
    var q = _gongDetailPending; _gongDetailPending = [];
    for (var i = 0; i < q.length; i++) q[i]();
  };
  sc.onerror = function() { _gongDetailLoading = false; };
  document.head.appendChild(sc);
}

// 页面空闲时预取宫详解数据(3 秒后), 用户点开宫详情时无需等待
setTimeout(ensureGongDetail, 3000);
// 宫格短按/长按与三宫通气交互统一由 ui/xianhou-mark.js 接管(替代旧内联与 window.onGongShortPress)
createGongInteraction({
  getPanType: () => panType,
  getPalaces: () => panState().palaces || {},
  getKongGongs: () => panState().kongGongs || {},
  abbrMaps: { SHEN_ABBR, XING_ABBR, MEN_ABBR },
  gongInfo: GONG_INFO,
  showPalace: (g) => showPalace(g)
}).install();
initCompassBg();
installRippleFx();
installHapticFeedback();

// 调试与测试脚本入口统一收口到铁律允许的唯一调试对象 window.__debug(不污染零散 window 属性)
if (window.__debug) Object.assign(window.__debug, {
  doPan, setPanType, toggleJinKouJue, toggleDiBaShen, toggleRenBaShen, getMingliData,
});
_iifeReady = true;
