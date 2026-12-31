/**
 * 心盘宫位编辑器与坤2局数选择弹窗 —— UI 层 ESM 模块(第二阶段, 2026-12-31)
 * 由 yinpan_app.js 的 showXinpanEditor 与 showJuSelectForKun2 抽取。
 * 零 window 写入: _xpData 通过 getXpData() 读取器每次取最新引用(兼容存档恢复时替换整个对象引用),
 * _xpCalcJu 与编辑高亮宫号通过回调写入宿主状态; 推算与重绘通过回调委托宿主执行。
 */
import { xpBuildFw } from '../core/xinpan-engine.js';
import { pushDismissLayer } from './dismiss-stack.js';
import { playDialogExit } from './motion.js';
import { lightTap } from './haptics.js';

const GONG_NAMES = {1:'坎',2:'坤',3:'震',4:'巽',6:'乾',7:'兑',8:'艮',9:'离'};

export function createXinpanEditor(deps) {
  const { getXpData, getXpManual, getYinYang, setCalcJu, setEditGong, onRerender, onAutoFill } = deps;

function openJuSelect(gan) {
  const isYin = getYinYang();
  let yinYangLabel = isYin ? '阴遁' : '阳遁';
  let GAN = ['戊','己','庚','辛','壬','癸','丁','丙','乙'];

  // 局2: 坤2主宫, 寄干=中5在飞步中对应的干
  let fw2 = xpBuildFw(2, isYin);
  let jiGan2 = GAN[fw2.indexOf(5)]; // 中5的干
  let diLabel2 = gan + jiGan2;

  // 局5: 中5寄宫, 坤2主宫=飞步中坤2位置的干, 寄干=戊(中5局宫干)
  let fw5 = xpBuildFw(5, isYin);
  let kunGan5 = GAN[fw5.indexOf(2)]; // 坤2主宫干
  let diLabel5 = kunGan5 + gan; // 坤2主宫干+寄干(戊)

  let ju2Label = yinYangLabel + '2局  → ' + diLabel2;
  let ju5Label = yinYangLabel + '5局  → ' + diLabel5;

  let old = document.getElementById('xpJuSelect');
  if (old) old.parentNode.removeChild(old);

  let dlg = document.createElement('div');
  dlg.id = 'xpJuSelect';
  dlg.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);z-index:1001;display:flex;align-items:center;justify-content:center';
  dlg.innerHTML = '<div style="background:var(--c-bg);border-radius:12px;padding:16px;max-width:320px;width:90%;text-align:center">' +
    '<div style="font-size:15px;margin-bottom:4px">坤2宫地盘干 戊</div>' +
    '<div style="font-size:13px;color:var(--c-text-3);margin-bottom:12px">请选择局数（中5寄坤2宫）</div>' +
    '<button id="xpJuBtn2" style="display:block;width:100%;padding:10px;margin:6px 0;border:1px solid var(--c-theme);border-radius:8px;background:var(--c-theme-bg);color:var(--c-theme);font-size:15px;cursor:pointer">'+ju2Label+'</button>' +
    '<button id="xpJuBtn5" style="display:block;width:100%;padding:10px;margin:6px 0;border:1px solid var(--c-border);border-radius:8px;background:var(--c-bg);color:var(--c-text);font-size:15px;cursor:pointer">'+ju5Label+'</button>' +
    '</div>';
  document.body.appendChild(dlg);
  let popJu = null;
  const closeJu = () => {
    lightTap();
    if (popJu) { popJu(); popJu = null; }
    playDialogExit(dlg, () => { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); });
  };
  popJu = pushDismissLayer(closeJu, () => !!dlg.parentNode);

  document.getElementById('xpJuBtn2').addEventListener('click', () => {
    lightTap();
    setCalcJu(yinYangLabel + '2局');
    getXpData()[2].di2 = jiGan2;
    closeJu();
  });
  document.getElementById('xpJuBtn5').addEventListener('click', () => {
    lightTap();
    setCalcJu(yinYangLabel + '5局');
    getXpData()[2].di = kunGan5;
    getXpData()[2].di2 = gan;
    closeJu();
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) closeJu(); });
}

let _editorLayerPop = null;
let _editorCloseToken = 0;

function closeEditorOverlay(overlay) {
  if (_editorLayerPop) { const pop = _editorLayerPop; _editorLayerPop = null; pop(); }
  setEditGong(0);
  onRerender();
  lightTap();
  // 统一柔和退场 + 序号令牌防竞态: 若用户在退场途中立即重开另一宫, 旧退场 Promise/兜底 timer 回调因 token 过期直接作废,
  // 不会把刚重开的编辑器误设为 display:none; jsdom/reduced-motion 无动画时同步设 display='none'
  const myToken = ++_editorCloseToken;
  playDialogExit(overlay, () => {
    if (myToken !== _editorCloseToken) return;
    overlay.style.display = 'none';
  }, 160);
}

function open(g) {
	  _editorCloseToken++;
	  setEditGong(g);
	  const xpData = getXpData();
	  let d = xpData[g] || {};
	  let overlay = document.getElementById('xpOverlay');
	  if (!overlay) {
	    overlay = document.createElement('div');
	    overlay.id = 'xpOverlay';
	    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:999;display:flex;align-items:center;justify-content:center';
	    overlay.addEventListener('click', e => { if (e.target === overlay) closeEditorOverlay(overlay); });
	    document.body.appendChild(overlay);
	  }
	  let cats = [
	    {key:'shen',label:'八神',opts:['符','蛇','阴','六','白','玄','地','天']},
	    {key:'tian',label:'天盘干',opts:['戊','己','庚','辛','壬','癸','丁','丙','乙']},
	    {key:'di',label:'地盘干',opts:['戊','己','庚','辛','壬','癸','丁','丙','乙']},
	    {key:'xing',label:'九星',opts:['蓬','任','冲','辅','英','芮','柱','心']},
	    {key:'men',label:'八门',opts:['休','生','伤','杜','景','死','惊','开']}
	  ];

	  // 构建HTML，所有按钮用data属性替代onclick
	  let h = '<div id="xpEditorCard" style="background:var(--c-bg);border-radius:12px;padding:14px;max-width:380px;width:92%;max-height:var(--vh85,85vh);overflow-y:auto">';
	  h += '<div style="font-weight:bold;font-size:17px;text-align:center;margin-bottom:10px">'+GONG_NAMES[g]+'宫 编辑</div>';
	  for(let ci = 0; ci < cats.length; ci++) {
	    let cat = cats[ci];
	    let curVal = d[cat.key] || '';
	    h += '<div style="font-size:12px;color:var(--c-text-3);margin-bottom:2px">'+cat.label+'</div>';
	    h += '<div class="xp-btn-group" data-cat="'+cat.key+'" style="margin-bottom:8px">';
	    for(let oi = 0; oi < cat.opts.length; oi++) {
	      let val = cat.opts[oi];
	      let sel = (curVal === val) ? 'background:var(--c-btn-bg);color:var(--c-btn-fg);border-color:var(--c-theme)' : 'background:var(--c-bg);border-color:var(--c-border)';
	      h += '<span class="xp-btn" data-cat="'+cat.key+'" data-val="'+val+'" style="display:inline-block;padding:6px 12px;margin:2px;border:1px solid;border-radius:16px;font-size:14px;cursor:pointer;'+sel+'">'+val+'</span>';
	    }
	    h += '</div>';
	  }
	  h += '<div style="text-align:center;margin:8px 0">';
	  h += '<span id="xpAutoFillBtn" style="display:inline-block;padding:8px 20px;background:var(--c-btn-bg);color:var(--c-btn-fg);border-radius:20px;font-size:14px;cursor:pointer">以此宫推算全盘</span>';
	  h += '</div>';
	  h += '<div style="text-align:center"><span id="xpCloseBtn" style="font-size:13px;color:var(--c-text-3);cursor:pointer">关闭</span></div>';
	  h += '</div>';

	  overlay.innerHTML = h;
	  // 上次 playDialogExit 以 fill:'forwards' 停在 opacity:0, 单例重开前必须取消残留填充动画并恢复 pointer-events
	  if (typeof overlay.getAnimations === 'function') {
	    overlay.getAnimations().forEach(a => { try { a.cancel(); } catch { /* 忽略单动画取消异常 */ } });
	  }
	  overlay.style.pointerEvents = '';
	  overlay.style.display = 'flex';
	  if (_editorLayerPop) { _editorLayerPop(); _editorLayerPop = null; }
	  _editorLayerPop = pushDismissLayer(() => closeEditorOverlay(overlay), () => overlay.style.display === 'flex');

	  // === 事件委托: 所有符号按钮点击由卡片统一处理 ===
	  let card = document.getElementById('xpEditorCard');
	  card.addEventListener('click', e => {
	    const btn = e.target.closest('.xp-btn');
	    if (!btn || !card.contains(btn)) return;
	    let catKey = btn.getAttribute('data-cat');
	    let val = btn.getAttribute('data-val');
    if (!catKey || val === null) return;
    lightTap();
    if (typeof btn.animate === 'function') {
      try { btn.animate([{ transform: 'scale(0.92)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'cubic-bezier(0.22,1,0.36,1)' }); } catch { /* 忽略动效异常 */ }
    }

    // 设置数据
	    getXpManual()[g] = true;
	    xpData[g][catKey] = val;
	    d[catKey] = val;
	    // 干变更时清除旧寄干（局可能已变，旧寄干无效）
	    if (catKey === 'di') { xpData[g].di2 = ''; d.di2 = ''; }
	    if (catKey === 'tian') { xpData[g].tian2 = ''; d.tian2 = ''; }

	    // 重置同组所有按钮样式
	    let group = btn.parentElement;
	    let siblings = group.querySelectorAll('.xp-btn');
	    for(let si = 0; si < siblings.length; si++) {
	      siblings[si].style.cssText = 'display:inline-block;padding:6px 12px;margin:2px;border:1px solid var(--c-border);border-radius:16px;font-size:14px;cursor:pointer;background:var(--c-bg)';
	    }
	    // 高亮选中按钮
	    btn.style.cssText = 'display:inline-block;padding:6px 12px;margin:2px;border:1px solid var(--c-theme);border-radius:16px;font-size:14px;cursor:pointer;background:var(--c-btn-bg);color:var(--c-btn-fg)';

	    // 坤2宫地盘干戊选择后弹出局数选择
	    if (g === 2 && catKey === 'di' && val === '戊') {
	      openJuSelect(val);
	    }
	  });

	  // 关闭按钮
	  let closeBtn = document.getElementById('xpCloseBtn');
	  if (closeBtn) {
	    closeBtn.addEventListener('click', () => closeEditorOverlay(overlay));
	  }

	  // 推算全盘按钮
	  let fillBtn = document.getElementById('xpAutoFillBtn');
	  if (fillBtn) {
	    fillBtn.addEventListener('click', e => {
	      e.stopPropagation();
	      const anchorGong = g;
	      setTimeout(() => { onAutoFill(anchorGong); }, 50);
	    });
	  }
	}

	

  return { open, openJuSelect };
}
