/**
 * 防回归测试: 全项目内联事件清零与 rebind 退役守护(2026-12-31)
 * 背景: Tauri CSP script-src 'self' 禁 unsafe-inline, 内联 onclick/onchange 在桌面端永远不执行。
 * 历史曾靠 qimen_boot.js 的 MutationObserver(rebind)兜底; 现已全项目清零、删除 rebind 并退役删除 qimen_boot.js。
 * 本测试确保以后任何改动都不得再引入内联事件属性或复活 rebind 解析器。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS_DIR = path.join(ROOT, 'qimen_app/js');

test('qimen_boot.js 已退役删除, HTML 源文件无内联 on* 属性且 bundle 不含 rebindEl', () => {
  assert.ok(!fs.existsSync(path.join(JS_DIR, 'qimen_boot.js')), 'qimen_boot.js 已完成历史使命删除');
  const bundleSrc = fs.readFileSync(path.join(JS_DIR, 'qimen_bundle.min.js'), 'utf8');
  assert.ok(!bundleSrc.includes('rebindEl'), 'bundle 中不得复活 rebind 解析器');
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/\son(?:click|change|keydown|input)\s*=/.test(html), 'yinpan.html 不得含内联 on* 事件属性');
});

test('各盘型与金口诀/选局面板实际渲染后的 DOM 内联事件属性全为 0', () => {
  const html = fs.readFileSync(path.join(ROOT, 'qimen_app/yinpan.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(JS_DIR, 'qimen_bundle.min.js'), 'utf8');
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { virtualConsole: vc, runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/qimen_app/yinpan.html' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.requestAnimationFrame = (fn) => setTimeout(fn, 16);
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.eval(bundle);

  for (const pt of [1, 2, 3, 4, 5, 6]) {
    w.__debug.setPanType(pt);
    w.__debug.doPan();
    // 展开各盘常用面板一并检查内联属性
    if (pt === 1 || pt === 6) { const b1 = w.document.getElementById('btn1'); if (b1) b1.click(); }
    if (pt === 4) { const b = w.document.getElementById('btnXiangJu'); if (b) b.click(); } // 真实点击按钮展开选局面板
    if (pt === 1) w.__debug.toggleJinKouJue(true);
    const inline = w.document.querySelectorAll('[onclick],[onchange],[onkeydown],[oninput]');
    assert.equal(inline.length, 0, `盘型 ${pt} 渲染后 DOM 存在 ${inline.length} 个内联事件属性(首个: ${inline[0] ? inline[0].outerHTML.slice(0, 120) : ''})`);
  }
  w.close();
});
