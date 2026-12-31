/**
 * 穿壬核心排盘(外圈四层/三传四课/时运命/奇门局头) —— 纯函数领域层(ESM)
 * 由 qimen_chuanren.js 的 chuanRenChart 迁移(2026-12-31)。
 * - 公式逐字未改: 用神 yongShen 解析按用户 2026-12-31 拍板保持旧 JS 原样未动;
 *   默认贵人「自动」按占时昼夜/刻支取贵(卯~申阳贵、酉~寅阴贵), 顺逆按贵人临地盘位置;
 * - 消除旧文件重复常量表, 直接 import core/constants.js; 奇门九宫直接 import ./qimen-engine.js。
 */
import { tyme } from './calendar.js';
import { qimenChart } from './qimen-engine.js';
import {
  GAN as G, ZHI as Z, DHS as DUTY, YJ_TERM, YJ_FULL, GR_TAB, TJ1, TGJG,
} from './constants.js';

const zi = (s) => Z.indexOf(s);

// === chuanRenChart: 穿壬核心计算, 输出天盘/神将/三传/建除等 ===
export function chuanRenChart(opts) {
  opts=opts||{};
  let yr=opts.year,mo=opts.month,dy=opts.day,hr=opts.hour,mi=opts.minute||0;
  let st=tyme.SolarTime.fromYmdHms(yr,mo,dy,hr,mi,0);
  let sch=st.getSixtyCycleHour();
  let yGz=sch.getYear(),mGz=sch.getMonth(),dGz=sch.getDay(),hGz=sch.getSixtyCycle();
  let yI=yGz.getIndex(),mI=mGz.getIndex(),dI=dGz.getIndex(),hI=hGz.getIndex();
  let riGan=dGz.getHeavenStem(),riZhi=dGz.getEarthBranch();
  let riG=riGan.getIndex(),riZ=riZhi.getIndex();
  let shiZhi=hGz.getEarthBranch(),shiZ=shiZhi.getIndex();
  let lh=st.getLunarHour(),ld=lh.getLunarDay();
  let solarDay=tyme.SolarDay.fromYmd(yr,mo,dy);

  // 刻家: 对齐主引擎刻盘算法(时柱天干推刻柱, 偶数小时分钟+60)
  let shiKe=opts.shiKe||'时家';
  let keGzStr='',keG=0,keZ=0;
  if(shiKe==='刻家'){
    // 刻盘: 偶数小时分钟+60(阳刻), 奇数小时不变(阴刻)
    let tMin = (hr % 2 === 0) ? 60 + mi : mi;
    // 刻柱 = 时柱天干*12 + floor(tMin/10)
    let keG2 = hI % 10;
    if (keG2 > 4) keG2 -= 5;
    let kz = Math.floor(tMin / 10);
    let cMin = (keG2 * 12 + kz) % 60;
    keG = cMin % 10;
    keZ = cMin % 12;
    keGzStr = G[keG] + Z[keZ];
    shiZ = keZ; hI = cMin;
  }

  // 自选局
  let ziJu=opts.ziJu||'自动';
  let customJu=null;
  if(ziJu!=='自动'){
    let zjYY=ziJu[0], zjNum=parseInt(ziJu.substring(1));
    customJu={yinYang:zjYY, number:zjNum};
  }

  // 1. 月将: 节气→月将地支索引→月将全名
  let term=solarDay.getTerm(),ti=term.getIndex()%24;
  let yjIdx=YJ_TERM[ti],yjName=YJ_FULL[yjIdx],yjZhi=Z[yjIdx];

  // 2. 天盘十二地支: 月将加时支顺排, tp[1]=时支位天盘支
  let yjPos=zi(yjZhi),offset=yjPos-shiZ;
  let tp=[]; for(let i=0;i<12;i++){let pos=offset+i+1;if(pos<1)pos+=12;if(pos>12)pos-=12;tp[i+1]=Z[pos-1];}

  // 3. 贵人: 用神天干查贵人表
  let ysGan=opts.yongShen?opts.yongShen[0]:riGan.getName();
  let rgChar=ysGan;
  // 贵人模式(2026-12-31 用户拍板对齐 QIMEN-MANUAL 2.13.2): 默认「自动」按占时昼夜取贵
  // (卯..申昼阳贵、酉..寅夜阴贵; 刻家上面已将 shiZ 替换为刻支); 手动「阳贵/阴贵」仅作覆盖。
  let isDay=(shiZ>=3&&shiZ<=8);
  let grOpt=opts.guiRen||'自动';
  let autoGR=(grOpt==='自动');
  let gr=autoGR?(isDay?'阳贵':'阴贵'):(grOpt==='阴贵'?'阴贵':'阳贵');
  let grPair=GR_TAB[rgChar]||[2,8];
  let grZhiIdx=gr==='阴贵'?grPair[1]:grPair[0];
  let grZhi=Z[grZhiIdx];
  let grTpPos=-1;for(let i=1;i<=12;i++){if(tp[i]===grZhi){grTpPos=i;break;}}

  // 4. 十二天将: 贵人起, 阳贵顺排/阴贵逆排
  let sun=(grTpPos>=1&&grTpPos<=5)||grTpPos===12;
  let tjs=[],tjs2={},tjsChar={};
  for(let i=1;i<=12;i++){let di=i-grTpPos;if(!sun)di=-di;if(di<0)di+=12;tjs[i]=TJ1[di];tjs2[tp[i]]=TJ1[di];tjsChar[tp[i]]=TJ1[di];}

  // 5. 天干分布: 用神天干→地支偏移, 查14字天干表按12位置clamp
  let ysGanChar=opts.yongShen?opts.yongShen[0]:riGan.getName();
  let ysZhiChar=opts.yongShen?opts.yongShen[1]:riZhi.getName();
  let gzCha=G.indexOf(ysGanChar)-Z.indexOf(ysZhiChar);
  let tgstr='甲乙丙丁戊己庚辛壬癸甲乙';
  let tgs=[],tgs2={};
  for(let i=1;i<=12;i++){
    let gi=gzCha+zi(tp[i])+1; // +1: 地支索引从1开始(子=1)
    if(gi>12)gi-=12; else if(gi<1)gi+=12;
    tgs[i]=tgstr[gi-1]; tgs2[tp[i]]=tgstr[gi-1];
  }

  // 6. 空亡: 用神地支减天干之差→查表(0戌亥,2子丑,4寅卯,6辰巳,8午未,10申酉)
  let kwDiff=(zi(ysZhiChar)-G.indexOf(ysGanChar)+12)%12;
  let kwMap={0:['戌','亥'],2:['子','丑'],4:['寅','卯'],6:['辰','巳'],8:['午','未'],10:['申','酉']};
  let kwPair=kwMap[kwDiff]||['子','丑'];
  let kw={};kw[kwPair[0]]=true;kw[kwPair[1]]=true;

  // 7. 建除: 时支起建顺排十二神
  let dutyMap={};
  for(let i=0;i<12;i++){let dp=(shiZ+i)%12;dutyMap[Z[dp]]=DUTY[i];}

  // 8. 天干寄宫 + 三传: 用神起四课推三传
  let yrg=ysGanChar;
  let jg=TGJG[yrg]||3;
  let tgsz=['','','','',''];
  tgsz[1]=yrg;tgsz[2]=tp[jg];let zt1=zi(tgsz[2])+1;tgsz[3]=tp[zt1];let zt2=zi(tgsz[3])+1;tgsz[4]=tp[zt2];

  // 9. 地支三传: 用神地支→天盘→初/中/末传
  let dzsz=['','','','',''];
  let yrz=ysZhiChar;dzsz[1]=yrz;let a1=zi(dzsz[1])+1;dzsz[2]=tp[a1];let a2=zi(dzsz[2])+1;dzsz[3]=tp[a2];let a3=zi(dzsz[3])+1;dzsz[4]=tp[a3];

  // 10. 伏吟刑冲: 月将=时支时触发, 中末传取刑(亥刑巳,非自刑)
  let isFuYin=(yjZhi===Z[shiZ]);
  let XING_VF={子:'卯',丑:'戌',寅:'巳',卯:'子',辰:'戌',巳:'申',午:'子',未:'丑',申:'寅',酉:'卯',戌:'未',亥:'巳'};
  if(isFuYin){
    let _v3=XING_VF[tgsz[2]]||tgsz[2],_v4=XING_VF[_v3]||_v3;
    tgsz[3]=_v3;tgsz[4]=_v4;
    let _d3=XING_VF[dzsz[2]]||dzsz[2],_d4=XING_VF[_d3]||_d3;
    dzsz[3]=_d3;dzsz[4]=_d4;
  }

  // 11. 时运命: 时支(shí)/月将(yùn)/年命(mìng)
  let sm={shi:Z[shiZ],yun:yjZhi,ming:opts.nianMing||Z[shiZ]};

  // 12. 排盘表头: 局数/值符/值使/旬首/空亡/马星
  let xsIdxH=Math.floor(hI/10)*10; // 时柱旬首(旬首/空亡/值符一致)
  let _kongWang=Z[(xsIdxH+10)%12]+Z[(xsIdxH+11)%12];
  let _maXing=Z[[2,11,8,5][hI%4]];
  let jieqiStr='';
  try{let t2=solarDay.getTerm(),nt=t2.next(1);jieqiStr=t2.getName()+'~'+nt.getName();}catch(e){jieqiStr='节气';}
  let juNum=0,juLabel='',zfVal='',zsVal='',_xunShou='';
  /* 引擎结果只算一次: 局数与九宫都要用, 分两处各调一次 qimenChart 会白白翻倍
     (实测穿壬渲染 13.6ms, 是时盘的近 3 倍, 重复计算是主因之一)。 */
  let qrShared=null;
  try{
    let isY2=ti>=12;let lM2=Math.abs(ld.getLunarMonth().getMonthWithLeap());if(lM2===0)lM2=12;
    /* 局数必须与九宫同源。九宫由 qimenChart({panType:刻家?2:1}) 排, 而刻家的引擎公式
       比时家多一项时柱 —— v+lD+(hCyl%12+1)+(cMin%12+1)+(yI%12+1); 这里原先自算成
       (yI%12+1)+lM2+day+(hI%12+1)(刻家分支下 hI 已被换成刻柱), 于是盘头显示的局数
       与九宫实际排布对不上, 只在个别时柱下偶然相等。改为直接取引擎结果。 */
    try{ qrShared=qimenChart({year:opts.year,month:opts.month,day:opts.day,hour:opts.hour,minute:opts.minute,panType:opts.shiKe==='刻家'?2:1,customJu:customJu||undefined}); }catch(e3){}
    if(qrShared&&qrShared.juNum){ juNum=qrShared.juNum; isY2=(qrShared.yinYang==='阴'); }
    else { juNum=((yI%12+1)+lM2+ld.getDay()+(hI%12+1))%9;if(juNum===0)juNum=9; }
    juLabel=(isY2?'阴遁':'阳遁')+juNum+'局';
    let GAN9='戊己庚辛壬癸丁丙乙';
    let juMap={};for(let i=0;i<9;i++){let g=isY2?juNum-i:juNum+i;if(g>9)g-=9;if(g<1)g+=9;juMap[g]=GAN9[i];}
    // 值符/值使用已计算的时柱旬首(六甲遁于六仪)
    let hiddenGan=['戊','己','庚','辛','壬','癸'][xsIdxH/10%6]; // 六甲所遁之干
    _xunShou='甲'+Z[xsIdxH%12]+hiddenGan; // 格式: 甲申庚
    // 旬首仪落宫 —— **中宫(5)必须参与匹配**: 六仪飞布时中宫同样有一干; 若跳过宫5,
    // 旬首仪在中宫时 dgGong 恒为 0, 下面的 dgGong===5 分支永不执行, 退化成
    // FZ2[1] 得到值符"蓬"/值使"休"(错)。参照实现 chuanrenPan.js 的写法:
    //   var zhiShiGong = 5==zhiFuGong ? 2 : zhiFuGong;
    //   $("#zhiFu").html(jiuXing[zhiFuGong]);   // jiuXing[5]='禽', 值符不做替换
    //   $("#zhiShi").html(baMen[zhiShiGong]);   // 值使寄坤2 → '死'
    let dgGong=0;for(let g2=1;g2<=9;g2++){if(juMap[g2]===hiddenGan){dgGong=g2;break;}}
    let XN2=' 蓬任冲辅英芮柱心',MN2=' 休生伤杜景死惊开',FZ2=[0,1,6,3,4,6,8,7,2,5];
    if(dgGong===5){zfVal='天禽星';zsVal='死门';} // 宫5: 值符取本位星「禽」, 值使寄坤2取「死」
    else{let zfI=dgGong===0?1:FZ2[dgGong];zfVal='天'+XN2[zfI]+'星';zsVal=MN2[zfI]+'门';}
  }catch(e){juLabel=''}

  let nongliStr='';
  try{nongliStr=ld.getLunarMonth().getLunarYear().getYear()+'年'+ld.getLunarMonth().getName()+ld.getName();}catch(e){ nongliStr=''; }



  return {
    gongli:yr+'年'+mo+'月'+dy+'日 '+hr+':'+(mi<10?'0':'')+mi,
    nongli:nongliStr,
    sizhu:yGz.getName()+' '+mGz.getName()+' '+dGz.getName()+' '+hGz.getName()+(keGzStr?' '+keGzStr:''),
    jieqi:jieqiStr,juLabel:juLabel,qr:qrShared,
    zhiFu:zfVal,zhiShi:zsVal,
    xunShou:_xunShou,kongWang:_kongWang,maXing:_maXing,
    riGz:dGz.getName(),
    yueJiang:{idx:yjIdx,name:yjName,zhi:yjZhi},
    tianPan:tp,tianGans:tgs,tianGansMap:tgs2,
    // sun 保留 JS 历史含义=天将顺逆(forward), 供旧 UI 显示顺/逆; 昼夜语义请读 isDay(对齐手册 is_day)。
    guiRen:{zhi:grZhi,pos:grTpPos,sun:sun,forward:sun,isDay:isDay,mode:gr,auto:autoGR},
    tianJiangs:tjs,tianJiangsMap:tjs2,tianJiangsChar:tjsChar,
    kongWangMap:kw,dutyMap:dutyMap,
    shiZhi:shiZ,shiZhiName:Z[shiZ],shiKe:shiKe,keGzStr:keGzStr,
    tgsz:tgsz,dzsz:dzsz,isFuYin:isFuYin,
    shiYunMing:sm,opts:{ ...opts },customJu:customJu
  };
}

