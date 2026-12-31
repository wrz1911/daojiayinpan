/**
 * 存档、历史记录与 localStorage 历史存档兼容集成测试(第 19 轮)
 * 守护铁律一的唯一兼容边界: 老用户 localStorage['qimen_saved'] 存档必须可读。
 * 全程走真实 UI 按钮点击与事件委托(非直调内部函数), 覆盖:
 *  - 保存面板打开与记录结构(params/mode/time/zhiFu)
 *  - 心盘存档 _xpData/_xp* 字段写入与回放写回
 *  - 历史列表过滤、删除
 *  - 老版命理存档(无 params.gender/name, 仅在 html 文本节点 id="name"/id="gender" 中携带)的回读重算
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('排盘历史抽屉: 筛选刷新原地更新不重置遮罩/位移/抽屉节点(无闪屏重滑)', async () => {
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
  w.alert = () => {};
  w.eval(bundle);
  await sleep(180);

  w.document.getElementById('barHistoryBtn').click();
  await sleep(380); // 等首次滑入完成
  const overlay = w.document.getElementById('sheetOverlay');
  const sheet = w.document.getElementById('bottomSheet');
  assert.equal(sheet.style.display, 'block');
  assert.equal(overlay.style.opacity, '1');
  const openTransform = sheet.style.transform;
  assert.ok(openTransform.includes('translateY(0'), '抽屉已处于滑入展开态');

  // 点击「刻盘」筛选胶囊触发原地刷新
  w.document.querySelector('#sheetFilters [data-mode="ke"]').click();
  assert.equal(w.document.getElementById('bottomSheet'), sheet, '抽屉 DOM 节点保持同一实例未重建');
  assert.equal(overlay.style.opacity, '1', '遮罩透明度不被重置为 0 引起闪烁');
  assert.equal(sheet.style.transform, openTransform, '抽屉位移保持原位不重新从底部滑入');
  assert.equal(sheet.style.display, 'block');

  // 刷新后新按钮事件已重绑可用: 点「全部」恢复
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  assert.equal(w.document.getElementById('bottomSheet'), sheet);
  assert.equal(overlay.style.opacity, '1');
  assert.equal(sheet.style.transform, openTransform);
  w.close();
});

test('老用户 localStorage 存档兼容: 时/心/老命理存档保存、过滤、回放与删除全链路', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.alert = () => {};
  w.confirm = () => true;
  w.eval(bundle);

  const set = (id, v) => { w.document.getElementById(id).value = String(v); };
  async function openHistoryAll() {
    await sleep(360); // 等待抽屉收起动画 300ms 完成, 避免被当成 toggle 关闭
    const sheet = w.document.getElementById('bottomSheet');
    if (!sheet || sheet.style.display !== 'block') {
      w.document.getElementById('barHistoryBtn').click();
      await sleep(40);
    }
    const allBtn = w.document.querySelector('#sheetFilters [data-mode=""]');
    if (allBtn) allBtn.click();
  }

  await sleep(160); // 等初始自动排盘稳定

  // 1. 时盘保存
  w.__debug.setPanType(1);
  set('selYear', 2025); set('selMonth', 5); set('selDay', 18); set('selHour', 14); set('selMin', 30);
  w.__debug.doPan();
  await sleep(360);
  w.document.getElementById('barSaveBtn').click();
  await sleep(20);
  set('sheetSaveName', '测试时盘存档A');
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(60);

  const saved1 = JSON.parse(w.localStorage.getItem('qimen_saved'));
  assert.equal(saved1.length, 1);
  assert.equal(saved1[0].title, '测试时盘存档A');
  assert.equal(saved1[0].mode, 'shi');
  assert.equal(saved1[0].params.year, 2025);
  assert.equal(saved1[0].params.minute, 30);
  assert.ok(saved1[0].time.startsWith('2025-05-18 14:30'));
  assert.ok('zhiFu' in saved1[0], '存档包含 zhiFu 键(注: 旧版循环键已带 gong 前缀又拼 gong 致其恒为 null, 重构期保持原行为不改)');

  // 2. 心盘编辑并保存
  w.__debug.setPanType(3);
  set('selYear', 2026); set('selMonth', 3); set('selDay', 9); set('selHour', 9); set('selMin', 15);
  w.__debug.doPan();
  await sleep(80);
  const td2 = Array.from(w.document.querySelectorAll('td#gong2')).find((el) => !el.closest('#yixinghuandouDIV'));
  td2.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  w.document.querySelector('#xpOverlay span[data-cat="men"][data-val="生"]').click();
  w.document.getElementById('xpCloseBtn').click();
  await sleep(360);
  w.document.getElementById('barSaveBtn').click();
  await sleep(20);
  set('sheetSaveName', '心盘存档B');
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(60);

  const saved2 = JSON.parse(w.localStorage.getItem('qimen_saved'));
  assert.equal(saved2.length, 2);
  assert.equal(saved2[0].mode, 'xin');
  assert.ok(saved2[0]._xpData && saved2[0]._xpData[2], '心盘存档包含 _xpData');
  assert.equal(saved2[0]._xpData[2].men, '生');
  assert.ok('_xpBgIsYin' in saved2[0] && '_xpBgPalaces' in saved2[0]);

  // 3. 历史过滤与回放到时盘
  await openHistoryAll();
  assert.equal(w.document.querySelectorAll('.sheetLoadBtn').length, 2, '全部视图显示 2 条');
  w.document.querySelector('#sheetFilters [data-mode="shi"]').click();
  assert.equal(w.document.querySelectorAll('.sheetLoadBtn').length, 1, '按时盘过滤后显示 1 条');
  assert.ok(w.document.querySelector('#bottomSheet').innerHTML.includes('测试时盘存档A'));
  w.document.querySelector('#sheetFilters [data-mode=""]').click();

  w.document.querySelector('#sheetHistoryList .sheetLoadBtn[data-idx="1"]').click();
  await sleep(80);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '1', '切回时盘 radio');
  assert.deepEqual(
    ['selYear', 'selMonth', 'selDay', 'selHour', 'selMin'].map((id) => w.document.getElementById(id).value),
    ['2025', '5', '18', '14', '30'],
    '选择器时间恢复为存档时间',
  );

  // 4. 老用户历史命理存档: params 缺 gender/name, 仅在 html 文本节点 <span id="name">老王</span><span id="gender">女</span>
  const legacyMlHtml = '<div><span id="name">老王</span><span id="gender">女</span></div>';
  const curSaved = JSON.parse(w.localStorage.getItem('qimen_saved'));
  curSaved.push({
    title: '老版命理存档', time: '1990-02-03 05:20:00', mode: 'mingli',
    params: { year: 1990, month: 2, day: 3, hour: 5, minute: 20, panType: 6 },
    html: legacyMlHtml, date: '2020-01-01T00:00:00.000Z',
  });
  w.localStorage.setItem('qimen_saved', JSON.stringify(curSaved));
  await openHistoryAll();
  w.document.querySelector(`#sheetHistoryList .sheetLoadBtn[data-idx="${curSaved.length - 1}"]`).click();
  await sleep(120);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '6', '自动切到命理盘');
  assert.ok((w.document.getElementById('mlInputs')?.innerHTML || '').includes('老王'), '老版文本节点姓名老王已回读到输入框');
  assert.ok(w.__debug.getMingliData(), '命理数据对象已重算生成');
  assert.equal(w.document.getElementById('result').style.display, 'block');

  // 5. 回放心盘存档恢复 _xpData
  await openHistoryAll();
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn[data-idx="0"]').click();
  await sleep(100);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '3');
  assert.equal(w.document.getElementById('men2')?.textContent, '生', '心盘宫2 门恢复为之前编辑的生门');

  // 6. 删除记录与全局挂载清零检查
  await openHistoryAll();
  w.document.querySelector('#sheetHistoryList .sheetDelBtn[data-idx="0"]').click();
  await sleep(30);
  assert.equal(JSON.parse(w.localStorage.getItem('qimen_saved')).length, 2, '删除一条后剩 2 条');
  assert.equal(w.window.loadSaved, undefined, 'window.loadSaved 不再挂全局');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '整个流程零内部异常日志');

  w.close();
});

test('底部抽屉竞态守护: 关闭动画未完成时立即重开, 旧延迟隐藏 timer 不会把新抽屉强行关掉', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.alert = () => {};
  w.confirm = () => true;
  w.eval(bundle);
  await sleep(150);

  // 打开排盘历史抽屉 -> 立即点关闭叉触发带 250/300ms timer 的关闭 -> 60ms 后马上点「保存」重开抽屉
  w.document.getElementById('barHistoryBtn').click();
  await sleep(80);
  assert.equal(w.document.getElementById('bottomSheet').style.display, 'block');
  w.document.getElementById('sheetCloseX2').click();
  await sleep(40); // 关闭 timer(250/300ms) 尚未到期
  w.document.getElementById('barSaveBtn').click();

  await sleep(450); // 跨越旧关闭 timer 的到期时刻
  const sheet = w.document.getElementById('bottomSheet');
  assert.equal(sheet.style.display, 'block', '旧关闭 timer 不得把重开后的抽屉隐藏');
  assert.ok(w.document.getElementById('sheetSaveName'), '抽屉内显示的是后打开的「保存排盘」内容');
  assert.equal(w.document.getElementById('sheetOverlay').style.display, 'block', '遮罩保持可见不被旧 timer 关掉');

  // 再通过返回键正常关闭抽屉并等待彻底隐藏
  w.__uiHandleBack();
  await sleep(350);
  assert.equal(sheet.style.display, 'none', '最后一次关闭正常滑出隐藏');
  w.localStorage.removeItem('qimen_saved');
  w.close();
});


test('排盘历史空状态引导与回放成功 Toast: 区分全空/筛选空, 回放后浮出「已载入」提示且不拦截点击', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.confirm = () => true;
  w.eval(bundle);
  await sleep(180);

  w.localStorage.removeItem('qimen_saved');
  // 1. 一条记录都没有时的空状态引导
  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  const sheet = w.document.getElementById('bottomSheet');
  const emptyBox = sheet.querySelector('.sheet-empty');
  assert.ok(emptyBox && emptyBox.innerHTML.includes('svg'), '全空时显示带太极图标的精致空状态卡');
  assert.ok(emptyBox.textContent.includes('暂无记录') && emptyBox.textContent.includes('底部「保存」'), '全空文案含「暂无记录」与保存引导');
  assert.ok(!sheet.querySelector('.sheetLoadBtn'), '空状态无回放按钮');

  // 2. 造一条时盘记录并点回放 -> 验证 Toast「已载入」文本与安全性
  w.__uiHandleBack(); // 关抽屉
  await sleep(350);
  w.__debug.setPanType(1);
  w.__debug.doPan();
  await sleep(80);
  w.document.getElementById('barSaveBtn').click();
  await sleep(50);
  w.document.getElementById('sheetSaveName').value = '甲辰年出行决策';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(360);

  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn').click();
  await sleep(60);
  const toast = w.document.getElementById('qmToast');
  assert.ok(toast, 'Toast 节点已创建');
  assert.equal(toast.style.display, 'flex', '回放后 Toast 已显示');
  assert.equal(toast.textContent, '已载入「甲辰年出行决策」', 'Toast 纯文本显示载入的记录标题');
  assert.equal(toast.style.pointerEvents, 'none', 'Toast 保持穿透点击不遮挡');
  w.localStorage.removeItem('qimen_saved');
});


test('历史筛选状态与保存 mode 隔离: 筛选「全部/其他类」后保存记录 mode 仍为当前盘型, 补命理筛选胶囊, 回放按 params.panType 准确切盘', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.confirm = () => true;
  w.eval(bundle);
  await sleep(180);

  w.localStorage.removeItem('qimen_saved');
  // 切到刻盘(panType=2)并保存一条基准记录
  w.document.querySelector('input[name="panType"][value="2"]').click();
  await sleep(80);
  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '刻盘记录Ke1';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(360);

  // 打开历史 -> 点「全部」筛选胶囊(原实现会把 _saveMode 改成 '') -> 关掉抽屉再保存第二条刻盘记录
  w.document.getElementById('barHistoryBtn').click();
  await sleep(40);
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  assert.equal(w.document.querySelectorAll('#sheetFilters [data-mode="mingli"]').length, 1, '筛选胶囊中包含「命理」项');

  // 顺便点一下「时盘」筛选胶囊测试非当前类筛选
  w.document.querySelector('#sheetFilters [data-mode="shi"]').click();
  assert.equal(w.document.querySelector('#bottomSheet').style.display, 'block', '原地筛选刷新后抽屉保持打开');
  // 用返回键关闭抽屉(走关闭栈)
  w.__uiHandleBack();
  await sleep(350);

  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '刻盘记录Ke2_筛选后';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(360);

  const saved = JSON.parse(w.localStorage.getItem('qimen_saved'));
  assert.equal(saved.length, 2);
  assert.equal(saved[0].mode, 'ke', '筛选历史后保存的刻盘记录 mode 仍为 ke(不被筛选标签污染)');
  assert.equal(saved[0].params.panType, 2, 'params.panType 为 2');

  // 切到心盘(panType=3)打开历史点「全部」, 回放「刻盘记录Ke1」(索引 1) -> 正确切回刻盘
  w.document.querySelector('input[name="panType"][value="3"]').click();
  await sleep(80);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(40);
  // 心盘下默认筛选心盘(空), 点「全部」显示 2 条
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  assert.equal(w.document.querySelectorAll('#sheetHistoryList .sheetLoadBtn').length, 2, '全部筛选显示两条刻盘记录');
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn[data-idx="1"]').click();
  await sleep(120);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '2', '回放刻盘存档准确切回刻盘 radio');

  // 模拟历史曾被旧 bug 污染为 mode: '' 但 params.panType=2 的存量坏记录, 回放也能切对盘型
  const cur = JSON.parse(w.localStorage.getItem('qimen_saved'));
  cur[1].mode = '';
  w.localStorage.setItem('qimen_saved', JSON.stringify(cur));
  w.document.querySelector('input[name="panType"][value="3"]').click();
  await sleep(80);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(40);
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn[data-idx="1"]').click();
  await sleep(120);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '2', '旧 mode 空但 params.panType=2 的记录回放仍优先按 panType 切回刻盘');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零错误日志');
});

test('底部抽屉软键盘避让: CSS 通过 --ime-height 顶起抽屉, 关闭抽屉时自动 blur 输入框收起键盘', () => {
  const css = fs.readFileSync(path.join(ROOT, 'qimen_app/css/yinpan_app.css'), 'utf8');
  assert.ok(css.includes('bottom:var(--ime-height, 0px) !important'), '#bottomSheet 含 --ime-height 避让规则');
  assert.ok(css.includes('bottom 0.2s ease-out'), 'bottom 避让变化带平滑过渡');
  assert.ok(css.includes('#bottomSheet{ transition-property:transform !important; }'), 'reduced-motion 下只关 bottom 过渡保留 transform 滑入滑出');
});

test('关闭底部保存抽屉时聚焦的输入框会被主动 blur(配合键盘同步收起), 不影响正常保存', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  w.eval(bundle);
  await sleep(180);
  w.localStorage.removeItem('qimen_saved');

  w.document.getElementById('barSaveBtn').click();
  await sleep(380); // 等自动聚焦计时器触发
  const inp = w.document.getElementById('sheetSaveName');
  inp.focus();
  assert.equal(w.document.activeElement, inp, '打开保存抽屉后输入框已聚焦');
  inp.value = '键盘避让验证';
  // 点「取消」触发 _closeSheet
  w.document.getElementById('sheetCancelBtn').click();
  await sleep(40);
  assert.notEqual(w.document.activeElement, inp, '关闭抽屉时输入框已 blur 不再聚焦(软键盘随之收起)');
  await sleep(340);
  assert.equal(w.document.getElementById('bottomSheet').style.display, 'none', '抽屉按原 300ms 计时器正常隐藏');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '零内部错误');
});

test('历史筛选切换丝滑过渡: 复用胶囊节点更新高亮颜色(触发 CSS 颜色过渡), 抽屉高度变化平滑伸缩且不留内联锁高', async (t) => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (f) => setTimeout(f, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.scrollTo = () => {};
  w.alert = () => {};
  const anims = [];
  w.HTMLElement.prototype.animate = function (kf, opts) { anims.push({ el: this, kf, opts }); return { cancel() {}, finished: Promise.resolve() }; };
  w.eval(bundle);
  await sleep(180);
  w.localStorage.setItem('qimen_saved', JSON.stringify([
    { title: '时盘1', mode: 'shi', time: '2025-01-01 10:00', params: { panType: 1 }, html: '<div>1</div>' },
    { title: '时盘2', mode: 'shi', time: '2025-01-02 10:00', params: { panType: 1 }, html: '<div>2</div>' },
  ]));

  w.document.getElementById('barHistoryBtn').click();
  await sleep(360);
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  await sleep(20);
  anims.length = 0;

  const keBtn = w.document.querySelector('#sheetFilters [data-mode="ke"]');
  const allBtn = w.document.querySelector('#sheetFilters [data-mode=""]');
  const sheet = w.document.getElementById('bottomSheet');
  // 模拟时盘(全部)高度 420px, 切刻盘(0 条空状态)高度 230px -> 应触发 420->230 高度平滑过渡而非瞬间跳高
  let curH = 420;
  sheet.getBoundingClientRect = () => ({ top: 0, height: curH, width: 380, left: 0, right: 380, bottom: curH });
  anims.length = 0;
  keBtn.click();
  // 切换后模拟浏览器重排得到新高度 230 (同步 innerHTML 已完成, 此处手动校验逻辑)
  curH = 230;

  assert.equal(w.document.querySelector('#sheetFilters [data-mode="ke"]'), keBtn, '筛选胶囊节点复用未被销毁重建, CSS 颜色过渡可生效');
  assert.equal(w.document.querySelector('#sheetFilters [data-mode=""]').style.backgroundColor, 'var(--c-bg)', '「全部」胶囊高亮已撤去');
  assert.equal(keBtn.style.backgroundColor, 'var(--c-btn-bg)', '「刻盘」胶囊高亮已切到深玉青');
  assert.equal(w.document.getElementById('sheetCountLabel').textContent, '(0条/共2条)', '标题计数原地更新为刻盘 0 条');
  assert.ok(w.document.querySelector('.sheet-empty'), '刻盘主体切换为空状态提示');

  // 高度差>4px 时验证高度伸缩动画已触发(真实高度差场景: 重新触发一次已知高度差)
  curH = 420;
  anims.length = 0;
  // 再切回「全部」(此时模拟渲染后高度从 420 变为 380)
  const origGet = sheet.getBoundingClientRect;
  let phase = 0;
  sheet.getBoundingClientRect = () => { phase++; return { top: 0, height: phase === 1 ? 420 : 380, width: 380 }; };
  allBtn.click();
  sheet.getBoundingClientRect = origGet;
  const heightAnims = anims.filter(a => a.el === sheet && a.kf && a.kf[0] && a.kf[0].height);
  assert.equal(heightAnims.length, 1, '抽屉高度变化(420->380)触发了一次高度伸缩动画');
  assert.equal(heightAnims[0].kf[0].height, '420px');
  assert.equal(heightAnims[0].kf[1].height, '380px');
  assert.notEqual(heightAnims[0].opts.fill, 'forwards', '高度动画不带 fill:forwards 不锁死后续高度');
  assert.equal(sheet.style.height, '', '抽屉内联 style.height 未被写死');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误');
});

