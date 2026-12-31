/**
 * 八字大运与起运交运计算 —— 纯函数领域层(ESM)
 * 由 qimen_chuanren.js 迁回归位至八字领域(2026-12-31)，计算口径逐字未改。
 * 纯化项: qiYunDesc 输出无 HTML 纯文本(新增 jiaoYunGan/jiaoYunMonth/jiaoYunDay 纯数据供 UI 着色)、
 *         不再返回 wxSpanBZ 函数、curDY 所需当前年由显式 opts.nowYear 传入。
 */
import { tyme } from './calendar.js';
import { baziChart } from './bazi-engine.js';
import { SHISHEN_ABBR as SS_ABBR } from './bazi-shensha.js';

export function computeBaZiDaYun(opts) {
  opts=opts||{};
  let yr=opts.year,mo=opts.month,dy=opts.day,hr=opts.hour;
  let gender=opts.gender||'男';
  /* 唯一数据来源: 完整八字盘 —— 四柱/十神/藏干/纳音/地势/自坐/空亡/大运均由 tyme 算 */
  const nowYear=opts.nowYear;
  if(!Number.isInteger(nowYear))throw new TypeError('computeBaZiDaYun(opts): 必须显式传入整数 opts.nowYear 以计算当前大运');
  const T=tyme;
  let bzFull=baziChart({year:yr,month:mo,day:dy,hour:hr,minute:opts.minute||0,gender:gender,nowYear:nowYear});
  let G2='甲乙丙丁戊己庚辛壬癸',Z2='子丑寅卯辰巳午未申酉戌亥';

  // 四柱 (字段同原先: gz/g/z/gIdx/zIdx)
  let bz=bzFull.pillars.map(p => {
    return {gz:p.gz,g:p.gan,z:p.zhi,gIdx:G2.indexOf(p.gan),zIdx:Z2.indexOf(p.zhi)};
  });

  // 年干顺逆: 阳年男/阴年女顺行(实测与 tyme DecadeFortune 的实际方向完全一致)
  let isYangNian=bz[0].gIdx%2===0; // 甲丙戊庚壬为阳年
  let isMale=gender==='男';
  let shun=(isYangNian&&isMale)||(!isYangNian&&!isMale)?'顺':'逆';

  /* 起运: 直接取 tyme ChildLimit 的结果 —— "顺行到下一个节 / 逆行到上一个节"以及
     3天=1岁、1天=4月、1时辰=10天 的折算全由它内部完成, 不再拿节气儒略日相减 */
  let jy=bzFull.jiaoYun;
  /* 大运**年份标签**与命理盘同口径: 取 baziChart.dayun[1].year(干支年口径)。
     原因: baziChart 自身 jiaoYun.year(公历口径) 与 dayun[i].year(干支年口径) 在
     "交运日落在立春前"的约一成生辰上本就相差 1 年, 而命理盘的大运年份标签用的是后者;
     此处对齐后者, 两盘年份标签才能完全一致。起运**岁数/月/日**仍取 jy(ChildLimit)。 */
  let qiYunYear=(bzFull.dayun && bzFull.dayun[1] && bzFull.dayun[1].year) || jy.year;
  let qiYunSui=jy.y, qiYunMonth=jy.m, qiYunDay=jy.d;

  // 大运 10 步: 干支取 tyme 的九步 DecadeFortune, 第 10 步按其顺逆再推一位
  let step=shun==='顺'?1:-1;
  let lastGz=bzFull.dayun[bzFull.dayun.length-1].gz;
  let dayun=[];
  for(let i=0;i<10;i++){
    let gz=(i<9)?bzFull.dayun[i+1].gz:T.SixtyCycle.fromName(lastGz).next(step).getName();
    dayun.push({gz:gz,g:gz[0],z:gz[1],age:qiYunSui+i*10,year:qiYunYear+i*10});
  }

  /* 十神: 一律走 tyme getTenStar(简称表见模块级 SS_ABBR, 偏印作"枭") */
  let dayGan=T.HeavenStem.fromName(bz[2].g);
  function ssOf(gan){return SS_ABBR[dayGan.getTenStar(T.HeavenStem.fromName(gan)).getName()]||'';}
  let shishen=bzFull.pillars.map(p => ssOf(p.gan));   // 日柱对自身 = 比肩

  /* 藏干: 字序与十神**一律取 tyme**(baziChart 的 pillars[].cang = EarthBranch.getHideHeavenStems(),
     本气→中气→余气; 每项的 shen 已是简称)。原先此处用 QM.CANG_GAN 的字序, 再由渲染端排成
     c2,c0,c1 —— 该排列与 tyme 次序在 寅/辰/巳/未/申 五支上不同, 且与紧随其后的藏干十神错位
     (同一格里藏干字与十神对不上)。改为逐字取自 tyme 后, 藏干与它自己的十神天然逐字对齐。
     数组形状保持不变: cangGan 每柱一个字符串, cgSS 每柱固定 3 槽(不足补空串), 供渲染端按
     i*3+j 取用。 */
  let cangGan=[],cgSS=[];
  bzFull.pillars.forEach(p => {
    let list=p.cang||[];
    cangGan.push(list.map(c => c.gan).join(''));
    for(let j=0;j<3;j++){cgSS.push(list[j]?list[j].shen:'');}
  });

  // 纳音 / 地势 / 自坐 / 空亡: 全部取 baziChart(地势=日干对该柱地支, 自坐=本柱天干对该支)
  let nayin=bzFull.pillars.map(p => {return p.naYin;});
  let dishi=bzFull.pillars.map(p => {return p.diShi;});
  let zizuo=bzFull.pillars.map(p => {return p.ziZuo;});
  let xunKong=bzFull.pillars.map(p => {return p.kong;});


  // 大运十神(大运天干 vs 日干, 同走 tyme getTenStar)
  let dayunSS=dayun.map(o => ssOf(o.g));

  // 流年: 从起运年开始 100 年(10 步大运 × 10 年), 干支取 tyme 的干支年
  let liuNian=[];
  for(let ln=0;ln<100;ln++){
    let lnYear=qiYunYear+ln;
    let lnGz=T.SixtyCycleYear.fromYear(lnYear).getSixtyCycle().getName();
    liuNian.push({year:lnYear, gz:lnGz, g:lnGz[0], z:lnGz[1]});
  }

  // 当前大运index (0-based)
  let curYear=nowYear;
  let curDY=0;
  for(let di=0;di<dayun.length;di++){if(curYear>=dayun[di].year){curDY=di;}}

  // 交运信息: 出生后多久起运 + 交运年天干/交运月日(口径与命理盘的交运行一致)
  let jiaoYunGan=jy.gan; // 交运年的年干(tyme ChildLimit 给出)
  let qiYunDesc='出生后'+qiYunSui+'年'+(qiYunMonth?qiYunMonth+'个月':'')+(qiYunDay?qiYunDay+'日':'')+
    '起大运，每逢'+jiaoYunGan+'年'+jy.month+'月'+jy.day+'日前后交运'; // 纯文本(与 C++ 公共契约一致, 不含颜色 HTML)

  return {
    bz:bz, shun:shun, nayin:nayin, cangGan:cangGan, shishen:shishen, cgSS:cgSS,
    dishi:dishi, zizuo:zizuo, xunKong:xunKong,
    /* qiYunDay 必须导出: :317 的 qiYunDesc 用了它, 但此前 return 漏掉, 调用方永远读到 undefined
       —— 与 tyme ChildLimit 逐例对拍 3280 例时, 岁/月 100% 一致而"日"100% 落在 undefined,
       补上后公开契约才对得上(内部 baziChart().jiaoYun 一直是准的)。 */
    qiYunSui:qiYunSui, qiYunMonth:qiYunMonth, qiYunDay:qiYunDay, qiYunYear:qiYunYear,
    dayun:dayun, dayunSS:dayunSS, liuNian:liuNian, curDY:curDY, curYear:curYear,
    qiYunDesc:qiYunDesc, jiaoYunGan:jiaoYunGan, jiaoYunMonth:jy.month, jiaoYunDay:jy.day
  };
}

