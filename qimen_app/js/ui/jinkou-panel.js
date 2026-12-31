/**
 * 金口诀排盘面板与地/人八神开关 —— UI 层 ESM 模块(第二阶段第 20 轮)
 * 由 yinpan_app.js 迁出的金口诀面板(_jk* 状态机、中宫/十二宫/输入区/起法区渲染、事件委托、
 * 起法与高级区渲染、原地关闭)与地八神/人八神显隐状态与绘制。
 * 状态私有于控制器闭包: _jkShow 通过 isOpen() 暴露给主文件按钮高亮同步;
 * 时间入参(getTime)、主盘按钮态同步(syncToggleBtns)、玄女长按抑制(consumeXnLongPress)由 deps 注入。
 * 排课与八神计算直接 import 自 core/ 纯函数模块。
 */
import { QM } from '../core/constants.js';
import { wxSpan } from './grid-view.js';
import { logErr } from './error-log.js';
import { playSoftFadeIn, playTextFadeIn, prefersReducedMotion } from './motion.js';
import { scheduleGentleScroll, scrollBehavior } from './gentle-scroll.js';
import { lightTap } from './haptics.js';
import {
  JK_WX_NAME, JK_ZHI_WX, jinkoujueChart, jinkoujueDun, jinkoujueYinKe,
  jinkoujueLiuQin, jinkoujueXianQiRenYuan, jinkoujueXianQiGuiShen,
} from '../core/jinkou-engine.js';
import { buildDiBaShenMap, buildRenBaShenMap } from '../core/aux-deities.js';

export function createJinKouPanel(deps) {
  const { getTime, syncToggleBtns, consumeXnLongPress } = deps;

let _diShenShow = false;
let _diShenMap = null;
let _renShenShow = false;
let _renShenMap = null;

function paintDiBaShen(show) {
  for (let g = 1; g <= 9; g++) {
    const el = document.getElementById('dshen' + g);
    if (el) { el.textContent = (show && _diShenMap && _diShenMap[g]) ? _diShenMap[g] : ''; if (el.textContent) playTextFadeIn(el, 170); }
  }
}

let _jkShow = false, _jkDifen = -1, _jkDayNight = 0, _jkJiang = 1;   // 默认交节(月建六合)
let _jkGuiren = 1;   // 贵人求法: 1=甲戊庚牛羊(传统) 2=甲羊戊庚牛
let _jkNum = 0;      // 先起法用的报数(0=未输入)
let _jkJiangZhi = -1;   // 自定义月将: -1=按换将方式自动, >=0=手工指定地支
let _jkDfType = 1;   // 地分显示: 1=地支文字 2=报数数字
function _jkDifenType() { return _jkDfType; }
function _jkOpts() {
  return Object.assign({}, getTime(), {
           difen: _jkDifen >= 0 ? _jkDifen : null, dayNight: _jkDayNight, jiang: _jkJiang, jiangZhi: _jkJiangZhi,
           guiren: _jkGuiren, difenType: _jkDifenType && _jkDifenType() });
}
function _jkSet(opt) {
  if (opt.difen !== undefined) _jkDifen = opt.difen;
  if (opt.dayNight !== undefined) _jkDayNight = opt.dayNight;
  if (opt.jiang !== undefined) _jkJiang = opt.jiang;
  if (opt.guiren !== undefined) _jkGuiren = opt.guiren;
  if (opt.jiangZhi !== undefined) _jkJiangZhi = opt.jiangZhi;
  if (opt.difenType !== undefined) {
    _jkDfType = opt.difenType;
    // 报数: 只是把下拉切换成 1~12 的数字表示, 选的仍是同一地支, 无需额外换算
  }
  toggleJinKouJue(true);
}

/* 中宫：只列四位本体（五动三动与神煞在下方信息区）
   用表格对齐 —— flex 固定列宽在字段空缺时会错位 */
function _jkCenter(chart) {
  const c = chart.cur;
  const WXO = QM.WX_OF || {};
  const wxCls = ch => WXO[ch] ? 'wx-' + WXO[ch] : '';
  const shenSpan = (name, zhiIdx) => {
    const k = WXO[name.charAt(0)] || WXO[QM.ZHI[zhiIdx]];
    return k ? '<span class="wx-' + k + '">' + name + '</span>' : name;
  };
  const useMark = n => chart.yongwei === n
    ? '<b style="color:var(--wx-huo)">用</b>' : '';
  const wsc = { '旺':'var(--wx-huo)', '相':'var(--wx-mu)', '休':'var(--c-text-3)', '囚':'var(--c-text-3)', '死':'var(--c-text-4)' };
  const kong2 = (chart.kong4 && chart.kong4[2]) || '';
  const kongMark = z => (z && kong2.indexOf(z) >= 0)
    ? '<b class="wx-' + (WXO[z] || 'tu') + '">空</b>' : '';
  const sishStr = (chart.shensha && chart.shensha.sish) || '';
  const sishMarks = gz => {
    if (!sishStr || !gz) return [];
    let g = '', z = '';
    for (let i = 0; i < gz.length; i++) {
      const ch = gz.charAt(i);
      if (sishStr.indexOf(ch) < 0 || !WXO[ch]) continue;
      if (QM.GAN.indexOf(ch) >= 0) g = WXO[ch];
      else if (QM.ZHI.indexOf(ch) >= 0) z = WXO[ch];
    }
    const out = [];
    if (g) out.push('<b class="wx-' + g + '">四空·干</b>');
    if (z) out.push('<b class="wx-' + z + '">四空·支</b>');
    return out;
  };
  // 弹性行: 标签 / 干支 / 旺衰 / 标记组(可自动换行), 窄屏不溢出
  const row = (k, a, ws, marks) => {
    const ms = marks.filter(Boolean);
    // 各列固定宽度 —— 点击 12 宫切换内容时, 四位/干支/旺衰的横向位置不跟着漂移。
    // 标记区 nowrap + 略小字号: 避免"四空·干"换行撑高行距, 各行间距才均匀。
    // 干支右对齐(末字对齐)。列宽须略大于两字、且与旺衰之间留足间隙,
    // 否则双字干支会与旺衰贴在一起(看起来像"丁酉旺"连成一串)
    // 列宽用百分比(不用 em/px) —— em 在部分 Android WebView 的 flex-basis 上算错,
    // 会导致中宫挤成一团; 百分比在所有环境一致, 且天然随格子宽度缩放
    return '<div style="display:flex;align-items:baseline;gap:3%;box-sizing:border-box;padding:0.15em 0">' +
      '<span style="flex:0 0 24%;font-weight:bold;text-align:right">' + k + '</span>' +
      '<span style="flex:0 0 22%;text-align:right">' + a + '</span>' +
      '<span style="flex:0 0 12%;color:' + (wsc[ws] || 'var(--c-text-3)') + '">' + ws + '</span>' +
      // 标记(空/用/四空…)强制单行 —— 不允许换行, 标记之间只留很窄的间隔
      (ms.length ? '<span style="flex:0 0 auto;display:inline-flex;gap:0 0.12em;' +
        'white-space:nowrap;overflow:hidden">' + ms.join('') + '</span>' : '') +
      '</div>';
  };
  // 外层 flex 负责把整个中宫块在 2x2 格内居中; 内层列容器让各行左边缘对齐(行内左起)
  // 外层纵向居中; 内层占满整格宽度, 行内各列用固定宽度定位 —— 位置稳定不漂移
  // 上下居中, 不留下方空白
  return '<div style="height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden">' +
    '<div style="width:100%;display:flex;flex-direction:column;gap:0;padding:2px;' +
    'font-size:var(--jk-fs,13px);line-height:1.35;box-sizing:border-box">' +
    row('<span class="' + wxCls(c.renYuan) + '">人元</span>',
        '<span class="' + wxCls(c.renYuan) + '">' + c.renYuan + '</span>', c.renWs,
        [kongMark(c.renYuan)].concat(sishMarks(c.renYuan))) +
    row(shenSpan(c.guiShen, QM.ZHI.indexOf(c.guiGanZhi[1])), wxSpan(c.guiGanZhi), c.guiWs,
        [useMark(2), kongMark(c.guiGanZhi[1])].concat(sishMarks(c.guiGanZhi))) +
    row(shenSpan(c.jiangShen, c.jiangZhiIdx), wxSpan(c.jiangGanZhi), c.jiangWs,
        [useMark(3), kongMark(c.jiangGanZhi[1])].concat(sishMarks(c.jiangGanZhi))) +
    row('<span class="' + wxCls(c.difenZhi) + '">地分</span>',
        '<span class="' + wxCls(c.difenZhi) + '">' + c.difenZhi + '</span>', c.difenWs,
        [kongMark(c.difenZhi)].concat(sishMarks(c.difenZhi))) +
    // 横杠分隔, 下方接五动三动
    '<div style="border-top:1px solid var(--c-border);margin:2px 0"></div>' +
    row('<span style="font-weight:bold;color:var(--c-text)">五动</span>',
        '<span style="white-space:nowrap">' + ((chart.wudong && chart.wudong.length) ? chart.wudong.join(' ') : '—') + '</span>', '', []) +
    row('<span style="font-weight:bold;color:var(--c-text)">三动</span>',
        '<span style="white-space:nowrap">' + ((chart.sandong && chart.sandong.length) ? chart.sandong.join(' ') : '—') + '</span>', '', []) +
    '</div></div>';
}

/* 点周围十二宫 → 更新中宫（局部刷新，不重排整盘、不丢滚动位置） */
function _jkPick(idx) {
  try {
    _jkDifen = idx;
    const chart = jinkoujueChart(_jkOpts());
    if (!chart) return;
    const ctr = document.getElementById('jkCenter');
    if (ctr) { ctr.innerHTML = _jkCenter(chart); playSoftFadeIn(ctr, 4, 175); }
    const info = document.getElementById('jkInfo');
    // 起法区也在 #jkInfo 内, 必须一并重绘 —— 否则点十二宫后起法区会被冲掉
    if (info) { info.innerHTML = _jkInfoHtml(chart) + _jkAdvHtml(_jkOpts(), chart) + _jkAdvNumSection(_jkOpts()); playSoftFadeIn(info, 5, 195); }
    // 先清掉全部高亮, 再标记当前宫 —— 用 class 而非 inline style,
    // 避免切换后宫位残留底色与内容叠在一起
    document.querySelectorAll('#jinkoujueDIV [data-jk]').forEach(el => el.classList.remove('jk-sel'));
    const selEl = document.querySelector('#jinkoujueDIV [data-jk="' + idx + '"]');
    if (selEl) { selEl.classList.add('jk-sel'); playJkCellSelectGlow(selEl); }
    lightTap();
    const sel = document.getElementById('jkDifen');
    if (sel) sel.value = String(idx);
  } catch (e) { logErr('jkPick', e && e.message); }
}

/* 选中宫格青玉内环点亮微光(纯 WAAPI 一次性动画, 结束自动回落到 CSS 静态选中环, 不写内联样式) */
function playJkCellSelectGlow(cell) {
  if (!cell || typeof cell.animate !== 'function' || prefersReducedMotion()) return;
  try {
    cell.animate([
      { boxShadow: 'inset 0 0 0 2px rgba(13, 194, 179, 0.95), inset 0 0 24px rgba(13, 194, 179, 0.34)' },
      { boxShadow: 'inset 0 0 0 1.5px rgba(13, 168, 155, 0.72), inset 0 0 16px rgba(13, 194, 179, 0.14)' }
    ], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  } catch { /* 动效不可用不影响选宫 */ }
}

let _jkImeListenerBound = false;
let _jkPadSaved = null; // 键盘弹出期间临时给 <html> 加底部 padding 前的原值(用于恢复, 非样式缓存)
function _jkGetImeH() {
  try { return Math.max(0, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ime-height')) || 0); } catch { return 0; }
}
function _jkRestoreImeSpace() {
  if (_jkPadSaved === null) return;
  const html = document.documentElement;
  if (html) html.style.paddingBottom = _jkPadSaved;
  _jkPadSaved = null;
}
// 计算有效可视下沿并仅在输入框+结果区被遮挡(屏幕底缘或软键盘顶缘)时上滚到可视区上方:
// 全面屏 Insets 透传时 innerHeight/visualViewport 不缩小, 故用原生注入的 --ime-height 得到真实键盘顶缘;
// 同时若输入框已贴近文档末尾(scrollY 到底滚不动), 临时给 <html> 补等于键盘高的 padding-bottom 撑开滚动余量, 键盘收起/失焦即还原。
function _jkAlignNumAboveKeyboard() {
  const box = document.getElementById('jkAdvNum');
  if (!box || typeof box.getBoundingClientRect !== 'function') return;
  const vv = window.visualViewport;
  const viewH = (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 0;
  if (viewH <= 0) return;
  const imeH = _jkGetImeH();
  const html = document.documentElement;
  if (imeH > 0 && html) {
    if (_jkPadSaved === null) _jkPadSaved = html.style.paddingBottom || '';
    const wantPad = Math.round(imeH + 24) + 'px';
    if (html.style.paddingBottom !== wantPad) html.style.paddingBottom = wantPad;
  } else if (imeH === 0) {
    _jkRestoreImeSpace();
  }
  const visibleBottom = Math.max(120, viewH - imeH);
  const r = box.getBoundingClientRect();
  if (r.height > 0 && r.bottom > visibleBottom - 12) {
    const targetTop = Math.max(56, Math.round((imeH > 0 ? visibleBottom : viewH) * 0.36));
    const deltaY = r.top - targetTop;
    if (Math.abs(deltaY) > 2) window.scrollBy({ top: deltaY, left: 0, behavior: scrollBehavior() });
  }
}

/* 金口诀面板统一事件委托(绑定在常驻容器 #jinkoujueDIV 上一次, 替代原内联 onclick/onchange/oninput) */
function _bindJinKouDelegate(div) {
  if (!div || div._jkDelegated) return;
  div._jkDelegated = true;
  div.addEventListener('click', (e) => {
    const c = e.target && e.target.closest ? e.target.closest('[data-jk],[data-jkadv]') : null;
    if (c && div.contains(c)) {
      const raw = c.hasAttribute('data-jk') ? c.getAttribute('data-jk') : c.getAttribute('data-jkadv');
      const idx = parseInt(raw, 10);
      if (!isNaN(idx)) _jkPick(idx);
    }
  });
  div.addEventListener('change', (e) => {
    const el = e.target;
    if (!el) return;
    if (el.id === 'jkDifen') _jkSet({ difen: parseInt(el.value, 10) });
    else if (el.id === 'jkJiangZhi') _jkSet({ jiangZhi: parseInt(el.value, 10) });
    else if (el.hasAttribute('data-jk-set')) {
      const parts = String(el.getAttribute('data-jk-set')).split(':');
      const val = parseInt(parts[1], 10);
      if (parts[0] && !isNaN(val)) _jkSet({ [parts[0]]: val });
    }
  });
  div.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'jkNumInp') _jkSetNum(e.target.value);
  });
  // 手机报数体验(Android 模拟器实测痛点): 点击报数框弹出数字软键盘后, WebView 未自动把底部输入框与起法结果滚出键盘上方,
  // 客户必须收起键盘才能看到输入的数和起课结果。聚焦后延迟 320ms 等软键盘动画与可视区收缩稳定, 仅在下沿被遮挡时上滚。
  div.addEventListener('focusin', (e) => {
    if (!e.target || e.target.id !== 'jkNumInp') return;
    scheduleGentleScroll(_jkAlignNumAboveKeyboard, 320, 'jk-num-focus');
  });
  div.addEventListener('focusout', (e) => {
    if (e.target && e.target.id === 'jkNumInp') setTimeout(_jkRestoreImeSpace, 180);
  });
  if (!_jkImeListenerBound) {
    _jkImeListenerBound = true;
    window.addEventListener('qm-ime-change', () => {
      const act = document.activeElement;
      if (act && act.id === 'jkNumInp') {
        scheduleGentleScroll(_jkAlignNumAboveKeyboard, 60, 'jk-ime-align');
      } else if (_jkGetImeH() === 0) {
        setTimeout(_jkRestoreImeSpace, 200);
      }
    }, { passive: true });
  }
}

/* 下方信息区：四大空亡 / 人煞 贵煞 将煞 地煞 / 五动 三动 */
function _jkInfoHtml(chart) {
  const ss = chart.shensha || {};
  // 标签只两字(人煞/贵煞/将煞/地煞), 列宽收到 36px 即可 —— 原先 66px 让值与标签隔得太远
  const line = (label, val) => '<div style="display:flex;gap:6px;padding:2px 0;font-size:13px;line-height:1.75">' +
    '<span style="flex:0 0 36px;color:var(--c-theme);font-weight:bold">' + label + '</span>' +
    '<span style="flex:1;text-align:left;word-break:break-all">' + (val || '—') + '</span></div>';
  // 四大空亡已在信息栏显示, 此处不再重复
  return line('人煞', ss.shensh4 && ss.shensh4[1]) +
    line('贵煞', ss.shensh4 && ss.shensh4[2]) +
    line('将煞', ss.shensh4 && ss.shensh4[3]) +
    line('地煞', ss.shensh4 && ss.shensh4[4]);
}

const _JK_WX_CLASS = { 水:'wx-shui', 木:'wx-mu', 火:'wx-huo', 土:'wx-tu', 金:'wx-jin' };
const _JK_WS_COLOR = { '旺':'var(--wx-huo)', '相':'var(--wx-mu)', '休':'var(--c-text-3)', '囚':'var(--c-text-3)', '死':'var(--c-text-4)' };
const _JK_SEL_STYLE = 'margin-left:6px;border:1px solid var(--c-border);border-radius:6px;padding:2px 4px;font-size:inherit;color:var(--c-text);' +
  'background:var(--c-bg);outline:none;text-align:center;text-align-last:center;-webkit-appearance:none;appearance:none;cursor:pointer;min-width:44px';

// 单宫: 只列 干支 / 旺衰 / 用 —— 不显神名; 四行干支同列、旺衰同列, 与中宫排法一致
function _jkCellHtml(h, curIdx) {
  const col = n => _JK_WX_CLASS[JK_WX_NAME[n]] || '';
  const u = n => h.yongwei === n ? '<span style="color:var(--wx-huo);font-weight:bold">用</span>' : '';
  // 干支右对齐(单字与双字末字对齐); 行高按字号自适应; 52%+20% 后留约 28% 给「用」标记
  const line = (a, ws, mk) => '<div style="display:flex;align-items:baseline;white-space:nowrap;height:1.42em;gap:3px">' +
    '<span style="flex:0 0 52%;overflow:hidden;text-align:right">' + a + '</span>' +
    '<span style="flex:0 0 20%;color:' + (_JK_WS_COLOR[ws] || 'var(--c-text-3)') + '">' + ws + '</span>' +
    '<span style="flex:0 0 auto">' + (mk || '') + '</span></div>';
  const isCur = h.difenIdx === curIdx;
  return '<div data-jk="' + h.difenIdx + '"' +
    ' class="jk-cell' + (isCur ? ' jk-sel' : '') + '"' +
    ' style="cursor:pointer;box-sizing:border-box;padding:3px 2px 2px;font-size:var(--jk-cf,11px);line-height:1.25;overflow:hidden;' +
    'border-right:1px solid var(--c-border);border-bottom:1px solid var(--c-border)">' +
    line('<span class="' + col(h.renWx) + '">' + h.renYuan + '</span>', h.renWs, '') +
    line(wxSpan(h.guiGanZhi), h.guiWs, u(2)) +
    line(wxSpan(h.jiangGanZhi), h.jiangWs, u(3)) +
    line('<span class="' + col(JK_ZHI_WX[h.difenIdx]) + '">' + h.difenZhi + '</span>', h.difenWs, '') +
    '</div>';
}

// 十二宫按地支方位：上南下北·左东右西; -1 为中宫(跨 2x2), -2 为占位不生成元素
function _jkGridCellsHtml(chart) {
  const order = [5,6,7,8, 4,-1,9, 3,-2,10, 2,1,0,11];
  const curIdx = chart.cur.difenIdx;
  const byIdx = {}; chart.houses.forEach(h => { byIdx[h.difenIdx] = h; });
  let cells = '';
  for (const k of order) {
    if (k === -1) {
      cells += '<div id="jkCenter" style="grid-row:2/4;grid-column:2/4;overflow:hidden;' +
        'border-right:1px solid var(--c-border);border-bottom:1px solid var(--c-border)">' + _jkCenter(chart) + '</div>';
    } else if (k >= 0) {
      cells += _jkCellHtml(byIdx[k], curIdx);
    }
  }
  return '<div style="display:grid;gap:0;' +
    'grid-template-columns:0.82fr 1.18fr 1.18fr 0.82fr;' +
    'grid-template-rows:repeat(4,minmax(calc(var(--jk-cf,11px) * 6.4),auto));' +
    'border-top:1px solid var(--c-border);border-left:1px solid var(--c-border)">' + cells + '</div>';
}

function _jkTdLabel(t, span, rowspan) {
  return '<td' + (span ? ' colspan="' + span + '"' : '') + (rowspan ? ' rowspan="' + rowspan + '"' : '') +
    ' style="border:1px solid var(--c-border);padding:4px 6px;color:var(--c-gold);text-align:center;white-space:nowrap;width:46px">' + t + '</td>';
}
function _jkTdVal(t, span, align) {
  return '<td' + (span ? ' colspan="' + span + '"' : '') + ' style="border:1px solid var(--c-border);padding:4px 6px;' +
    'text-align:' + (align || 'center') + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + t + '</td>';
}

function _jkInfoTableHtml(chart) {
  const tdL = _jkTdLabel, tdV = _jkTdVal, sp = wxSpan;
  return '<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:14px;margin:2px 0">' +
    '<tr>' + tdL('日期') + tdV(chart.dateFull || '', 4) + '</tr>' +
    '<tr>' + tdL('节气') + tdV(chart.termStr || '', 4) + '</tr>' +
    '<tr>' + tdL('四柱', 0, 2) + tdV('年柱') + tdV('月柱') + tdV('日柱') + tdV('时柱') + '</tr>' +
    '<tr>' + (chart.siZhu || []).map(g => tdV(sp(g[0]) + sp(g[1]))).join('') + '</tr>' +
    '<tr>' + tdL('空亡') + (chart.kong4 || []).map(k => tdV(sp(k))).join('') + '</tr>' +
    '<tr>' + tdL('日空') + tdV(sp(chart.kong4 ? chart.kong4[2] : '')) +
            tdL('四大空亡') + tdV((chart.shensha && chart.shensha.sish ? sp(chart.shensha.sish) : '无') + (chart.shensha && chart.shensha.sish ? '　四空' : ''), 2) + '</tr>' +
    '</table>';
}

function _jkInputAreaHtml(chart, curIdx) {
  const optStyle = 'margin:0 0 0 2px;width:12px;height:12px;flex:none;accent-color:var(--c-theme);vertical-align:middle';
  const labStyle = 'display:inline-flex;align-items:center;gap:1px;font-size:inherit;color:var(--c-text);cursor:pointer;white-space:nowrap';
  const radio = (on, txt, patch, name) =>
    '<label style="' + labStyle + '"><input type="radio" name="' + (name || 'jkr') + '"' + (on ? ' checked' : '') +
    ' data-jk-set="' + patch + '" style="' + optStyle + '">' + txt + '</label>';
  const checkbox = (on, txt, patch) =>
    '<label style="' + labStyle + '"><input type="checkbox"' + (on ? ' checked' : '') +
    ' data-jk-set="' + patch + '" style="' + optStyle + '">' + txt + '</label>';
  const dfSel = '<select id="jkDifen" style="' + _JK_SEL_STYLE + '">' +
    QM.ZHI.map(function(z,i){ return '<option value="' + i + '"' + (i === curIdx ? ' selected' : '') + '>' +
      (_jkDfType === 2 ? (i + 1) : z) + '</option>'; }).join('') + '</select>';
  const jzSel = '<select id="jkJiangZhi" style="' + _JK_SEL_STYLE + '">' +
    QM.ZHI.map(function(z,i){ const cur = (_jkJiangZhi >= 0) ? _jkJiangZhi : chart.yueJiangIdx;
      return '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select>';
  // 贵人求法两套口诀只在【甲日】有别(甲日昼贵丑/未互换), 其余日干完全相同 —— 明示提示
  const isJiaDay = (chart.siZhu[2] || '').charAt(0) === '甲';
  const grHint = isJiaDay ? '甲日·两法互换' : '本日' + (chart.siZhu[2] || '').charAt(0) + '·两法同';
  const inLab = t => '<span style="color:var(--c-gold);white-space:nowrap;margin-right:4px">' + t + '</span>';
  const grp = (label, body) => '<span style="display:inline-flex;align-items:center;gap:4px;' +
    'white-space:nowrap">' + (label ? inLab(label) : '') + body + '</span>';
  return '<div style="display:flex;flex-wrap:wrap;align-items:center;' +
    'gap:8px 18px;padding:9px 10px;margin:8px 0 2px;' +
    'border:1px solid var(--c-border);border-radius:6px;' +
    'font-size:var(--jk-if,12px)">' +
      grp('地分', dfSel + checkbox(_jkDfType === 2, '报数', 'difenType:' + (_jkDfType === 2 ? 1 : 2))) +
      grp('月将', jzSel) +
      grp('换将', radio(_jkJiang === 1, '交节', 'jiang:1', 'jkj') + radio(_jkJiang === 0, '中气', 'jiang:0', 'jkj')) +
      grp('贵神', radio(_jkDayNight === 0, '卯酉区分', 'dayNight:0', 'jkdn') +
                 radio(_jkDayNight === 1, '白天', 'dayNight:1', 'jkdn') +
                 radio(_jkDayNight === 2, '夜晚', 'dayNight:2', 'jkdn')) +
      grp('贵人', radio(_jkGuiren === 1, '甲戊庚牛羊', 'guiren:1', 'jkgr') +
                 radio(_jkGuiren === 2, '甲羊戊庚牛', 'guiren:2', 'jkgr') +
                 '<span style="font-size:0.9em;color:var(--c-text-4)">' + grHint + '</span>') +
    '</div>';
}

function _renderJinKouPanel(div) {
  try {
    const chart = jinkoujueChart(_jkOpts());
    if (!chart) throw new Error('起课失败');
    div.innerHTML = _jkInfoTableHtml(chart) + _jkInputAreaHtml(chart, chart.cur.difenIdx) + _jkGridCellsHtml(chart) +
      '<div id="jkInfo" style="margin-top:7px;border:1px solid var(--c-border);border-radius:4px;padding:8px 10px">' +
      _jkInfoHtml(chart) +
      _jkAdvHtml(_jkOpts(), chart) +
      _jkAdvNumSection(_jkOpts()) +
      '</div>';
    div.style.display = 'block';
  } catch (e) {
    div.innerHTML = '<div style="color:red;padding:8px">金口诀错误: ' + (e && e.message) + '</div>';
    div.style.display = 'block';
  }
}

function toggleJinKouJue(noScroll) {
  if (consumeXnLongPress()) return;   // 长按已弹说明, 不再切换
  let div = document.getElementById('jinkoujueDIV');
  if (!div) {
    div = document.createElement('div');
    div.id = 'jinkoujueDIV';
    div.style.cssText = 'margin-top:12px';
    const result = document.getElementById('result');
    if (result) result.appendChild(div);
  }
  if (!noScroll && div.style.display === 'block') {
    div.style.display = 'none'; div.innerHTML = ''; _jkShow = false; syncToggleBtns(); return;
  }
  _bindJinKouDelegate(div);
  _jkShow = true; syncToggleBtns();
  _renderJinKouPanel(div);
  if (!noScroll) {
    playSoftFadeIn(div, 10, 240);
    scheduleGentleScroll(() => { const r = document.getElementById('jinkoujueDIV'); if (r) r.scrollIntoView({ behavior:scrollBehavior(), block:'start' }); }, 120, 'jk-open');
  }
}
/* 报数输入: 只重绘结果子区 #jkAdvNumResult, 绝不销毁重建 <input> 输入框。
   原实现每次 input 都重建输入框再 focus+setSelectionRange: 真实内核下连续快速打字会吞首字符/丢光标
   (且 type=number 不支持 setSelectionRange 会抛 InvalidStateError)。保留输入框节点不动后光标天然连续;
   仅在未持有焦点时才补 focus(兼容程序化触发场景)。 */
function _jkSetNum(v) {
  const n = parseInt(v, 10);
  _jkNum = (isNaN(n) || n < 1) ? 0 : n;
  const box = document.getElementById('jkAdvNumResult');
  if (!box) return;
  try { box.innerHTML = _jkAdvNumResultHtml(_jkOpts()); } catch (e) { logErr('jkSetNum', e && e.message); }
  const inp = document.getElementById('jkNumInp');
  if (inp && document.activeElement !== inp) inp.focus();
}

function toggleDiBaShen() {
  _diShenShow = !_diShenShow;
  paintDiBaShen(_diShenShow);
  const b = document.getElementById('btnDiShen');
  if (b) b.classList.toggle('on', _diShenShow);
}

function paintRenBaShen(show) {
  for (let g = 1; g <= 9; g++) {
    const el = document.getElementById('rshen' + g);
    if (el) { el.textContent = (show && _renShenMap && _renShenMap[g]) ? _renShenMap[g] : ''; if (el.textContent) playTextFadeIn(el, 170); }
  }
}

function toggleRenBaShen() {
  _renShenShow = !_renShenShow;
  paintRenBaShen(_renShenShow);
  const b = document.getElementById('btnRenShen');
  if (b) b.classList.toggle('on', _renShenShow);
}

function _jkAdvHtml(opt, chart) {
  const WXO = QM.WX_OF || {};
  const sel = chart.cur.difenIdx;
  // 一条结果: 标签 + 值 + 可选落到某地分(可点)
  const cell = (label, val, dfIdx, note) => {
    const clickable = (typeof dfIdx === 'number' && dfIdx >= 0);
    const isSel = clickable && dfIdx === sel;
    return '<span' + (clickable ? ' data-jkadv="' + dfIdx + '"' : '') +
      ' style="display:inline-flex;align-items:baseline;gap:3px;padding:3px 7px;border-radius:5px;' +
      'border:1px solid var(--c-border);' + (clickable ? 'cursor:pointer;' : '') +
      (isSel ? 'background:var(--c-gray-bg);border-color:var(--c-theme);' : '') + '">' +
      '<span style="color:var(--c-text-3)">' + label + '</span>' +
      '<b class="' + (WXO[val] ? 'wx-' + WXO[val] : '') + '">' + (val || '—') + '</b>' +
      (note ? '<span style="color:var(--c-text-4);font-size:.85em">' + note + '</span>' : '') +
      '</span>';
  };
  const sect = (title, hint, body) =>
    '<div style="margin-top:7px">' +
      '<div style="display:flex;align-items:baseline;gap:6px;margin-bottom:3px">' +
        '<b style="color:var(--c-gold);font-size:.95em">' + title + '</b>' +
        (hint ? '<span style="color:var(--c-text-4);font-size:.8em">' + hint + '</span>' : '') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:4px">' + body + '</div></div>';

  let h = '';
  // ── 遁法 ──
  try {
    const d = jinkoujueDun(opt);
    if (d) {
      const rows = [];
      const push = (name, o, note) => { if (o && o.zhi) rows.push(cell(name, o.zhi, QM.ZHI.indexOf(o.zhi),
        (o.all && o.all.length > 1) ? '(另有' + o.all.filter(z => z !== o.zhi).join('') + ')' : note)); };
      push('干合遁', d.ganHe['干合遁·用爻'], '环境物象');
      push('干合处', d.ganHe['遁到干合处·用爻']);
      push('走失方', d.ganHe['遁走失方位']);
      push('工作方', d.ganHe['遁工作方位']);
      rows.push(cell('遁人元', d.dunRenYuan.newGan, -1, '(' + d.dunRenYuan.oldGan + '→' + d.dunRenYuan.newGan + ')'));
      h += sect('遁法', '点地支可切中宫', rows.join(''));
    }
  } catch (e) { logErr('jkAdv.dun', e && e.message); }
  // ── 六亲课 ──
  try {
    const qins = [['fumu', '父母'], ['xiongdi', '兄弟'], ['zisun', '子孙'], ['qicai', '妻财'], ['guangui', '官鬼']];
    const rows = [];
    for (const [k, nm] of qins) {
      const r = jinkoujueLiuQin(opt, k);
      if (r) rows.push(cell(nm, r.difen, r.difenIdx, '(' + r.targetWx + ')'));
    }
    h += sect('六亲课', '以用神为我 · 点地支以此起课', rows.join(''));
  } catch (e) { logErr('jkAdv.lq', e && e.message); }
  // ── 隐课法 ──
  try {
    const y = jinkoujueYinKe(opt);
    if (y) {
      const c = y.yin.cur;
      h += sect('隐课法', '以用爻为地分重起 · 四柱不变',
        cell('用爻', y.yongZhi, y.newDifenIdx, '(' + y.yongWei + ')') +
        cell('新课', c.renYuan + ' ' + c.guiGanZhi + ' ' + c.jiangGanZhi + ' ' + c.difenZhi, -1));
    }
  } catch (e) { logErr('jkAdv.yk', e && e.message); }
  return h;
}

/* 先起人元法 / 先起贵神法: 由报数反推地分, 需即时输入, 故单独渲染(带输入框) */
function _jkAdvNumHtml(opt) {
  const n = (typeof _jkNum === 'number' && _jkNum > 0) ? _jkNum : 0;
  const inp = '<input id="jkNumInp" type="number" min="1" max="60" inputmode="numeric" ' +
    (n ? 'value="' + n + '" ' : '') + 'placeholder="报数" ' +
    'style="width:62px;background:var(--c-btn-gray);color:var(--c-text);border:1px solid var(--c-border);' +
    'border-radius:5px;padding:2px 6px;font-size:.95em;text-align:center">';
  return '<div style="display:flex;align-items:baseline;gap:6px;margin-bottom:3px">' +
      '<b style="color:var(--c-gold);font-size:.95em">先起法</b>' +
      '<span style="color:var(--c-text-4);font-size:.8em">报数反推地分（1 子 / 2 丑 …）</span>' + inp +
    '</div>' +
    '<div id="jkAdvNumResult" style="display:flex;flex-wrap:wrap;gap:4px">' + _jkAdvNumResultHtml(opt) + '</div>';
}

function _jkAdvNumResultHtml(opt) {
  const WXO = QM.WX_OF || {};
  const n = (typeof _jkNum === 'number' && _jkNum > 0) ? _jkNum : 0;
  const cell = (label, val, dfIdx, note) => {
    const clickable = (typeof dfIdx === 'number' && dfIdx >= 0 && val);
    return '<span' + (clickable ? ' data-jkadv="' + dfIdx + '"' : '') +
      ' style="display:inline-flex;align-items:baseline;gap:3px;padding:3px 7px;border-radius:5px;' +
      'border:1px solid var(--c-border);' + (clickable ? 'cursor:pointer;' : '') + '">' +
      '<span style="color:var(--c-text-3)">' + label + '</span>' +
      '<b class="' + (WXO[val] ? 'wx-' + WXO[val] : '') + '">' + (val || '—') + '</b>' +
      (note ? '<span style="color:var(--c-text-4);font-size:.85em">' + note + '</span>' : '') +
      '</span>';
  };
  let rows = '';
  if (n > 0) {
    try {
      const a = jinkoujueXianQiRenYuan(opt, n);
      if (a && a.difen) rows += cell('人元法', a.difen, a.difenIdx, '(' + a.gan + '→' + a.difen + ')');
    } catch (e) { logErr('jkAdv.xq1', e && e.message); }
    try {
      const b = jinkoujueXianQiGuiShen(opt, n);
      if (b && b.difen) rows += cell('贵神法', b.difen, b.difenIdx, '(' + b.wantZhi + b.wantShen + '→' + b.difen + ')');
    } catch (e) { logErr('jkAdv.xq2', e && e.message); }
  }
  return rows || '<span style="color:var(--c-text-4);font-size:.85em">输入报数后显示结果</span>';
}
function _jkAdvNumSection(opt) {
  return '<div id="jkAdvNum" style="margin-top:7px">' + _jkAdvNumHtml(opt) + '</div>';
}



/* 原地关闭并彻底移除金口诀面板(幂等): 与整页刷新后无面板/初始内存状态等价, 但保留当前时间与页面状态 */
function _closeJinKouPanel() {
  const div = document.getElementById('jinkoujueDIV');
  if (div) div.remove();
  _jkShow = false; _jkDifen = -1; _jkDayNight = 0; _jkJiang = 1;
  _jkGuiren = 1; _jkNum = 0; _jkJiangZhi = -1; _jkDfType = 1;
}

  function updateBaShen(palaces, isYin, zhiShiShort) {
    _diShenMap = buildDiBaShenMap(palaces, isYin);
    _renShenMap = buildRenBaShenMap(palaces, isYin, zhiShiShort);
    paintDiBaShen(_diShenShow);
    paintRenBaShen(_renShenShow);
  }

  function resetToggles() {
    _diShenShow = false;
    _renShenShow = false;
    paintDiBaShen(false);
    paintRenBaShen(false);
    _jkShow = false;
    const jk = document.getElementById('jinkoujueDIV');
    if (jk) jk.style.display = 'none';
    ['btnDiShen', 'btnRenShen', 'btnJinKou'].forEach(id => { const b = document.getElementById(id); if (b) b.classList.remove('on'); });
  }

  return {
    toggle: toggleJinKouJue,
    isOpen: () => !!_jkShow,
    closePanel: _closeJinKouPanel,
    // 保持开合状态原地按最新时间重绘(供历史回放同步下方金口诀面板, 不触发开关切换或自动滚屏)
    refresh: () => {
      if (!_jkShow) return;
      const div = document.getElementById('jinkoujueDIV');
      if (!div) { _jkShow = false; syncToggleBtns(); return; }
      _renderJinKouPanel(div);
    },
    resetToggles,
    updateBaShen,
    toggleDiBaShen,
    toggleRenBaShen,
  };
}
