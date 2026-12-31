/**
 * 宫格短按/长按分发与三宫通气(先后天三宫)标记 —— UI 层 ESM 模块(第二阶段, 2026-12-31)
 * 由 yinpan_app.js 的 onGongShortPress / toggleXianhouMark / _showXhBar 与 _bindGridLongPress 迁移收口。
 * 零 window 业务全局读取: 当前盘型、盘面数据、简介表、映射表与宫位弹窗回调全部由 deps 显式注入。
 * 交互对称规则保持不变:
 *   · 短按: 心盘(3) → 编辑器(showPalace 内部分发); 时(1)/刻(2)/命理(6) → 三宫标记; 山向/穿壬 → 无动作;
 *   · 长按: 时(1)/刻(2)/山向(4)/命理(6) → 宫位解释(showPalace); 心盘(3) → 三宫标记; 长按后 click 捕获拦截。
 */
import { initGridEvents } from './grid-events.js';
import { lightTap } from './haptics.js';
import { playSoftFadeIn } from './motion.js';

const LONG_PRESS_PAN_TYPES = [1, 2, 4, 6];
const SHORT_PRESS_RESERVED = [1, 2, 6];
const XIANTIAN_GONG = {1:2, 2:4, 3:9, 4:7, 6:8, 7:1, 8:3, 9:6};
const HOUTIAN_GONG  = {1:7, 2:1, 3:8, 4:2, 6:9, 7:4, 8:6, 9:3};
const GONG_GUA = {1:'坎', 2:'坤', 3:'震', 4:'巽', 6:'乾', 7:'兑', 8:'艮', 9:'离'};
const isLongPressPanType = (t) => LONG_PRESS_PAN_TYPES.indexOf(parseInt(t, 10)) >= 0;

/**
 * 创建宫格交互实例
 * @param {object} deps
 */
export function createGongInteraction(deps) {
  const { getPanType, getPalaces, getKongGongs, abbrMaps, gongInfo, showPalace } = deps;
  let _xhBase = 0;
  let _lpInstalled = false;

/* 主盘宫格定位: 副盘(移星换斗的旋转盘、向角度选局的盘)复用同一批 gong id 且渲染在
   #yixinghuandouDIV 内, 必须排除, 否则会标到副盘上。 */
function _findMainGong(g) {
  const list = document.querySelectorAll('#gong' + g);
  for (let i = 0; i < list.length; i++) {
    if (!list[i].closest('#yixinghuandouDIV')) return list[i];
  }
  return null;
}

function _clearXianhouMark() {
  _xhBase = 0;
  document.querySelectorAll('.xh-base,.xh-xian,.xh-hou').forEach(function (el) {
    el.classList.remove('xh-base', 'xh-xian', 'xh-hou');
  });
  document.querySelectorAll('.xh-badge').forEach(function (b) {
    if (b.parentNode) b.parentNode.removeChild(b);
  });
  const bar = document.getElementById('xhBar');
  if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
}

/* 三宫通气说明卡: 不只标位置, 还把三宫各自的卦意/五行/盘面符号与"该怎么读"讲出来,
   对初学者友好。放在盘面之上, 跟着每次短按更新。 */
function _showXhBar(g) {
  const x = XIANTIAN_GONG[g], h = HOUTIAN_GONG[g];
  const P = getPalaces() || {};
  // 卦意详解太长(三宫全贴会刷屏), 只取第一句
  const firstLine = function (t) {
    if (!t) return '';
    const m = String(t).split(/[。；]/)[0];
    return m ? m + '。' : '';
  };
  // 该宫盘面上的符号(神/星/门/暗干), 用简称
  const symsOf = function (gg) {
    const p = P['gong' + gg];
    if (!p) return '';
    const a = [];
    if (p.shen) a.push((abbrMaps.SHEN_ABBR || {})[p.shen] || p.shen);
    if (p.xing) a.push((abbrMaps.XING_ABBR || {})[p.xing] || p.xing);
    if (p.men)  a.push((abbrMaps.MEN_ABBR  || {})[p.men]  || p.men);
    if (p.anGan) a.push('暗干' + p.anGan);
    return a.join(' · ');
  };
  const row = function (gg, cls, tag, role) {
    const gi = gongInfo[gg] || {};
    const s = symsOf(gg);
    return '<div class="xh-row ' + cls + '-row">'
      + '<span class="xh-tag ' + cls + '-b">' + tag + '</span>'
      + '<b>' + gg + '宫 ' + (gi.name || GONG_GUA[gg] || '') + '</b>'
      + '<span class="xh-wx">' + (gi.wx || '') + '</span>'
      + (s ? '<div class="xh-syms">盘面：' + s + '</div>' : '')
      + '<div class="xh-key">' + (gi.key || '') + '</div>'
      + '<div class="xh-desc2">' + firstLine(gi.desc) + ' <span class="xh-role">' + role + '</span></div>'
      + '</div>';
  };
  let html = '<div class="xh-title">三宫通气 · 本宫 ' + g + '宫'
    + (GONG_GUA[g] || '') + (gongInfo[g] && gongInfo[g].wx ? '（' + gongInfo[g].wx + '）' : '') + '</div>';
  html += row(g, 'xh-base', '本宫', '— 当前状态，用神落宫之象');
  html += row(x, 'xh-xian', '先天', '— 过去 · 前因：根源、原生家庭（体）');
  html += row(h, 'xh-hou',  '后天', '— 未来 · 后果：趋势、将显现之果（用）');
  const kong = getKongGongs() || {};
  if (kong[g]) {
    html += '<div class="xh-warn">⚠ 本宫空亡：约 80% 的信息已转移至先天宫 <b>' + x + '宫'
      + (GONG_GUA[x] || '') + '</b>，应重点看该宫（别只盯本宫或对宫）</div>';
  } else if (kong[x]) {
    html += '<div class="xh-warn">提示：先天宫 ' + x + '宫' + (GONG_GUA[x] || '')
      + ' 逢空亡 —— 根源层信息被抽空，可再翻一层或参其对宫</div>';
  }
  html += '<div class="xh-tip"><b>读法</b>：三宫合参（三生万物）—— 现世看本宫、前因看先天宫、'
    + '后果看后天宫。<b>先天为体</b>（论来源＝过去之因），<b>后天为用</b>（论显现＝未来之果）；'
    + '伏吟局信息少时，可继续连翻先天/后天宫取信息。</div>';
  const bar = document.createElement('div');
  bar.id = 'xhBar';
  bar.innerHTML = html;
  // 位置: 宫位(盘面)**下方** —— 插在 #panWrap 之后而不是之前
  const wrap = document.getElementById('panWrap');
  if (wrap && wrap.parentNode) { wrap.parentNode.insertBefore(bar, wrap.nextSibling); playSoftFadeIn(bar, 8, 220); }
}

function toggleXianhouMark(g) {
  lightTap();
  g = parseInt(g, 10);
  if (!g || g === 5) return;                    // 中宫不参与
  // 重排盘/切盘型后 DOM 会重建(旧标记随之消失), 故"是否已标记"以 DOM 为准, 不能只看变量
  const same = (_xhBase === g) && !!document.querySelector('.xh-base');
  _clearXianhouMark();
  if (same) { _xhBase = 0; return; }             // 再按同一宫 → 取消
  _xhBase = g;
  const put = function (gong, cls, label) {
    const el = _findMainGong(gong);
    if (!el) return;
    el.classList.add(cls);
    el.style.position = 'relative';              // 角标的定位基准(td 默认 static)
    const badge = document.createElement('span');
    badge.className = 'xh-badge ' + cls + '-b';
    badge.textContent = label;
    el.appendChild(badge);
  };
  put(g, 'xh-base', '本');
  if (XIANTIAN_GONG[g]) put(XIANTIAN_GONG[g], 'xh-xian', '先');
  if (HOUTIAN_GONG[g])  put(HOUTIAN_GONG[g],  'xh-hou',  '后');
  _showXhBar(g);
}

function onGongShortPress(g) {
  const pt = parseInt(getPanType(), 10);
  if (pt === 3) { showPalace(g); return; }             // 心盘 → showPalace 内部路由到编辑器
  if (SHORT_PRESS_RESERVED.indexOf(pt) >= 0) {
    toggleXianhouMark(g);                              // 时/刻/命理 → 标记先后天三宫
    return;
  }
  // 山向(4)/穿壬(5): 无短按行为
}

  function installLongPress() {
  if (_lpInstalled) return;
  _lpInstalled = true;
  let timer = null, suppressTimer = null;
  let suppressClick = false;   // 长按成立后压制随之而来的 click(触屏松手时浏览器仍可能派发)
  let suppressGongId = '';     // 仅压制落在同一个被长按宫格上的合成 click, 不误伤其他按钮
  const findGong = e => {
    const el = (e.target && e.target.closest) ? e.target.closest('[id^="gong"]') : null;
    if (!el || !/^gong\d+$/.test(el.id)) return null;
    return el;
  };
  const begin = e => {
    const el = findGong(e); if (!el) return;
    const pt = parseInt(getPanType(), 10);
    const isExplain = isLongPressPanType(pt);
    // 心盘(3) 也纳入监听: 长按 = 先后天三宫标记; 同时必须压掉长按后的 click,
    // 否则松手时那次 click 会照样打开宫位编辑器(与短按撞车)。
    if (!isExplain && pt !== 3) return;
    const gn = parseInt(el.id.replace('gong', ''), 10); if (!gn) return;
    // 注意: 这里**不能**重置 suppressClick —— 触屏松手后 WebView 会补发一套合成的
    // mousedown/mouseup/click, 那次 mousedown 会走到这里, 一重置就把标志清了,
    // 紧接着的 click 就拦不住(实测踩过)。
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      suppressClick = true;
      suppressGongId = el.id;
      // 兜底: 万一 click 没派发(被系统手势吃掉), 1.5 秒后自动失效, 免得多拦一次真短按
      clearTimeout(suppressTimer);
      suppressTimer = setTimeout(() => { suppressClick = false; suppressGongId = ''; }, 1500);
      if (isExplain) {
        showPalace(gn);              // 时/刻/山向/命理 → 宫位解释(共用同一套)
      } else {
        toggleXianhouMark(gn);       // 心盘 → 先后天三宫标记(短按仍是宫位编辑器)
      }
    }, 550);
  };
  const end = () => { clearTimeout(timer); timer = null; };
  // 捕获阶段只拦掉落在同一宫格上的长按后合成 click, 免得"长按"顺手触发该宫短按;
  // 其它按钮/弹窗关闭/底栏的真实点击绝不吞掉(与 ui/step-repeat 同一交互规范)。
  document.addEventListener('click', e => {
    if (!suppressClick) return;
    const gEl = (e.target && e.target.closest) ? e.target.closest('[id^="gong"]') : null;
    if (gEl && gEl.id === suppressGongId) {
      suppressClick = false; suppressGongId = '';
      e.stopPropagation(); e.preventDefault();
    }
  }, true);
  document.addEventListener('touchstart', begin, { passive: true });
  document.addEventListener('touchend', end);
  document.addEventListener('touchmove', end);
  document.addEventListener('touchcancel', end);
  document.addEventListener('mousedown', begin);
  document.addEventListener('mouseup', end);
  }

  function install() {
    installLongPress();
    // 宫格短按走 document 冒泡委托(自动排除副盘容器); 长按拦截在 document 捕获阶段先于冒泡执行
    initGridEvents({ onShortPress: onGongShortPress });
  }

  return { shortPress: onGongShortPress, toggleMark: toggleXianhouMark, clearMark: _clearXianhouMark, install };
}
