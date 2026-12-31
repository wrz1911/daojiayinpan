/**
 * 底部固定操作栏(#bottomBar: 排盘历史 / 关于 / 保存) —— UI 层 ESM 模块(第 23 轮)
 * 存档键名从 ./storage-panel.js import(STORAGE_KEY 单一来源), 点击行为由调用方注入回调。
 */
import { STORAGE_KEY } from './storage-panel.js';
import { logErr } from './error-log.js';

export function renderBottomBar(opts) {
  try {
    let bar = document.getElementById('bottomBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'bottomBar';
      bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;height:44px;background:var(--c-bg);border-top:1px solid var(--c-border);display:flex;align-items:center;justify-content:space-around;z-index:9999;padding-bottom:env(safe-area-inset-bottom,0);max-width:600px;margin:0 auto;pointer-events:auto';
      let md = document.getElementById('mainDIV') || document.body;
      if (md) md.appendChild(bar);
    }
    let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    const { getSaveMode, onHistory, onSave, onAbout } = opts;
    const _m = getSaveMode();
    let cnt = _m ? saved.filter(r => r.mode === _m).length : saved.length;
    bar.innerHTML = '';
    let hb = document.createElement('span');
    hb.id = 'barHistoryBtn';
    hb.style.cssText = 'cursor:pointer;color:var(--c-text-2);font-size:14px;display:flex;align-items:center;gap:4px';
    hb.innerHTML = '<span style="font-size:16px">&#128196;</span>排盘历史'+(cnt>0?' ('+cnt+')':'');
    hb.addEventListener('click', function(e){e.stopPropagation();onHistory();});
    let sb = document.createElement('span');
    sb.id = 'barSaveBtn';
    sb.style.cssText = 'cursor:pointer;color:var(--c-theme);font-size:14px;display:flex;align-items:center;gap:4px';
    sb.innerHTML = '<span style="font-size:16px">&#128190;</span>保存';
    sb.addEventListener('click', function(e){e.stopPropagation();onSave();});
    let ab = document.createElement('span');
    ab.id = 'barAboutBtn';
    ab.style.cssText = 'cursor:pointer;color:var(--c-text-2);font-size:14px;display:flex;align-items:center;gap:4px';
    ab.innerHTML = '<span style="font-size:16px">&#8505;</span>关于';
    ab.addEventListener('click', function(e){e.stopPropagation();onAbout();});
    bar.appendChild(hb);
    bar.appendChild(ab);
    bar.appendChild(sb);
  } catch(e){ logErr('bottomBar', e && e.message); }
}
