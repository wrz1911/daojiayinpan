/**
 * parity 对拍工具「本项目(ours)」引擎加载器 —— 直接动态 import 当前线上 core/ ESM 模块
 * 替代原先在 vm 沙箱中执行旧 qimen_constants.js / qimen_engine_min.js / qimen_chuanren.js / qimen_mingli.js
 * 的加载方式: 保证对拍对象永远等于当前发布引擎, 且不依赖磁盘上的旧双胞胎文件。
 */
'use strict';

const { pathToFileURL } = require('node:url');
const path = require('node:path');

const CORE_DIR = path.resolve(__dirname, '../../qimen_app/js/core');
let _readyPromise = null;
let _core = null;

async function initOursCore() {
  // tyme4j-browser.js 为官方浏览器 IIFE 历法包(顶层写 window.tyme), 提供 globalThis 别名(与 core-engine 测试一致)
  globalThis.window ??= globalThis;
  if (_core) return _core;
  if (!_readyPromise) {
    _readyPromise = (async () => {
      const imp = (f) => import(pathToFileURL(path.join(CORE_DIR, f)).href);
      const [constants, qm, sx, cr, ml] = await Promise.all([
        imp('constants.js'), imp('qimen-engine.js'), imp('shanxiang-engine.js'),
        imp('chuanren-engine.js'), imp('mingli-engine.js'),
      ]);
      _core = {
        QM: constants.QM,
        qimenChart: qm.qimenChart,
        shanxiangChart: sx.shanxiangChart,
        chuanRenChart: cr.chuanRenChart,
        mingliChart: ml.mingliChart,
      };
      return _core;
    })();
  }
  return _readyPromise;
}

function getOursCore() {
  if (!_core) throw new Error('本项目引擎尚未初始化: 请先 await initOursCore()');
  return _core;
}

module.exports = { initOursCore, getOursCore };
