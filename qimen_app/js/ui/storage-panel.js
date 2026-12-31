/**
 * 存档、排盘历史与底部滑出面板 —— UI 层 ESM 模块(第二阶段第 19 轮)
 * 由 yinpan_app.js 迁出的持久存储(localStorage + Tauri 文件同步 + JSON 导出/导入)、
 * 底部滑出面板(#sheetOverlay/#bottomSheet)、保存排盘、历史列表过滤/删除/回放。
 *
 * 数据兼容承诺(铁律唯一边界): localStorage['qimen_saved'] 的键名、记录字段结构、
 * 心盘 _xp* 字段、老版命理记录从 html 文本节点回读 name/gender 的规则均原样保持。
 * 跨模块状态(Y/M/D/hr/mn, _saveMode, _xju*, _mlVals, 心盘 _xp* 闭包状态)仍由主文件持有,
 * 本模块只通过显式注入的读取器/写回回调访问, 不读写 window 业务全局(平台桥 __TAURI__/Capacitor 除外)。
 */
import { logErr } from './error-log.js';
import { escHtml } from './format-util.js';
import { pushDismissLayer } from './dismiss-stack.js';
import { playSoftFadeIn, playTextFadeIn, prefersReducedMotion } from './motion.js';
import { showToast } from './toast.js';
import { lightTap } from './haptics.js';
import { sanitizeImportedRecords } from './import-guard.js';

// 历史抽屉内的筛选标签状态(仅影响抽屉显示, 与「当前盘保存 mode」完全隔离):
// 原实现直接改写宿主 _saveMode, 导致在抽屉点「全部/刻盘」筛选后保存记录 mode 被污染为空或错值、回放切错盘型。
let _historyFilter = '';
let _sheetHeightAnim = null;   // 筛选切换抽屉高度伸缩动画句柄(重切时取消上一次未完成动画)

export const STORAGE_KEY = 'qimen_saved';
const STORAGE_FILE = 'backups.json';
const STORAGE_DIR = 'qimen';

let _sheetLayerPop = null;
let _sheetCloseTimers = [];

function _clearSheetCloseTimers() {
  for (const t of _sheetCloseTimers) clearTimeout(t);
  _sheetCloseTimers = [];
}

function _laterHide(el, prop, val, ms) {
  const t = setTimeout(() => {
    const i = _sheetCloseTimers.indexOf(t);
    if (i !== -1) _sheetCloseTimers.splice(i, 1);
    if (el) el.style[prop] = val;
  }, ms);
  if (t && typeof t.unref === 'function') t.unref();
  _sheetCloseTimers.push(t);
}

export function createStoragePanel(deps) {
  const {
    getTime, getPanType, setPanType, restoreTime,
    getSaveMode, getXju, setXju, getMlVals, setMlVals,
    getXpRecord, restoreXp, getNongliFull, getPalaces, getShenAbbr,
    renderBottomBar, bindActionButtons, fixAlign,
    syncReplayState, onReplayAuxSync,
    mingliChart, renderMingli, renderMingliInputs, mingliYun, mingliFixLayout, setMingliData,
  } = deps;

// === 持久存储: localStorage + Tauri文件(PC) + 导出/导入(Android通用) ===

async function _fsWrite(data) {
  if (!window.__TAURI__) return;
  try {
    const {writeTextFile, mkdir, exists} = window.__TAURI__.fs;
    const {documentDir, join} = window.__TAURI__.path;
    const dir = await join(await documentDir(), STORAGE_DIR);
    const fp = await join(dir, STORAGE_FILE);
    if (!(await exists(dir))) await mkdir(dir, {recursive:true});
    await writeTextFile(fp, data);
  } catch(e){ logErr('fsWrite', (e && e.message) ? e.message : String(e)); }
}

async function _fsRead() {
  if (!window.__TAURI__) return null;
  try {
    const {readTextFile, exists} = window.__TAURI__.fs;
    const {documentDir, join} = window.__TAURI__.path;
    const fp = await join(await documentDir(), STORAGE_DIR, STORAGE_FILE);
    if (!(await exists(fp))) return null;
    return await readTextFile(fp);
  } catch (e) { logErr('fsRead', (e && e.message) ? e.message : String(e)); return null; }
}

async function _syncToFile() {
  let data = localStorage.getItem(STORAGE_KEY) || '[]';
  await _fsWrite(data);
}

async function _syncFromFile() {
  let txt = await _fsRead();
  if (txt) {
    try {
      let d = JSON.parse(txt);
      // 仅当文件是"非空数组"才覆盖本地: 备份为空(写入失败/被清空)时覆盖会把主存存档抹掉
      if (Array.isArray(d) && d.length > 0) { localStorage.setItem(STORAGE_KEY, txt); return d; }
    } catch(e){ logErr('syncFromFile', e && e.message); }
  }
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

// === 底部滑出面板 ===
function _ensureSheet() {
  let overlay = document.getElementById('sheetOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sheetOverlay';
    overlay.style.cssText = 'display:none;position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.3);z-index:200;transition:opacity 0.25s';
    overlay.onclick = _closeSheet;
    document.body.appendChild(overlay);
  }
  let sheet = document.getElementById('bottomSheet');
  if (!sheet) {
    sheet = document.createElement('div');
    sheet.id = 'bottomSheet';
    sheet.style.cssText = 'position:fixed;bottom:0;left:50%;transform:translateX(-50%) translateY(100%);width:100%;max-width:600px;max-height:var(--vh70,70vh);background:var(--c-bg);border-radius:14px 14px 0 0;z-index:10000;overflow-y:auto;transition:transform 0.3s ease;padding-bottom:env(safe-area-inset-bottom,0)';
    document.body.appendChild(sheet);
  }
  return {overlay, sheet};
}

function _openSheet(html) {
  // 若上一次关闭动画的延迟隐藏 timer 尚未到期, 必须先作废, 否则 250/300ms 后旧 timer 会把新打开的抽屉强行 display:none
  _clearSheetCloseTimers();
  let {overlay, sheet} = _ensureSheet();
  sheet.innerHTML = html;
  overlay.style.display = 'block';
  overlay.style.opacity = '0';
  sheet.style.display = 'block';
  if (_sheetLayerPop) { _sheetLayerPop(); _sheetLayerPop = null; }
  _sheetLayerPop = pushDismissLayer(() => _closeSheet(), () => sheet.style.display === 'block');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
      sheet.style.transform = 'translateX(-50%) translateY(0)';
    });
  });
}

function _closeSheet() {
  _clearSheetCloseTimers();
  // 关闭抽屉时主动 blur 聚焦输入框使手机软键盘同步收起, 与抽屉落回原位动作整齐同步
  try { const act = document.activeElement; if (act && typeof act.blur === 'function' && (act.tagName === 'INPUT' || act.tagName === 'TEXTAREA')) act.blur(); } catch {}
  if (_sheetLayerPop) { const pop = _sheetLayerPop; _sheetLayerPop = null; pop(); }
  let overlay = document.getElementById('sheetOverlay');
  let sheet = document.getElementById('bottomSheet');
  const isOpen = (overlay && overlay.style.display === 'block') || (sheet && sheet.style.display === 'block');
  if (isOpen) lightTap();
  if (overlay) { overlay.style.opacity = '0'; _laterHide(overlay, 'display', 'none', 250); }
  if (sheet) { sheet.style.transform = 'translateX(-50%) translateY(100%)'; _laterHide(sheet, 'display', 'none', 300); }
}

function savePan() {
  try {
  let panWrap = document.getElementById('panWrap');
  if (!panWrap) return;
  let defaultName = '';
  // 命理模块(panType 6): 保存时默认用「姓名」框的内容作事项名称
  if (getPanType() === 6 && getMlVals() && getMlVals().name) defaultName = getMlVals().name;
  let h = '<div style="padding:16px 16px 8px">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
    '<span style="font-weight:bold;font-size:16px">保存排盘</span>' +
    '<span id="sheetCloseX" style="cursor:pointer;font-size:20px;color:var(--c-text-4)">&times;</span>' +
    '</div>' +
    '<div style="margin-bottom:8px"><span style="font-size:12px;color:var(--c-text-4)">输入事项</span></div>' +
    '<input id="sheetSaveName" placeholder="请输入事项名称" style="width:100%;padding:10px;border:1px solid var(--c-border);border-radius:8px;font-size:15px;outline:none;box-sizing:border-box" value="'+defaultName.replace(/"/g,'&quot;')+'" autofocus>' +
    '<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end">' +
    '<span id="sheetCancelBtn" style="cursor:pointer;padding:8px 16px;border-radius:8px;color:var(--c-text-2);font-size:14px">取消</span>' +
    '<span id="sheetSaveBtn" style="cursor:pointer;padding:8px 24px;border-radius:8px;background:var(--c-btn-bg);color:var(--c-btn-fg);font-size:14px">保存</span>' +
    '</div></div>';
  _openSheet(h);
  // 绑定事件
  let closeX = document.getElementById('sheetCloseX');
  let cancelBtn = document.getElementById('sheetCancelBtn');
  let saveBtn = document.getElementById('sheetSaveBtn');
  if (closeX) closeX.onclick = _closeSheet;
  if (cancelBtn) cancelBtn.onclick = _closeSheet;
  if (saveBtn) saveBtn.onclick = _doSave;
  // 原生输入手感: 事项输入框按 Enter 直接保存; 中文拼音输入法 composition 选字中的 Enter(keyCode 229)不触发保存
  const nameInput = document.getElementById('sheetSaveName');
  if (nameInput) {
    nameInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        _doSave();
      }
    });
  }
  setTimeout(() => {
    let inp = document.getElementById('sheetSaveName');
    if (inp) { inp.focus(); inp.select(); }
  }, 350);
  }catch(e){ logErr('doSave', e && e.message); }
}

function _doSave() {
  try {
  let inp = document.getElementById('sheetSaveName');
  let newTitle = (inp ? inp.value : '') || '未命名';
  let panWrap = document.getElementById('panWrap');
  if (!panWrap) { _closeSheet(); return; }
  let panHTML = panWrap.innerHTML;
  // 时间串由 getTime() 的完整年月日时分生成, 农历取 panState().nongliFull(getNongliFull 读取器), 不读 DOM innerText
  const { Y, M, D, hr, mn } = getTime();
  let _p2 = function(v){ return String(v).padStart(2,'0'); };
  let timeStr = Y+'-'+_p2(M)+'-'+_p2(D)+' '+_p2(hr)+':'+_p2(mn)+':00';
  if (getNongliFull()) timeStr += ' ('+getNongliFull()+')';
  /* 命理记录把性别/姓名一起存进 params: 回放时按同一组参数重算并同步 setMingliData 数据对象。 */
  let _mlGEl = document.getElementById('mlGender'), _mlNEl = document.getElementById('mlName');
  const { deg: _xjuDegSaved, year: _xjuYearSaved } = getXju();
  let params = {year:Y, month:M, day:D, hour:hr, minute:mn, panType:getPanType(),
                gender: _mlGEl ? _mlGEl.value : (getMlVals() ? getMlVals().gender : '男'),
                name: _mlNEl ? _mlNEl.value : (getMlVals() ? getMlVals().name : '')};
  if (getPanType() === 4) {
    let sdEl=document.getElementById('selShanXiangDeg'), syEl=document.getElementById('selShanXiangYear');
    params._xjuDegSaved = _xjuDegSaved || (sdEl?sdEl.value:'');
    params._xjuYearSaved = _xjuYearSaved || (syEl?syEl.value:'');
    params._sxYear = syEl ? syEl.value : Y;
  }
  let record = {
    title: newTitle.trim(), time: timeStr, mode: getSaveMode(),
    params: params, html: panHTML,
    date: new Date().toISOString(),
    zhiFu: getPalaces() ? (() => {for(let g in getPalaces()){let p=getPalaces()['gong'+g];if(p&&p.shen&&getShenAbbr()&&getShenAbbr()[p.shen]==='符')return{shen:p.shen,star:p.xing,men:p.men,gong:parseInt(g)};}return null;})() : null
  };
  if (getPanType() === 3) {
    Object.assign(record, getXpRecord());
  }
  try {
    let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    saved.unshift(record);
    if (saved.length > 100) saved = saved.slice(0, 100);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    _syncToFile();
    renderBottomBar();
    _closeSheet();
    showToast('已保存到排盘历史');
  } catch(e) { alert('保存失败: '+e.message); }
  } catch(e) { alert('_doSave错误: '+e.message); }
}

function showSavedList() {
  let sheet = document.getElementById('bottomSheet');
  if (sheet && sheet.style.display === 'block') { _closeSheet(); return; }
  // 每次从底栏打开抽屉默认筛选当前盘型(与原默认视图一致), 之后抽屉内切换只改私有 _historyFilter
  _historyFilter = getSaveMode() || '';
  _renderHistorySheet();
}

function _renderHistorySheet(isRefresh = false) {
  try {
    let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    let modeLabels = {shi:'时盘', ke:'刻盘', xin:'心盘', shanxiang:'山向', chuanren:'穿壬', mingli:'命理'};
    let filtered = _historyFilter ? saved.filter(r => r.mode === _historyFilter) : saved;
    let headHtml = '<div style="padding:16px 16px 0">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<span style="font-weight:bold;font-size:16px">排盘历史 <span id="sheetCountLabel" style="font-size:11px;color:var(--c-text-4)">('+filtered.length+'条'+(filtered.length!==saved.length?'/共'+saved.length+'条':'')+')</span></span>' +
      '<span style="display:flex;gap:10px;align-items:center">' +
      '<span id="sheetExport" style="cursor:pointer;color:var(--c-theme);font-size:12px">导出</span>' +
      '<span id="sheetImport" style="cursor:pointer;color:var(--c-theme);font-size:12px">导入</span>' +
      '<span id="sheetCloseX2" style="cursor:pointer;font-size:20px;color:var(--c-text-4)">&times;</span>' +
      '</span></div>';
    headHtml += '<div id="sheetFilters" style="padding:6px 0;display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--c-gray-bg);margin-bottom:4px">';
    let allModes = [{k:'',v:'全部'},{k:'shi',v:'时盘'},{k:'ke',v:'刻盘'},{k:'xin',v:'心盘'},{k:'shanxiang',v:'山向'},{k:'chuanren',v:'穿壬'},{k:'mingli',v:'命理'}];
    allModes.forEach(m => {
      let isActive = _historyFilter === m.k;
      headHtml += '<span class="sheetFilterBtn" data-mode="'+m.k+'" style="cursor:pointer;padding:2px 8px;border-radius:10px;font-size:12px;'+(isActive?'background-color:var(--c-btn-bg);color:var(--c-btn-fg)':'background-color:var(--c-bg);color:var(--c-text-2)')+'">'+m.v+'</span>';
    });
    headHtml += '</div></div>';
    // 下方列表/空状态独立包裹: 筛选切换时只更新主体, 复用标题与胶囊节点让 CSS 颜色过渡生效
    let bodyHtml = '';
    if (!filtered.length) {
      // 精致玉青空状态: 区分「从未保存过记录」与「当前筛选分类下无记录」, 给新手明确指引; 主文案保留「暂无记录」
      const isAllEmpty = saved.length === 0;
      const tip = isAllEmpty ? '排好盘后点击底部「保存」, 即可收藏到这里随时回看' : '当前筛选分类下暂无记录, 可点击上方「全部」查看全部存档';
      const svg = '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true" style="margin:0 auto 10px;display:block;opacity:0.82">' +
        '<circle cx="24" cy="24" r="21" stroke="rgba(13,168,155,0.45)" stroke-width="1.2"/>' +
        '<circle cx="24" cy="24" r="17.5" stroke="rgba(222,173,104,0.65)" stroke-width="1" stroke-dasharray="2.5 3"/>' +
        '<circle cx="24" cy="24" r="10" fill="rgba(13,194,179,0.12)" stroke="#0db5a6" stroke-width="1.3"/>' +
        '<path d="M24 14 A10 10 0 0 1 24 34 A5 5 0 0 1 24 24 A5 5 0 0 0 24 14 Z" fill="#0db5a6" opacity="0.85"/>' +
        '<circle cx="24" cy="19" r="1.8" fill="#0db5a6"/><circle cx="24" cy="29" r="1.8" fill="#f6f3ec"/></svg>';
      bodyHtml += '<div class="sheet-empty" style="padding:24px 18px 28px;text-align:center">' + svg +
        '<div style="font-size:14px;font-weight:600;color:var(--c-text-2);margin-bottom:6px;text-align:center">暂无记录</div>' +
        '<div style="font-size:12px;color:var(--c-text-4);line-height:1.6;text-align:center">' + tip + '</div></div>';
    } else {
      bodyHtml += '<div style="padding:2px 16px 0;font-size:11px;color:var(--c-text-5);text-align:center">点击记录加载排盘</div>';
      bodyHtml += '<div id="sheetHistoryList" style="padding:0 16px">';
      filtered.forEach((r) => {
        let origIdx = saved.indexOf(r);
        let modeLabel = modeLabels[r.mode] || r.mode || '时盘';
        let d = r.date ? new Date(r.date) : null;
        let dStr = d ? (d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')) : '';
        bodyHtml += '<div style="padding:10px 0;display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--c-border);font-size:14px">' +
          '<span style="font-size:10px;color:#fff;background:var(--c-theme);padding:1px 5px;border-radius:3px;flex-shrink:0">'+modeLabel+'</span>' +
          '<span class="sheetLoadBtn" data-idx="'+origIdx+'" style="flex:1;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+escHtml(r.title)+'</span>' +
          '<span style="font-size:10px;color:var(--c-text-5);flex-shrink:0">'+dStr+'</span>' +
          '<span class="sheetDelBtn" data-idx="'+origIdx+'" style="color:var(--c-text-6);cursor:pointer;font-size:18px;flex-shrink:0;min-width:26px;text-align:center;padding:4px;box-sizing:border-box" title="删除">&times;</span></div>';
      });

      bodyHtml += '</div>';
    }
    let h = headHtml + '<div id="sheetHistoryBody">' + bodyHtml + '</div>';
    // 抽屉已打开时的筛选/删除刷新: 原地更新内容与重绑按钮, 抽屉保持原位不重新滑出、遮罩不闪 0->1、返回栈项不重建
    if (isRefresh) {
      const opened = document.getElementById('bottomSheet');
      if (opened && opened.style.display === 'block') {
        const countEl = document.getElementById('sheetCountLabel');
        const bodyEl = document.getElementById('sheetHistoryBody');
        if (countEl && bodyEl) {
          // 原地局部刷新: 复用标题与筛选胶囊节点(使 CSS 颜色过渡平滑生效, 不再瞬跳变色), 只换下方列表主体
          const oldH = opened.getBoundingClientRect().height;
          countEl.textContent = '(' + filtered.length + '条' + (filtered.length !== saved.length ? '/共' + saved.length + '条' : '') + ')';
          opened.querySelectorAll('#sheetFilters .sheetFilterBtn').forEach(fb => {
            const on = (fb.getAttribute('data-mode') || '') === _historyFilter;
            fb.style.backgroundColor = on ? 'var(--c-btn-bg)' : 'var(--c-bg)';
            fb.style.color = on ? 'var(--c-btn-fg)' : 'var(--c-text-2)';
          });
          bodyEl.innerHTML = bodyHtml;
          bindHistorySheetEvents();
          // 纯透明度淡入(无位移) + 抽屉高度平滑伸缩(防时盘多条与刻盘空状态切换时抽屉顶边瞬间塌缩/暴涨乱跳)
          playTextFadeIn(bodyEl, 170);
          const newH = opened.getBoundingClientRect().height;
          if (oldH > 0 && newH > 0 && Math.abs(newH - oldH) > 4 && !prefersReducedMotion() && typeof opened.animate === 'function') {
            try {
              if (_sheetHeightAnim) { try { _sheetHeightAnim.cancel(); } catch {} }
              // 不带 fill:forwards: 播完自动释放回 CSS auto 高度, 不锁死后续内容变化
              _sheetHeightAnim = opened.animate([{ height: oldH + 'px' }, { height: newH + 'px' }], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
            } catch { _sheetHeightAnim = null; }
          }
        } else {
          opened.innerHTML = h;
          bindHistorySheetEvents();
          playSoftFadeIn(document.getElementById('sheetHistoryList') || opened, 6, 180);
        }
        return;
      }
    }
    _openSheet(h);
    bindHistorySheetEvents();
  } catch { _openSheet('<div style="padding:20px;color:var(--c-text-4)">加载失败</div>'); }
}

function bindHistorySheetEvents() {
  try {
    let cx = document.getElementById('sheetCloseX2');
    let ex = document.getElementById('sheetExport');
    let im = document.getElementById('sheetImport');
    if (cx) cx.onclick = _closeSheet;
    if (ex) ex.onclick = function(){
      _closeSheet(); _doExport();
    };
    if (im) im.onclick = _importJSON;
    // 过滤标签
    let fbs = document.querySelectorAll('#sheetFilters .sheetFilterBtn');
    fbs.forEach(fb => {
      fb.onclick = function() { _filterHistory(this.getAttribute('data-mode')||''); };
    });
    // 加载按钮
    let lbs = document.querySelectorAll('#sheetHistoryList .sheetLoadBtn');
    lbs.forEach(lb => {
      lb.onclick = function() { loadSaved(parseInt(this.getAttribute('data-idx')||'0')); };
    });
    // 删除按钮: confirm确认
    let dbs = document.querySelectorAll('#sheetHistoryList .sheetDelBtn');
    dbs.forEach(db => {
      db.onclick = function() {
        if (confirm('确认删除这条记录？')) {
          _delRecord(parseInt(this.getAttribute('data-idx')||'0'));
        }
      };
    });
  } catch(e) { logErr('bindHistorySheet', e && e.message); }
}

function _delRecord(idx) {
  let sl = JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
  sl.splice(idx, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sl));
  _syncToFile();
  renderBottomBar();
  _renderHistorySheet(true);
}

function _filterHistory(mode) {
  _historyFilter = mode || '';
  _renderHistorySheet(true);
}

function loadSaved(i) {
  try {
    let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    let r = saved[i];
    if (!r) return;
    // 恢复时间选择器
    let p = r.params || {};
    restoreTime(p);
    // 自动切换到对应模块
    let modeMap = {shi:1, ke:2, xin:3, shanxiang:4, chuanren:5, mingli:6};
    let ptNum = parseInt(p.panType, 10);
    let targetType = (ptNum >= 1 && ptNum <= 6) ? ptNum : (modeMap[r.mode] || 1);
    if (targetType !== getPanType()) {
      let radio = document.querySelector('input[name="panType"][value="'+targetType+'"]');
      if (radio) { radio.checked = true; setPanType(targetType); }
    }
    // 恢复山向年/度
    if (r.mode === 'shanxiang') {
      const _xjuDegNew = p._xjuDegSaved || '';
      setXju(_xjuDegNew, p._xjuYearSaved || '0');
      let syEl=document.getElementById('selShanXiangYear'), sdEl=document.getElementById('selShanXiangDeg');
      if (syEl) syEl.value = p._sxYear || p.year || getTime().Y;
      if (sdEl && _xjuDegNew) sdEl.value = _xjuDegNew;
    }
    document.getElementById('panWrap').innerHTML = r.html;
    /* ★ 命理盘: 上面这行只恢复了**视觉**。数据对象 window._mlData 仍由上一次 doMingli
       写入(即"当前"那张盘), 而大运格的内联属性、流年/流月/流日的事件委托全都读它 ——
       于是回放 A(当前是 B)后点大运/流年/流月会去改 B 的表: 流年表被整表换成 B 的十年、
       lnIdx 被写坏, 盘面 A/B 混拼且**无任何报错**(静默错乱)。
       这里按记录的 params 重算并把 DOM 一并重绘, 让两者同源。
       老记录可能没有 gender/name(乃至没有完整时间) → 从存档 html 里的
       id="name"/id="gender" 回读, 再退回当前面板值/默认值; 任何异常都不外抛。 */
    let replayMlData = null;
    if (r.mode === 'mingli') {
      try {
        const { Y, M, D, hr, mn } = getTime(); // 此处已在 restoreTime(p) 之后, 取回最新时间
        let hp = {};
        if (r.html) {
          let mN = /id="name"[^>]*>([^<]*)</.exec(r.html);
          let mG = /id="gender"[^>]*>([^<]*)</.exec(r.html);
          if (mN) hp.name = mN[1];
          if (mG) hp.gender = mG[1];
        }
        let mp = {
          year: p.year || Y, month: (p.month != null ? p.month : M),
          day: p.day || D, hour: (p.hour != null ? p.hour : hr),
          minute: (p.minute != null ? p.minute : mn),
          gender: p.gender || hp.gender || (getMlVals() && getMlVals().gender) || '男',
          name: p.name || hp.name || (getMlVals() && getMlVals().name) || ''
        };
        let d2 = mingliChart({ ...mp, nowYear: new Date().getFullYear() });
        replayMlData = d2;
        setMingliData(d2);
        setMlVals({name: mp.name, gender: mp.gender});
        let mbox = document.getElementById('mlInputs');
        if (!mbox) {
          // doMingli 会在 #panWrap 前插一个常驻输入面板 —— 回放路径此前不走 doMingli, 这里照做
          let pw0 = document.getElementById('panWrap');
          if (pw0 && pw0.parentNode) {
            mbox = document.createElement('div'); mbox.id = 'mlInputs';
            pw0.parentNode.insertBefore(mbox, pw0);
          }
        }
        if (mbox) {
          mbox.style.display = 'block';
          mbox.innerHTML = renderMingliInputs(getMlVals());
        }
        document.getElementById('panWrap').innerHTML = renderMingli(d2, null);
        mingliYun(d2.yunIdx || 0, d2);
        [0,120,400,900].forEach(function(t){ setTimeout(function(){ mingliFixLayout(); }, t); });
      } catch (e) {
        /* 重算失败(老记录参数不全等) → 至少不能留着一张**别的盘**的数据对象:
           置空后命理盘的下钻点击变成无操作, 而不是改错盘。 */
        setMingliData(null);
        logErr('loadSaved.mingli', e && e.message);
      }
    }
    document.getElementById('result').style.display = 'block';
    _closeSheet();
    let yhd = document.getElementById('yixinghuandouDIV');
    if (yhd) yhd.style.display = 'none';
    if (r.mode === 'xin' && r._xpData) {
      restoreXp(r);
    }
    // 同步共享 panState 与外圈缓存到本张回放盘(非命理严格保留 r.html 视觉不动, 详见 ui/replay-sync.js)
    if (typeof syncReplayState === 'function') syncReplayState(r, replayMlData);
    // 同步已展开的附属面板: 金口诀开着则按回放盘重绘(非时盘收起), 选局副盘收起, 防同屏上下残留旧盘
    if (typeof onReplayAuxSync === 'function') onReplayAuxSync(r);
    renderBottomBar();
    bindActionButtons();
    setTimeout(fixAlign, 50);
    lightTap();
    const rawTitle = (r.title && String(r.title).trim()) ? String(r.title).trim() : '排盘记录';
    showToast('已载入「' + (rawTitle.length > 26 ? rawTitle.slice(0, 26) + '…' : rawTitle) + '」');
  } catch(e){ logErr('loadSaved', e && e.message); }
}

function _downloadBlob(data) {
  // Android: Web Share API 三层降级(2026-09-28, 替代已移除的 Capacitor Share 插件,
  // 插件底层本就是同一个系统分享面板 —— 原生 share{files} 需 WebView/Chrome 90+,
  // minSdk 31 的设备全覆盖; 不支持则分享文本, 再退剪贴板)
  if (/Android/.test(navigator.userAgent)) {
    _androidShare(data).catch(e => { logErr('share', e && e.message); alert('分享失败: ' + (e && e.message || e)); });
    return;
  }
  // PC/浏览器: Blob下载
  let blob = new Blob([data], {type:'application/json'});
  let a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'qimen_backup_'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

async function _androidShare(data) {
  // 原生桥接优先(2026-09-29: WebView 的 navigator.share 实测静默无反应,
  // NativeSharePlugin 走 ACTION_SEND 系统面板 —— 与原 Capacitor Share 插件同体验)
  let NS = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeShare;
  if (NS) {
    let fn = 'qimen_' + new Date().toISOString().slice(0,10) + '.json';
    await NS.shareFile({data: data, name: fn});
    return;
  }
  let fn = 'qimen_' + new Date().toISOString().slice(0,10) + '.json';
  let file = new File([data], fn, {type:'application/json'});
  if (navigator.canShare && navigator.canShare({files: [file]})) {
    await navigator.share({files: [file], title: '奇门排盘备份', dialogTitle: '保存排盘数据'});
    return;
  }
  if (navigator.share) {
    await navigator.share({text: data, title: '奇门排盘备份'});
    return;
  }
  await navigator.clipboard.writeText(data);
  showToast('已复制备份数据\n请粘贴到备忘录或文件中保存', 2600);
}


async function _doExport() {
  let data = localStorage.getItem(STORAGE_KEY)||'[]';
  let ts = new Date().toISOString().slice(0,10);
  let fn = 'qimen_'+ts+'.json';
  // PC Tauri: 系统保存对话框
  if (window.__TAURI__ && window.__TAURI__.dialog) {
    try {
      const {save} = window.__TAURI__.dialog;
      const {writeTextFile} = window.__TAURI__.fs;
      const fp = await save({defaultPath: fn, filters: [{name:'JSON',extensions:['json']}]});
      if (fp) { await writeTextFile(fp, data); showToast('已导出保存到文件'); }
    } catch(e) { alert('导出失败: '+e.message); }
    return;
  }
  // 浏览器回退: Blob下载
  _downloadBlob(data);
}

function _importJSON() {
  let inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json';
  inp.onchange = function() {
    let file = this.files[0];
    if (!file) return;
    let reader = new FileReader();
    reader.onload = function() {
      try {
        let d = JSON.parse(reader.result);
        if (!Array.isArray(d)) throw new Error('格式错误');
        /* 备份文件可互相分享属不可信输入: 交给 import-guard 做 DOM 级清洗与参数白名单重建,
           无 HTML 的坏记录直接丢弃(不再置空后塞进库存白屏记录)。 */
        const totalIn = d.length;
        d = sanitizeImportedRecords(d);
        if (!d.length) { alert('导入失败: 文件中没有可识别的有效排盘记录'); return; }
        let existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        let merged = d.concat(existing);
        if (merged.length > 200) merged = merged.slice(0, 200);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        _syncToFile();
        renderBottomBar();
        showSavedList();
        const dropped = totalIn - d.length;
        showToast('已导入 ' + d.length + ' 条排盘记录' + (dropped > 0 ? ' (已过滤 ' + dropped + ' 条无效记录)' : ''));
      } catch(e) { alert('导入失败: '+e.message); }
    };
    reader.readAsText(file);
  };
  inp.click();
}

  return {
    openSave: savePan,
    toggleHistory: showSavedList,
    syncFromFile: _syncFromFile,
  };
}
