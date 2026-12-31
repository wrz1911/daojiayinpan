/* 八字信息渲染(展示层 ESM 模块) —— 纯数据计算由 ./core/bazi-engine.js 提供
 * 导出 baziMainRows / baziJiaoYunBlock 供命理渲染直接 import; renderBazi / showBaziPan 为保留的备用传统版式。
 */
import { termSpan as _termSpan } from './ui/term-tip.js';
import { QM } from './core/constants.js';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const WX_VAR = { mu: 'var(--wx-mu)', huo: 'var(--wx-huo)', tu: 'var(--wx-tu)', jin: 'var(--wx-jin)', shui: 'var(--wx-shui)' };
function wxColorOf(ch) {
  const of = QM.WX_OF || {};
  return WX_VAR[of[ch]] || 'var(--c-text)';
}
const GAN_COLOR = GAN.map(wxColorOf);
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
export { baziMainRows, baziJiaoYunBlock };
