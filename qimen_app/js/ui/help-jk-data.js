/* 金口诀帮助教材数据总装 —— 纯 ESM 模块(原主文件内嵌 JK_HELP, 共 14 章约 1.1 万条文本)
   为遵守 AGENTS.md 单文件 1000 行硬上限, 各章文本切片存放在 ./jk-help/part-*.js, 此处按原章序拼接还原。
   章数、章标题、rows 顺序与内容与原 JK_HELP 完全一致(deepStrictEqual 校验通过)。 */
import p01 from './jk-help/part-01.js';
import p02 from './jk-help/part-02.js';
import p03 from './jk-help/part-03.js';
import p04 from './jk-help/part-04.js';
import p05 from './jk-help/part-05.js';
import p06 from './jk-help/part-06.js';
import p07 from './jk-help/part-07.js';
import p08 from './jk-help/part-08.js';
import p09 from './jk-help/part-09.js';
import p10 from './jk-help/part-10.js';
import p11 from './jk-help/part-11.js';
import p12 from './jk-help/part-12.js';
import p13 from './jk-help/part-13.js';
import p14 from './jk-help/part-14.js';
import p15 from './jk-help/part-15.js';
import p16 from './jk-help/part-16.js';
import p17 from './jk-help/part-17.js';
import p18 from './jk-help/part-18.js';
import p19 from './jk-help/part-19.js';
import p20 from './jk-help/part-20.js';
import p21 from './jk-help/part-21.js';

export const JK_HELP = {
  toc: true,
  lazy: true,
  title: '金口诀',
  head: '人元 · 贵神 · 将神 · 地分　（大金口 · 四位断课）<br><span style="font-size:11px">共 14 章 · 点上方目录可跳转</span>',
  blocks: [
    { t: '第一章　预测的原理与阴阳五行', rows: [...p01, ...p02] },
    { t: '第二章　天干与起课法', rows: [...p03, ...p04] },
    { t: '第三章　四位所属图', rows: [...p05, ...p06] },
    { t: '第四章　用神与旺衰', rows: p07 },
    { t: '第五章　用神的活用与空亡', rows: p08 },
    { t: '第六章　五动三动', rows: [...p09, ...p10] },
    { t: '第七章　神煞', rows: [...p11, ...p12] },
    { t: '第八章　格局与入式歌诀', rows: p13 },
    { t: '第九章　断课流程与应用', rows: p14 },
    { t: '第十章　学习方法与心法', rows: p15 },
    { t: '第十一章　分类断课（实战篇）', rows: [...p16, ...p17] },
    { t: '第十二章　专题深化：求财·求官·工作', rows: p18 },
    { t: '第十三章　课例详解', rows: [...p19, ...p20] },
    { t: '课例班特别篇', rows: p21 },
  ],
};
