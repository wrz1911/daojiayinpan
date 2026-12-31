#!/usr/bin/env node
/* 核心计算底座全量基准(重构零漂移安全网, 2026-12-31 建)
 *
 * 与 snapshot.js 的关系: snapshot.js 保留原 27 盘 6 字段轻量检查; 本工具覆盖六大盘型
 * (含原缺失的穿壬、心盘、自选局、引擎 13 副盘原始输出), 比对完整数据字段而非手挑字段,
 * 用 node:util.isDeepStrictEqual 做深严格相等(不受对象键顺序影响)。
 *
 * 用法:
 *   node scripts/core-baseline.js        # 比对当前产物与已固化基准(0=一致, 1=漂移)
 *   node scripts/core-baseline.js gen    # 固化基准到 docs/snapshots/core-baseline.json(仅在有意变更口径并经确认后使用)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('node:util');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const BASE_FILE = path.join(ROOT, 'docs/snapshots/core-baseline.json');

const TIME_POINTS = [
  { y: 2026, m: 9, d: 24, h: 4, min: 0 },
  { y: 2026, m: 9, d: 22, h: 23, min: 55 },
  { y: 2026, m: 9, d: 23, h: 0, min: 5 },
  { y: 2026, m: 1, d: 15, h: 12, min: 30 },
  { y: 2024, m: 2, d: 29, h: 12, min: 30 },
  { y: 2030, m: 6, d: 21, h: 13, min: 0 },
  { y: 1986, m: 12, d: 11, h: 14, min: 0 },
  { y: 2026, m: 12, d: 31, h: 23, min: 30 },
  { y: 2027, m: 1, d: 1, h: 0, min: 35 },
];
const SHANXIANG = [
  { year: 2026, deg: 0 }, { year: 2026, deg: 45 }, { year: 2026, deg: 90 },
  { year: 2026, deg: 179 }, { year: 2026, deg: 180 }, { year: 2026, deg: 270 },
  { year: 2026, deg: 359 }, { year: 2027, deg: 133 },
];
const MINGLI_CASES = [
  { y: 1988, m: 8, d: 8, h: 8, min: 0 },
  { y: 1992, m: 11, d: 23, h: 23, min: 30 }, // 夜子时
  { y: 2024, m: 2, d: 29, h: 12, min: 20 },  // 闰日
];
const CR_CASES = [
  { y: 2026, m: 3, d: 15, h: 9, min: 20 },
  { y: 2026, m: 9, d: 22, h: 23, min: 40 },
  { y: 2025, m: 1, d: 1, h: 0, min: 10 },
  { y: 1985, m: 6, d: 6, h: 6, min: 6 },
  { y: 2030, m: 11, d: 8, h: 16, min: 45 },
  { y: 2024, m: 2, d: 29, h: 13, min: 15 },
];

/** 纯 JSON 安全转换: 去掉函数/DOM/循环引用, key 排序保证确定性 */
function plain(v, seen = new WeakSet()) {
  if (v === null || typeof v !== 'object') {
    return typeof v === 'function' || typeof v === 'undefined' ? undefined : v;
  }
  if (typeof v.nodeType === 'number') return undefined; // 跳过 DOM 节点
  if (seen.has(v)) return undefined;
  seen.add(v);
  if (Array.isArray(v)) {
    const out = v.map((x) => plain(x, seen)).map((x) => (x === undefined ? null : x));
    seen.delete(v);
    return out;
  }
  const out = {};
  for (const k of Object.keys(v).sort()) {
    const pv = plain(v[k], seen);
    if (pv !== undefined) out[k] = pv;
  }
  seen.delete(v);
  return out;
}

async function boot() {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(ROOT, 'qimen_app/js/qimen_bundle.min.js'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  w.requestAnimationFrame = w.requestAnimationFrame || ((fn) => setTimeout(fn, 16));
  w.eval(bundle);
  const set = (id, v) => { const el = w.document.getElementById(id); if (el) el.value = String(v); };
  const setTime = (t) => {
    if (!t) return;
    set('selYear', t.y); set('selMonth', t.m); set('selDay', t.d); set('selHour', t.h); set('selMin', t.min);
  };
  const capture = () => {
    const pal = w.__debug.panState().palaces || {};
    const panHead = w.document.getElementById('panHead');
    const headText = panHead ? (panHead.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return plain({
      palaces: pal,
      kong: w.__debug.panState().kongGongs ?? null,
      ma: w.__debug.panState().maPosId ?? null,
      sizhu: w.__debug.panState().sizhuObj ?? null,
      infoText: headText,
      tipText: (w.document.getElementById('tip')?.textContent || '').trim(), // 捕获被 catch 吞进提示框的运行时错误(正常应为 '')
      ml: (w.__debug.getMingliData ? w.__debug.getMingliData() : null) ?? undefined,
    });
  };
  const goto = (type, t) => {
    const rb = w.document.querySelector(`input[name=panType][value="${type}"]`);
    if (rb) rb.checked = true;
    w.__debug.setPanType(type);
    setTime(t);
    w.__debug.doPan();
  };
  return { w, set, capture, goto };
}

async function collect() {
  const { w, set, capture, goto } = await boot();
  const cases = [];
  const push = (key, data) => cases.push({ key, data });

  // 1. 时盘与刻盘: 9 时间点 + 自选局(阴/阳代表局)
  const zxjValues = Array.from(w.document.getElementById('selZxj')?.options || []).map((o) => o.value).filter((v) => parseInt(v, 10) > 0);
  const zxjPick = [zxjValues[0], zxjValues[Math.floor(zxjValues.length / 2)], zxjValues[zxjValues.length - 1]].filter(Boolean);
  for (const type of [1, 2]) {
    for (const t of TIME_POINTS) {
      goto(type, t);
      push(`pan${type}|${t.y}-${t.m}-${t.d} ${t.h}:${t.min}`, capture());
    }
    for (const zv of zxjPick) {
      set('selZxj', zv);
      goto(type, TIME_POINTS[0]);
      push(`pan${type}|customJu=${zv}`, capture());
    }
    set('selZxj', '0'); // 还原自动局
  }

  // 2. 心盘: 默认心盘多组输入基准
  for (const t of TIME_POINTS.slice(0, 3)) {
    goto(3, t);
    push(`pan3|xinpan ${t.y}-${t.m}-${t.d} ${t.h}:${t.min}`, capture());
  }

  // 3. 山向: 页面主盘 + 引擎 13 副盘完整原始返回
  for (const s of SHANXIANG) {
    goto(4, null);
    set('selShanXiangYear', s.year); set('selShanXiangDeg', s.deg);
    goto(4, null);
    push(`pan4|${s.year} ${s.deg}deg`, capture());
  }
  for (const s of [SHANXIANG[0], SHANXIANG[1], SHANXIANG[4], SHANXIANG[7]]) {
    const raw = w.__debug.shanxiangChart(s.deg, s.year); // 签名 shanxiangChart(sxDeg, sxYear) 度数在前
    push(`engine.shanxiangChart|${s.year} ${s.deg}deg (13盘全量)`, plain(raw));
  }

  // 4. 穿壬(补齐原快照缺失盘型)
  for (const t of CR_CASES) {
    goto(5, t);
    push(`pan5|${t.y}-${t.m}-${t.d} ${t.h}:${t.min}`, capture());
  }

  // 4b. 引擎纯数据接口原始返回(直接验收底座纯函数契约, 不经 DOM):
  // qimenChart 验证 pals[].isMenPo 门克宫; chuanRenChart 验证默认自动贵人昼夜取法、手动覆盖与刻家刻支取贵。
  for (const t of [TIME_POINTS[0], TIME_POINTS[4], { y: 2026, m: 5, d: 23, h: 15, min: 0 }]) {
    push(`engine.qimenChart|${t.y}-${t.m}-${t.d} ${t.h}:${t.min}`, plain(w.__debug.qimenChart({ year: t.y, month: t.m, day: t.d, hour: t.h, minute: t.min, panType: 1 })));
  }
  const crEngineCases = [
    { label: '默认自动-昼巳时', opts: { year: 2026, month: 5, day: 23, hour: 10, minute: 0 } },
    { label: '默认自动-夜亥时', opts: { year: 2026, month: 5, day: 23, hour: 22, minute: 0 } },
    { label: '手动阳贵覆盖-夜亥时', opts: { year: 2026, month: 5, day: 23, hour: 22, minute: 0, guiRen: '阳贵' } },
    { label: '手动阴贵覆盖-昼巳时', opts: { year: 2026, month: 5, day: 23, hour: 10, minute: 0, guiRen: '阴贵' } },
    { label: '默认自动-刻家', opts: { year: 2026, month: 5, day: 23, hour: 17, minute: 25, shiKe: '刻家' } },
  ];
  for (const c of crEngineCases) {
    push(`engine.chuanRenChart|${c.label}`, plain(w.__debug.chuanRenChart(Object.assign({ yongShen: '', nianMing: '子', gender: '男', ziJu: '自动', shiKe: '时家' }, c.opts))));
  }

  // 4c. 金口诀纯数据接口与辅助神煞盘开关 DOM 结果(2026-12-31 迁移入 core/ 后补入保护)
  const jkInputs = [
    { year: 2026, month: 5, day: 23, hour: 15, minute: 0, jiang: 1 },
    { year: 2026, month: 10, day: 19, hour: 20, minute: 0, jiang: 1 },
    { year: 2024, month: 2, day: 29, hour: 10, minute: 30, jiang: 1 },
    { year: 2026, month: 5, day: 23, hour: 15, minute: 0, jiang: 0 },
    { year: 2026, month: 5, day: 23, hour: 15, minute: 0, jiang: 1, difen: 0 },
    { year: 2026, month: 10, day: 19, hour: 20, minute: 0, jiang: 1, difen: 5 },
  ];
  jkInputs.forEach((inp, i) => {
    push(`engine.jinkoujueChart|oracle样例${i + 1}`, plain(w.__debug.jinkoujueChart(inp)));
  });
  {
    const t = { y: 2026, m: 5, d: 23, h: 15, min: 0 };
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    goto(1, t);
    w.__debug.toggleJinKouJue(true);
    push('ui.jinkoujue|2026-5-23 15:00 开启金口诀', norm(w.document.getElementById('jinkoujueDIV')?.textContent));
    w.__debug.toggleJinKouJue(true); // 关闭还原
    w.__debug.toggleDiBaShen();
    push('ui.diBaShen|2026-5-23 15:00 开启地八神', plain(Array.from({ length: 9 }, (_, i) => w.document.getElementById('dshen' + (i + 1))?.textContent || '')));
    w.__debug.toggleDiBaShen();
    w.__debug.toggleRenBaShen();
    push('ui.renBaShen|2026-5-23 15:00 开启人八神', plain(Array.from({ length: 9 }, (_, i) => w.document.getElementById('rshen' + (i + 1))?.textContent || '')));
    w.__debug.toggleRenBaShen();
    w.document.getElementById('btnXuanNv').click();
    push('ui.xuanNv16|2026-5-23 15:00 开启玄女16诀', norm(w.document.getElementById('content')?.textContent));
    w.document.getElementById('btnXuanNv').click(); // 关闭还原
  }

  // 5. 命理(含夜子时/闰日)
  for (const m of MINGLI_CASES) {
    goto(6, m);
    push(`pan6|${m.y}-${m.m}-${m.d} ${m.h}:${m.min}`, capture());
  }

  // 统一规整为主 Node realm 的纯 JSON 对象, 避免 jsdom realm 的 Array.prototype 与主 realm 不同导致 isDeepStrictEqual 误判原型不等
  return JSON.parse(JSON.stringify(cases));
}

(async () => {
  const mode = process.argv[2] || 'check';
  const cases = await collect();
  if (mode === 'gen') {
    fs.mkdirSync(path.dirname(BASE_FILE), { recursive: true });
    fs.writeFileSync(BASE_FILE, JSON.stringify({ version: 1, count: cases.length, cases }, null, 1) + '\n');
    console.log(`已生成 ${cases.length} 个全字段核心基准 → ${path.relative(ROOT, BASE_FILE)} (${(fs.statSync(BASE_FILE).size / 1024).toFixed(0)} KB)`);
    return;
  }
  if (!fs.existsSync(BASE_FILE)) { console.error('基准不存在, 请先运行 node scripts/core-baseline.js gen'); process.exit(2); }
  const ref = JSON.parse(fs.readFileSync(BASE_FILE, 'utf8'));
  const refMap = new Map(ref.cases.map((c) => [c.key, c.data]));
  let bad = 0, missing = 0;
  for (const c of cases) {
    const r = refMap.get(c.key);
    if (r === undefined) { console.log(`  ✗ 新增未收录用例: ${c.key}`); missing++; continue; }
    if (!isDeepStrictEqual(r, c.data)) {
      bad++;
      console.log(`  ✗ 漂移: ${c.key}`);
    }
  }
  console.log(bad === 0 && missing === 0
    ? `✓ 核心底座全字段基准 ${cases.length} 项全部一致(零漂移)`
    : `✗ 基准比对失败: ${bad} 项漂移, ${missing} 项未收录(共 ${cases.length} 项)`);
  process.exit(bad === 0 && missing === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(3); });
