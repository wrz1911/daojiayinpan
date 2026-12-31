/**
 * 山向向角度选局面板 —— UI 层 ESM 模块(第二阶段第 22 轮)
 * 由 yinpan_app.js 迁出 toggleXiangJu / refreshXiangJu 与 _xjuDegSaved/_xjuYearSaved 私有状态。
 * 选局数据直接 import core/shanxiang-engine.js 的 shanxiangChart 纯函数;
 * 度数与年份偏移通过导出的 getXju / setXju / clearXjuDegSaved 供存档与主流程读写。
 */
import { shanxiangChart } from '../core/shanxiang-engine.js';
import { recalcPalaceMarks } from '../core/palace-rules.js';
import { buildPaipanGrid, colorSpan, wxSpan, anGanColor } from './grid-view.js';

let _xjuDegSaved = '', _xjuYearSaved = '0';

function needJsSquare() { return !(window.CSS && CSS.supports && CSS.supports('aspect-ratio','1 / 1')); }

export function getXju() { return { deg: _xjuDegSaved, year: _xjuYearSaved }; }
export function setXju(deg, year) { _xjuDegSaved = deg; _xjuYearSaved = year; }
export function clearXjuDegSaved() { _xjuDegSaved = ''; }

export function toggleXiangJu(noScroll) {
  return _toggleXiangJu(noScroll);
}

function _toggleXiangJu(noScroll){
  let div=document.getElementById('xiangjuDIV');
  if(!div){div=document.createElement('div');div.id='xiangjuDIV';div.style.cssText='margin-top:12px';
    let result=document.getElementById('result');if(result)result.appendChild(div);}
  if(!noScroll&&div.style.display==='block'){div.style.display='none';div.innerHTML='';return;}

  let sxDeg=_xjuDegSaved?parseInt(_xjuDegSaved)||0:parseInt(document.getElementById('selShanXiangDeg').value)||0;if(!_xjuDegSaved)_xjuDegSaved=String(sxDeg);
  let baseYear=new Date().getFullYear();let yearOff=0;let yrRadios=document.getElementsByName('xjuYear');for(let ri=0;ri<yrRadios.length;ri++){if(yrRadios[ri].checked){yearOff=parseInt(yrRadios[ri].value)||0;break;}}let sxYear=baseYear+yearOff;
  sxDeg=((sxDeg%360)+360)%360;

  let parts=[];

  // 山向排盘计算已下沉到 engine(window.shanxiangChart), 此处只做 UI 渲染
  let items = shanxiangChart(sxDeg, sxYear);
  for (const it of items) {
    let { sxName, degStart, degEnd, sxShiZhuParts, sxHq, juLabel, xunShouGZ, kongWangStr, maStr, maPosId, zhiFu, zhiShi, palsT, kongGongsT, _exp } = it;
    recalcPalaceMarks(palsT);

    let agFn= g => {let a=palsT['gong'+g];return a&&a.anGan?anGanColor(a.anGan,g):'';};
    let csFn=colorSpan|| (v => {return v||'';});
    let gridHTML=buildPaipanGrid(palsT,kongGongsT,maPosId,agFn,{colorSpan:csFn, noClick:true});
    let html='<style>.xj-head #tdTitle td{color:var(--c-gold)}.xj-head #itemTitle{color:var(--c-gold);line-height:30px}.xj-head #dTitle{width:16%;color:var(--c-gold)}</style>'+
      '<div id="panHead"><TABLE class="pan xj-head" id="headTable">'+
      '<TR><TD id="itemTitle">度数</TD><TD colspan="3">'+sxName+' '+degStart+'～'+degEnd+'°</TD><TD>'+sxYear+'年</TD></TR>'+
      '<TR><TD id="dTitle">干支</TD><TD class="sizhu">'+wxSpan(sxShiZhuParts[0])+'</TD><TD class="sizhu" style="font-weight:bold">'+wxSpan(sxShiZhuParts[1])+'</TD><TD>黄泉<b>'+sxHq+'</b></TD><TD>'+juLabel+'</TD></TR>'+
      '<TR id="tdTitle"><TD>旬首</TD><TD>值符</TD><TD>值使</TD><TD>空亡</TD><TD>马星</TD></TR>'+
      '<TR><TD>'+wxSpan(xunShouGZ)+'</TD><TD>天'+zhiFu+'星</TD><TD>'+zhiShi+'门</TD><TD>'+wxSpan(kongWangStr)+'</TD><TD>'+wxSpan(maStr)+'</TD></TR>'+
      '</TABLE></div>'+gridHTML;
    html=html.replace(/<TABLE[^>]*id="btnTable1"[^>]*>[\s\S]*?<\/TABLE>/gi,'');
    html=html.replace(/<div[^>]*id="yixinghuandouDIV"[^>]*><\/div>/gi,'');
    parts.push('<div class="xj-pan" style="margin:8px 0">'+html+'</div>');
  }
  let ui='<div style="padding:6px 0;display:flex;align-items:center;gap:6px;flex-wrap:wrap">';
ui+='<span style="font-size:13px;color:var(--c-text-2)">年:</span>';
ui+='<label style="font-size:13px;cursor:pointer;margin:0"><input type="radio" name="xjuYear" value="0" checked style="vertical-align:middle"> 今年</label>';
ui+='<label style="font-size:13px;cursor:pointer;margin:0"><input type="radio" name="xjuYear" value="1" style="vertical-align:middle"> 明年</label>';
ui+='<label style="font-size:13px;cursor:pointer;margin:0"><input type="radio" name="xjuYear" value="2" style="vertical-align:middle"> 后年</label>';
ui+='<span style="font-size:13px;color:var(--c-text-2);margin-left:8px">度数:</span>';
ui+='<input id="xjuDeg" class="sel-date" style="width:55px" type="number" min="0" max="359" value="'+sxDeg+'" tabindex="-1">';
ui+='<span data-xj-refresh="1" style="display:inline-block;padding:4px 14px;font-size:13px;cursor:pointer;border:1px solid var(--c-theme);color:var(--c-theme);border-radius:4px;background:var(--c-bg)">更改</span>';
ui+='</div>';
div.innerHTML=ui+parts.join('');
  // 山向盘禁用宫位点击解释
  div.querySelectorAll('[id^="gong"]').forEach(x => {x.onclick=null;x.style.cursor='default';});
  // Restore saved values
  setTimeout(() => {
    let rd=div.querySelector('input[name="xjuYear"][value="'+_xjuYearSaved+'"]');
    if(rd) rd.checked=true;
    let xd=div.querySelector('#xjuDeg');
    if(xd&&_xjuDegSaved) xd.value=_xjuDegSaved;
  },10);
  div.style.display='block';let xjuD=document.getElementById('xjuDeg');if(xjuD){if(xjuD.value==='0'){let md=document.getElementById('selShanXiangDeg');if(md)xjuD.value=md.value||'0';}xjuD.blur();}
  // 程序化绑定向角度选局面板事件(Tauri兼容)
  div.querySelectorAll('input[name="xjuYear"]').forEach(r => { r.onchange = refreshXiangJu; });
  let xd2=div.querySelector('#xjuDeg'); if(xd2) xd2.onchange = function(){let v=parseInt(this.value);if(isNaN(v)||v<0)this.value=0;else if(v>359)this.value=359;refreshXiangJu();};
  let chgBtn=div.querySelector('[data-xj-refresh]'); if(chgBtn) chgBtn.onclick = refreshXiangJu;
  if(!noScroll)setTimeout(() => {let btn=document.getElementById('btnXiangJu');if(btn){let top=btn.getBoundingClientRect().top+window.pageYOffset;let offset=34;/* 顶部模式栏高度 */window.scrollTo({top:top-offset,behavior:'smooth'});}},200);
  // Re-align after display: square gongs, row sync, and yinGan positions
  setTimeout(() => {
    div.querySelectorAll('.xj-pan').forEach(pan => {
      // Square gongs
      if(needJsSquare())[4,9,2,3,7,8,1,6].forEach(g => {let el=pan.querySelector('#gong'+g);if(el){let w=el.getBoundingClientRect().width;if(w>0)el.style.height=w+'px';}});
      // Row height sync
      let pRows=pan.querySelectorAll('#pan tr'),lRows=pan.querySelectorAll('#leftTable tr'),rRows=pan.querySelectorAll('#rightTable tr');
      for(let i=0;i<3&&i<pRows.length;i++){let rh=pRows[i].getBoundingClientRect().height;if(rh>0){if(lRows[i])lRows[i].style.height=rh+'px';if(rRows[i])rRows[i].style.height=rh+'px';}}
      // YinGan alignment: left side (gong4,3,8) align to tian, right side (gong2,7,6) align to xing
      [4,3,8].forEach(g => {let y=pan.querySelector('#yinGan'+g),t=pan.querySelector('#tian'+g),go=pan.querySelector('#gong'+g);if(y&&t&&go){y.style.paddingTop=Math.max(0,t.getBoundingClientRect().top-go.getBoundingClientRect().top)+'px';y.style.textAlign='right';y.style.verticalAlign='top';y.style.fontSize='15px';y.style.lineHeight='25px';y.style.color='var(--c-text)';}});
      [2,7,6].forEach(g => {let y=pan.querySelector('#yinGan'+g),x=pan.querySelector('#xing'+g),go=pan.querySelector('#gong'+g);if(y&&x&&go){y.style.paddingTop=Math.max(0,x.getBoundingClientRect().top-go.getBoundingClientRect().top)+'px';y.style.textAlign='left';y.style.verticalAlign='top';y.style.fontSize='15px';y.style.lineHeight='25px';y.style.color='var(--c-text)';}});
      let y9=pan.querySelector('#yinGan9'),y1=pan.querySelector('#yinGan1');
      if(y9){y9.style.verticalAlign='bottom';y9.style.fontSize='15px';y9.style.color='var(--c-text)';}
      if(y1){y1.style.verticalAlign='top';y1.style.fontSize='15px';y1.style.color='var(--c-text)';}
    });
  },50);
  // Self-verification: compare rendered DOM against expected paipanrest data
}


function refreshXiangJu(){
  let div=document.getElementById('xiangjuDIV');if(!div)return;
  // Save current values
  let curDeg=document.getElementById('xjuDeg');
  if(curDeg) _xjuDegSaved=curDeg.value;
  let radios=document.getElementsByName('xjuYear');
  for(let i=0;i<radios.length;i++){if(radios[i].checked){_xjuYearSaved=radios[i].value;break;}}
  // Directly rebuild content without toggling display (keeps scroll position)
  // Use same logic as toggleXiangJu but skip display toggle and scroll
  div.style.display='block'; // ensure visible
  // Call toggleXiangJu in "rebuild" mode
  _toggleXiangJu(true);
}
