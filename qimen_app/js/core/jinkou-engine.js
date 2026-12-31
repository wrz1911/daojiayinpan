/**
 * 金口诀纯计算引擎 —— 领域层(ESM)
 * 由 yinpan_app.js 迁移(2026-12-31)：课内旺衰、五子元遁、地分三式、阴课/六亲、
 * 先起人元/贵神、主课 jinkoujueChart 与金口诀神煞 jinkoujueShenSha。
 * 公式与数据逐字未改；纯数据输出，不含 DOM/window/HTML 着色。
 */
import { QM } from './constants.js';
import { tyme } from './calendar.js';

function jinkoujueShenSha(yue, gzDay, gan, zhi, kg, kz, yGan, mGan, dGan, hGan) {
  const s12 = new Array(12).fill(''), s10 = new Array(10).fill('');
  const add = (arr, i, name) => { if (i >= 0 && i < arr.length) arr[i] += ' ' + name; };
  let T;

  // ── 月令 ──
  // 天德(讲义 12 月表): 寅丁 卯申 辰壬 巳辛 午亥 未甲 申癸 酉寅 戌丙 亥乙 子巳 丑庚
  //   其中 丁壬辛甲癸丙乙庚 为天干型 → s10; 申亥寅巳 为地支型 → s12
  T = [-1,6,3,-1,8,7,-1,0,9,-1,2,1];    add(s10, T[yue], '天德');
  T = [5,-1,-1,8,-1,-1,11,-1,-1,2,-1,-1]; add(s12, T[yue], '天德');
  // 天德合: 干型天德取其天干五合, 支型天德取其地支六合
  T = [-1,1,8,-1,3,2,-1,5,4,-1,7,6];    add(s10, T[yue], '天德合');
  T = [8,-1,-1,5,-1,-1,2,-1,-1,11,-1,-1]; add(s12, T[yue], '天德合');
  // 月德合 = 月德之干五合: 壬→丁(3) 庚→乙(1) 丙→辛(7) 甲→己(5)
  T = [3,1,7,5,3,1,7,5,3,1,7,5];        add(s10, T[yue], '月德合');
  // 讲义实证(14/14): 寅午戌月丙(2) 亥卯未月甲(0) 申子辰月壬(8) 巳酉丑月庚(6)
  T = [8,6,2,0,8,6,2,0,8,6,2,0];        add(s10, T[yue], '月德');
  T = [11,5,8,11,3,6,9,7,4,7,10,1];     add(s12, T[yue], '往亡');
  // 讲义实证(8/8): 子寅 丑卯 寅戌 卯巳 辰午 巳未 午申 未酉 申辰 酉亥 戌子 亥丑
  T = [2,3,10,5,6,7,8,9,4,11,0,1];      add(s12, T[yue], '飞廉');
  add(s12, yue % 6, '生气');
  add(s12, yue % 6 + 6, '死气');
  add(s12, (yue + 11) % 12, '天医');   // 讲义实证: 月建退一位(7/7 课例)
  add(s12, (yue + 4) % 12, '地医');
  // 天马(讲义 L512): 「天马在月上起。正七午, 二八申, 三九戌, 四十子, 五十一寅, 六腊辰」
  //   即自寅月(正月)起算: 寅→午 卯→申 辰→戌 巳→子 午→寅 未→辰(七月再循环)
  T = [2,4,6,8,10,0,2,4,6,8,10,0];     add(s12, T[yue], '天马');
  T = [11,6,1,8,3,10,5,0,7,2,9,4];      add(s12, T[yue], '灭门');

  // ── 季节(以月支定) ──
  // ji4 的约定: 春(寅卯辰)=1 夏(巳午未)=2 秋(申酉戌)=3 冬(亥子丑)=0
  const ji4 = Math.floor(((zhi[2] + 1) % 12) / 3);
  // 讲义实证(8/8): 天喜 = 月建退四位(寅→戌 卯→亥 巳→丑 午→寅 申→辰 酉→巳 戌→午)
  add(s12, (yue + 8) % 12, '天喜');
  // 丧车: 春酉 夏子 秋卯 冬午 —— 下标序为 [冬,春,夏,秋], 即 [午,酉,子,卯]
  T = [6,9,0,3];   add(s12, T[ji4], '丧车');
  // 三丘: 春丑 夏辰 秋未 冬戌 —— [冬,春,夏,秋]=[戌,丑,辰,未]
  T = [10,1,4,7];  add(s12, T[ji4], '三丘');
  // 四墓: 春未 夏戌 秋丑 冬辰 —— [冬,春,夏,秋]=[辰,未,戌,丑]
  //   丘与墓互为六冲: 春之墓未、与未相冲的丑即春之丘。
  T = [4,7,10,1];  add(s12, T[ji4], '四墓');
  T = [0,9,6,3];   add(s12, T[ji4], '天鬼');

  // ── 年支 ──
  add(s12, (zhi[1] + 10) % 12, '吊客');   // 太岁后二辰(讲义原文);
  add(s12, (zhi[1] + 2) % 12, '丧门');   // 太岁前二辰(讲义原文);
  add(s12, (zhi[1] + 11) % 12, '病符');  // 太岁退一位(实证 6/6);
  add(s12, (16 - zhi[1]) % 12, '被头');
  // 禄倒(讲义歌诀「甲卯乙辰丙戊午, 丁巳未庚酉辛戌, 壬子癸丑是禄倒」, 取太岁年干为用)
  //   其中 丁、己 是「巳、未」两支(原先各只取一支, 会漏报):
  [[3],[4],[6],[7,5],[6],[7,5],[9],[10],[0],[1]][gan[1]]
    .forEach(i => add(s12, i, '禄倒'));
  T = [3,0,9,6,3,0,9,6,3,0,9,6];        add(s12, T[zhi[1]], '马倒');

  // ── 日支 ──
  T = [5,2,11,8,5,2,11,8,5,2,11,8];     // 劫煞: 申子辰日在巳
  add(s12, T[zhi[3]], '劫煞');
  add(s12, T[(zhi[3] + 5) % 12], '地煞');      // 劫煞前五辰
  add(s12, T[(zhi[3] + 6) % 12], '望门');
  add(s12, [2,11,8,5][zhi[3] % 4], '日马');
  add(s12, (zhi[3] + 1) % 12, '天罗');
  add(s12, (zhi[3] + 7) % 12, '地网');
  // 五鬼(讲义歌诀「甲己巳午癸未存, 乙庚寅卯守黄昏, 丙辛子丑来冲位, 丁壬戌亥墓临门, 戊癸忌占申酉位」)
  //   注意是「一组支」, 课内见其中任一支即算五鬼入课(原先只取单支, 会漏报):
  //   甲己→巳午未 / 乙庚→寅卯 / 丙辛→子丑 / 丁壬→戌亥 / 戊癸→申酉
  [[5,6,7],[2,3],[0,1],[10,11],[8,9],[5,6,7],[2,3],[0,1],[10,11],[8,9]][gan[3]]
    .forEach(i => add(s12, i, '五鬼'));
  // 截命灾煞(讲义歌诀「甲己申酉最为愁, 乙庚午未不宜求, 丙辛辰巳何劳问, 丁壬寅卯一场空, 戊癸子丑莫追求」)
  //   同样是「一组两支」, 课内见任一支即算(原先只取一支, 会漏报):
  //   甲己→申酉 / 乙庚→午未 / 丙辛→辰巳 / 丁壬→寅卯 / 戊癸→子丑
  [[8,9],[6,7],[4,5],[2,3],[0,1],[8,9],[6,7],[4,5],[2,3],[0,1]][gan[3]]
    .forEach(i => add(s12, i, '截命'));
  T = [9,7,5,3,1,9,7,5,3,1];
  add(s12, T[gan[3]] - 1, '截路'); add(s12, T[gan[3]], '截路');
  T = [5,6,3,2,1,6,7,8,9,10];           add(s12, T[gan[3]], '飞符');

  // ── 旬 ──
  const xun = Math.floor((gzDay % 60) / 10);
  const sk = [5,6,4,5,6,4][xun];
  if (sk === 5) { add(s12,11,'四空'); add(s12,0,'四空'); add(s10,9,'四空'); add(s10,8,'四空'); }
  if (sk === 4) { add(s12,8,'四空'); add(s12,9,'四空'); add(s10,6,'四空'); add(s10,7,'四空'); }
  T = [10,8,6,4,2,0];
  add(s12, T[xun], '旬空'); add(s12, T[xun] + 1, '旬空');

  // ── 按四位落位 ──
  // ══ 按讲义增补（讲义有明确起例）══
  const dgz = ((gzDay % 12) + 12) % 12;   // 日支索引(驿马等按日支起)
  // 驿马（第七课）: 申子辰马在寅 / 亥卯未马在巳 / 巳酉丑马在亥 / 寅午戌马在申
  T = [2,11,8,5,2,11,8,5,2,11,8,5];      add(s12, T[dgz], '驿马');
  // 桃花（第四课）: 申子辰见酉 / 亥卯未见子 / 巳酉丑见午 / 寅午戌见卯
  T = [9,6,3,0,9,6,3,0,9,6,3,0];         add(s12, T[dgz], '桃花');
  // 六害（第四课）: 子未 丑午 寅巳 卯辰 申亥 酉戌
  T = [7,6,5,4,3,2,1,0,11,10,9,8];       add(s12, T[dgz], '六害');
  // 相破（第四课）: 子破酉 午破卯 丑破辰
  // 六破齐全: 子酉 丑辰 寅亥 卯午 巳申 未戌(讲义 L1748 明列)
  T = [9,4,11,6,1,8,3,10,5,0,7,2];  if (T[dgz] >= 0) add(s12, T[dgz], '相破');
  // 四绝（第四课）: 寅酉金绝 / 卯申木绝 / 午亥水绝 / 子巳火绝
  // 双向齐全: 子巳 / 寅酉 / 卯申 / 午亥
  T = [5,-1,9,8,-1,0,-1,-1,3,2,-1,6];  if (T[dgz] >= 0) add(s12, T[dgz], '四绝');
  // 六冲
  add(s12, (dgz + 6) % 12, '六冲');
  // 六甲/六丁(讲义口径: 该位天干为甲即六甲、为丁即六丁, 与日柱无关)
  add(s10, 0, '六甲');
  add(s10, 3, '六丁');
  const shensh4 = ['', '', '', '', ''];
  shensh4[1] = s10[kg[1]] || '';
  shensh4[4] = s12[kz[4]] || '';
  for (let i = 2; i < 4; i++) {
    shensh4[i] = (s10[kg[i]] || '') + (s12[kz[i]] || '');
    // 天赦: 冬甲子日 / 春戊寅日 / 夏甲午日 / 秋戊申日(干+支同时合)
    if (kg[i] === [0,4,0,4][ji4] && kz[i] === [0,2,6,8][ji4]) shensh4[i] += ' 天赦';
  }
  if (kg[1] === [0,4,0,4][ji4] && kz[4] === [0,2,6,8][ji4]) shensh4[4] += ' 天赦';
  for (let i = 1; i <= 4; i++) shensh4[i] = shensh4[i].trim();

  const sish = sk === 5 ? '亥子壬癸' : sk === 4 ? '申酉庚辛' : '';

  // 六甲 / 六丁
  //   讲义口径是「该位天干为甲即六甲、为丁即六丁」, 与日柱无关 ——
  //   课例中 人元甲/贵神甲子/将神甲寅 均标六甲, 人元丁/贵神丁酉/将神丁丑 均标六丁,
  //   可见判定落在四位各自的【天干】上。故直接写进 s10(天干表)。

  // 三奇（第七课）: 天三奇甲戊庚 / 地三奇乙丙丁 / 人三奇壬癸辛
  //   以年、月、日、时四柱天干及人元、贵神干、将神干同看
  // 人元干用 QM.GAN[kg[1]] —— 原先误放形参 gan(整个天干索引数组), 永远匹配不上
  const gset = [yGan, mGan, dGan, hGan, QM.GAN[kg[1] % 10], QM.GAN[kg[2] % 10], QM.GAN[kg[3] % 10]];
  const has = g => gset.indexOf(g) >= 0;
  if (has('甲') && has('戊') && has('庚')) shensh4[1] = (shensh4[1] || '') + ' 天三奇';
  if (has('乙') && has('丙') && has('丁')) shensh4[1] = (shensh4[1] || '') + ' 地三奇';
  if (has('壬') && has('癸') && has('辛')) shensh4[1] = (shensh4[1] || '') + ' 人三奇';
  return { shen10: s10, shen12: s12, shensh4, sish };
}

const JK_GUISHEN = ['贵人','腾蛇','朱雀','六合','勾陈','青龙','天空','白虎','太常','玄武','太阴','天后'];
/* 十二贵神本位支(丑巳午卯辰寅戌申未子酉亥)。起课得的是"贵人顺逆数至地分"的神名,
   而各神另有固定本位 —— 盘面显示本位干支, 与乘支是两回事。 */
const JK_GR_ZHI = [1,5,6,3,4,2,10,8,7,0,9,11];
const JK_JIANG   = ['神后','大吉','功曹','太冲','天罡','太乙','胜光','小吉','传送','从魁','河魁','登明'];
const JK_WX_NAME = { 1:'水', 2:'木', 3:'火', 4:'土', 5:'金' };
const JK_ZHI_WX  = [1,4,2,2,4,3,3,4,5,5,4,1];   // 子丑寅卯辰巳午未申酉戌亥 → 水土木木土火火土金金土水

/* ══ 旺衰（课内定，非按月令）══
   讲义：「课内定旺衰。有克先找克，克者为旺，不以四柱为主」，
        「判断旺衰必须以课内五行生克为主，与四柱没有关系」。
   算法照讲义所载 wangshui() 规则：
     五行编号 1水 2木 3火 4土 5金（相生为序）
     1) 某五行在四位中出现 3 次 → 直接为旺
     2) 否则取「我克者不存在」的五行作候选；一个候选即为旺，
        两个候选时优先「生我者存在」的，其次「我克者存在」的
     3) 其余三位按相生序依次为 相 休 囚 死
   入参 cnt = 五行计数数组（下标 1..5）。返回旺的五行编号。 */
function _jkWangWx(cnt) {
  // 讲义(提高班 L1473): 「课内定旺衰不按照课外时令而定, 只按照课内五行生克关系。
  //   不受克者为旺; 课内同类多者为旺; 旺克者为死, 旺生者为相, 生旺者为休, 克旺者为囚。」
  // 两步并用的正确读法:
  //   ① 先取「不受克」(克我者不在课内)的五行作为候选;
  //   ② 候选多于一个时, 取课内出现次数最多者(课例一 木3火1 同为不受克, 讲义判木旺);
  //   ③ 次数也相同则取候选中最靠前者。
  // (注: 「同类多者为旺」不能提前于「不受克」使用 —— 课例9/10 土占两位却为休/死即是反证)
  const cand = [];
  for (let w = 1; w < 6; w++) {
    if (cnt[w] === 0) continue;
    let keWo = 0;                                  // 克我者的出现次数
    for (let k = 1; k < 6; k++) if (cnt[k] > 0 && _jkKe(k, w)) keWo += cnt[k];
    if (keWo === 0) cand.push(w);
  }
  if (!cand.length) {                              // 理论不达(四位凑不出相克闭环): 退化为最多者
    let best = 1, bn = -1;
    for (let w = 1; w < 6; w++) if (cnt[w] > bn) { bn = cnt[w]; best = w; }
    return best;
  }
  /* 讲义「定旺衰」四法（《心法秘指》原文）:
       A 不受克者为旺 —— 戊土克子水, 子水克巳火, 戊土没有受克, 所以戊土为旺
       B 克他爻者为旺 —— 土克水, 土不受克, 所以己土、辰土为旺
       C 受生者为旺   —— 没有克只有生, 土被火生, 所以土旺 (丁火/丑土/午火/丑土)
       D 多者为旺     —— 一个午火三个土, 多者为旺; 三金一水「虽然受生者旺,
                          但金多浊, 还是以金旺论」
     归纳: 候选=不受克者 → 取多者 → 仍并列则取【受生者】(即 C 法)。
     原先并列时取 cand[0](最靠前者), 会把 C 法课例 丁/丑/午/丑 误判为火旺(应土旺)。*/
  const maxN = Math.max(...cand.map(w => cnt[w]));
  const top = cand.filter(w => cnt[w] === maxN);
  if (top.length === 1) return top[0];
  // 并列时依讲义四法的次序:
  //   B 克他爻者为旺 —— 乙木/戌土/未土/巳火: 木火同为不受克且各一, 讲义判木旺
  //     (木克土), 而不是受生的火。
  for (const w of top) for (let k = 1; k < 6; k++) if (cnt[k] > 0 && _jkKe(w, k)) return w;
  //   都不克他爻, 才是 C 受生者为旺 —— 丁火/丑土/午火/丑土: 火土各二、互不相克,
  //     讲义判土旺(土被火生)。
  for (const w of top) for (const o of top) if (o !== w && _jkSheng(o, w)) return w;
  return top[0];
}

/* 五行生克：a 是否克 b */
function _jkKe(a, b) { return (a === 2 && b === 4) || (a === 4 && b === 1) || (a === 1 && b === 3) || (a === 3 && b === 5) || (a === 5 && b === 2); }
function _jkSheng(a, b) { return (a === 2 && b === 3) || (a === 3 && b === 4) || (a === 4 && b === 5) || (a === 5 && b === 1) || (a === 1 && b === 2); }

/* 五子元遁：日干索引 → 子时所起天干 */
const JK_DUN = [0, 2, 4, 6, 8];
function _jkDun(dGanIdx, zhiIdx) { return (JK_DUN[dGanIdx % 5] + zhiIdx) % 10; }

/* 排一课。opt = {year,month,day,hour,minute, dayNight:0自动/1昼/2夜, jiang:0中气(标准)/1交节} */
/* 用位(用爻)：讲义第四课用神歌 ——
    课体纯阳神为用 / 课体纯阴将为用 / 三阳一阴阴为用 /
    三阴一阳阳上取 / 二阴二阳将为用
   且「用神只在贵神将神之间选取」；独阴或独阳若落在人元、地分，
   则回退（纯阳与三阳一阴取贵神，纯阴与二阴二阳取将神）。
   入参 kz4 = [0, 人元化支, 贵神支, 将神支, 地分支]，返回 2(贵神) 或 3(将神)。 */
function _jkYongwei(kz4) {
  let yyshu = 0, yinPos = 0, yangPos = 0;
  for (let i = 1; i < 5; i++) {
    if (kz4[i] % 2 === 0) { yyshu++; yangPos = i; } else { yinPos = i; }
  }
  if (yyshu === 4) return 2;                          // 纯阳 → 神为用
  if (yyshu === 3) return (yinPos === 2) ? 2 : 3;     // 三阳一阴 → 阴为用
  if (yyshu === 1) return (yangPos === 2) ? 2 : 3;    // 三阴一阳 → 阳上取
  return 3;                                           // 纯阴、二阴二阳 → 将为用
}

const JK_GAN_HE = [5,6,7,8,9,0,1,2,3,4];   // 天干五合: 甲己 乙庚 丙辛 丁壬 戊癸
/* 以天干 gi 起五子元遁, 找出 targetGan 所落之支; 返回 {first, all} */
function _jkDunLocate(gi, targetGan) {
  const t = QM.GAN.indexOf(targetGan);
  const all = [];
  if (t < 0) return { first: -1, all };
  for (let z = 0; z < 12; z++) if ((JK_DUN[gi % 5] + z) % 10 === t) all.push(z);
  return { first: all.length ? all[0] : -1, all };
}
/* 五种遁法一次算全; 入参为四位的干支字符 */
function jinkoujueDun(opt) {
  const ch = jinkoujueChart(opt);
  if (!ch) return null;
  const cur = ch.cur;
  const dGanIdx = QM.GAN.indexOf(ch.siZhu[2].charAt(0));            // 日干
  const gGan = cur.guiGanZhi.charAt(0), jGan = cur.jiangGanZhi.charAt(0);
  const he = g => QM.GAN[JK_GAN_HE[QM.GAN.indexOf(g)]];
  const one = (gi, target) => { const r = _jkDunLocate(QM.GAN.indexOf(gi), target);
    return { zhi: r.first >= 0 ? QM.ZHI[r.first] : '', all: r.all.map(i => QM.ZHI[i]) }; };
  const out = {
    siZhu: ch.siZhu, renYuan: cur.renYuan, guiGanZhi: cur.guiGanZhi,
    jiangGanZhi: cur.jiangGanZhi, difenZhi: cur.difenZhi,
    ganHe: {}, dunRenYuan: {}
  };
  // 起点: 讲义原文「如用爻或贵神是癸卯」—— 用爻位与贵神位都可作起点, 故两套并列给出。
  //   用爻在贵神时两者相同。
  const useGan = (ch.yongwei === 2) ? gGan : jGan;      // 用爻所在位的天干
  const useName = (ch.yongwei === 2) ? '用爻(贵神)' : '用爻(将神)';
  // ① 干合遁: 遁到【本干】所在之支  ——  讲义例 癸卯 → 丑
  out.ganHe['干合遁·用爻'] = Object.assign({ from: useGan, fromName: useName, target: useGan }, one(useGan, useGan));
  out.ganHe['干合遁·贵神'] = Object.assign({ from: gGan, fromName: '贵神', target: gGan }, one(gGan, gGan));
  // ② 遁到干合处: 遁到【本干之合】 ——  讲义例 癸卯 → 午
  out.ganHe['遁到干合处·用爻'] = Object.assign({ from: useGan, fromName: useName, target: he(useGan) }, one(useGan, he(useGan)));
  out.ganHe['遁到干合处·贵神'] = Object.assign({ from: gGan, fromName: '贵神', target: he(gGan) }, one(gGan, he(gGan)));
  // ③ 遁走失方位: 将干之合 —— 讲义例 庚 → 酉
  out.ganHe['遁走失方位'] = Object.assign({ from: jGan, fromName: '将神', target: he(jGan) }, one(jGan, he(jGan)));
  // ④ 遁工作方位: 贵神本干 —— 讲义例 戊申 → 午
  out.ganHe['遁工作方位'] = Object.assign({ from: gGan, fromName: '贵神', target: gGan }, one(gGan, gGan));
  // ⑤ 遁人元: 地分不变, 以【人元自己的天干】起五子元遁, 取地分支处的天干
  //   讲义例(课例8): 原人元壬, 地分申 → 丁壬庚子起, 申处得戊 → 新人元戊
  //   (注: 若用日干遁地分只会得到原人元本身, 无信息量)
  const dfIdx = cur.difenIdx;
  out.dunRenYuan = { difen: cur.difenZhi, via: cur.renYuan,
    newGan: QM.GAN[(JK_DUN[QM.GAN.indexOf(cur.renYuan) % 5] + dfIdx) % 10], oldGan: cur.renYuan };
  return out;
}

/* ══════ 高级起课法 · 地分三式（讲义 L102-103, 课例实证）══════
   讲义：「一般以其属相起课，再就是报数字，方位法，取外应，抽签，心动法……法无定法」
   课例反推的量化换算(零反例):
     属相 → 直接取该属相地支
     报数 n → 地支 (n-1) mod 12  |  天干 (n-1) mod 10   (7→午/庚, 3→寅, 12→乙, 4→卯)
     笔画 n → 地支 n mod 12                              («美美»16画→卯)
*/
function jinkoujueDifenFrom(kind, n) {
  const N = parseInt(n, 10);
  if (kind === 'shengxiao') return { difenIdx: ((N % 12) + 12) % 12, how: '属相' };   // 入参即地支索引(子=0..亥=11)
  if (kind === 'baoshu')    return { difenIdx: (((N - 1) % 12) + 12) % 12, ganIdx: (((N - 1) % 10) + 10) % 10, how: '报数' };
  if (kind === 'bihua')     return { difenIdx: (((N - 1) % 12) + 12) % 12, how: '笔画' };   // 16画→卯
  return null;
}
/* 报数化天干(先起人元法用) */
function _jkNumToGan(n) { return (((parseInt(n, 10) - 1) % 10) + 10) % 10; }
/* 报数化地支(先起贵神/将神法用) */
function _jkNumToZhi(n) { return (((parseInt(n, 10) - 1) % 12) + 12) % 12; }
/* 以某个天干起五子元遁, 反查该天干(自身)落于何支 —— 用于先起人元法 */
function _jkGanToDifen(ganChar, viaGan) {
  const t = QM.GAN.indexOf(ganChar), gi = QM.GAN.indexOf(viaGan);
  for (let z = 0; z < 12; z++) if ((JK_DUN[gi % 5] + z) % 10 === t) return z;
  return -1;
}

/* ══════ 高级起课法 · 隐课法 / 课中课（讲义 L353-354）══════
   原文：「先起出普通一课后以用爻做地分重新起一课。原来的四柱不变。只是增加断课的
   信息量，找出用爻以外的信息。」 */
function jinkoujueYinKe(opt) {
  const ch = jinkoujueChart(opt);
  if (!ch) return null;
  const cur = ch.cur;
  const newDf = (ch.yongwei === 2) ? QM.ZHI.indexOf(cur.guiGanZhi[1]) : cur.jiangZhiIdx;
  const sub = jinkoujueChart(Object.assign({}, opt, { difen: newDf }));
  return { base: ch, yongWei: ch.yongwei === 2 ? '贵神' : '将神',
           yongZhi: QM.ZHI[newDf], newDifenIdx: newDf, yin: sub };
}

/* ══════ 高级起课法 · 六亲课（讲义 L670-696）══════
   原文：「六亲课也属于课中课的一种……以用神为我」，按十神取六亲后另取地分重起, 四柱不变。
   讲义两例可反推取舍规则:
     用神亥(阴水) 求妻 → 我克者为财 → 水克火 → 取【午】(阳火, 与亥异性 → 正财=妻)
     用神亥(阴水) 求母 → 生我者为印 → 金生水 → 取【申】(阳金, 与亥异性 → 正印=母)
   即: 先定六亲所属五行(生我=父母/同我=兄弟/我生=子孙/我克=妻财/克我=官鬼),
       再在该五行的两支中按【与用神地支异性】取正亲(正财/正印/正官…), 同性取偏。
*/
const JK_LIUQIN = {
  fumu:  { name: '父母', rel: 'shengWo' }, xiongdi: { name: '兄弟', rel: 'tongWo' },
  zisun: { name: '子孙', rel: 'woSheng' }, qicai: { name: '妻财', rel: 'woKe' },
  guangui:{ name: '官鬼', rel: 'keWo' }
};
function jinkoujueLiuQin(opt, qinKey) {
  const ch = jinkoujueChart(opt);
  if (!ch) return null;
  const cur = ch.cur;
  const myIdx = (ch.yongwei === 2) ? QM.ZHI.indexOf(cur.guiGanZhi[1]) : cur.jiangZhiIdx;
  const myIdxGan = (ch.yongwei === 2) ? QM.GAN.indexOf(cur.guiGanZhi[0]) : QM.GAN.indexOf(cur.jiangGanZhi[0]);
  const myWx = JK_ZHI_WX[myIdx];
  const q = JK_LIUQIN[qinKey]; if (!q) return null;
  const rel = q.rel;
  // 找目标五行编号
  let target = 0;
  for (let w = 1; w <= 5; w++) {
    if (rel === 'shengWo' && _jkSheng(w, myWx)) target = w;
    if (rel === 'woSheng' && _jkSheng(myWx, w)) target = w;
    if (rel === 'woKe'    && _jkKe(myWx, w))    target = w;
    if (rel === 'keWo'    && _jkKe(w, myWx))    target = w;
    if (rel === 'tongWo'  && w === myWx)        target = w;
  }
  const cands = [];
  for (let z = 0; z < 12; z++) if (JK_ZHI_WX[z] === target) cands.push(z);
  // 与用神地支异性者优先(正亲), 同性为偏亲
  const myYin = myIdx % 2 === 1;                      // 索引奇=阴支
  const pick = cands.find(z => (z % 2 === 1) !== myYin) != null
    ? cands.find(z => (z % 2 === 1) !== myYin) : cands[0];
  const sub = jinkoujueChart(Object.assign({}, opt, { difen: pick }));
  return { base: ch, qin: q.name, myZhi: QM.ZHI[myIdx], myWx: JK_WX_NAME[myWx],
           targetWx: JK_WX_NAME[target], cands: cands.map(z => QM.ZHI[z]), difen: QM.ZHI[pick],
           difenIdx: pick, sub: sub };
}

/* ══════ 高级起课法 · 先起人元法 / 先起贵神法（讲义 L1103-1117）══════
   先起人元法: 报数 → 天干(报数-1 mod 10) → 以【日干】五子元遁反查该干落支 → 该支为地分
     讲义例: 丁日报数7(庚) → 丁壬庚子居 → 庚在子 → 地分子
             丁日报数5(戊) → 数到戊得申     → 地分申
   先起贵神法: 报数 → 地支(报数-1 mod 12)作贵神 → 日干起贵人分昼夜, 从贵人位按
     「贵腾朱六勾青空白常玄阴后」找到该神 → 落处即地分
     讲义例: 丁亥日庚戌时(夜) 报数7(午=朱雀) → 夜贵酉 → 酉起贵人逆行: 申腾蛇 未朱雀 → 地分未
*/
function jinkoujueXianQiRenYuan(opt, num) {
  const ch = jinkoujueChart(opt);
  if (!ch) return null;
  const dGan = ch.siZhu[2].charAt(0);
  const ganChar = QM.GAN[_jkNumToGan(num)];
  const df = _jkGanToDifen(ganChar, dGan);
  const sub = df >= 0 ? jinkoujueChart(Object.assign({}, opt, { difen: df })) : null;
  return { base: ch, num: num, gan: ganChar, viaGan: dGan, difen: df >= 0 ? QM.ZHI[df] : '',
           difenIdx: df, sub: sub };
}
function jinkoujueXianQiGuiShen(opt, num) {
  const ch = jinkoujueChart(opt);
  if (!ch) return null;
  const dGan = ch.siZhu[2].charAt(0);
  const hZ = QM.ZHI.indexOf(ch.siZhu[3].charAt(1));
  const zhi = _jkNumToZhi(num);
  const shenIdx = JK_GR_ZHI.indexOf(zhi);              // 本位支→该贵神序号
  const isDay = (hZ >= 3 && hZ <= 9);
  const grPair = QM.GR_TAB[dGan] || [1, 7];
  const grZ = grPair[isDay ? 0 : 1];
  const dir = [11,0,1,2,3,4].indexOf(grZ) >= 0 ? 1 : -1;
  // 从贵人位按顺序数, 找到 shenIdx 号贵神所落之支
  // 顺行: 神序递增、地支递增; 逆行: 神序递增、地支递减。
  // 故落支 = 贵人支 + dir * 神序号。讲义例: 丁日庚戌时 夜贵酉(9), 报数7=午=朱雀(序2),
  // 逆行 → 9 - 2 = 7 = 未 ✓
  const df = ((grZ + dir * shenIdx) % 12 + 12) % 12;
  const sub = df >= 0 ? jinkoujueChart(Object.assign({}, opt, { difen: df })) : null;
  return { base: ch, num: num, wantShen: JK_GUISHEN[shenIdx], wantZhi: QM.ZHI[zhi],
           guiRenZhi: QM.ZHI[grZ], dayNight: isDay ? '昼' : '夜', dir: dir === 1 ? '顺行' : '逆行',
           difen: df >= 0 ? QM.ZHI[df] : '', difenIdx: df, sub: sub };
}

function jinkoujueChart(opt) {
  const st = tyme.SolarTime.fromYmdHms(opt.year, opt.month, opt.day, opt.hour, opt.minute, 0);
  const sch = st.getSixtyCycleHour();
  const yGzO = sch.getYear(), mGzO = sch.getMonth(), dGzO = sch.getDay(), hGzO = sch.getSixtyCycle();
  const dG = dGzO.getHeavenStem().getIndex();
  const hZ = hGzO.getEarthBranch().getIndex();
  const mZ = mGzO.getEarthBranch().getIndex();

  // 月将。中气换将(标准): 节气序 0=冬至, 中气序 = floor(序/2) → 月将 = 六合[中气序]
  //        交节换将(简法): 月将 = 月建的六合, 月建 = (序-3)/2+2
  const tt = st.getTerm();
  const ti = ((tt.getIndex() % 24) + 24) % 24;
  const yueJian = Math.floor((ti - 3) / 2) + 2;
  const jiangZAuto = opt.jiang === 1 ? QM.HE[((yueJian % 12) + 12) % 12] : QM.HE[Math.floor(ti / 2)];
  const jiangZ = (opt.jiangZhi >= 0) ? opt.jiangZhi : jiangZAuto;   // 自定义月将优先
  // 昼夜：白天/夜晚可手选; 自动时按"卯酉区分"(卯~酉为昼)
  const isDay = opt.dayNight === 1 ? true : opt.dayNight === 2 ? false : (hZ >= 3 && hZ <= 9);
  // 贵人：QM.GR_TAB[日干] = [昼贵, 夜贵]
  // 贵人求法: 1=甲戊庚牛羊(传统) 2=甲羊戊庚牛(甲日昼未夜丑, 戊庚不变)
  let grPair = QM.GR_TAB[QM.GAN[dG]] || [1, 7];
  if (opt.guiren === 2 && QM.GAN[dG] === '甲') grPair = [7, 1];
  const grZ = grPair[isDay ? 0 : 1];
  // 顺逆：贵人落地盘 亥子丑寅卯辰 顺行，巳午未申酉戌 逆行
  const dir = [11, 0, 1, 2, 3, 4].indexOf(grZ) >= 0 ? 1 : -1;

  const houses = [];
  const G2Z_ = [2,3,6,5,4,7,8,9,0,11];   // 天干化支, 供逐宫算用位
  for (let df = 0; df < 12; df++) {
    const jsZ = ((jiangZ + df - hZ) % 12 + 12) % 12;                  // 将神地支
    const steps = ((df - grZ) % 12 + 12) % 12;
    const gsIdx = dir === 1 ? steps : (12 - steps) % 12;              // 贵神序号
    const gsZ = ((grZ + dir * gsIdx) % 12 + 12) % 12;                // 贵神所乘之支(神在地盘上的落点)
    const rgIdx = (JK_DUN[dG % 5] + df) % 10;                         // 人元
    const jsGan = QM.GAN[_jkDun(dG, jsZ)];
    const gsGan = QM.GAN[_jkDun(dG, gsZ)];
    const rgGan = QM.GAN[rgIdx];
    // 逐宫算用位 —— 每一宫是独立一课, 用爻不能沿用中宫那一课的
    const k4h = [0, G2Z_[QM.GAN.indexOf(rgGan)], JK_GR_ZHI[gsIdx], jsZ, df];
    houses.push({
      yongwei: _jkYongwei(k4h),
      difenIdx: df, difenZhi: QM.ZHI[df], difenGan: QM.GAN[_jkDun(dG, df)], jiangZhiIdx: jsZ,
      renYuan: rgGan, renWx: QM.WX_MAP[rgGan],
      renWs: '',
      guiShen: JK_GUISHEN[gsIdx],
      guiGanZhi: QM.GAN[_jkDun(dG, JK_GR_ZHI[gsIdx])] + QM.ZHI[JK_GR_ZHI[gsIdx]],  // 本位干支
      guiWx: JK_ZHI_WX[JK_GR_ZHI[gsIdx]], guiWs: '',
      guiChengZhi: QM.ZHI[gsZ], guiZhiIdx: gsZ,
      jiangShen: JK_JIANG[jsZ], jiangGanZhi: jsGan + QM.ZHI[jsZ],
      jiangWx: JK_ZHI_WX[jsZ], jiangWs: '',
      difenWs: '',
    });
  }

  // 中宫：当前地分那一课（默认取时支所在地分）
  const cur = houses[opt.difen != null ? opt.difen : hZ];

  // 五动（按四位生克，取常见口径）
  const G2Z = [2,3,6,5,4,7,8,9,0,11];   // 天干化支: 甲寅 乙卯 丙巳 丁午 戊辰 己未 庚申 辛酉 壬子 癸亥
  const kz4 = [0, G2Z[QM.GAN.indexOf(cur.renYuan)], QM.ZHI.indexOf(cur.guiGanZhi[1]), cur.jiangZhiIdx, cur.difenIdx];

  // ── 旺衰: 课内定(四位五行的计数 → 旺的五行 → 依相生序 旺相休囚死) ──
  const WXN = { 水:1, 木:2, 火:3, 土:4, 金:5 };
  // 旺衰只看四位: 人元【天干】、贵神【地支】、将神【地支】、地分。
  // 将干与神干不参与(它们是外象, 不是课的实体)。
  const kzx = [0,
    QM.WX_MAP[cur.renYuan] || 4,                     // 人元天干五行
    JK_ZHI_WX[QM.ZHI.indexOf(cur.guiGanZhi[1])],     // 贵神地支五行
    JK_ZHI_WX[cur.jiangZhiIdx],                      // 将神地支五行
    JK_ZHI_WX[cur.difenIdx]];                        // 地分五行
  const cnt = [0,0,0,0,0,0];
  for (let i = 1; i < 5; i++) cnt[kzx[i]]++;
  const wangWx = _jkWangWx(cnt);
  // 旺五行 → 其余按【传统五行旺衰】定, 而非相生序:
  //   相 = 我生者 / 休 = 生我者 / 囚 = 克我者 / 死 = 我克者
  // 讲义课例可证: 木旺时土为"死"(木克土), 若按相生序会误算成"休"。
  // 编号 1水 2木 3火 4土 5金
  const WX_SHENG = { 1:2, 2:3, 3:4, 4:5, 5:1 };   // 我生
  const WX_KE    = { 1:3, 2:4, 3:5, 4:1, 5:2 };   // 我克
  const WS_BY = {};
  WS_BY[wangWx] = '旺';
  WS_BY[WX_SHENG[wangWx]] = '相';
  for (const k in WX_SHENG) if (WX_SHENG[k] === wangWx) WS_BY[k] = '休';   // 生我者
  for (const k in WX_KE)    if (WX_KE[k]    === wangWx) WS_BY[k] = '囚';   // 克我者
  WS_BY[WX_KE[wangWx]] = '死';
  const wsOf = wxIdx => WS_BY[wxIdx] || '';
  houses.forEach(h => {
    h.renWs = wsOf(kzx[1]);
    h.guiWs = wsOf(kzx[2]);
    h.jiangWs = wsOf(kzx[3]);
    h.difenWs = wsOf(kzx[4]);
  });

  // 五动/三动按【乘支】的五行判(起课结果), 与本位干支无关
  const rWx = cur.renWx, gWx = cur.guiWx, jWx = cur.jiangWx, dWx = JK_ZHI_WX[cur.difenIdx];
  // 五动三动(干=人元 神=贵神 将=将神 方=地分), 据讲义"五动包括妻官财贼鬼,
  // 三动包括子孙父母兄弟":
  //   妻动 干克方 / 官动 神克干 / 贼动 神克将 / 财动 将克神 / 鬼动 方克干
  //   子孙动 干生方(我生者为子孙) / 父母动 方生干 / 兄弟动 干方比(五行相比)
  const wudong = [], sandong = [];
  if (_jkKe(rWx, dWx)) wudong.push('妻动');
  if (_jkKe(gWx, rWx)) wudong.push('官动');
  if (_jkKe(gWx, jWx)) wudong.push('贼动');
  if (_jkKe(jWx, gWx)) wudong.push('财动');
  if (_jkKe(dWx, rWx)) wudong.push('鬼动');
  if (_jkSheng(rWx, dWx)) sandong.push('子孙动');
  if (_jkSheng(dWx, rWx)) sandong.push('父母动');
  if (rWx === dWx) sandong.push('兄弟动');

  // ── 信息栏所需: 农历、节气时刻、四柱旬空 ──
  const lh = st.getLunarHour(), ld = lh.getLunarDay(), lm = ld.getLunarMonth();
  const lY = lm.getLunarYear().getYear(), lMr = lm.getMonthWithLeap();
  const lunarStr = (lMr < 0 ? '闰' : '') + QM.MNM[Math.abs(lMr) % 12] + QM.DNM[ld.getDay()] + '日';
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const fmtTime = o => o.getYear() + '.' + pad2(o.getMonth()) + '.' + pad2(o.getDay()) + ' ' + pad2(o.getHour()) + ':' + pad2(o.getMinute());
  const curTerm = st.getTerm();
  // 节气串(名称 + 月.日 时:分), 写法照主盘 543 行的 tyme4j 用法
  const nextTerm = curTerm.next(1);
  const tJD = curTerm.getJulianDay(), tST = tJD.getSolarTime(), tD = tJD.getSolarDay();
  const nJD = nextTerm.getJulianDay(), nST = nJD.getSolarTime(), nD = nJD.getSolarDay();
  const termStr = curTerm.getName() + tD.getYear() + '.' + pad2(tD.getMonth()) + '.' + pad2(tD.getDay()) + ' ' + pad2(tST.getHour()) + ':' + pad2(tST.getMinute())
    + ' ~ ' + nextTerm.getName() + nD.getYear() + '.' + pad2(nD.getMonth()) + '.' + pad2(nD.getDay()) + ' ' + pad2(nST.getHour()) + ':' + pad2(nST.getMinute());
  // 四柱旬空: 甲子旬空戌亥, 甲戌旬空申酉, 甲申旬空午未, 甲午旬空辰巳, 甲辰旬空寅卯, 甲寅旬空子丑
  const KONG6 = [[10,11],[8,9],[6,7],[4,5],[2,3],[0,1]];
  const xunKong = gz => { const k = KONG6[Math.floor(((gz % 60) + 60) % 60 / 10)]; return QM.ZHI[k[0]] + QM.ZHI[k[1]]; };
  const kong4 = [xunKong(yGzO.getIndex()), xunKong(mGzO.getIndex()), xunKong(dGzO.getIndex()), xunKong(hGzO.getIndex())];

  // 用爻(用位): 默认取将神(3); 四课阳支数满足条件时改取贵神(2)
  //   据讲义: yyshu = 四课中地支索引为偶(阳支)的个数
  // 用神歌（讲义第四课原文）:
  //   课体纯阳神为用 / 课体纯阴将为用 / 三阳一阴阴为用 /
  //   三阴一阳阳上取 / 二阴二阳将为用
  // 且「用神只在贵神将神之间选取」—— 独阴/独阳若不在贵将(落在人元或地分),
  // 则回退默认(纯阳、三阳一阴取贵神; 纯阴、二阴二阳取将神)
  const yongwei = _jkYongwei(kz4);

  // 神煞（按四位落位）
  const ganIdx = [0, yGzO.getHeavenStem().getIndex(), mGzO.getHeavenStem().getIndex(),
                  dGzO.getHeavenStem().getIndex(), hGzO.getHeavenStem().getIndex()];
  const zhiIdx = [0, yGzO.getEarthBranch().getIndex(), mGzO.getEarthBranch().getIndex(),
                  dGzO.getEarthBranch().getIndex(), hGzO.getEarthBranch().getIndex()];
  const kgIdx = [0, QM.GAN.indexOf(cur.renYuan), QM.GAN.indexOf(cur.guiGanZhi[0]),
                 QM.GAN.indexOf(cur.jiangGanZhi[0]), QM.GAN.indexOf(cur.difenGan)];
  // 四位的地支: 人元位不取地支, 贵神位取【本位支】,
  //            将神位取将神所乘支, 地分位取地分支
  const kzIdx = [0, cur.difenIdx, QM.ZHI.indexOf(cur.guiGanZhi[1]), cur.jiangZhiIdx, cur.difenIdx];
  const ss = jinkoujueShenSha(mZ, dGzO.getIndex(), ganIdx, zhiIdx, kgIdx, kzIdx,
    QM.GAN[yGzO.getIndex() % 10], QM.GAN[mGzO.getIndex() % 10], QM.GAN[dGzO.getIndex() % 10], QM.GAN[hGzO.getIndex() % 10]);

  return {
    siZhu: [yGzO.getName(), mGzO.getName(), dGzO.getName(), hGzO.getName()],
    shensha: ss, yongwei: yongwei, wangWx: wangWx, wangSrc: '课内', lunar: lunarStr, kong4: kong4, termStr: termStr,
    dateFull: opt.year + '年' + pad2(opt.month) + '月' + pad2(opt.day) + '日 ' + pad2(opt.hour) + '时' + pad2(opt.minute) + '分(' + lunarStr + ')',
    dateStr: opt.year + '年' + pad2(opt.month) + '月' + pad2(opt.day) + '日 ' + pad2(opt.hour) + '时' + pad2(opt.minute) + '分(' + lunarStr + ')',
    yueJiang: QM.ZHI[jiangZ], yueJiangName: JK_JIANG[jiangZ], yueJiangIdx: jiangZ, yueJiangAuto: jiangZAuto,
    dayNight: isDay ? '昼' : '夜',
    guiRenZhi: QM.ZHI[grZ], guiRenDir: dir === 1 ? '顺' : '逆',
    houses, cur, wudong, sandong,
  };
}

export {
  JK_WX_NAME, JK_ZHI_WX,
  jinkoujueChart, jinkoujueShenSha, jinkoujueDun, jinkoujueDifenFrom,
  jinkoujueYinKe, jinkoujueLiuQin, jinkoujueXianQiRenYuan, jinkoujueXianQiGuiShen,
  _jkYongwei,
};
