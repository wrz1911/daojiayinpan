/**
 * 外圈与移星换斗互斥开关集成测试(第 21 轮)
 * 守护 ui/outer-ring.js 收口后的核心不变量:
 *  - 天门地户 ↔ 神将 ↔ 玄女16诀 互斥(同一批 waipan1~12 位置, 切换先清场)
 *  - 十二长生写宫内 stateTian/stateDi, 不参与外圈互斥
 *  - 再点同类按钮取消并清空外圈, 按钮 .on 高亮与真实状态同步
 *  - 玄女与金口诀共用的长按抑制状态经 outer-ring 单一数据源消费一次即清零
 *  - 旧 window 挂载键全部不再存在
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('外圈互斥开关: 天门地户/神将/玄女互斥清场, 长生独立, window 挂载清零', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.eval(bundle);

  await sleep(160);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(100);

  const wpText = () => Array.from({ length: 12 }, (_, i) => w.document.getElementById('waipan' + (i + 1))?.textContent || '').join('');
  const isOn = (id) => w.document.getElementById(id)?.classList.contains('on');

  // 1. 天门地户开启
  w.document.getElementById('btn3').click();
  await sleep(20);
  assert.equal(isOn('btn3'), true);
  const tmdhWp = wpText();
  assert.ok(tmdhWp.length > 0, '天门地户外圈非空');
  // 天门地户外圈地支配五行色: 每格外圈有且仅有 1 个 wx-* 五行 span 且为地支, 月将神名(前2字)不染色, 建除保留 cx-theme
  const WX_OF_ZHI = { 子: 'shui', 亥: 'shui', 寅: 'mu', 卯: 'mu', 巳: 'huo', 午: 'huo', 申: 'jin', 酉: 'jin', 辰: 'tu', 戌: 'tu', 丑: 'tu', 未: 'tu' };
  for (let wp = 1; wp <= 12; wp++) {
    const box = w.document.getElementById('waipan' + wp);
    const wxSpans = Array.from(box.querySelectorAll('span')).filter(sp => /^wx-(mu|huo|tu|jin|shui)$/.test(sp.className));
    assert.equal(wxSpans.length, 1, 'waipan' + wp + ' 恰有 1 个五行色字(地支)');
    const zhi = wxSpans[0].textContent;
    assert.ok(WX_OF_ZHI[zhi], '染色字是十二地支之一: ' + zhi);
    assert.equal(wxSpans[0].className, 'wx-' + WX_OF_ZHI[zhi], '地支「' + zhi + '」五行类正确');
    assert.ok(box.querySelector('span.cx-theme'), '建除字保留 cx-theme 玉青色不受影响');
  }

  // 2. 切到年神将(#btn4): 天门地户被顶掉
  w.document.getElementById('btn4').click();
  await sleep(20);
  assert.equal(isOn('btn3'), false, '神将开启后天门地户按钮高亮熄灭');
  assert.equal(isOn('btn4'), true);
  assert.notEqual(wpText(), tmdhWp, '外圈内容切换为神将');
  const shenWp = wpText();
  assert.ok(shenWp.includes('青龙'), '十二神将外圈含青龙');

  // 3. 玄女16诀(#btnXuanNv)顶掉神将
  w.document.getElementById('btnXuanNv').click();
  await sleep(20);
  assert.equal(isOn('btn4'), false, '玄女开启后神将按钮高亮熄灭');
  assert.equal(isOn('btnXuanNv'), true);
  assert.notEqual(wpText(), shenWp, '外圈内容切换为玄女十六字诀');

  // 4. 十二长生(btn2)独立开关, 不清空玄女外圈
  w.document.getElementById('btn2').click();
  await sleep(20);
  assert.equal(isOn('btn2'), true);
  assert.equal(isOn('btnXuanNv'), true, '十二长生不影响玄女开关');
  assert.equal(w.document.getElementById('stateTian1').innerHTML.length > 0, true, '长生已写入宫内');
  const stHtml = w.document.getElementById('stateTian1').innerHTML;
  w.document.getElementById('btn2').click();
  await sleep(20);
  assert.equal(w.document.getElementById('stateTian1').innerHTML, '', '关闭长生后清空宫内状态标签');
  assert.ok(stHtml.length > 0 && isOn('btnXuanNv'), '长生关闭不影响玄女');

  // 5. 再点一次玄女取消并清空外圈
  w.document.getElementById('btnXuanNv').click();
  await sleep(20);
  assert.equal(isOn('btnXuanNv'), false);
  assert.equal(wpText(), '', '再点玄女取消后外圈全部清空');

  // 6. 移星换斗(btn1)开启顺转副盘并同步高亮
  w.document.getElementById('btn1').click();
  await sleep(50);
  const yxDiv = w.document.getElementById('yixinghuandouDIV');
  assert.equal(yxDiv.style.display, 'block');
  assert.equal(isOn('btn1'), true);
  assert.ok(yxDiv.innerHTML.includes('顺转1宫') && yxDiv.innerHTML.includes('顺转7宫'), '顺转 1~7 宫副盘完整渲染');
  assert.equal(yxDiv.querySelectorAll('.yx-pan-card').length, 7, '七副顺转副盘各自包裹独立玉牌卡');
  // 关掉再开, 拦截 animate 验证画卷错峰入场参数(delay 递增且不写内联 style)
  w.document.getElementById('btn1').click();
  await sleep(30);
  const yxAnims = [];
  const prevAni = w.HTMLElement.prototype.animate;
  w.HTMLElement.prototype.animate = function (kf, opts) { yxAnims.push({ cls: this.className, kf, opts }); return { cancel() {}, finished: Promise.resolve() }; };
  w.document.getElementById('btn1').click();
  w.HTMLElement.prototype.animate = prevAni;
  assert.equal(yxAnims.filter(a => a.cls === 'yx-pan-card').length, 7, '七张副盘玉牌卡均播放画卷入场动画');
  assert.equal(yxAnims[0].opts.delay, 0);
  assert.equal(yxAnims[6].opts.delay, 270, '第 7 张延迟 270ms 依次错峰浮现');

  // 7. 旧 window 挂载全部退出
  for (const k of ['tianmenDihu', 'shen12', 'showState', 'showYixing', 'clearWaipan', 'xuanNv16', 'applyZhuan', 'buildXuanNvMap', 'buildXuanNv4Map']) {
    assert.equal(w[k], undefined, `window.${k} 不应再存在`);
  }
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零错误日志');

  // 8. 命理盘点自己的「移星换斗」按钮(走 _mingliYixingBtn -> showYixing + mingliBtn 记账)
  w.__debug.setPanType(6);
  w.__debug.doPan();
  await sleep(180);
  const mlBtn1 = w.document.querySelector('.ml-btns #btn1');
  assert.ok(mlBtn1, '命理盘专属按钮表中的 #btn1 存在');
  mlBtn1.click();
  await sleep(60);
  const mlYx = w.document.getElementById('yixinghuandouDIV');
  assert.equal(mlYx.style.display, 'block', '命理盘点移星换斗按钮成功展开副盘(不经 window.showYixing)');
  assert.ok(mlYx.innerHTML.includes('顺转1宫'), '命理移星副盘内容非空');
  assert.equal(w.__debug.getMingliData() && w.__debug.getMingliData().ringKind, 1, 'mingliBtn ringKind 记账同步完成');

  w.close();
});
