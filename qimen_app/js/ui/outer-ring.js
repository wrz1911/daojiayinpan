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
import { syncPanRowHeights } from './grid-align.js';
import { scheduleGentleScroll, scrollBehavior } from './gentle-scroll.js';
import { showJinKouHelp, showXuanNvHelp } from './help-dialog.js';
import { lightTap } from './haptics.js';
import { prefersReducedMotion, playTextFadeIn } from './motion.js';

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

export function initOuterRing(deps) { _deps = deps || {}; }

export function setQrData(qr) { _qrData = qr; }

export function updateXuanNv4Map(palaces, isYin) { _xn4Map = buildXuanNv4Map(palaces, isYin); }

export function resetOuterStates() {
  _tmdhShow = false; _shenShow = 0; _stateShowing = false; _xnShow = false;
  _clearYgCsRuby();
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
  // 外圈(天门地户/神将/玄女/移星换斗)切换可能改变外圈行高或引干纵向位置, 长生开启时同步刷新引干头顶注音(幂等不重播动画)
  if (_stateShowing) _renderYgCsRuby();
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
   if(firstShow) scheduleGentleScroll(() => { let top=0,el=div; while(el){top+=el.offsetTop;el=el.offsetParent;} window.scrollTo({top:top-60,behavior:scrollBehavior()}); }, 20, 'yx-open');
   // 延迟对齐暗干，多次尝试确保渲染完成
  function alignYX() {
    div.querySelectorAll('#content').forEach(ct => syncPanRowHeights(ct));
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
  if(_tmdhShow) scheduleGentleScroll(() => {
    let el3 = document.getElementById('content');
    let top = 0;
    while(el3) { top += el3.offsetTop; el3 = el3.offsetParent; }
    window.scrollTo({top: top - 60, behavior: scrollBehavior()});
  }, 600, 'tmdh-open');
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

/* 单串天干的「拼音式注音」渲染(参考新版原生 yinpanqimen 的 ypq.palace.stage):
   注音层绝对定位悬浮在干字正上方, 不参与宫格行高与垂直对齐(不挤九星/门/阴干);
   用 Range 直接测每个干字的真实屏幕矩形(不受容器宽/四害内层 span/字体行距留白影响),
   使注音笔画紧贴下方所属干字(约1px)、与上方一行字笔画保持充足净距;
   双干/寄干每个干字独立一列, 仅在两字中心距过窄时对称微扩防注音词粘连。 */
function _collectTextNodes(el, out) {
  const kids = el.childNodes || [];
  for (let i = 0; i < kids.length; i++) {
    const nd = kids[i];
    if (nd.nodeType === 3) out.push(nd);
    else if (nd.childNodes && nd.childNodes.length) _collectTextNodes(nd, out);
  }
}

function _measureStemCharRects(hostEl, wantCount) {
  const rects = [];
  if (typeof document !== 'undefined' && typeof document.createRange === 'function') {
    const textNodes = [];
    _collectTextNodes(hostEl, textNodes);
    for (const node of textNodes) {
      if (rects.length >= wantCount) break;
      const text = node.nodeValue || '';
      for (let i = 0; i < text.length && rects.length < wantCount; i++) {
        if (!text[i].trim()) continue;
        const r = document.createRange();
        if (!r || typeof r.getBoundingClientRect !== 'function') break;
        r.setStart(node, i);
        r.setEnd(node, i + 1);
        const b = r.getBoundingClientRect();
        if (b && b.width > 0) rects.push({ left: b.left, top: b.top, width: b.width });
      }
    }
  }
  if (!rects.length) {
    // jsdom 等无排版引擎环境回退按元素盒估算 wantCount 个字位, 保证双干/寄干测试路径一致
    const hr = hostEl.getBoundingClientRect();
    const w = hr.width > 0 ? (hr.width / Math.max(1, wantCount)) : 15;
    const baseLeft = hr.width > 0 ? hr.left : (hr.left || 0);
    for (let k = 0; k < wantCount; k++) rects.push({ left: baseLeft + k * w, top: hr.top || 0, width: w });
  }
  return rects;
}

/* 十二长生「标准一字简写」与「宫定地支」纯计算(参考通行口诀 生沐冠临旺衰病死墓绝胎养, 以及奇门四维宫传统定支法):
   四维宫跨一阴一阳两支(巽辰巳/坤未申/乾戌亥/艮丑寅), 按本宫地盘首干阴阳定支(阳干配阳支、阴干配阴支, 与经典奇门四维定支法一致),
   四正宫取本宫唯一地支; 再分别查每个天干在该地支的长生位(阳顺阴逆)并映射为通行一字简写:
   使每个干字(含双干/寄干每列)只对应 1 个属于它自己的一字注音 —— 注音宽 8.5px 比干字窄, 能严格 0 偏差正中悬浮且不碰边框。 */
const CS_ONE_CHAR = { '长生': '生', '沐浴': '沐', '冠带': '冠', '临官': '临', '帝旺': '旺', '衰': '衰', '病': '病', '死': '死', '墓': '墓', '绝': '绝', '胎': '胎', '养': '养' };
const CS_STEM_YANG = { '甲': 1, '丙': 1, '戊': 1, '庚': 1, '壬': 1 };
// 阳干顺行长生起支(子=0: 亥11 寅2 巳5 申8), 阴干逆行长生起支(午6 酉9 子0 卯3), 与 CHANGSHENG 四正宫值完全一致
const CS_STEM_START = { '甲': 11, '乙': 6, '丙': 2, '丁': 9, '戊': 2, '己': 9, '庚': 5, '辛': 0, '壬': 8, '癸': 3 };
// 宫定支表: 四正宫单支固定; 四维宫按 [阳支索引, 阴支索引] 存
const PALACE_ZHI_YIN_YANG = { 4: [4, 5], 2: [8, 7], 6: [10, 11], 8: [2, 1], 1: 0, 9: 6, 3: 3, 7: 9 };

function _palaceBranch(g, pals) {
  const conf = PALACE_ZHI_YIN_YANG[g];
  if (typeof conf === 'number') return conf;
  const diStr = String((pals && pals['gong' + g] && pals['gong' + g].di) || '').replace(/\s/g, '');
  const firstDi = Array.from(diStr)[0] || '';
  const isYang = firstDi ? !!CS_STEM_YANG[firstDi] : true; // 地盘干缺省(如特殊盘)默认阳支
  return isYang ? conf[0] : conf[1];
}

function _changshengOneAt(gan, zhiIdx) {
  const s = CS_STEM_START[gan];
  if (s === undefined || zhiIdx === undefined || zhiIdx < 0) return '';
  const isYang = !!CS_STEM_YANG[gan];
  const off = isYang ? ((zhiIdx - s + 12) % 12) : ((s - zhiIdx + 12) % 12);
  const csArr = QM.CS || [];
  return CS_ONE_CHAR[csArr[off]] || '';
}

function _solveCentersForFs(items, fs, leftB, rightB, hasBox) {
  const cxs = items.map(it => it.cx);
  if (!hasBox) {
    if (items.length === 1) return { centers: [cxs[0]], fs, maxErr: 0 };
    return { centers: [cxs[0], cxs[1]], fs, maxErr: 0 };
  }
  const SAFE_X = 2.2;
  const hws = items.map(it => (Array.from(it.note).length * fs) * 0.5);
  if (items.length === 1) {
    const lo = leftB + SAFE_X + hws[0], hi = rightB - SAFE_X - hws[0];
    const c = lo <= hi ? Math.min(Math.max(cxs[0], lo), hi) : (lo + hi) * 0.5;
    return { centers: [c], fs, maxErr: Math.abs(c - cxs[0]) };
  }
  const D = hws[0] + hws[1] + 0.8; // 两词墨迹框间留 0.8px 缝(含汉字自身字肩留白, 笔画净距约 2px)
  const L0 = leftB + SAFE_X + hws[0], U0 = rightB - SAFE_X - hws[0];
  const L1 = leftB + SAFE_X + hws[1], U1 = rightB - SAFE_X - hws[1];
  const y0 = Math.min(Math.max(cxs[0], L0), U0), y1 = Math.min(Math.max(cxs[1], L1), U1);
  let x0, x1;
  if (y1 - y0 >= D - 1e-6) {
    x0 = y0; x1 = y1; // 独立投影已满足间距 → 全局最优(各自尽量精确落在字中心)
  } else {
    const loX0 = Math.max(L0, L1 - D), hiX0 = Math.min(U0, U1 - D);
    const optX0 = (cxs[0] + cxs[1] - D) * 0.5; // 约束 x1-x0=D 下的无盒极小点
    x0 = loX0 <= hiX0 ? Math.min(Math.max(optX0, loX0), hiX0) : (loX0 + hiX0) * 0.5;
    x1 = x0 + D;
  }
  const maxErr = Math.max(Math.abs(x0 - cxs[0]), Math.abs(x1 - cxs[1]));
  return { centers: [x0, x1], fs, maxErr };
}

function _renderCsRuby(st, hostEl, ganStr, branch, restoreCssText) {
  const chars = Array.from(String(ganStr || '').replace(/\s/g, '')).slice(0, 2);
  if (!chars.length || !hostEl || typeof hostEl.getBoundingClientRect !== 'function') {
    st.innerHTML = '';
    st.style.cssText = restoreCssText;
    return;
  }
  const rects = _measureStemCharRects(hostEl, chars.length);
  const n = Math.min(chars.length, rects.length);
  const op = st.offsetParent || st.parentNode;
  const cr = op && typeof op.getBoundingClientRect === 'function' ? op.getBoundingClientRect() : { left: 0, top: 0 };
  const noteH = 10.5;

  const items = [];
  for (let k = 0; k < n; k++) {
    const note = _changshengOneAt(chars[k], branch);
    if (!note) continue;
    items.push({ note, cx: (rects[k].left + rects[k].width * 0.5) - cr.left }); // 统一相对 cr 的局部坐标, 与 leftB/rightB 同坐标系
  }
  if (!items.length) {
    st.innerHTML = '';
    st.style.cssText = restoreCssText;
    return;
  }

  // 四向边框安全净距 + 尽量贴近字正中央上方: 单字注音保持 8.5px; 多列拥挤时自适应选使中心偏差最小的字号档
  const cell = (st.closest && st.closest('td')) || st.parentNode || st;
  const tdR = cell && typeof cell.getBoundingClientRect === 'function' ? cell.getBoundingClientRect() : { width: 0, height: 0 };
  const hasBox = !!(tdR && tdR.width > 0);
  const SAFE_Y = 2;
  const noteFs = 8.5;
  let best = null;
  if (!hasBox) {
    best = _solveCentersForFs(items, noteFs, 0, 0, false);
  } else {
    const view = st.ownerDocument && st.ownerDocument.defaultView;
    const cs = view && typeof view.getComputedStyle === 'function' ? view.getComputedStyle(cell) : null;
    const blw = cs ? (parseFloat(cs.borderLeftWidth) || 0) : 0;
    const brw = cs ? (parseFloat(cs.borderRightWidth) || 0) : 0;
    const btw = cs ? (parseFloat(cs.borderTopWidth) || 0) : 0;
    const bbw = cs ? (parseFloat(cs.borderBottomWidth) || 0) : 0;
    const leftB = (tdR.left + blw) - cr.left;
    const rightB = (tdR.right - brw) - cr.left;
    const topB = (tdR.top + btw) - cr.top;
    const bottomB = (tdR.bottom - bbw) - cr.top;
    best = _solveCentersForFs(items, noteFs, leftB, rightB, true); // 注音统一单字 8.5px 居中, 仅在贴边框时做最小让位夹紧
    var anchorTopLocal = (rects[0].top - cr.top) - 9;
    const loT = topB + SAFE_Y, hiT = bottomB - SAFE_Y - noteH;
    if (loT <= hiT) anchorTopLocal = Math.min(Math.max(anchorTopLocal, loT), hiT);
    var topPx = anchorTopLocal;
  }
  if (!hasBox) topPx = (rects[0].top - cr.top) - 9;

  const anchorLeft = best.centers[0];
  let inner = '';
  for (let k = 0; k < items.length; k++) {
    const relLeft = best.centers[k] - anchorLeft;
    inner += '<span style="position:absolute;display:inline-block;left:' + relLeft.toFixed(2) + 'px;top:0;transform:translateX(-50%);white-space:nowrap">' + items[k].note + '</span>';
  }
  st.style.cssText = 'position:absolute;left:' + anchorLeft.toFixed(2) + 'px;top:' + topPx.toFixed(2) + 'px;' +
    'width:0;height:' + noteH + 'px;margin:0;padding:0;border:0;background:transparent;pointer-events:none;overflow:visible;' +
    'font-size:' + noteFs + 'px;line-height:' + noteH + 'px;color:var(--c-text-3);font-weight:normal;text-align:left;clear:none;z-index:2';
  st.innerHTML = inner;
}

function _renderAllCsRuby() {
  const pals = _palaces();
  if (!pals) return;
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    const st = document.getElementById('stateTian' + g);
    const sd = document.getElementById('stateDi' + g);
    const th = document.getElementById('tian' + g);
    const dh = document.getElementById('di' + g);
    const p = pals['gong' + g];
    const defT = 'position:absolute;top:25%;left:1px;font-size:10px;color:var(--c-text-3)';
    const defD = 'position:absolute;bottom:26%;left:1px;font-size:10px;color:var(--c-text-3)';
    const branch = _palaceBranch(g, pals);
    if (p && st) _renderCsRuby(st, th, p.tian || '', branch, defT);
    else if (st) { st.innerHTML = ''; st.style.cssText = defT; }
    if (p && sd) _renderCsRuby(sd, dh, p.di || '', branch, defD);
    else if (sd) { sd.innerHTML = ''; sd.style.cssText = defD; }
  }
}

/* 外盘引干(暗干 anGan / .yinGan)的长生状态注音:
   引干本是各宫飞布的天干, 自有四害(盘内 anGanColor 已排)与长生 —— 按它所在宫 g 的定支(_palaceBranch)查每个引干天干
   的长生并取标准一字简写, 用独立页面级浮层 #ygCsLayer 悬在引干字正上方(像拼音, 不动 yinGan 的 DOM 内部结构与四害 span)。 */
const YIN_CS_GONGS = [1, 2, 3, 4, 6, 7, 8, 9];
let _yg1PadSaved = null; // 底部引干为腾注音空间临时加大的 paddingTop 原值(关闭时还原)

function _clearYgCsRuby() {
  const layer = document.getElementById('ygCsLayer');
  if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
  if (_yg1PadSaved !== null) {
    const y1 = document.getElementById('yinGan1');
    if (y1) y1.style.paddingTop = _yg1PadSaved;
    _yg1PadSaved = null;
  }
}

function _renderYgCsRuby() {
  if (!_stateShowing || typeof document === 'undefined' || !document.body) { _clearYgCsRuby(); return; }
  const pals = _palaces();
  if (!pals) { _clearYgCsRuby(); return; }
  const sx = window.pageXOffset || (document.documentElement && document.documentElement.scrollLeft) || 0;
  const sy = window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0;

  // 底部引干 yinGan1 头顶紧贴宫格底框线: 开启长生时先恢复原 padding 再按需临时下移, 让注音干净落在字正上方且不压宫框线
  const y1 = document.getElementById('yinGan1');
  if (y1) {
    if (_yg1PadSaved === null) _yg1PadSaved = y1.style.paddingTop || '';
    y1.style.paddingTop = _yg1PadSaved;
    const r1 = _measureStemCharRects(y1, 1)[0];
    const panEl = document.getElementById('pan');
    const panB = panEl ? panEl.getBoundingClientRect().bottom : 0;
    if (panB > 0) {
      const noteTop = r1.top - 9; // 注音行盒顶(与宫内同一偏移)
      const minTop = panB + 3;    // 注音行盒顶距宫格底框线至少 3px 净距
      if (noteTop < minTop) {
        const curPad = parseFloat(y1.style.paddingTop) || 0;
        y1.style.paddingTop = (curPad + Math.ceil(minTop - noteTop) + 1) + 'px';
      }
    }
  }

  let layer = document.getElementById('ygCsLayer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'ygCsLayer';
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:25;overflow:visible';
    document.body.appendChild(layer);
  }
  let html = '';
  for (const g of YIN_CS_GONGS) {
    const el = document.getElementById('yinGan' + g);
    if (!el) continue;
    // 以屏幕上引干实际显示的天干为准(支持双字暗干/寄干, 滤掉非天干字符)
    const chars = Array.from(String(el.textContent || '')).filter(ch => CS_STEM_START[ch] !== undefined).slice(0, 2);
    if (!chars.length) continue;
    const branch = _palaceBranch(g, pals);
    const rects = _measureStemCharRects(el, chars.length);
    const n = Math.min(chars.length, rects.length);
    const cxs = [], tops = [];
    for (let k = 0; k < n; k++) {
      const note = _changshengOneAt(chars[k], branch);
      if (!note) continue;
      cxs.push(rects[k].left + rects[k].width * 0.5 + sx);
      tops.push(rects[k].top + sy);
    }
    if (!cxs.length) continue;
    const anchorX = cxs[0], anchorY = tops[0] - 9;
    let spans = '';
    for (let k = 0; k < cxs.length; k++) {
      const note = _changshengOneAt(chars[k], branch);
      spans += '<span style="position:absolute;display:inline-block;left:' + (cxs[k] - anchorX).toFixed(2) + 'px;top:0;transform:translateX(-50%);white-space:nowrap">' + note + '</span>';
    }
    html += '<div id="stateYg' + g + '" style="position:absolute;left:' + anchorX.toFixed(2) + 'px;top:' + anchorY.toFixed(2) + 'px;' +
      'width:0;height:10.5px;margin:0;padding:0;overflow:visible;pointer-events:none;font-size:8.5px;line-height:10.5px;color:var(--c-text-3);text-align:left;z-index:1">' + spans + '</div>';
  }
  layer.innerHTML = html;
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => { if (_stateShowing) { _renderAllCsRuby(); _renderYgCsRuby(); } }, { passive: true });
}

export function showState() {
  lightTap();
  if (!_palaces()) return;
  _stateShowing = !_stateShowing;
  syncToggleBtns();
  if (!_stateShowing) {
    const defT = 'position:absolute;top:25%;left:1px;font-size:10px;color:var(--c-text-3)';
    const defD = 'position:absolute;bottom:26%;left:1px;font-size:10px;color:var(--c-text-3)';
    for (let g = 1; g <= 9; g++) {
      if (g === 5) continue;
      const st = document.getElementById('stateTian' + g);
      const sd = document.getElementById('stateDi' + g);
      if (st) { st.innerHTML = ''; st.style.cssText = defT; }
      if (sd) { sd.innerHTML = ''; sd.style.cssText = defD; }
    }
    _clearYgCsRuby();
    return;
  }
  _renderAllCsRuby();
  _renderYgCsRuby();
  // 开启瞬间各宫与引干注音纯 opacity 柔和淡入(playTextFadeIn 自带 prefers-reduced-motion 守卫, 不碰 transform)
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    const st = document.getElementById('stateTian' + g);
    const sd = document.getElementById('stateDi' + g);
    if (st && st.innerHTML) playTextFadeIn(st, 180);
    if (sd && sd.innerHTML) playTextFadeIn(sd, 180);
  }
  for (const g of YIN_CS_GONGS) {
    const yg = document.getElementById('stateYg' + g);
    if (yg && yg.innerHTML) playTextFadeIn(yg, 180);
  }
  // 中文字体晚就绪导致字宽微变时幂等重定位一次(不开关状态不闪动)
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (_stateShowing) { _renderAllCsRuby(); _renderYgCsRuby(); } }).catch(() => {});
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
