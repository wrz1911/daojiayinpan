/** 关于弹窗 —— UI 层 ESM 模块(由 yinpan_app.js 迁出, 第 23 轮) */
import { logErr } from './error-log.js';
import { pushDismissLayer } from './dismiss-stack.js';
import { playDialogExit } from './motion.js';
import { playSoftFadeIn } from './motion.js';
import { lightTap } from './haptics.js';

// === 关于弹窗 ===
const APP_VERSION = '1.6.0';
const APP_AUTHOR = '地天泰';
const APP_REPO = 'github.com/wrz1911/daojiayinpan';
export function showAbout() {
  try {
    let old = document.getElementById('aboutDlg');
    if (old) old.parentNode.removeChild(old);
    let dlg = document.createElement('div');
    dlg.id = 'aboutDlg';
    dlg.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);z-index:10002;display:flex;align-items:center;justify-content:center';
    // 快捷键提示只在精确指针(鼠标/触控板)下显示 —— 触屏设备没有物理键盘
    const kbdHint = (window.matchMedia && window.matchMedia('(pointer: fine)').matches)
      ? '<div style="font-size:12px;color:var(--c-text-3);margin-top:12px;padding-top:10px;border-top:1px solid var(--c-border);line-height:1.9">'
        + '<b>键盘快捷键</b><br>1–6 切换盘型 &nbsp;·&nbsp; ← → 调整时辰<br>'
        + 'Ctrl+S 保存 &nbsp;·&nbsp; Ctrl+H 排盘历史 &nbsp;·&nbsp; Esc 关闭弹窗</div>'
      : '';
    dlg.innerHTML = '<div class="about-card" style="background:var(--c-bg);border-radius:12px;padding:20px;max-width:340px;width:88%;text-align:center">' +
      '<div style="font-size:18px;font-weight:bold;margin-bottom:4px">道家阴盘奇门遁甲</div>' +
      '<div class="about-ver" style="font-size:13px;color:var(--c-text-3);margin-bottom:14px">v' + APP_VERSION + '</div>' +
      '<div style="font-size:14px;line-height:1.9;color:var(--c-text)">作者: ' + APP_AUTHOR + '</div>' +
      '<div style="font-size:14px;line-height:1.9;color:var(--c-text)">开源项目地址:<br><span style="color:var(--c-theme)">https://' + APP_REPO + '</span></div>' +
      kbdHint +
      '<button id="aboutCloseBtn" style="margin-top:16px;padding:8px 32px;border:1px solid var(--c-border);border-radius:20px;background:var(--c-bg);color:var(--c-text);font-size:14px;cursor:pointer">关闭</button>' +
      '</div>';
    document.body.appendChild(dlg);
    playSoftFadeIn(dlg.firstElementChild, 12, 250);
    let popLayer = null;
    const closeDlg = () => {
      lightTap();
      if (popLayer) { popLayer(); popLayer = null; }
      playDialogExit(dlg, () => { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); });
    };
    popLayer = pushDismissLayer(closeDlg, () => !!dlg.parentNode);
    dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });
    document.getElementById('aboutCloseBtn').addEventListener('click', closeDlg);
  } catch(e){ logErr('about', e && e.message); }
}
