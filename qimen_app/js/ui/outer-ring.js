/**
 * 外圈与盘面功能开关控制器 —— UI 层 ESM 单例模块(第二阶段第 21 轮)
 * 由 yinpan_app.js 迁出并合并互斥状态:
 *   - 天门地户(tianmenDihu)、年月日时十二神将(shen12)、十二长生(showState)、
 *     玄女十六字诀(xuanNv16) 与它们共享的外圈 DOM(waipan1~12)互斥逻辑；
 *   - 移星换斗顺转预览副盘(showYixing, 顺转 1~7 宫 + 门迫四害重算)；
 *   - 开关按钮高亮同步(syncToggleBtns)、外圈清空(clearWaipan)；
 *   - 玄女/金口诀按钮长按帮助绑定与长按后首次点击抑制(_xnLongPressed 单一数据源)。
 * 直接 import core/ 纯计算与常量, 排盘数据与开关依赖通过 initOuterRing(deps) 注入;
 * qimen_mingli.js 通过显式 import 调用本模块导出函数, 不再经 window 互传。
 */
import { QM } from '../core/constants.js';
import { buildXuanNvMap, buildXuanNv4Map } from '../core/aux-deities.js';
import { rotatePalaces, recalcPalaceMarks } from '../core/palace-rules.js';
import { buildPaipanGrid, colorSpan, anGanColor } from './grid-view.js';
import { showJinKouHelp, showXuanNvHelp } from './help-dialog.js';
import { lightTap } from './haptics.js';
import { prefersReducedMotion, playTextFadeIn } from './motion.js';

const CHANGSHENG = QM.CHANGSHENG;
const CS_IDX = QM.CS_IDX;
const SHENJIANG_NAMES = QM.SHENJIANG_NAMES;
const SHENJUE = QM.SHENJUE;

let _deps = {};
let _tmdhShow = false;      // 天门地户开关
let _shenShow = 0;          // 十二神将: 0=无, 1=年, 2=月, 3=日, 4=时
let _stateShowing = false;  // 十二长生开关
let _xnShow = false;        // 玄女十六字诀开关
let _qrData = null;         // doPan 最近一次 qimenChart 结构化缓存(天门地户复用)
let _xn4Map = null;         // 玄女四维宫(雷火风豹)映射缓存
let _xnPressTimer = null, _xnLongPressed = false; // 长按帮助定时器与点击抑制标志

function _tipEl() { return document.getElementById('tip'); }
function _palaces() { return _deps.getPalaces(); }
function _kongGongs() { return _deps.getKongGongs(); }
function _maPosId() { return _deps.getMaPosId(); }
function _sizhuObj() { return _deps.getSizhuObj(); }
function _yueJiang() { return _deps.getYueJiang(); }
function _shiZhi() { return _deps.getShiZhi(); }
function _isYin() { return _deps.getIsYin(); }
function needJsSquare() { return !(window.CSS && CSS.supports && CSS.supports('aspect-ratio','1 / 1')); }

export function initOuterRing(deps) { _deps = deps || {}; }

export function setQrData(qr) { _qrData = qr; }

export function updateXuanNv4Map(palaces, isYin) { _xn4Map = buildXuanNv4Map(palaces, isYin); }

export function resetOuterStates() {
  _tmdhShow = false; _shenShow = 0; _stateShowing = false; _xnShow = false;
}

export function consumeXnLongPress() {
  const v = _xnLongPressed;
  if (v) _xnLongPressed = false;
  return v;
}

export function bindOuterHelpLongPress() {
  _bindLongPress('btnXuanNv', showXuanNvHelp);
  _bindLongPress('btnJinKou', showJinKouHelp);
}

export function syncToggleBtns() {
  const yxDiv = document.getElementById('yixinghuandouDIV');
  const on = {
    btn1: !!(yxDiv && yxDiv.style.display === 'block'),
    btn2: !!_stateShowing,
    btn3: !!_tmdhShow,
    btn4: _shenShow === 1, btn5: _shenShow === 2, btn6: _shenShow === 3, btn7: _shenShow === 4,
    btnXuanNv: !!_xnShow,
    btnJinKou: !!(_deps.getJinKouOpen && _deps.getJinKouOpen())
  };
  for (const id in on) { const el = document.getElementById(id); if (el) el.classList.toggle('on', on[id]); }
}

export function showYixing() {
  let div = document.getElementById('yixinghuandouDIV');
  if (!div) return;
  if (div.style.display === 'block') { div.style.display = 'none'; div.innerHTML = ''; syncToggleBtns(); return; }
  let firstShow = div.style.display !== 'block';
  if (!_palaces()) return;

  let cur = {};
  for(let g = 1; g <= 9; g++) { cur['gong'+g] = {}; let s = _palaces()['gong'+g]||{}; for(let k in s) cur['gong'+g][k] = s[k]; }

  let cs = colorSpan;
  let kg = _kongGongs() || {};
  let maPosId = _maPosId() || '';

  let html = '';
  for(let t = 1; t <= 7; t++) {
    applyZhuan(cur);
    // 构建与主盘一致的palaces对象
    let rotPalaces = {};
    [4,9,2,3,7,8,1,6].forEach(g => {
      let p = cur['gong'+g];
      rotPalaces['gong'+g] = {
        shen: p.shen||'', tian: p.tian||'', di: p.di||'', xing: p.xing||'', men: p.men||'',
        anGan: p.anGan||'', kong: kg[g]||false, ma: false,
        isTianXing: false, isTianMu: false, isDiXing: false, isDiMu: false, isMenPo: false
      };
    });
    recalcPalaceMarks(rotPalaces); // 顺转后门已变, 重算门迫与四害标记(此前漏算且只传了 mp 字段导致预览盘门迫不标红)
    let yxAgFn = g => { let a=cur['gong'+g]?cur['gong'+g].anGan||'':''; return a?(anGanColor)(a,g):''; };
    let gridHTML = buildPaipanGrid(rotPalaces, kg, maPosId, yxAgFn, {colorSpan:cs, noClick:true});
    html += '<div class="yx-pan-card"><div class="tableTitle"><B>【顺转'+t+'宫】</B></div>' + gridHTML + '</div>';
  }
  div.style.display = 'block';
  syncToggleBtns();
   div.innerHTML = html;
   playYxCardsCascade(div);
   if(firstShow) setTimeout(() => { let top=0,el=div; while(el){top+=el.offsetTop;el=el.offsetParent;} window.scrollTo({top:top-60,behavior:'smooth'}); }, 20);
   // 延迟对齐暗干，多次尝试确保渲染完成
  function alignYX() {
	    let contents = div.querySelectorAll('#content');
	    for(let ti = 0; ti < contents.length; ti++) {
	      let ct = contents[ti];
	      // 宫格正方形
	      if (needJsSquare()) [4,9,2,3,7,8,1,6].forEach(g => {
	        let el = ct.querySelector('#gong'+g);
	        if (el) { let w = el.getBoundingClientRect().width; if (w > 0) el.style.height = w + 'px'; }
	      });
	      // 行高同步
	      let yxTR = ct.querySelectorAll('#pan tr');
	      let yL = ct.querySelectorAll('#rightTable tr');
	      let yR = ct.querySelectorAll('#leftTable tr');
	      for(let ri = 0; ri < 3; ri++) {
	        if (!yxTR[ri]) continue;
	        let rH = yxTR[ri].getBoundingClientRect().height;
	        if (rH > 0) {
	          if (yL[ri]) yL[ri].style.height = rH + 'px';
	          if (yR[ri]) yR[ri].style.height = rH + 'px';
	        }
	      }
	    }
	  }
  setTimeout(alignYX, 10);
}

/* 移星换斗七副盘画卷式错峰浮现: 纯 WAAPI 一次性动画(fill:'backwards' 播完零合成层残留, 不写内联 style, reduced-motion 跳过) */
function playYxCardsCascade(container) {
  if (!container || prefersReducedMotion() || typeof container.querySelectorAll !== 'function') return;
  const cards = container.querySelectorAll('.yx-pan-card');
  for (let i = 0; i < cards.length; i++) {
    const el = cards[i];
    if (typeof el.animate !== 'function') continue;
    try {
      el.animate(
        [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 380, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );
    } catch { /* 单卡动效失败不影响排盘显示 */ }
  }
}

export function tianmenDihu() {
  lightTap();
  try{
  if (_shenShow) { _shenShow = 0; clearWaipan(); }
  if (_xnShow) { _xnShow = false; clearWaipan(); }   // 与玄女十六字诀互斥(同一批外盘位)
  _tmdhShow = !_tmdhShow;
  syncToggleBtns();
  if (!_palaces()) return;

  // 天门地户: 月将+建除均基于时支, 将月将加在时支之上顺排
  let JIANCHU = ['建','除','满','平','定','执','破','危','成','收','开','闭'];
  let ZHI2WP = {'子':1,'丑':2,'寅':3,'卯':4,'辰':5,'巳':6,'午':7,'未':8,'申':9,'酉':10,'戌':11,'亥':12};
  let YUEJIANG_FULL = {'子':'神后子','丑':'大吉丑','寅':'功曹寅','卯':'太冲卯','辰':'天罡辰','巳':'太乙巳','午':'胜光午','未':'小吉未','申':'传送申','酉':'从魁酉','戌':'河魁戌','亥':'登明亥'};
  let ZHI12 = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

  let qd = _qrData; // 引擎结构化缓存(doPan一次调用, 优先使用)

  // 获取时支与月将(结构化数据, 不再正则解析 HTML 文本)
  let shiZhi = '子';
  if (qd && qd.sizhu && qd.sizhu.h) {
    shiZhi = qd.sizhu.h.ganZhi[1];
  } else if (_sizhuObj() && _sizhuObj().h) {
    shiZhi = _sizhuObj().h.ganZhi[1];
  }
  let yueJiang = (qd && qd.yueJiang) || _yueJiang() || '子';
  let mjIdx = ZHI12.indexOf(yueJiang);
  if (mjIdx < 0) mjIdx = 0;

  // 时支→waipan位置, 月将和建除都用此时支作为起点
  let shiWp = ZHI2WP[shiZhi] || 1;


  let wpVertical = {3:true,4:true,5:true,9:true,10:true,11:true};

  for(let wp = 1; wp <= 12; wp++) {
    let el2 = document.getElementById('waipan'+wp);
    if (!el2) continue;
    if (_tmdhShow) {
      let fullName, jc;
      if (qd && qd.tianmen && qd.dihu) {
        // 引擎已无条件算好各宫月将/建除, 直接取结构化数据
        fullName = qd.tianmen[wp-1] || '';
        jc = qd.dihu[wp-1] || '';
      } else {
        // 旧正则回退: 月将顺排(时支位起月将, 顺时针)
        let offsetMJ = (wp - shiWp + 12) % 12;
        let zhiIdx = (mjIdx + offsetMJ) % 12;
        let zhiAtPos = ZHI12[zhiIdx];
        fullName = YUEJIANG_FULL[zhiAtPos] || zhiAtPos;
        // 建除: 时支起建, 顺时针
        jc = JIANCHU[offsetMJ];
      }
      if (wpVertical[wp]) {
        el2.innerHTML = fullName.split('').join('<br>')+'<br><span class="cx-theme">'+jc+'</span>';
      } else {
        el2.innerHTML = fullName+'<span class="cx-theme">'+jc+'</span>';
        el2.style.whiteSpace = 'nowrap';
      }
      el2.style.fontSize = '12px';
      el2.style.lineHeight = '15px';
      playTextFadeIn(el2, 200);
    } else {
      el2.innerHTML = '';
      el2.style.fontSize = '';
      el2.style.lineHeight = '';
      el2.style.whiteSpace = '';
    }
  }
  if(_tmdhShow) setTimeout(() => {
    let el3 = document.getElementById('content');
    let top = 0;
    while(el3) { top += el3.offsetTop; el3 = el3.offsetParent; }
    window.scrollTo({top: top - 60, behavior: 'smooth'});
  }, 600);
  }catch(e){_tipEl().innerHTML='<span style=color:red>天门地户错误:'+e.message+'</span>';}
}

function applyZhuan(palaces) {
  const next = rotatePalaces(palaces); // core/palace-rules.js 不可变纯函数
  for (let k in palaces) { if (Object.prototype.hasOwnProperty.call(palaces, k)) delete palaces[k]; }
  Object.assign(palaces, next);
  return palaces;
}

function _bindLongPress(id, fn) {
  const b = document.getElementById(id);
  if (!b || b._lpBound) return;
  b._lpBound = true;
  const begin = () => {
    _xnLongPressed = false;
    clearTimeout(_xnPressTimer);
    _xnPressTimer = setTimeout(() => { _xnPressTimer = null; _xnLongPressed = true; fn(); }, 550);
  };
  const end = () => { clearTimeout(_xnPressTimer); _xnPressTimer = null; };
  b.addEventListener('touchstart', begin, { passive: true });
  b.addEventListener('touchend', end);
  b.addEventListener('touchmove', end);
  b.addEventListener('touchcancel', end);
  b.addEventListener('mousedown', begin);
  b.addEventListener('mouseup', end);
  b.addEventListener('mouseleave', end);
}

export function xuanNv16() {
  lightTap();
  if (_xnLongPressed) { _xnLongPressed = false; return; }   // 长按已弹说明, 不再切换外盘
  try {
    if (_tmdhShow) { _tmdhShow = false; clearWaipan(); }   // 与天门地户互斥
    if (_shenShow) { _shenShow = 0; clearWaipan(); }
    _xnShow = !_xnShow;
    syncToggleBtns();
    const WPOF = {子:1,丑:2,寅:3,卯:4,辰:5,巳:6,午:7,未:8,申:9,酉:10,戌:11,亥:12};
    // 每次都按当前时支/阴阳遁重算 —— 换时辰后开关虽被复位, 手排一次也无妨
    const map = _xnShow ? buildXuanNvMap(_shiZhi(), !!_isYin()) : null;
    // 四维宫那四个字(雷火风豹)同属十六字诀, 一起显隐
    for (let g = 1; g <= 9; g++) {
      const el = document.getElementById('w4' + g);
      if (el) { el.textContent = (_xnShow && _xn4Map && _xn4Map[g]) ? _xn4Map[g] : ''; if (el.textContent) playTextFadeIn(el); }
    }
    for (const z in WPOF) {
      const el = document.getElementById('waipan' + WPOF[z]);
      if (!el) continue;
      if (map && map[z]) {
        el.textContent = map[z];
        el.style.fontSize = '15px';
        el.style.lineHeight = '18px';
        el.style.whiteSpace = 'nowrap';
        el.style.color = 'var(--wx-jin)';   // 十六字诀整体随五行金
        playTextFadeIn(el);
      } else {
        el.textContent = '';
        el.style.fontSize = ''; el.style.lineHeight = ''; el.style.whiteSpace = '';
        el.style.color = '';
      }
    }
  } catch (e) { _tipEl().innerHTML = '<span style=color:red>玄女16诀错误:' + e.message + '</span>'; }
}

export function showState() {
  lightTap();
  if (!_palaces()) return;
  _stateShowing = !_stateShowing;
  syncToggleBtns();
  for(let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    let st = document.getElementById('stateTian'+g);
    let sd = document.getElementById('stateDi'+g);
    let idx = CS_IDX[g];
    if (!_stateShowing) { if (st) st.innerHTML = ''; if (sd) sd.innerHTML = ''; continue; }
    let p = _palaces()['gong'+g];
    if (!p || !p.tian) continue;
    let gan = p.tian[0];
    let states = CHANGSHENG[gan];
    if (states && idx !== undefined && st) st.innerHTML = '<span style="font-size:10px;color:var(--c-text-2)">'+states[idx]+'</span>';
    if (p.di && sd) {
      let dgan = p.di[0];
      let dStates = CHANGSHENG[dgan];
      if (dStates && idx !== undefined) sd.innerHTML = '<span style="font-size:10px;color:var(--c-text-2)">'+dStates[idx]+'</span>';
    }
  }
}

export function shen12(type) {
  lightTap();
  // 互斥: 如果天门地户在显示，先关闭
  if (_tmdhShow) tianmenDihu();
  // 如果已显示同类型则关闭
  if (_shenShow === type) { _shenShow = 0; clearWaipan(); syncToggleBtns(); return; }
  _shenShow = type;
  syncToggleBtns();

  let szObj = _sizhuObj();
  if (!szObj || !szObj.y) return;
  let ZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  let pillars = [szObj.y.ganZhi, szObj.m.ganZhi, szObj.d.ganZhi, szObj.h.ganZhi];
  let zhiArr = [];
  for(let i = 0; i < pillars.length; i++) zhiArr.push(pillars[i] && pillars[i].length >= 2 ? pillars[i][1] : '');
  let zhiChar = zhiArr[type-1] || '子';
  let zhiIdx = ZHI.indexOf(zhiChar); if (zhiIdx < 0) zhiIdx = 0;
  let startGong = SHENJUE[zhiIdx];

  // 12神将按waipan顺序排列(从起始宫位顺时针)
  // 起始宫位对应的waipan起始索引
  let startIdx = (startGong - 1 + 12) % 12;
  for(let i = 0; i < 12; i++) {
    let wpIdx = ((startIdx + i) % 12) + 1;
    let el = document.getElementById('waipan'+wpIdx);
    if (el) {
      el.innerHTML = SHENJIANG_NAMES[i];
      el.style.fontSize = '12px';
      el.style.lineHeight = '15px';
      el.style.color = 'var(--c-text)';
      playTextFadeIn(el);
    }
  }
}

export function clearWaipan() {
  for(let wp = 1; wp <= 12; wp++) {
    let el = document.getElementById('waipan'+wp);
    if (el) { el.innerHTML = ''; el.style.fontSize = ''; el.style.lineHeight = ''; el.style.color = ''; }
  }
}
