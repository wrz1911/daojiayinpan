// 穿壬信息面板与结果渲染(展示层 ESM 模块) —— chuanRenChart 计算直引 core/chuanren-engine.js, 大运直引 core/bazi-dayun.js
import { logErr } from './ui/error-log.js';
import { QM } from './core/constants.js';
import { buildPaipanGrid, colorSpan, wxSpan as _wxSpanGrid } from './ui/grid-view.js';
import { recalcPalaceMarks } from './core/palace-rules.js';
import { termSpan as _termSpan } from './ui/term-tip.js';
import { computeBaZiDaYun as _computeBaZiDaYun } from './core/bazi-dayun.js';
import { qimenChart as _qimenChart } from './core/qimen-engine.js';

let G='甲乙丙丁戊己庚辛壬癸', Z='子丑寅卯辰巳午未申酉戌亥';
let Z12=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
function zi(s){return Z.indexOf(s);}

let SS_ABBR={'比肩':'比','劫财':'劫','食神':'食','伤官':'伤','偏财':'才',
             '正财':'财','七杀':'杀','正官':'官','偏印':'枭','正印':'印'};
let SS_FULL={};
for(let _k in SS_ABBR)SS_FULL[SS_ABBR[_k]]=_k;
function ssFull(short){
  if(!short)return short;
  if(SS_ABBR[short]!==undefined)return short;
  return SS_FULL[short]||short;
}

// === 穿壬渲染 (完整信息栏+排盘区) ===
function renderChuanRen(data,containerId) {
  let d=data;
  let szParts=d.sizhu.split(' ');
  let nianGz=szParts[0]||'',yueGz=szParts[1]||'',riGz=szParts[2]||'',shiGz=szParts[3]||'';
  /* 五行着色统一走 QM.wxSpan / QM.WX_OF(qimen_constants.js 的单字表)。
     该表涵盖天干/地支/十二将神/建除十二神: 干支按本气, 将神与建除各按其配支,
     全项目一张表, 盘头/外圈/三传/大运各处同字同色。 */
  function wxSpan(s){return _wxSpanGrid(s);}
  function wxSpanX(s){return wxSpan(s);}
  /* 术语可点释义: 与命理盘(qimen_bazi.js baziMainRows)同一套 —— 术语词条统一由 import 的 termSpan 渲染成
     可点元素(点击弹 qimen_term_tips.js / qimen_shensha_tips.js 的释义), 未加载则退回纯文本。
     十神这类"释义键是全名、盘面显示简称"的, 第 4 参传显示用简称(label)。 */
  function term(cat,name,label){ return _termSpan(cat,name,'',label); }
  function termSS(short){return term('十神',ssFull(short),short);}

  let h='';

  // ====== 信息栏 ======
  let isKe=d.shiKe==='刻家';
  let keGan=d.keGzStr?d.keGzStr[0]:'',keZhi=d.keGzStr?d.keGzStr[1]:'';
  let cols=isKe?5:4;
    /* 时辰 0 时(子时)是合法值, 不能写成 `d.opts.hour||12` —— 0 是 falsy, 会被换成 12,
       于是盘头「四柱」按子时显示、而下面这几行八字信息(十神/藏干/纳音/地势/自坐)按午时算,
       两者不同源(实拍: 2027-01-01 00:35 盘头时柱丙子, 八字行却是壬午那一路的纳音/藏干)。 */
    let bzHour=(d.opts.hour==null?12:d.opts.hour);
    let bzdy=_computeBaZiDaYun({
      year:d.opts.year||2026, month:d.opts.month||7, day:d.opts.day||5,
      hour:bzHour, minute:(d.opts.minute==null?0:d.opts.minute), gender:d.opts.gender||'男', nowYear:new Date().getFullYear()
    });
    let ssg=bzdy.shishen||[], cg=bzdy.cangGan||[], cgS=bzdy.cgSS||[];
    let dishi=bzdy.dishi||[], zizuo=bzdy.zizuo||[], xk=bzdy.xunKong||[];
    let ws=wxSpan; // 展示层五行着色直接用本地 wxSpan(与领域计算解耦)
  h+='<div id="panHead"><TABLE class="pan" id="headTable">';
  h+='<TR><TD id="dTitle">日期</TD><TD colspan="'+cols+'" id="dateTime">'+d.gongli+' ('+d.nongli+')</TD></TR>';
  let juTitle=d.juLabel+(d.customJu?'<b>自选</b>':'')+(isKe?' <b>刻家</b>':'');
  h+='<TR><TD style="color:var(--c-gold)">节气</TD><TD colspan="'+Math.floor(cols/2)+'">'+d.jieqi+(d.isFuYin?' <b style=color:#c00>伏吟</b>':'')+'</TD><TD colspan="'+Math.ceil(cols/2)+'">'+juTitle+'</TD></TR>';
  h+='<TR class="tdTitle"><TD>值符</TD><TD>值使</TD><TD>旬首</TD><TD>空亡</TD><TD>马星</TD>'+(isKe?'<TD></TD>':'')+'</TR>';
  h+='<TR><TD>'+d.zhiFu+'</TD><TD>'+d.zhiShi+'</TD><TD>'+d.xunShou+'</TD><TD>'+d.kongWang+'</TD><TD>'+d.maXing+'</TD>'+(isKe?'<TD></TD>':'')+'</TR>';
  h+='<TR class="tdTitle"><TD>月将</TD><TD>年命</TD><TD>用神</TD><TD colspan="'+(isKe?3:2)+'">贵人</TD></TR>';
  let grLabel=(d.guiRen&&d.guiRen.auto)?('自动·'+d.guiRen.mode):(d.opts.guiRen||d.guiRen&&d.guiRen.mode||'阳贵');
  h+='<TR><TD>'+d.yueJiang.name+'</TD><TD>'+(d.opts.nianMing||'子')+'</TD><TD>'+(d.opts.yongShen||d.riGz||'')+'</TD><TD colspan="'+(isKe?3:2)+'">'+grLabel+' ('+(d.opts.gender||'男')+') '+(d.guiRen.sun?'顺':'逆')+'</TD></TR>';
    // 十神行置于四柱之上(与命理盘同序: 十神在上、四柱在下)
    /* 「日元」不是十神, 不参与点击释义(与命理盘 baziMainRows 同规) */
    h+='<TR><TD>十神</TD>';
    bzdy.bz.forEach((b, i) => {h+='<TD>'+(i===2?'日元':(ssg[i]?termSS(ssg[i]):''))+'</TD>';});
    h+='</TR>';
    // 四柱标题+数据(紧接十神下方)
    h+='<TR class="tdTitle"><TD>'+(isKe?'五柱':'四柱')+'</TD><TD class="sizhuTitle">年柱</TD><TD class="sizhuTitle">月柱</TD><TD class="sizhuTitle">日柱</TD><TD class="sizhuTitle">时柱</TD>'+(isKe?'<TD class="sizhuTitle">刻柱</TD>':'')+'</TR>';
    h+='<TR><TD></TD>';
    h+='<TD class="sizhu sizhu-v" id="nianzhu">'+wxSpan(nianGz[0]||'')+'<br>'+wxSpan(nianGz[1]||'')+'</TD>';
    h+='<TD class="sizhu sizhu-v" id="yuezhu">'+wxSpan(yueGz[0]||'')+'<br>'+wxSpan(yueGz[1]||'')+'</TD>';
    h+='<TD class="sizhu sizhu-v" id="rizhu">'+wxSpan(riGz[0]||'')+'<br>'+wxSpan(riGz[1]||'')+'</TD>';
    h+='<TD class="sizhu sizhu-v" id="shizhu">'+wxSpan(shiGz[0]||'')+'<br>'+wxSpan(shiGz[1]||'')+'</TD>';
    if(isKe)h+='<TD class="sizhu sizhu-v" id="kezhu">'+wxSpan(keGan)+'<br>'+wxSpan(keZhi)+'</TD>';
    h+='</TR>';
    // 八字信息(藏干/纳音/地势/自坐/空亡): 紧接四柱下方, 与四柱同表对齐
    // 干支已在盘头「四柱」处显示, 此处不再重复(表头保留供十神/藏干等行对齐)
    h+='<TR><TD>藏干</TD>';
    bzdy.bz.forEach((b, i) => {
      /* 藏干字按 tyme 次序(getHideHeavenStems)逐字着色; 其下的十神与它逐字对齐
         (cgS 与 cg 同源同序, 见 computeBaZiDaYun), 每个十神可点弹释义 */
      let cs=cg[i]||'',chars='';
      for(let k=0;k<cs.length;k++)chars+=ws(cs[k]);
      let ss='';
      for(let k=0;k<3;k++){let t=cgS[i*3+k]||'';ss+=(t?termSS(t):'')+(k<2?' ':'');}
      h+='<TD>'+chars+'<br><span class="cr-bz-cgss">'+ss+'</span></TD>';
    });
    h+='</TR>';
    /* 纳音/地势(十二长生)/自坐 三行的词条都可点弹释义(释义表见 qimen_term_tips.js);
       空亡是"戌亥"这类组合, 与命理盘一样不做点击 */
    h+='<TR><TD>纳音</TD>';
    bzdy.nayin.forEach(n => {h+='<TD>'+(n?term('纳音',n):'')+'</TD>';});
    h+='</TR>';
    h+='<TR><TD>地势</TD>';
    dishi.forEach(d => {h+='<TD>'+(d?term('长生',d):'')+'</TD>';});
    h+='</TR>';
    h+='<TR><TD>自坐</TD>';
    zizuo.forEach(d => {h+='<TD>'+(d?term('长生',d):'')+'</TD>';});
    h+='</TR>';
    h+='<TR><TD>空亡</TD>';
    xk.forEach(k => {h+='<TD>'+k+'</TD>';});
    h+='</TR>';
  /* 四柱以下的八字信息行(十神/藏干/纳音/地势/自坐/空亡)就在上面这张盘头表里, 与四柱同表对齐;
     本盘**不渲染神煞行**(computeBaZiDaYun 亦不返回 sha), 故神煞无可点化对象。
     (旧注释称"下方 .cr-bz-tbl 已给出完整四柱…神煞", 该表在渲染端早已不存在, 一并更正。) */
  // 颜色
  h+='<TR><TD style="color:var(--c-gold);font-size:12px">颜色</TD><TD colspan="'+cols+'" style="font-size:12px;line-height:20px">'+
    '<font style="color:var(--c-mu)">入墓</font> <font style="color:var(--c-xing)">击刑</font> <font style="color:var(--c-po)">门破</font> <font style="color:var(--c-xingmu)">刑墓</font></TD></TR>';
  h+='</TABLE></div><div style="height:40px"></div>';

  // ====== 穿壬外圈 + 奇门九宫 (时盘风格, 无额外框线) ======
  // 使用 buildPaipanGrid 生成标准奇门九宫 (含外圈yinGan位置)
  let qimenGridHTML='';
  try{
    {
      let qopts={year:d.opts.year||2026,month:d.opts.month||7,day:d.opts.day||5,hour:bzHour,minute:d.opts.minute||0,panType:d.shiKe==='刻家'?2:1};
      if(d.customJu)qopts.customJu=d.customJu;
      let qr=d.qr||_qimenChart(qopts);   // 复用上面算好的那次, 拿不到再算
      if(qr&&qr.pals){
        let qimenPalaces={};
        for(let g=1;g<=9;g++){if(g===5)continue;
          let pp=qr.pals[g];
          qimenPalaces['gong'+g]={shen:pp.shen||'',tian:pp.tian||'',di:pp.di||'',xing:pp.xing||'',men:pp.men||'',anGan:pp.anGan||'',kong:pp.kong||false,isMenPo:!!pp.isMenPo,isTianXing:!!pp.tx,isTianMu:!!pp.tm,isDiXing:!!pp.dx,isDiMu:!!pp.dm};
        }
        // 与时盘一致: 重新计算四害颜色
        recalcPalaceMarks(qimenPalaces);
        let kongG={};for(let g=1;g<=9;g++){if(qr.pals[g]&&qr.pals[g].kong)kongG[g]=true;}
        let maPosId=qr.ma?qr.ma.p:'ma2';
        // 穿壬外圈: 绝对定位标签 (left/right/top/bottom)
        let csFn=colorSpan;
        qimenGridHTML='<div class="cr-grid-wrap"><div class="cr-content">'+
          buildPaipanGrid(qimenPalaces,kongG,maPosId,function(g){return g===5?'':(qr.pals[g]?(qr.pals[g].anGan||''):'');},{colorSpan:csFn,wrapperClass:'cr-inner',panClass:'cr-pan',noClick:true})+
          '</div>';
        // 穿壬12地支外圈卡片
        let ringOrder=['巳','午','未','辰','卯','寅','申','酉','戌','亥','子','丑'];
        let ringSides=['top','top','top','left','left','left','right','right','right','bot','bot','bot'];
        let gongRef={巳:4,午:9,未:2,辰:4,卯:3,寅:8,申:2,酉:7,戌:6,亥:6,子:1,丑:8};
        let ringLabels=[];
        for(let i=0;i<12;i++){
          let zhi=ringOrder[i],side=ringSides[i],gRef=gongRef[zhi]||1;
          let pos=zi(zhi)+1; // 地盘位置 1-based
          let tg=d.tianGans[pos]||''; // 天干按地盘位置
          let tj=d.tianJiangs[pos]||''; // 天将单字(按地盘位置)
          let tpZhi=d.tianPan[pos]||zhi; // 天盘支
          let du=d.dutyMap[zhi]||'';
          let label='<div class="cr-card" data-zhi="'+zhi+'" data-side="'+side+'" data-gref="'+gRef+'" data-ri="'+i+'">';
          // 排版: 建除(近宫)→天盘支→神→干(远宫)
          // 四层各自按五行着色(天干/将神/贵神/十二建除)
          let cTg=wxSpanX(tg),cTj=wxSpanX(tj),cZhi=wxSpanX(tpZhi),cDu=wxSpanX(du);
          if(side==='top'){
            label+='<span class=cr-ctg>'+cTg+'</span><span class=cr-ctj>'+cTj+'</span><span class=cr-czhi>'+cZhi+'</span><span class=cr-cdu>'+cDu+'</span>';
          } else if(side==='left'){
            label+='<span class=cr-hrow><span class=cr-ctg>'+cTg+'</span><span class=cr-ctj>'+cTj+'</span><span class=cr-czhi>'+cZhi+'</span><span class=cr-cdu>'+cDu+'</span></span>';
          } else if(side==='right'){
            label+='<span class=cr-hrow><span class=cr-cdu>'+cDu+'</span><span class=cr-czhi>'+cZhi+'</span><span class=cr-ctj>'+cTj+'</span><span class=cr-ctg>'+cTg+'</span></span>';
          } else {
            label+='<span class=cr-cdu>'+cDu+'</span><span class=cr-czhi>'+cZhi+'</span><span class=cr-ctj>'+cTj+'</span><span class=cr-ctg>'+cTg+'</span>';
          }
          label+='</div>';
          ringLabels.push(label);
        }
        qimenGridHTML+=ringLabels.join('');
        // 四课(时/运/命/末)
        // 三传表格: 天干/地支/时运命(时支/月将/年命)
        let scLabels=['','初传','中传','末传','四课'];
        let scExtra=['','','时','运','命'];
        let scExtraVal=['','','','',''];
        scExtraVal[3]=d.shiZhiName; // i=3 时支
        scExtraVal[2]=d.yueJiang.zhi; // i=2 月将
        scExtraVal[1]=d.opts.nianMing||'子'; // i=1 年命
        qimenGridHTML+='<div class="cr-sanchuan"><table class="cr-sc-tbl">';
        for(let i=4;i>=1;i--){
          let lb=scLabels[i]||'', ex=scExtra[i]||'', exv=scExtraVal[i]||'';
          // 三传/四课三列同样按五行着色: 天干列在"四课"行落的是地支, 统一走
          // wxSpanX 的单字表, 干支都能取到色, 不必按列区分干支
          qimenGridHTML+='<tr><td class="cr-sc-lb">'+lb+'</td><td class="cr-sc-tg">'+wxSpanX(d.tgsz[i])+'</td><td class="cr-sc-dz">'+wxSpanX(d.dzsz[i])+'</td><td class="cr-sc-ex">'+wxSpanX(exv)+'</td></tr>';
        }
        qimenGridHTML+='</table></div>';
        qimenGridHTML+='</div></div>';
      }
    }
  }catch(e){qimenGridHTML='<div style=color:var(--c-po);text-align:center;padding:20px>九宫错误:'+e.message+'</div>';}
  if(!qimenGridHTML){
    let reason='';
    {let qr2=_qimenChart({year:2026,month:7,day:11,hour:14,minute:0,panType:1}); reason='qr.pals='+(qr2&&qr2.pals?'有':'无');}
    qimenGridHTML='<div style=color:var(--c-po);text-align:center;padding:20px>九宫:'+reason+'</div>';
  }

  h+=qimenGridHTML;

  // ====== 八字大运区 ======
  try{

    // 大运流年 (独立表格, 无边距)
    h+='<table class="cr-dy-tbl">';
    // 交运信息行
    // 领域 qiYunDesc 为纯文本契约; 此处 UI 用本地 wxSpan 给交运天干着原色, 生成与原界面逐字相同的 HTML
    let qyHtml='出生后'+bzdy.qiYunSui+'年'+(bzdy.qiYunMonth?bzdy.qiYunMonth+'个月':'')+(bzdy.qiYunDay?bzdy.qiYunDay+'日':'')+
      '起大运，每逢'+wxSpan(bzdy.jiaoYunGan)+'年'+bzdy.jiaoYunMonth+'月'+bzdy.jiaoYunDay+'日前后交运';
    h+='<tr class="cr-dy-info-row"><td class="cr-dy-lbl" colspan="'+(Math.min(bzdy.dayun.length,10)+1)+'">'+qyHtml+'</td></tr>';
    // 年份表头
    h+='<tr class="cr-dy-hdr"><td class="cr-dy-lbl cr-dy-lbl-v" rowspan="2">大运</td>';
    for(let di=0;di<Math.min(bzdy.dayun.length,10);di++){let isCurYr=di===bzdy.curDY; h+='<td'+(isCurYr?' class="cr-dy-cur"':'')+'>'+(bzdy.qiYunYear+di*10)+'</td>';}
    h+='</tr>';
    // 大运干支+十神 (与年份同行标签)
    h+='<tr>';
    let curY=new Date().getFullYear();
    for(let di=0;di<Math.min(bzdy.dayun.length,10);di++){
      let dy=bzdy.dayun[di], dss=(bzdy.dayunSS||[])[di]||'';
      let isCur=(curY>=dy.year&&curY<dy.year+10);
      h+='<td><span class="cr-dy-gz'+(isCur?' cr-dy-cur':'')+'">'+wxSpan(dy.g)+'<br>'+wxSpan(dy.z)+'</span><br><span class="cr-dy-ss">'+dss+'</span></td>';
    }
    h+='</tr>';
    // 流年: 每行显示最多年份的流年
    let dyCount=Math.min(bzdy.dayun.length,10);
    let lns=bzdy.liuNian||[];
    h+='<tr class="cr-dy-liu"><td class="cr-dy-lbl cr-dy-lbl-v" rowspan="10">流年</td>';
    for(let di=0;di<dyCount;di++){let ln0=lns[di*10]; let isCL0=ln0&&ln0.year===curY; h+='<td>'+(isCL0?'<span class="cr-dy-cur">':'')+wxSpan(ln0?ln0.g:'')+wxSpan(ln0?ln0.z:'')+(isCL0?'</span>':'')+'</td>';}
    h+='</tr>';
    for(let r=1;r<10;r++){
      h+='<tr class="cr-dy-liu">';
      for(let di=0;di<dyCount;di++){
        let ln=lns[di*10+r]; let isCurLn=ln&&ln.year===curY;
        h+='<td>'+(isCurLn?'<span class="cr-dy-cur">':'')+wxSpan(ln?ln.g:'')+wxSpan(ln?ln.z:'')+(isCurLn?'</span>':'')+'</td>';
      }
      h+='</tr>';
    }
    h+='</table>';
  }catch(e){ logErr('renderChuanRen', e && e.message); }

  // ====== CSS ======
  h+='<style>'+
  // 宽度交给 #mainDIV 统一约束, 与主盘/九宫等宽
  '.cr-grid-wrap{position:relative;margin:0 auto;width:100%}'+
  '.cr-content table{width:100%;border-collapse:collapse}'+
  '.cr-pan{border:solid 1px var(--c-border);width:100%;border-collapse:collapse;table-layout:fixed!important}'+
  // 关键: 这两条必须用 #pan.cr-pan 提高特异性。全局规则 #pan .panItem(1,1,0)
  // 与 #pan td(1,0,1) 带 !important, 会压掉原先的 .cr-pan 写法(0,2,0/0,1,1),
  // 导致宫格沿用 26px 字/40px 行高与 14px 内边距 —— 内容把格子顶高, 失去正方形。
  // 宫格字号/行高一律交给 --pan-fs-sm / --pan-lh-sm(yinpan_app.css 已按变量声明)。
  // 这里原先写死 `font-size:14px!important;line-height:22px!important`, 与 CSS 里
  // 那条规则特异性相同(1,2,0)又同带 !important, 而本 <style> 由 innerHTML 注入 body、
  // 层叠顺序更靠后 —— 结果窄屏设的 --pan-fs-sm:13px 被彻底压掉, 变量形同虚设。
  '#pan.cr-pan td{vertical-align:top!important;padding-left:4px!important;padding-right:4px!important;padding-top:6px!important;padding-bottom:6px!important}'+
  // 穿壬外圈标签
  '.cr-card{position:absolute;display:flex;flex-direction:column;align-items:center;background:var(--c-bg);padding:4px 6px;text-align:center;white-space:nowrap;font-size:12px}'+
  // 外圈四层(天干/将神/贵神/十二建除)尺寸必须一致 —— 它们是并排的一组, 大小不齐
  // 会显得错落。颜色由 JS 按五行写在内层 <font> 上, 这里只留无着色时的兜底色。
  '.cr-ctg,.cr-ctj,.cr-czhi,.cr-cdu{font-size:var(--pan-fs-sm);line-height:1.15}'+
  '.cr-ctg{color:var(--c-text);font-weight:bold}'+
  '.cr-ctj{color:var(--c-gold)}'+
  '.cr-czhi{color:var(--c-text)}'+
  '.cr-ckw{color:var(--c-po);font-size:10px}'+
  '.cr-cdu{color:var(--c-text-2);display:flex;flex-direction:column}'+
  '.cr-hrow{display:flex;flex-direction:row;align-items:center;gap:3px;white-space:nowrap}'+
  '.cr-sanchuan{display:flex;justify-content:center;margin-top:40px}'+
  '.cr-sc-tbl{border-collapse:collapse;font-size:14px}'+
  '.cr-sc-tbl td{padding:2px 10px;text-align:center}'+
  '.cr-sc-lb{color:var(--c-theme);font-size:12px;text-align:right!important}'+
  // 三列颜色一律由 JS 按五行写在内层 <font> 上(原先天干列写死红色, 与五行色打架)
  '.cr-sc-tg,.cr-sc-dz,.cr-sc-ex{font-size:14px;font-weight:bold}'+
  '.cr-bz-tbl{width:100%;margin:0 auto;border-collapse:collapse;font-size:12px}'+
  '.cr-bz-tbl td{border:1px solid var(--c-border);text-align:center;vertical-align:middle;padding:4px 2px;line-height:1.3}'+
  '.cr-bz-tbl tr td:first-child{color:var(--c-gold);font-weight:500;font-size:11px}'+
  '.cr-bz-zao td{font-size:18px;font-weight:bold;padding:2px 1px!important}'+
  '.cr-bz-cg td{font-size:13px;padding:2px 1px!important}'+
  '.cr-bz-cgss{font-size:10px;color:var(--c-text-3)}'+
  '.cr-dy-tbl{width:100%;margin:0 auto;border-collapse:collapse;border:1px solid var(--c-border);border-top:none}'+
  '.cr-dy-tbl td{border:1px solid var(--c-border);text-align:center;vertical-align:middle;padding:4px 2px;font-size:14px;line-height:1.35}'+
  '.cr-dy-lbl{color:var(--c-gold);font-weight:500;font-size:14px!important}'+
  '.cr-dy-lbl-v{width:24px;writing-mode:vertical-rl;letter-spacing:4px}'+
  '.cr-dy-hdr td:not(.cr-dy-lbl-v){color:var(--c-gold);font-size:10px!important}'+
  '.cr-dy-gz{font-size:14px}'+
  '.cr-dy-ss{font-size:11px;color:var(--c-text-3);display:block;margin-top:0}'+
  '.cr-dy-cur{color:var(--c-po);font-weight:bold}'+
  '.cr-dy-liu td{font-size:12px}'+
  '.cr-dy-info-row td{font-size:14px;padding:6px;text-align:center;color:var(--c-text)}'+
  '.cr-dy-info-row td{}'+
  // 窄屏(手机)是穿壬最吃紧的场合: 外圈 12 张卡片 + 九宫要挤在 400px 里。
  // 此前九宫只剩 182px(每格 60px), 而格内三行文字需要 88~116px, 宫格被内容
  // 顶成竖长方形(宽高比 0.44)。宽度问题由 .cr-content 的补偿式宽度解决(见
  // yinpan_app.css), 这里解决"格内内容"与"卡片体积":
  //   - 上下内边距与左右取齐(padding:2px), 否则 td 高比宽多 4px, 正方形被破坏
  //   - 字号 13px/行高 20px: 三行共 60px, 放得进 88px 的宫格, 且手机 dpr=3 下可读
  //   - 卡片缩到 10px, 左右卡片各 64px, 正好落在九宫两侧 68px 的空档里
  // 宫格与整组外圈标签共用 --pan-fs-sm: 两者同号才整齐。
  // 注意系统字体缩放(本机 fontScale 1.25)会放大 font-size 但不放大 calc 里的
  // px, 所以卡片实际宽度比按字号推算的更大, .cr-content 的扣除值是按真机实测
  // 留的余量, 不能简单写成 calc(100% - 4*var(--pan-fs-sm))。
  '@media(max-width:500px){'+
  '.cr-grid-wrap{--pan-fs-sm:13px;--pan-lh-sm:20px}'+
  '#pan.cr-pan td{padding:2px!important}'+
  '.cr-card{font-size:10px;line-height:13px;padding:1px 2px}'+
  '.cr-ckw{font-size:8px}'+
  '}'+
  // 500~700px 的窄窗口: 宫格仍有富余, 字号回到 14px —— 同样只改变量, 不写死字号
  '@media(min-width:501px) and (max-width:700px){.cr-grid-wrap{--pan-fs-sm:14px;--pan-lh-sm:22px}}'+
  '</style>';

  if(containerId){let el=document.getElementById(containerId);if(el)el.innerHTML=h;else return h;}
  return h;
}

// === 穿壬输入面板 ===
function renderChuanRenInputs(d) {
  d=d||{};
  let GZ=[];for(let i=0;i<60;i++)GZ.push(G[i%10]+Z[i%12]);
  let selYS=d.yongShen||'',selGR=d.guiRen||'自动',selNM=d.nianMing||'子',selGD=d.gender||'男';
  let selZJ=d.ziJu||'自动',selSK=d.shiKe||'时家';
  let ZJ_OPTS=['自动','阳1','阳2','阳3','阳4','阳5','阳6','阳7','阳8','阳9','阴1','阴2','阴3','阴4','阴5','阴6','阴7','阴8','阴9'];
  let h='<div class="cr-input-panel">';
  h+='<table style="width:100%;border-collapse:collapse"><tr>';
  h+='<td style="width:40px;font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">用神</td>';
  h+='<td><select id="crYongShen" class="sel-date" style="width:100%">';
  GZ.forEach(gz => {h+='<option value="'+gz+'"'+(gz===selYS?' selected':'')+'>'+gz+'</option>';});
  h+='</select></td>';
  h+='<td style="width:40px;font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">贵人</td>';
  h+='<td><select id="crGuiRen" class="sel-date" style="width:100%"><option value="自动"'+(selGR==='自动'?' selected':'')+'>自动</option><option value="阳贵"'+(selGR==='阳贵'?' selected':'')+'>阳贵</option><option value="阴贵"'+(selGR==='阴贵'?' selected':'')+'>阴贵</option></select></td>';
  h+='</tr><tr>';
  h+='<td style="font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">年命</td>';
  h+='<td><select id="crNianMing" class="sel-date" style="width:100%">';
  Z12.forEach((z, i) => {h+='<option value="'+z+'"'+(z===selNM?' selected':'')+'>'+z+'</option>';});
  h+='</select></td>';
  h+='<td style="font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">性别</td>';
  h+='<td><select id="crGender" class="sel-date" style="width:100%"><option value="男"'+(selGD==='男'?' selected':'')+'>男</option><option value="女"'+(selGD==='女'?' selected':'')+'>女</option></select></td>';
  h+='</tr><tr>';
  h+='<td style="font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">自选</td>';
  h+='<td><select id="crZiJu" class="sel-date" style="width:100%">';
  ZJ_OPTS.forEach(z => {h+='<option value="'+z+'"'+(z===selZJ?' selected':'')+'>'+z+'</option>';});
  h+='</select></td>';
  h+='<td style="font-size:13px;color:var(--c-text-2);text-align:right;padding-right:4px">时刻</td>';
  h+='<td><select id="crShiKe" class="sel-date" style="width:100%"><option value="时家"'+(selSK==='时家'?' selected':'')+'>时家</option><option value="刻家"'+(selSK==='刻家'?' selected':'')+'>刻家</option></select></td>';
  h+='</tr></table>';
  h+='</div>';
  return h;
}

export { renderChuanRen, renderChuanRenInputs };
