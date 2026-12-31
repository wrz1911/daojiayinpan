import { pushDismissLayer } from './dismiss-stack.js';
import { playDialogEnter, playDialogExit, playSoftFadeIn } from './motion.js';
/**
 * 宫位解释弹窗组件 —— UI 层 ESM 模块(第二阶段第一刀, 2026-12-31)
 * ------------------------------------------------------------------
 * 由 yinpan_app.js 的 showPalace 抽取为可独立测试的纯组件:
 * - 零 window 互传: 宫位数据/盘型/简介表/懒加载数据全部由 deps 显式注入;
 * - 零内联 onclick: 遮罩点击关闭、关闭按钮 ×、标签页切换全部使用原生 DOM 事件监听,
 *   在 Tauri 桌面 CSP(禁 unsafe-inline)下原生可靠工作, 不依赖 qimen_boot.js 的 rebind 解析器;
 *   (同时根治了旧版 × 按钮内联 while 语句 rebind 解析失败导致桌面端点 × 关不掉弹窗的隐患)
 * - 视觉 DOM 结构、style 字符串、class 与原实现保持一致(仅移除 onclick 属性与内联事件代码)。
 */

const WX_CLR = { 金: 'var(--wx-jin)', 木: 'var(--wx-mu)', 水: 'var(--wx-shui)', 火: 'var(--wx-huo)', 土: 'var(--wx-tu)' };
let _dialogSeq = 0;

/**
 * 创建宫位解释弹窗实例
 * @param {object} deps
 * @param {() => number} deps.getPanType 当前盘型(1~6)
 * @param {(g: number) => object|null} deps.getPalace 获取指定宫位数据对象
 * @param {(g: number) => void} deps.openXinpanEditor 心盘模式点击宫位时打开的编辑器回调
 * @param {(s: string) => string} deps.wxSpan 五行着色 HTML 函数(UI 层注入)
 * @param {{SHEN_ABBR: object, XING_ABBR: object, MEN_ABBR: object}} deps.abbrMaps 全名→简写映射
 * @param {{GONG_INFO: object, SHEN_INFO: object, XING_INFO: object, MEN_INFO: object}} deps.briefs 简介数据表
 * @param {(cb: () => void) => void} deps.ensureGongDetail 宫位详解数据懒加载回调注册
 * @param {(name: string) => object|undefined} deps.getDataTable 懒加载释义数据表读取器(如 GONG_FULL/SHEN_FULL/WUCHENG_*)
 */
export function createPalaceDialog(deps) {
  const { getPanType, getPalace, openXinpanEditor, wxSpan, abbrMaps, briefs, ensureGongDetail, getDataTable } = deps;
  const getData = (name) => getDataTable(name);

  function _toFull(val, ABBR) {
    if (!val || !ABBR) return val || '';
    if (ABBR[val] !== undefined) return val;
    for (let full in ABBR) { if (ABBR[full] === val) return full; }
    return val;
  }

  function wxBadge(wx) {
    return wx ? '<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;color:#fff;background:' + (WX_CLR[wx] || '#999') + '">' + wx + '</span>' : '';
  }

  // 统一格式化：标签自动加粗，自动分行排版
  function fmtText(txt) {
    if (!txt) return '';
    let out = '';
    let lines = txt.split(/\n+/);
    for(let i = 0; i < lines.length; i++) {
      let line = lines[i].trim();
      if (!line) { out += '<div style="height:6px"></div>'; continue; }
      // 编号项 (1、xxx)
      let numMatch = line.match(/^(\d+)[、，](.+)/);
      if (numMatch) {
        let rest = numMatch[2];
        let sp = rest.search(/[。，\s]/);
        let title = sp > 0 ? rest.slice(0, sp) : rest.slice(0, 20);
        let desc = sp > 0 ? rest.slice(sp) : rest.slice(20);
        out += '<div style="margin-top:8px"><b style="color:var(--c-theme)">'+numMatch[1]+'、</b><b>'+title+'</b>'+desc+'</div>';
        continue;
      }
      // 标签检测：已知标签关键词后跟 ：/为/代表
      let labelKw = ['概念','性情','形态','天时','地理','人物','人体','动物','植物','静物',
        '颜色','方位','疾病','时间','总结','关键词','家庭','社会','场所','食物','色彩',
        '特征','个性','事业求财','景物','五行','经商求财','婚姻恋爱','文昌学业',
        '符令','主要涵义','天盘干','地盘干','天时','数','性格','天文','感觉','物体','地点',
        '八神','九星','八门','三奇六仪','格局','概要','解释','现代生活','经商求财含义','婚姻恋爱含义','文昌学业含义'];
      let labelEnd = -1, labelSuffix = '';
      for(let k = 0; k < labelKw.length; k++) {
        let kw = labelKw[k];
        let idx = line.indexOf(kw);
        if (idx === 0 || (idx > 0 && line[idx-1] === ' ')) {
          let after = line.slice(idx+kw.length);
          if (after[0] === '：' || after[0] === ':') { labelEnd = idx+kw.length+1; labelSuffix = '：'; break; }
          if (after.slice(0,2) === '代表') { labelEnd = idx+kw.length+2; labelSuffix = '代表'; break; }
          if (after[0] === '为' && kw.length >= 2) { labelEnd = idx+kw.length+1; labelSuffix = '为'; break; }
        }
      }
      // Fallback: short colon-only detection (e.g., "五行：金")
      if (labelEnd < 0) {
        let ci = line.search(/[：:]/);
        if (ci > 0 && ci <= 8 && line.slice(0,ci).indexOf('<') < 0) { labelEnd = ci+1; labelSuffix = '：'; }
      }
      if (labelEnd > 0) {
        let label = line.slice(0, labelEnd);
        let content = line.slice(labelEnd);
        out += '<div style="margin-top:4px"><b>'+label+'</b>'+content+'</div>';
      } else {
        out += '<p style="margin:3px 0;line-height:1.9;text-indent:2em">'+line+'</p>';
      }
    }
    return out;
  }


  function showPalace(g) {
    const _pt = parseInt(getPanType(), 10);
    if (_pt === 5) return; // 穿壬盘无宫位解释
    if (_pt === 3) { openXinpanEditor(g); return; }
    const p = getPalace(g);
    if (!p) return;

    const pShen = _toFull(p.shen, abbrMaps.SHEN_ABBR);
    const pXing = _toFull(p.xing, abbrMaps.XING_ABBR);
    const pMen = _toFull(p.men, abbrMaps.MEN_ABBR);

    const gi = briefs.GONG_INFO[g] || {};
    const sh = briefs.SHEN_INFO[pShen] || {};
    const xi = briefs.XING_INFO[pXing] || {};
    const me = briefs.MEN_INFO[pMen] || {};
    const ag = p.anGan || '无';

    // 自增序号保证同毫秒连开弹窗 id 也不重复(不影响 DOM/CSS, 替代 Date.now())
    const tabId = 'palace_tab_' + g + '_' + (++_dialogSeq);

    function makeTab(id, label, active) {
      return '<span id="tab_' + id + '" style="display:inline-block;padding:6px 14px;cursor:pointer;font-size:14px;border-radius:20px;margin:2px;' + (active ? 'background:var(--c-btn-bg);color:var(--c-btn-fg)' : 'background:var(--c-bg);color:var(--c-text-2)') + '">' + label + '</span>';
    }

    const tabs = makeTab(tabId + '_gong', gi.name || '宫', true)
      + makeTab(tabId + '_shen', '八神·' + ((abbrMaps.SHEN_ABBR || {})[pShen] || pShen || '—'), false)
      + makeTab(tabId + '_xing', '九星·' + ((abbrMaps.XING_ABBR || {})[pXing] || pXing || '—'), false)
      + makeTab(tabId + '_men', '八门·' + ((abbrMaps.MEN_ABBR || {})[pMen] || pMen || '—'), false)
      + makeTab(tabId + '_gan', '干支', false)
      + makeTab(tabId + '_geju', '格局·' + wxSpan(((p.tian || '')[0] || '') + ((p.di || '')[0] || '')), false);

  function contentGong() {
    let s = '<div style="font-size:20px;font-weight:bold">第'+g+'宫 '+gi.name+' '+wxBadge(gi.wx)+'</div>';
    s += '<div style="color:var(--c-text-4);margin:4px 0">'+gi.key+'</div>';
    if (getData('GONG_FULL') && getData('GONG_FULL')[g]) {
      s += fmtText(getData('GONG_FULL')[g].text);
    } else {
      s += '<p>'+gi.desc+'</p><p style="color:var(--c-text-4);font-size:12px">完整详解加载中…</p>';
      ensureGongDetail(function() {
        var el = document.getElementById(tabId + '_gong');
        if (el && getData('GONG_FULL')) el.innerHTML = contentGong();
      });
    }
    return s;
  }
  function contentShen() {
    let s = '<div style="font-size:18px;font-weight:bold">八神：'+pShen+'</div>';
    if (getData('SHEN_FULL') && getData('SHEN_FULL')[pShen]) s += fmtText(getData('SHEN_FULL')[pShen].text);
    else s += '<p>'+sh.desc+'</p>';
    if (getData('WUCHENG_SHEN') && getData('WUCHENG_SHEN')[pShen]) s += '<hr style="border:0;border-top:1px dashed var(--c-border);margin:12px 0">'+fmtText(getData('WUCHENG_SHEN')[pShen].text);
    return s;
  }
  function contentXing() {
    let s = '<div style="font-size:18px;font-weight:bold">九星：'+pXing+'</div>';
    if (getData('XING_FULL') && getData('XING_FULL')[pXing]) s += fmtText(getData('XING_FULL')[pXing].text);
    else s += '<p>'+xi.desc+'</p>';
    if (getData('WUCHENG_XING') && getData('WUCHENG_XING')[pXing]) s += '<hr style="border:0;border-top:1px dashed var(--c-border);margin:12px 0">'+fmtText(getData('WUCHENG_XING')[pXing].text);
    return s;
  }
  function contentMen() {
    let s = '<div style="font-size:18px;font-weight:bold">八门：'+pMen+'</div>';
    if (getData('MEN_FULL') && getData('MEN_FULL')[pMen]) s += fmtText(getData('MEN_FULL')[pMen].text);
    else s += '<p>'+me.desc+'</p>';
    if (getData('WUCHENG_MEN') && getData('WUCHENG_MEN')[pMen]) s += '<hr style="border:0;border-top:1px dashed var(--c-border);margin:12px 0">'+fmtText(getData('WUCHENG_MEN')[pMen].text);
    return s;
  }
  function contentGan() {
    let s = '<div style="font-size:18px;font-weight:bold">天干</div>';
    let tg0 = p.tian[0]||'', dg0 = p.di[0]||'';
    s += '<div style="margin:8px 0"><span style="font-weight:bold">天盘：</span>'+wxSpan(p.tian);
    if (getData('GAN_FULL')&&tg0&&getData('GAN_FULL')[tg0]) s += ' '+wxBadge(getData('GAN_FULL')[tg0].wx);
    s += '</div>';
    s += '<div style="margin:8px 0"><span style="font-weight:bold">地盘：</span>'+wxSpan(p.di);
    if (getData('GAN_FULL')&&dg0&&getData('GAN_FULL')[dg0]) s += ' '+wxBadge(getData('GAN_FULL')[dg0].wx);
    s += '</div>';
    s += '<div style="margin:8px 0"><span style="font-weight:bold">暗干：</span>'+wxSpan(ag)+'</div>';
    if (getData('GAN_FULL')&&tg0&&getData('GAN_FULL')[tg0]) s += '<details style="margin-top:8px"><summary style="font-weight:bold;cursor:pointer">天盘干详解('+p.tian[0]+')</summary>'+fmtText(getData('GAN_FULL')[tg0].text)+'</details>';
    if (getData('GAN_FULL')&&dg0&&dg0!==tg0&&getData('GAN_FULL')[dg0]) s += '<details style="margin-top:4px"><summary style="font-weight:bold;cursor:pointer">地盘干详解('+p.di[0]+')</summary>'+fmtText(getData('GAN_FULL')[dg0].text)+'</details>';
    if (getData('WUCHENG_SANQI')&&tg0&&getData('WUCHENG_SANQI')[tg0]) s += '<details style="margin-top:4px"><summary style="font-weight:bold;cursor:pointer;color:var(--c-theme)">三奇六仪('+p.tian[0]+')</summary>'+fmtText(getData('WUCHENG_SANQI')[tg0].text)+'</details>';
    return s;
  }
  function contentGeju() {
    let tg0 = p.tian[0]||'', dg0 = p.di[0]||'';
    let key = tg0 + dg0;
    let s = '<div style="font-size:18px;font-weight:bold">格局：'+key+'</div>';
    s += '<div style="color:var(--c-text-4);margin:4px 0">天盘'+tg0+' + 地盘'+dg0+'</div>';
    if (getData('GEJU_81') && getData('GEJU_81')[key]) {
      s += fmtText(getData('GEJU_81')[key].text);
    } else {
      s += '<p style="margin:8px 0;color:var(--c-text-4)">该组合无对应格局记录（甲为值符，隐于旬首之下）</p>';
    }
    // Also show 天干克应 for 天盘干 as reference below
    if (getData('WUCHENG_GANKEYING') && tg0 && getData('WUCHENG_GANKEYING')[tg0]) {
      s += '<hr style="border:0;border-top:1px dashed var(--c-border);margin:12px 0">';
      s += '<details><summary style="font-weight:bold;cursor:pointer;color:var(--c-theme)">天干克应参考('+tg0+')</summary>'+fmtText(getData('WUCHENG_GANKEYING')[tg0].text)+'</details>';
    }
    return s;
  }

    // 视觉结构与原版完全一致, 仅移除所有内联 onclick 属性(事件在下方 DOM 绑定)
    const h = '<div style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center">'
      + '<div style="position:relative;background:var(--c-bg);border-radius:12px;padding:20px;max-width:520px;width:92vw;max-height:var(--vh88,88vh);overflow-y:auto;font-size:14px;line-height:1.9;color:var(--c-text);cursor:default">'
      + '<span style="position:sticky;top:0;float:right;width:32px;height:32px;line-height:30px;text-align:center;background:var(--c-bg);border-radius:50%;font-size:18px;color:var(--c-text-4);cursor:pointer;z-index:10;margin:-8px -8px 0 0">&times;</span>'
      + '<div id="' + tabId + '_tabs" style="text-align:center;margin-bottom:12px;border-bottom:1px solid var(--c-border);padding-bottom:10px">' + tabs + '</div>'
      + '<div id="' + tabId + '_gong" class="ptab">' + contentGong() + '</div>'
      + '<div id="' + tabId + '_shen" class="ptab" style="display:none">' + contentShen() + '</div>'
      + '<div id="' + tabId + '_xing" class="ptab" style="display:none">' + contentXing() + '</div>'
      + '<div id="' + tabId + '_men" class="ptab" style="display:none">' + contentMen() + '</div>'
      + '<div id="' + tabId + '_gan" class="ptab" style="display:none">' + contentGan() + '</div>'
      + '<div id="' + tabId + '_geju" class="ptab" style="display:none">' + contentGeju() + '</div>'
      + '</div></div>';

    const tpl = document.createElement('template');
    tpl.innerHTML = h;
    const overlay = tpl.content.firstElementChild;
    document.body.appendChild(overlay);
    // 取当前宫格屏幕矩形作为空间来源, 打开从宫格展开、关闭缩回宫格(jsdom 全 0 矩形自动回退默认入场)
    let originRect = null;
    const gongEl = document.getElementById('gong' + g);
    if (gongEl && typeof gongEl.getBoundingClientRect === 'function') {
      const gr = gongEl.getBoundingClientRect();
      if (gr && gr.width > 0 && gr.height > 0) {
        originRect = { left: gr.left, top: gr.top, width: gr.width, height: gr.height, bottom: gr.bottom };
      }
    }
    playDialogEnter(overlay, originRect);
    let popLayer = null;
    const closeOverlay = () => {
      if (popLayer) { popLayer(); popLayer = null; }
      playDialogExit(overlay, () => { if (overlay.parentNode) overlay.remove(); }, 150, originRect);
    };
    popLayer = pushDismissLayer(closeOverlay, () => !!overlay.parentNode);

    // 标签切换逻辑(与原 switchPalaceTab 样式行为一致, 收在组件闭包内不再挂 window)
    const tabsEl = document.getElementById(tabId + '_tabs');
    function switchTab(id) {
      if (!tabsEl) return;
      const container = tabsEl.parentNode;
      const all = container.querySelectorAll('.ptab');
      for (let a = 0; a < all.length; a++) all[a].style.display = 'none';
      const allT = container.querySelectorAll('[id^="tab_"]');
      for (let t = 0; t < allT.length; t++) { allT[t].style.background = 'var(--c-gray-bg)'; allT[t].style.color = 'var(--c-text-2)'; }
      const el = container.querySelector('#' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (el) { el.style.display = 'block'; playSoftFadeIn(el); }
      const tb = container.querySelector('#tab_' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (tb) { tb.style.background = 'var(--c-theme)'; tb.style.color = '#fff'; }
    }

    // 事件委托: 点击标签切换内容页(阻止冒泡到遮罩)
    tabsEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const span = e.target.closest('span[id^="tab_"]');
      if (!span || !tabsEl.contains(span)) return;
      switchTab(span.id.slice(4));
    });

    // 关闭按钮 ×(原生事件监听, 桌面 CSP 下可靠响应)
    const closeBtn = tabsEl ? tabsEl.previousElementSibling : null;
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeOverlay();
      });
    }

    // 遮罩背景点击关闭; 内容区点击不冒泡关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeOverlay();
    });
  }

  return { showPalace };
}
