/**
 * 金口诀 / 玄女十六字诀说明弹窗 —— UI 层 ESM 模块(第二阶段第 18 轮)
 * 由 yinpan_app.js 迁出的 _showHelpDlg / showJinKouHelp / showXuanNvHelp。
 * 文案数据分别来自纯 ESM 数据模块 ./help-jk-data.js(14 章懒加载目录)与 ./help-xn-data.js。
 * 原生事件绑定: 目录跳转(支持 lazy 单章渲染与非 lazy 滚动定位) / 右上角关闭 / 点击遮罩关闭。
 */
import { logErr } from './error-log.js';
import { pushDismissLayer } from './dismiss-stack.js';
import { playDialogExit, playSoftFadeIn } from './motion.js';
import { JK_HELP } from './help-jk-data.js';
import { XN_HELP } from './help-xn-data.js';

export function showHelpDialog(dlgId, DATA) {
  try {
    const old = document.getElementById(dlgId);
    if (old) old.remove();
    const item = o => {
      const rows = [];
      if (o.y) rows.push('<div><b style="color:var(--wx-jin)">本义　</b>' + o.y + '</div>');
      if (o.c && o.c.length) rows.push('<div style="margin:9px 0 3px"><b style="color:var(--wx-jin)">组合断法</b></div>'
        + o.c.map(x => '<div style="margin:2px 0 2px 11px;text-indent:-11px">· ' + x + '</div>').join(''));
      if (o.f) rows.push('<div style="margin:9px 0 3px"><b style="color:var(--wx-jin)">方位取象</b></div><div style="margin-left:11px">' + o.f + '</div>');
      if (o.b) rows.push('<div style="margin:9px 0 3px"><b style="color:var(--wx-jin)">布局用法</b></div><div style="margin-left:11px">' + o.b + '</div>');
      return '<div style="margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--c-border)">'
        + '<div style="font-size:19px;font-weight:bold;color:var(--wx-jin);margin-bottom:6px">' + o.z
        + '<span style="font-size:11px;font-weight:normal;color:var(--c-text-4);margin-left:8px">' + o.wx + '</span></div>'
        + rows.join('') + '</div>';
    };
    const renderBlock = (bi, withId) => {
      const b = DATA.blocks[bi];
      const inner = b.items
        ? b.items.map(item).join('')
        : b.rows.map(x => '<div style="margin:3px 0 3px 11px;text-indent:-11px">· ' + x + '</div>').join('');
      return '<div' + (withId ? ' id="' + dlgId + '-s' + bi + '"' : '') + ' style="margin-bottom:' + (bi === DATA.blocks.length - 1 ? '8' : '22') + 'px">'
        + '<div style="font-size:16px;font-weight:bold;color:var(--c-text);border-left:3px solid var(--wx-jin);padding-left:8px;margin-bottom:10px">' + b.t + '</div>'
        + inner + '</div>';
    };
    // 教材条数上万, 一次性上屏会卡死移动端: lazy 时只渲染当前章, 由目录切换
    const body = DATA.lazy
      ? '<div id="' + dlgId + '-body">' + renderBlock(0, false) + '</div>'
      : DATA.blocks.map((b, bi) => renderBlock(bi, true)).join('');
    // 目录: DATA.toc 为真时在正文前插入可点击的章节索引
    let toc = '';
    if (DATA.toc) {
      const links = DATA.blocks.map((b, bi) =>
        '<span data-help-bi="' + bi + '" ' +
        'style="display:inline-block;margin:2px 4px 2px 0;padding:3px 9px;border:1px solid var(--c-border);' +
        'border-radius:5px;font-size:12.5px;color:var(--c-text);cursor:pointer;white-space:nowrap">' + b.t + '</span>'
      ).join('');
      toc = '<div style="margin-bottom:16px;padding:10px;background:var(--c-gray-bg);border-radius:8px">' +
        '<div style="font-size:13px;font-weight:bold;color:var(--c-gold);margin-bottom:6px">目录</div>' +
        '<div class="help-toc-links" style="line-height:2">' + links + '</div></div>';
    }
    const head = '<div style="text-align:center;margin-bottom:16px">'
        + '<div style="font-size:18px;font-weight:bold;color:var(--wx-jin)">' + (DATA.title || '') + '</div>'
        + '<div style="font-size:12px;color:var(--c-text-4);margin-top:4px;line-height:1.7">' + DATA.head + '</div></div>';
    const h = '<div id="' + dlgId + '" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center">'
      + '<div style="position:relative;background:var(--c-bg);border-radius:12px;padding:20px;max-width:520px;width:92vw;max-height:var(--vh88,88vh);overflow-y:auto;font-size:14px;line-height:1.9;color:var(--c-text);cursor:default">'
      + '<span data-help-close="1" style="position:sticky;top:0;float:right;width:32px;height:32px;line-height:30px;text-align:center;background:var(--c-bg);border-radius:50%;font-size:18px;color:var(--c-text-4);cursor:pointer;z-index:10;margin:-8px -8px 0 0">&times;</span>'
      + head + toc + body
      + '</div></div>';
    const holder = document.createElement('div');
    holder.innerHTML = h;
    const root = holder.firstChild;
    root._data = DATA;
    document.body.appendChild(root);
    let popLayer = null;
    const closeRoot = () => {
      if (popLayer) { popLayer(); popLayer = null; }
      playDialogExit(root, () => root.remove());
    };
    popLayer = pushDismissLayer(closeRoot, () => document.body.contains(root));
    // 初始默认展示第 0 章, 同步点亮第一章目录高亮
    const firstLink = root.querySelector('[data-help-bi="0"]');
    if (firstLink) firstLink.setAttribute('data-help-on', '1');

    // 原生事件绑定(替代原内联 onclick 与 window._helpGo): 目录跳转 / 关闭按钮 / 遮罩关闭
    root.addEventListener('click', (e) => {
      if (e.target === root) { closeRoot(); return; }
      const closeEl = e.target.closest('[data-help-close]');
      if (closeEl) { e.stopPropagation(); closeRoot(); return; }
      const link = e.target.closest('[data-help-bi]');
      if (!link) return;
      e.stopPropagation();
      const bi = parseInt(link.getAttribute('data-help-bi'), 10);
      if (!DATA.blocks[bi]) return;
      // 同步目录当前章选中高亮(纯属性驱动 CSS, 不改内联颜色字符串)
      const prevOn = root.querySelector('[data-help-on="1"]');
      if (prevOn) prevOn.removeAttribute('data-help-on');
      link.setAttribute('data-help-on', '1');
      const sc = root.querySelector('div[style*="overflow-y"]');
      if (DATA.lazy) {
        const box = document.getElementById(dlgId + '-body');
        if (box) { box.innerHTML = renderBlock(bi, false); playSoftFadeIn(box, 6, 200); }
        if (sc) sc.scrollTop = 0;
      } else {
        const t = document.getElementById(dlgId + '-s' + bi);
        if (t && sc) sc.scrollTop = t.offsetTop - 8;
      }
    });
  } catch (e) { logErr('xnHelp', e && e.message); }
}

export function showXuanNvHelp() { showHelpDialog('xnHelpDlg', XN_HELP); }
export function showJinKouHelp() { showHelpDialog('jkHelpDlg', JK_HELP); }
