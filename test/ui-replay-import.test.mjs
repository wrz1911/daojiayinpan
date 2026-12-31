/**
 * 回放状态同步与备份导入清洗回归测试
 * 守护:
 *  1. import-guard.js: DOM 级 XSS 清洗(拦截 on* 全家族/javascript:/script/iframe 等, 保留正常 DOM 与文字)
 *     + params 白名单重建(防原型污染/脏键/非法 gender) + 空 HTML 坏记录丢弃 + 心盘字段无损清洗;
 *  2. 非命理时盘回放: 屏幕保持存档 r.html 快照视觉, 但 panState / 外圈 _qrData 同步到回放盘,
 *     回放后点天门地户、十二长生、真实长按宫详情读到的都是回放 A 盘而非上一张 B 盘;
 *  3. _importJSON 端到端: 不可信备份中的 XSS 片段被剥除、坏记录被丢弃、导入后回放不执行注入脚本。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeAppDom() {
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
  w.confirm = () => true;
  w.eval(bundle);
  return dom;
}

function setTime(w, y, m, d, h, mi) {
  const set = (id, v) => { w.document.getElementById(id).value = String(v); };
  set('selYear', y); set('selMonth', m); set('selDay', d); set('selHour', h); set('selMin', mi);
}

const wpText = (w) => Array.from({ length: 12 }, (_, i) => w.document.getElementById('waipan' + (i + 1))?.textContent || '').join('');

async function readTianMen(w) {
  const b = w.document.getElementById('btn3');
  if (b.classList.contains('on')) { b.click(); await sleep(20); }
  b.click(); await sleep(25);
  const txt = wpText(w);
  b.click(); await sleep(20);
  return txt;
}

async function readChangSheng(w) {
  const b = w.document.getElementById('btn2');
  const getMarks = () => {
    const out = [];
    for (const g of [1, 2, 3, 4, 6, 7, 8, 9]) {
      out.push(w.document.getElementById('stateTian' + g)?.textContent || '');
      out.push(w.document.getElementById('stateDi' + g)?.textContent || '');
    }
    return out.join('|');
  };
  if (b.classList.contains('on')) { b.click(); await sleep(20); }
  const before = getMarks();
  b.click(); await sleep(30);
  const txt = getMarks();
  b.click(); await sleep(20);
  return txt === before ? '' : txt;
}

function closeAllDialogs(w) {
  w.document.querySelectorAll('[id$="_tabs"]').forEach((el) => {
    let p = el;
    while (p && p.parentElement && p.parentElement !== w.document.body) p = p.parentElement;
    if (p && p.parentElement) p.remove();
  });
}

async function longPressGong(w, g) {
  closeAllDialogs(w);
  const el = w.document.getElementById('gong' + g);
  if (!el) return '';
  el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true }));
  await sleep(620);
  w.document.dispatchEvent(new w.MouseEvent('mouseup', { bubbles: true }));
  await sleep(60);
  // 读取与当前宫 panState 数据强相关的标签栏(神/星/门/干支组合)与天干页正文
  const tabs = w.document.querySelectorAll('[id^="palace_tab_"][id$="_tabs"]');
  const ganDivs = w.document.querySelectorAll('div.ptab[id^="palace_tab_"][id$="_gan"]');
  const txt = (tabs.length ? tabs[tabs.length - 1].textContent : '') + '||' + (ganDivs.length ? ganDivs[ganDivs.length - 1].textContent : '');
  closeAllDialogs(w);
  return txt;
}

test('import-guard: DOM 清洗拦截全家族 XSS 属性与危险标签, 正常 HTML 结构文字保留', async (t) => {
  const { sanitizePanHtml, sanitizeImportedRecords } = await import('../qimen_app/js/ui/import-guard.js');
  const dom = new JSDOM('<!doctype html><body></body>');
  const prevDoc = globalThis.document;
  globalThis.document = dom.window.document;
  t.after(() => { if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc; dom.window.close(); });

  const evilHtml = '<table><tr><td id="gong4"><span>值符</span><img src=x onerror="alert(1)" onfocus="alert(9)">'
    + '<svg onbegin="alert(2)"><circle r="1"/></svg><details open ontoggle="alert(3)">详情</details>'
    + '<a href="  javascript:alert(4)" title="正常链接提示">点</a><script>alert(5)</script>'
    + '<iframe src="https://evil.example"></iframe><object data="x"></object><p>正常天干丙</p></td></tr></table>';
  const clean = sanitizePanHtml(evilHtml);
  assert.ok(!/<script|<iframe|<object|onerror|onfocus|onbegin|ontoggle|javascript:/i.test(clean), '所有危险标签与事件属性被剥除: ' + clean);
  assert.ok(clean.includes('id="gong4"') && clean.includes('值符') && clean.includes('详情') && clean.includes('正常天干丙'), '正常结构与文本原样保留');
  assert.ok(clean.includes('title="正常链接提示"'), '正常非事件属性保留');

  // 混合记录清洗
  const raw = [
    {
      title: '正常记录', mode: 'shi', html: '<table><tr><td id="gong1">休</td></tr></table>',
      params: { year: 2025, month: 5, day: 18, hour: 14, minute: 30, panType: 1, gender: '男', name: '张三', extraEvil: 'bad' },
      zhiFu: { shen: '值符', star: '天蓬', men: '休门', gong: 1, evil: '<script>' },
    },
    { title: '空白坏记录', mode: 'shi', html: '   ', params: { year: 2025 } },
    {
      title: '恶意参数', mode: 'evil_mode', html: '<div onclick="evil()">盘</div>',
      params: { year: 'abc', month: 99, panType: 99, gender: '<script>alert(1)</script>', name: 'a"b<c>'.repeat(20) },
    },
    '不是对象',
    null,
  ];
  const out = sanitizeImportedRecords(raw);
  assert.equal(out.length, 2, '空白坏记录与非对象被丢弃, 只保留 2 条有效记录');
  assert.equal(out[0].mode, 'shi');
  assert.deepEqual(out[0].params, { year: 2025, month: 5, day: 18, hour: 14, minute: 30, panType: 1, gender: '男', name: '张三' }, 'params 只含白名单键');
  assert.deepEqual(out[0].zhiFu, { shen: '值符', star: '天蓬', men: '休门', gong: 1 }, 'zhiFu 按原兼容结构保留并剔除脏键');

  assert.equal(out[1].mode, 'shi', '非法 mode 回退 shi');
  assert.equal(out[1].params.panType, 1);
  assert.equal('gender' in out[1].params, false, '非法 gender 被剔除');
  assert.equal('year' in out[1].params, false, '非整数 year 被剔除');
  assert.ok(!/[<>"'`]/.test(out[1].params.name) && out[1].params.name.length <= 30, 'name 去引号尖括号并截断');
  assert.ok(!/onclick/.test(out[1].html));
  assert.equal({}.polluted, undefined, '无原型污染');
});

test('import-guard: 心盘 _xp* 字段白名单清洗(干支空格保留、标签剥除、anGan 保留)', async (t) => {
  const { sanitizeImportedRecords } = await import('../qimen_app/js/ui/import-guard.js');
  const dom = new JSDOM('<!doctype html><body></body>');
  const prevDoc = globalThis.document;
  globalThis.document = dom.window.document;
  t.after(() => { if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc; dom.window.close(); });

  const out = sanitizeImportedRecords([{
    title: '心盘', mode: 'xin', html: '<div id="gong4">盘</div>',
    params: { year: 2025, month: 1, day: 1, hour: 12, minute: 0, panType: 3 },
    _xpData: { 4: { shen: '符<img src=x onerror=1>', tian: '丙', tian2: '丁', di: '辛', xing: '蓬', men: '休' } },
    _xpBgSizhu: '乙巳 辛巳 丙戌 <b>甲午</b>',
    _xpBgPalaces: { 4: { anGan: '戊', extra: '<script>' } },
    _xpCalcJu: '阴遁3局',
    _xpBgKongWang: '午未',
    _xpBgMaXing: '申',
    _xpBgIsYin: false,
  }]);
  assert.equal(out.length, 1);
  const r = out[0];
  assert.equal(r._xpData['4'].shen, '符', 'shen 内嵌标签字符串被清洗为合法汉字');
  assert.equal(r._xpData['4'].tian, '丙');
  assert.equal(r._xpBgSizhu, '乙巳 辛巳 丙戌 甲午', '干支空格与文字保留, 完整 HTML 标签被剥除');
  assert.deepEqual(r._xpBgPalaces, { 4: { anGan: '戊' } });
  assert.equal(r._xpCalcJu, '阴遁3局', '含数字局数完整保留');
});

test('时盘回放后屏幕忠于 r.html 快照, 且天门地户/十二长生/长按宫详情全部读回放盘而非上一张盘', async (t) => {
  const dom = makeAppDom();
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  await sleep(180);
  w.localStorage.removeItem('qimen_saved');
  w.__debug.setPanType(1);

  // 排 A 盘
  setTime(w, 2025, 5, 18, 14, 30);
  w.__debug.doPan();
  await sleep(120);
  const tmdhA = await readTianMen(w);
  const csA = await readChangSheng(w);
  const htmlA = w.document.getElementById('panWrap').innerHTML;
  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '回放盘A';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(80);

  // 排 B 盘(与 A 四柱与盘面不同)
  setTime(w, 2024, 11, 2, 21, 15);
  w.__debug.doPan();
  await sleep(120);
  const tmdhB = await readTianMen(w);
  const csB = await readChangSheng(w);
  assert.notEqual(tmdhA, tmdhB, '测试前提: A 与 B 天门地户外圈不同');
  assert.notEqual(csA, csB, '测试前提: A 与 B 十二长生标记不同');

  // 找出一个 A/B 长按宫详情文本不同的宫位用于黑盒验证 getPalace
  // 当前是 B 盘, 先一次性记录 B 各宫基准, 再排 A 对比找到不同宫位
  const bMap = {};
  for (const g of [1, 2, 3, 4, 6, 7, 8, 9]) bMap[g] = await longPressGong(w, g);
  setTime(w, 2025, 5, 18, 14, 30);
  w.__debug.doPan();
  await sleep(80);
  let testG = 0, dlgA = '', dlgB = '';
  for (const g of [1, 2, 3, 4, 6, 7, 8, 9]) {
    const aTxt = await longPressGong(w, g);
    if (aTxt && aTxt !== bMap[g]) { testG = g; dlgA = aTxt; dlgB = bMap[g]; break; }
  }
  assert.ok(testG > 0 && dlgA !== dlgB, '找到 A/B 宫解释不同的测试宫位 g=' + testG);

  // 重新排回 B 盘作为「上一张盘」干扰项
  setTime(w, 2024, 11, 2, 21, 15);
  w.__debug.doPan();
  await sleep(100);

  // 从历史回放 A
  await sleep(360);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  const itemA = w.document.querySelector('#sheetList [data-idx="0"]') || w.document.querySelector('[data-idx="0"]');
  assert.ok(itemA, '历史抽屉中存在回放条目');
  itemA.click();
  await sleep(120);

  // 1. 屏幕显示仍为 A 的存档快照(时间行与 A 保存时一致)
  const dtText = w.document.getElementById('dateTime')?.textContent || '';
  assert.ok(dtText.startsWith('2025-05-18 14:30'), '回放后屏幕显示 A 的时间快照: ' + dtText);
  assert.ok(htmlA.includes('id="dateTime"'), 'A 存档快照本身有效');

  // 2. 天门地户(读 _qrData/panState)必须是 A 的而不是 B 的
  assert.equal(await readTianMen(w), tmdhA, '回放后点天门地户显示 A 盘外圈(不再残留 B 盘缓存)');

  // 3. 十二长生(读 panState.palaces 干支)必须是 A 的
  assert.equal(await readChangSheng(w), csA, '回放后十二长生写入宫内的是 A 盘标记');

  // 4. 真实长按宫格打开宫解释(读 panState.palaces['gong'+g])必须是 A 的内容
  const replayDlg = await longPressGong(w, testG);
  assert.ok(replayDlg.length > 0, '长按宫格成功弹出宫详情');
  assert.equal(replayDlg, dlgA, '回放 A 后长按宫解释与 A 盘一致, 而非上一张 B 盘的宫解释');
  assert.notEqual(replayDlg, dlgB);


  // 5. 长按后合成 click 拦截作用域守护: 同宫格 click 被拦, 其他按钮 click 绝不误吞
  let otherClicked = 0, gongClickBubbled = 0;
  const probeBtn = w.document.createElement('button');
  probeBtn.id = 'lpScopeProbe';
  probeBtn.addEventListener('click', () => { otherClicked++; });
  w.document.body.appendChild(probeBtn);
  const mainGong = w.document.getElementById('gong' + testG);
  const onDocGongClick = (e) => { if (e.target && e.target.closest && e.target.closest('#gong' + testG)) gongClickBubbled++; };
  w.document.addEventListener('click', onDocGongClick);
  mainGong.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true }));
  await sleep(620);
  // 模拟浏览器未补发合成 click(被手势吃掉)的场景: 松手前已过 550ms, suppressClick 刚置 true
  w.document.dispatchEvent(new w.MouseEvent('mouseup', { bubbles: true }));
  // 同宫格 click 应被捕获阶段拦截, 不冒泡到 document 触发短按
  mainGong.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  assert.equal(gongClickBubbled, 0, '落在同一宫格上的长按后合成 click 被精确拦截');
  // 紧随其后的其他按钮点击(甚至还未等 1.5s 复位)必须立即生效不被吞
  probeBtn.click();
  assert.equal(otherClicked, 1, '长按宫格后点击其他按钮立即响应, 不被全局误吞');
  probeBtn.remove();
  w.document.removeEventListener('click', onDocGongClick);
  closeAllDialogs(w);

  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零错误日志');
});

test('_importJSON 端到端: 恶意备份经 DOM 清洗与白名单过滤入库, 坏记录不塞库, 回放不触发注入', async (t) => {
  const dom = makeAppDom();
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  await sleep(180);
  w.localStorage.removeItem('qimen_saved');

  // 先本地正常排一张时盘拿真实 panWrap.innerHTML 作为「合法备份」素材
  setTime(w, 2025, 5, 18, 14, 30);
  w.__debug.doPan();
  await sleep(100);
  const goodHtml = w.document.getElementById('panWrap').innerHTML;

  // 在合法 HTML 副本里夹带多种绕过原黑名单正则的 XSS 载荷
  const taintedHtml = goodHtml
    .replace('<TABLE', '<svg onbegin="window.__pwned=1"><circle r="2"/></svg><TABLE')
    + '<img src=x onerror="window.__pwned=2"><details open ontoggle="window.__pwned=3">x</details>'
    + '<a href="java&#x09;script:window.__pwned=4">link</a><script>window.__pwned=5</script>';

  const payload = [
    { title: '带毒正常盘', mode: 'shi', time: '2025-05-18 14:30:00', params: { year: 2025, month: 5, day: 18, hour: 14, minute: 30, panType: 1 }, html: taintedHtml },
    { title: '白屏坏记录', mode: 'shi', params: { year: 2025 }, html: '' },
  ];

  // 打开历史抽屉以绑定 #sheetImport
  w.document.getElementById('barHistoryBtn').click();
  await sleep(80);
  const imBtn = w.document.getElementById('sheetImport');
  assert.ok(imBtn, '历史抽屉包含导入按钮');

  let fileInput = null;
  const origClick = w.HTMLInputElement.prototype.click;
  w.HTMLInputElement.prototype.click = function () {
    if (this.type === 'file') { fileInput = this; return; }
    return origClick.call(this);
  };
  t.after(() => { w.HTMLInputElement.prototype.click = origClick; });
  imBtn.click();
  assert.ok(fileInput, '_importJSON 创建了文件选择框');

  const f = new w.File([JSON.stringify(payload)], 'backup.json', { type: 'application/json' });
  Object.defineProperty(fileInput, 'files', { value: [f], configurable: true });
  fileInput.onchange();
  await sleep(150);

  const saved = JSON.parse(w.localStorage.getItem('qimen_saved') || '[]');
  assert.equal(saved.length, 1, '2 条输入中只有 1 条有效记录入库, 白屏坏记录被丢弃');
  assert.equal(saved[0].title, '带毒正常盘');
  assert.ok(!/<script|onerror|onbegin|ontoggle/i.test(saved[0].html), '入库 HTML 已无脚本与事件属性');

  // 回放刚导入的记录: 正常排盘显示且不触发任何 XSS
  w.eval('window.__pwned = undefined;');
  await sleep(360);
  if (w.document.getElementById('bottomSheet')?.style.display !== 'block') {
    w.document.getElementById('barHistoryBtn').click();
    await sleep(60);
  }
  const row = w.document.querySelector('[data-idx="0"]');
  assert.ok(row, '导入后历史列表显示刚导入的记录');
  row.click();
  await sleep(120);
  assert.equal(w.eval('window.__pwned'), undefined, '回放导入记录后未执行任何注入脚本');
  assert.ok((w.document.getElementById('panWrap').textContent || '').length > 20, '回放盘面内容完整非白屏');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '端到端导入回放全程零内部错误');
});

test('回放时金口诀面板开着则按回放盘原地重绘(不残留上一张旧盘时间), 非时盘回放自动关闭干净', async (t) => {
  const dom = makeAppDom();
  const w = dom.window;
  t.after(() => { try { w.localStorage.removeItem('qimen_errlog'); w.localStorage.removeItem('qimen_saved'); } catch {} try { w.close(); } catch {} });
  await sleep(180);
  w.localStorage.removeItem('qimen_saved');
  w.__debug.setPanType(1);

  // 1. 时盘 A(2025-05-18 14:30)开启金口诀并保存
  setTime(w, 2025, 5, 18, 14, 30);
  w.__debug.doPan();
  await sleep(80);
  w.__debug.toggleJinKouJue(true);
  await sleep(50);
  const jkBeforeA = w.document.getElementById('jinkoujueDIV');
  assert.ok(jkBeforeA && jkBeforeA.style.display === 'block');
  assert.ok(jkBeforeA.textContent.includes('2025') && jkBeforeA.textContent.includes('5月18日'), 'A 盘金口诀显示 A 的日期');

  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '金口诀回放A';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(80);

  // 2. 换成时盘 B(2024-11-02 21:15): 金口诀面板仍为开启状态且显示 B 的时间
  setTime(w, 2024, 11, 2, 21, 15);
  w.__debug.doPan();
  await sleep(80);
  w.__debug.toggleJinKouJue(true);
  await sleep(50);
  assert.ok(w.document.getElementById('jinkoujueDIV').textContent.includes('11月02日'), '切换 B 后金口诀面板显示 B 的 11月02日');

  // 3. 回放 A: 金口诀面板应保持开着但内容已刷新为 A 的时间(不再残留 B 的 11月02日), 且无自动滚屏干扰
  await sleep(360);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn').click();
  await sleep(150);
  const jkAfter = w.document.getElementById('jinkoujueDIV');
  assert.ok(jkAfter && jkAfter.style.display === 'block', '回放时盘 A 后金口诀面板保持开启(用户正在看金口诀无需重开)');
  assert.ok(jkAfter.textContent.includes('5月18日'), '金口诀面板已按回放盘 A 重绘显示 5月18日: ' + jkAfter.textContent.slice(0, 80));
  assert.ok(!jkAfter.textContent.includes('11月02日'), '金口诀面板不再残留旧盘 B 的 11月02日时间');
  assert.equal(w.document.querySelectorAll('#jinkoujueDIV #jkNumInp').length, 1, '先起法输入框全局唯一');

  // 4. 再切到不支持金口诀的盘型场景回放(例如山向或刻盘按主规则 pt!==1 关闭):
  // 直接保存一张刻盘存档后回放, 断言金口诀被干净关闭且按钮不高亮
  w.document.querySelector('input[name="panType"][value="2"]').click();
  await sleep(80);
  setTime(w, 2024, 12, 25, 10, 30);
  w.__debug.doPan();
  await sleep(60);
  w.document.getElementById('barSaveBtn').click();
  await sleep(30);
  w.document.getElementById('sheetSaveName').value = '刻盘B';
  w.document.getElementById('sheetSaveBtn').click();
  await sleep(80);
  // 此时在刻盘(2)下手动开启金口诀(非标准但模拟残留 DOM 开着的情况)或直接打开后再回放
  // 先切回时盘打开金口诀, 再回放刚才保存的刻盘(回放会把 panType 切为 2, 触发非时盘关闭分支)
  w.document.querySelector('input[name="panType"][value="1"]').click();
  await sleep(80);
  w.__debug.toggleJinKouJue(true);
  await sleep(50);
  assert.equal(w.document.getElementById('jinkoujueDIV')?.style.display, 'block', '回切时盘并打开金口诀');
  await sleep(360);
  w.document.getElementById('barHistoryBtn').click();
  await sleep(60);
  // 列表 unshift 最新在前: idx 0 是刚存的刻盘B
  w.document.querySelector('#sheetFilters [data-mode=""]').click();
  await sleep(20);
  w.document.querySelector('#sheetHistoryList .sheetLoadBtn[data-idx="0"]').click();
  await sleep(150);
  assert.equal(w.document.querySelector('input[name="panType"]:checked')?.value, '2', '回放刻盘 B 已切到刻盘');
  assert.equal(w.document.getElementById('jinkoujueDIV')?.style.display ?? 'none', 'none', '回放到非时盘(刻盘)时金口诀面板被干净关闭不残留旧盘');
  assert.equal(w.localStorage.getItem('qimen_errlog'), null, '全程零内部错误日志');
});

