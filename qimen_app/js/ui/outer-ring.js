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

function _renderCsRuby(st, hostEl, ganStr, g, restoreCssText) {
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
  const noteFs = 8.5, noteH = 10.5;
  const idx = CS_IDX[g];

  // 收集非空注音列(保持与原天干字下标一一对应)
  const items = [];
  for (let k = 0; k < n; k++) {
    const row = CHANGSHENG[chars[k]];
    const note = (row && idx !== undefined && row[idx]) ? row[idx] : '';
    if (!note) continue;
    const hw = (Array.from(note).length * noteFs) * 0.5; // 汉字全角字宽≈字号
    items.push({ note, cx: rects[k].left + rects[k].width * 0.5, hw });
  }
  if (!items.length) {
    st.innerHTML = '';
    st.style.cssText = restoreCssText;
    return;
  }

  // 四向边框安全净距约束(苛刻要求: 长生文字绝不碰宫格边框线):
  // 注音每个字的墨迹框严格收在所属宫格内框线之内, 水平离左/右边线 >= 3.5px, 垂直行盒离上/下边线 >= 2px;
  // 多列时保持列间距恒为 D(两词不重叠), 整体在合法区间 [loX0, hiX0] 内取最贴近各干字中心的解。
  const cell = (st.closest && st.closest('td')) || st.parentNode || st;
  const tdR = cell && typeof cell.getBoundingClientRect === 'function' ? cell.getBoundingClientRect() : { width: 0, height: 0 };
  const SAFE_X = 3.5, SAFE_Y = 2;
  let centersLocal = [];
  let anchorTop = (rects[0].top - cr.top) - 9;
  if (tdR && tdR.width > 0) {
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(cell) : null;
    const blw = cs ? (parseFloat(cs.borderLeftWidth) || 0) : 0;
    const brw = cs ? (parseFloat(cs.borderRightWidth) || 0) : 0;
    const btw = cs ? (parseFloat(cs.borderTopWidth) || 0) : 0;
    const bbw = cs ? (parseFloat(cs.borderBottomWidth) || 0) : 0;
    const leftB = (tdR.left + blw) - cr.left;
    const rightB = (tdR.right - brw) - cr.left;
    const topB = (tdR.top + btw) - cr.top;
    const bottomB = (tdR.bottom - bbw) - cr.top;
    if (items.length === 1) {
      const lo = leftB + SAFE_X + items[0].hw, hi = rightB - SAFE_X - items[0].hw;
      const cx = lo <= hi ? Math.min(Math.max(items[0].cx - cr.left, lo), hi) : (lo + hi) * 0.5;
      centersLocal = [cx];
    } else {
      const it0 = items[0], it1 = items[1];
      const D = Math.max(it0.hw + it1.hw + 1, 17.5); // 两词框至少留 1px 间隙(加字肩留白笔画净距约 2px)
      const c0L = it0.cx - cr.left, c1L = it1.cx - cr.left;
      const x0Ideal = (c1L - c0L) < D ? ((c0L + c1L) * 0.5 - D * 0.5) : c0L;
      // x1 = x0 + D 恒成立, 四不等式: x0>=leftB+SAFE_X+hw0, x0>=leftB+SAFE_X+hw1-D, x0<=rightB-SAFE_X-hw0, x0<=rightB-SAFE_X-hw1-D
      const loX0 = Math.max(leftB + SAFE_X + it0.hw, leftB + SAFE_X + it1.hw - D);
      const hiX0 = Math.min(rightB - SAFE_X - it0.hw, rightB - SAFE_X - it1.hw - D);
      const x0 = loX0 <= hiX0 ? Math.min(Math.max(x0Ideal, loX0), hiX0) : (loX0 + hiX0) * 0.5;
      centersLocal = [x0, x0 + D];
    }
    const loT = topB + SAFE_Y, hiT = bottomB - SAFE_Y - noteH;
    if (loT <= hiT) anchorTop = Math.min(Math.max(anchorTop, loT), hiT);
  } else {
    // jsdom 等无尺寸环境按理想字中心排布
    centersLocal = items.length === 1 ? [(items[0].cx - cr.left)] : [(items[0].cx - cr.left) - 2, (items[1].cx - cr.left) + 2];
  }

  const anchorLeft = (tdR && tdR.width > 0) ? centersLocal[0] : (items[0].cx - cr.left);
  let inner = '';
  for (let k = 0; k < items.length; k++) {
    const relLeft = centersLocal[k] - anchorLeft;
    inner += '<span style="position:absolute;left:' + relLeft.toFixed(1) + 'px;top:0;transform:translateX(-50%);white-space:nowrap">' + items[k].note + '</span>';
  }
  st.style.cssText = 'position:absolute;left:' + anchorLeft.toFixed(1) + 'px;top:' + anchorTop.toFixed(1) + 'px;' +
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
    if (p && st) _renderCsRuby(st, th, p.tian || '', g, defT);
    else if (st) { st.innerHTML = ''; st.style.cssText = defT; }
    if (p && sd) _renderCsRuby(sd, dh, p.di || '', g, defD);
    else if (sd) { sd.innerHTML = ''; sd.style.cssText = defD; }
  }
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', () => { if (_stateShowing) _renderAllCsRuby(); }, { passive: true });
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
    return;
  }
  _renderAllCsRuby();
  // 开启瞬间各宫注音纯 opacity 柔和淡入(playTextFadeIn 自带 prefers-reduced-motion 守卫, 不碰 transform)
  for (let g = 1; g <= 9; g++) {
    if (g === 5) continue;
    const st = document.getElementById('stateTian' + g);
    const sd = document.getElementById('stateDi' + g);
    if (st && st.innerHTML) playTextFadeIn(st, 180);
    if (sd && sd.innerHTML) playTextFadeIn(sd, 180);
  }
  // 中文字体晚就绪导致字宽微变时幂等重定位一次(不开关状态不闪动)
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (_stateShowing) _renderAllCsRuby(); }).catch(() => {});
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
