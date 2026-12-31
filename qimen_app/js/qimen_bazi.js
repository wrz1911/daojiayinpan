/* 八字信息渲染(展示层 ESM 模块) —— 纯数据计算由 ./core/bazi-engine.js 提供
 * 导出 baziMainRows / baziJiaoYunBlock 供命理渲染直接 import; renderBazi / showBaziPan 为保留的备用传统版式。
 */
import { logErr } from './ui/error-log.js';
import { termSpan as _termSpan } from './ui/term-tip.js';
import { baziChart as _baziChart } from './core/bazi-engine.js';
import { QM } from './core/constants.js';
import { getSessionTime } from './ui/session-time.js';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const WX_VAR = { mu: 'var(--wx-mu)', huo: 'var(--wx-huo)', tu: 'var(--wx-tu)', jin: 'var(--wx-jin)', shui: 'var(--wx-shui)' };
function wxColorOf(ch) {
  const of = QM.WX_OF || {};
  return WX_VAR[of[ch]] || 'var(--c-text)';
}
const GAN_COLOR = GAN.map(wxColorOf);
const ZHI_COLOR = ZHI.map(wxColorOf);
const SHISHEN_ABBR = {
  '比肩': '比', '劫财': '劫', '食神': '食', '伤官': '伤', '偏财': '才',
  '正财': '财', '七杀': '杀', '正官': '官', '偏印': '枭', '正印': '印'
};

function tenFull(short) {
  if (!short) return short;
  if (SHISHEN_ABBR[short] !== undefined) return short;          // 本身已是全名
  for (let full in SHISHEN_ABBR) { if (SHISHEN_ABBR[full] === short) return full; }
  return short;
}

/* 十神/藏干/纳音/地势/自坐/空亡/神煞/胎元命宫身宫/旺相/交运 —— 命理主盘与本模块共用 */
function baziMainRows(bz, withGz, rowCls, tipHtml, skipJy, sizhuRowHtml) {
  let h = '';
  let rc = rowCls ? ' class="' + rowCls + '"' : '';
  /* 十神 */
  h += '<TR' + rc + ' style="height:25px"><TD style="color:var(--c-gold);line-height:25px">十神</TD>';
  bz.pillars.forEach(function (p) {
    /* "日元"不是十神，不参与点击释义；显示仍用盘面惯例的简称(label) */
    let t = (p.shiShen && p.shiShen !== '日元')
      ? _termSpan('十神', tenFull(p.shiShen), '', p.shiShen) : p.shiShen;
    h += '<TD class="shiShen">' + t + '</TD>';
  });
  h += '</TR>';
  /* 命理盘的四柱行插在「十神」之下(四柱在十神之下、藏干之上), HTML 由调用方给,
     这样各盘可各自决定标签与样式(命理盘用 乾造/坤造 + .sizhu 响应式字号)。 */
  if (sizhuRowHtml) h += sizhuRowHtml;
  /* 干支(命理主盘已自带四柱, 那边传 withGz=false 跳过) */
  if (withGz) {
    h += '<TR><TD style="color:var(--c-gold)">' + bz.zao + '</TD>';
    bz.pillars.forEach(function (p) {
      h += '<TD class="sizhuTd"><font style="color:' + wxColorOf(p.gan) + '">' + p.gan + '</font><br>' +
           '<font style="color:' + wxColorOf(p.zhi) + '">' + p.zhi + '</font></TD>';
    });
    h += '</TR>';
  }
  /* 藏干 */
  h += '<TR' + rc + '><TD style="color:var(--c-gold)">藏干</TD>';
  bz.pillars.forEach(function (p) {
    h += '<TD class="cangGanTd">';
    p.cang.forEach(function (c, i) {
      h += '<font style="color:' + GAN_COLOR[GAN.indexOf(c.gan)] + '">' + c.gan + '</font>' +
           (i === p.cang.length - 1 ? '<br>' : '');
    });
    h += '<font class="ganShen">' + p.cang.map(function (c) {
      /* 同上：键用全名、显示用简称，藏干行的字距是按简称排的 */
      return _termSpan('十神', tenFull(c.shen), '', c.shen);
    }).join('') + '</font></TD>';
  });
  h += '</TR>';
  /* 纳音 / 地势 / 自坐 / 空亡 */
  /* 纳音 → 纳音释义；地势/自坐 → 十二长生释义；空亡是"戌亥"这类组合，不做点击 */
  [['纳音', 'naYin', '纳音'], ['地势', 'diShi', '长生'], ['自坐', 'ziZuo', '长生'], ['空亡', 'kong', '']]
    .forEach(function (row) {
      h += '<TR' + rc + '><TD style="color:var(--c-gold)">' + row[0] + '</TD>';
      bz.pillars.forEach(function (p) {
        let v = p[row[1]];
        h += '<TD>' + (row[2] ? _termSpan(row[2], v) : v) + '</TD>';
      });
      h += '</TR>';
    });
  /* 神煞 */
  h += '<TR' + rc + '><TD style="color:var(--c-gold);line-height:15px">神煞<br></TD>';
  bz.pillars.forEach(function (p) {
    h += '<TD class="shenShaTd"><div class="ssDiv shensha">';
    /* 名词可点击弹出释义；qimen_click_tips.js 未加载时退回纯文本 */
    p.sha.forEach(function (s) {
      h += _termSpan('神煞', s) + '<br>';
    });
    h += '</div></TD>';
  });
  h += '</TR>';
  /* 胎元 命宫 身宫 旺相休囚死 司令(人元司令) */
  h += '<TR' + rc + '><TD style="color:var(--c-gold)">胎元</TD><TD style="color:var(--c-gold)">命宫</TD>' +
       '<TD style="color:var(--c-gold)">身宫</TD><TD style="color:var(--c-gold)">旺相休囚死</TD>' +
       '<TD style="color:var(--c-gold)">司令</TD></TR>';
  h += '<TR' + rc + '><TD class="gong">' + bz.taiYuan + '<br><font>' + bz.taiYuanNaYin + '</font></TD>' +
       '<TD class="gong">' + bz.mingGong + '<br><font>' + bz.mingGongNaYin + '</font></TD>' +
       '<TD class="gong">' + bz.shenGong + '<br><font>' + bz.shenGongNaYin + '</font></TD>' +
       '<TD>' + bz.wangXiang + '</TD>' +
       '<TD>' + (bz.siLing || '') + '</TD></TR>';
  /* 颜色说明(命理主盘把它插在交运之前, 八字盘不传则无此行) */
  if (tipHtml) h += '<TR' + rc + '><TD colspan="5" class="bz-tip">' + tipHtml + '</TD></TR>';
  /* 交运: 命理主盘把它移到九宫下方(skipJy=true), 八字盘留在主盘内 */
  if (!skipJy) h += baziJiaoYunRow(bz, rc);
  h += '</TABLE>';
  return h;
}

/** 交运说明行/块(主盘内用 <TR>, 主盘外用 <div class="bz-jy-out">) */
function baziJiaoYunRow(bz, rc) {
  let d = bz.jiaoYun;
  let dur = d.y + '年' + (d.m ? d.m + '个月' : '') + (d.d ? d.d + '日' : '');
  return '<TR' + (rc || '') + '><TD colspan="5" id="jiaoYun">出生后' + dur +
         '起大运，每逢<font style="color:var(--wx-huo)">' + d.gan + '</font>年' + d.month + '月' +
         d.day + '日前后交运。</TD></TR>';
}

/** 主盘外版本(命理把交运放在九宫下面, 沿用原来颜色说明的位置) */
function baziJiaoYunBlock(bz) {
  let d = bz.jiaoYun;
  let dur = d.y + '年' + (d.m ? d.m + '个月' : '') + (d.d ? d.d + '日' : '');
  return '<div class="bz-jy-out">出生后' + dur +
         '起大运，每逢<font style="color:var(--wx-huo)">' + d.gan + '</font>年' + d.month + '月' +
         d.day + '日前后交运。</div>';
}

/* ══════════════ 渲染(传统模式) ══════════════ */
/* ⚠ 备用；当前无入口(全项目无调用): 仅被下面的 showBaziPan() 调用, 而它自己也无调用方 ——
   命理盘实际走 qimen_mingli.js 的 baziMainRows。勿误以为在用、勿误删(补 UI 入口即可复活;
   「晚子时算当天」同为无入口的备用路径, 见 baziChart 的 o.zaoWanZi)。 */
function renderBazi(d) {
  if (!d) return '';
  let h = '<div class="panDiv bz-pan">';
  /* ── 主盘 ── */
  h += '<TABLE class="pan"><TR><TD colspan="5" style="line-height:28px">' +
       '<font style="color:var(--c-gold)">名称：</font><font class="name">' + (d.name || '') + '</font>&emsp;' +
       '<font style="color:var(--c-gold)">性别：</font>' + d.gender + '&emsp;' +
       '<font style="color:var(--c-gold)">生肖：</font>' + d.zodiac + '</TD></TR>';
  h += '<TR><TD id="dateTitle">日期</TD><TD colspan="4" id="date">' + d.dateText + '</TD></TR>';
  h += '<TR id="jieqiTr"><TD style="color:var(--c-gold)">节气</TD>' +
       '<TD colspan="4" id="jieqi">' + d.jieQi + '</TD></TR>';
  /* 四柱表头 */
  h += '<TR><TD class="sizhuTitle" style="width:16%">四柱</TD>' +
       '<TD class="sizhuTitle">年柱</TD><TD class="sizhuTitle">月柱</TD>' +
       '<TD class="sizhuTitle">日柱</TD><TD class="sizhuTitle">时柱</TD></TR>';
  h += baziMainRows(d, true);

  /* ── 大运 ── */
  h += '<TABLE class="pan" id="dayun"><TR><TD class="title" rowspan=2>大<br>运</TD>';
  d.dayun.forEach(function (y2, i) {
    h += '<TD class="year"' + (i === d.curYun ? '' : '') +
         ' id="bz_dayun_year' + i + '">' + y2.year + '</TD>';
  });
  h += '</TR><TR>';
  d.dayun.forEach(function (y2, i) {
    let st = (i === d.curYun) ? 'font-weight:bold;color:var(--c-po)' : '';
    h += '<TD class="gz"' + (st ? ' style="' + st + '"' : '') + ' id="bz_dayun' + i + '">' +
         '<font style="color:' + GAN_COLOR[GAN.indexOf(y2.gan)] + '">' + y2.gan + '</font><br>' +
         '<font style="color:' + ZHI_COLOR[ZHI.indexOf(y2.zhi)] + '">' + y2.zhi + '</font><br>' +
         '<font>' + (y2.siShen || '') + '</font></TD>';
  });
  h += '</TR></TABLE>';

  /* ── 流年(当前大运的十年) ── */
  h += '<TABLE class="pan" id="year1"><TR><TD class="title" rowspan=2>流<br>年</TD>';
  d.curFortune.forEach(function (f, i) {
    h += '<TD class="liunian1" id="bz_liunian1_' + i + '">' + f.year + '<br>' + f.age + '岁</TD>';
  });
  h += '</TR><TR>';
  d.curFortune.forEach(function (f, i) {
    let nowY = new Date().getFullYear();
    let st = (f.year === nowY) ? " style='color:var(--c-po);font-weight:bold'" : '';
    h += '<TD class="liunian2" id="bz_liunian2_' + i + '"><span' + st + '>' +
         '<font style="color:' + wxColorOf(f.gan) + '">' + f.gan + '</font><br>' +
         '<font style="color:' + wxColorOf(f.zhi) + '">' + f.zhi + '</font></span><br>' +
         '<font>' + (f.siShen || '') + '</font></TD>';
  });
  h += '</TR></TABLE>';

  /* ── 流年总表(各步大运对应的十年干支) ── */
  h += '<TABLE class="pan" id="year2"><TR><TD class="title" rowspan=2>流<br>年</TD>';
  d.dayun.forEach(function (y2, i) {
    h += '<TD class="gz"' + (i === d.curYun ? '' : '') +
         ' id="bz_dayun_liunian' + i + '">' +
         (y2.liunian || []).map(function (g) { return g + '<br>'; }).join('') + '</TD>';
  });
  h += '</TR></TABLE>';
  h += '</div>';
  return h;
}

/* ══════════════ 入口: 命理模块「八字排盘」按钮 ══════════════ */
/* ⚠ 备用；当前无入口(全项目无调用): HTML 与各 JS 均不调用它, 只有文件尾 window.showBaziPan
   导出 —— 八字显示实际走 qimen_mingli.js 的 mingliChart。勿误以为在用、勿误删(补 UI 入口
   即可复活; 「晚子时算当天」同为无入口的备用路径, 见 baziChart 的 o.zaoWanZi)。 */
function showBaziPan() {
  try {
    let box = document.getElementById('yixinghuandouDIV');
    if (!box) return;
    if (box.getAttribute('data-mode') === 'bazi') {   // 再点一次收起
      box.innerHTML = ''; box.style.display = 'none'; box.removeAttribute('data-mode');
      return;
    }
    const _st = getSessionTime();
    let y = _st.Y, mo = _st.M, dd = _st.D, hh = _st.hr, mi = _st.mn;
    if (y === undefined) { let now = new Date(); y = now.getFullYear(); mo = now.getMonth() + 1; dd = now.getDate(); hh = now.getHours(); mi = now.getMinutes(); }
    let nm = '', gd = '男';
    let el = document.getElementById('mlName'); if (el && el.value) nm = el.value;
    let eg = document.getElementById('mlGender'); if (eg && eg.value) gd = eg.value;
    let data = _baziChart({ year: y, month: mo, day: dd, hour: hh, minute: mi, name: nm, gender: gd, nowYear: new Date().getFullYear() });
    box.innerHTML = renderBazi(data);
    box.style.display = 'block';
    box.setAttribute('data-mode', 'bazi');
  } catch (e) {
    logErr('showBaziPan', e && e.message);
    let b2 = document.getElementById('yixinghuandouDIV');
    if (b2) { b2.style.display = 'block'; b2.innerHTML = '<div style="color:var(--c-po);padding:8px">八字错误:' + (e && e.message) + '</div>'; }
  }
}

export { baziMainRows, baziJiaoYunBlock, renderBazi, showBaziPan };
