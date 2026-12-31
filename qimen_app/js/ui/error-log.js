/**
 * 错误诊断日志工具 —— UI 层 ESM 模块(第二阶段, 2026-12-31)
 * 由 yinpan_app.js 内嵌的 _errLog/_logErr 与 window.error/unhandledrejection 监听迁移。
 * 行为与原实现一致: 静默记录到 localStorage(qimen_errlog, 最多保留最近 30 条),
 * 出现错误时在右下角显示 ⚠ 角标, 点击复制全部日志到剪贴板并清空(本地存储同步清空)。
 */

const STORAGE_KEY = 'qimen_errlog';
import { showToast } from './toast.js';
let _errLog = [];
try { _errLog = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) { _errLog = []; }

export function logErr(src, msg) {
  try {
    _errLog.push(new Date().toISOString().slice(0, 19).replace('T', ' ') + ' ' + src + ': ' + msg);
    if (_errLog.length > 30) _errLog = _errLog.slice(-30);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_errLog));
    let bad = document.getElementById('errBadge');
    if (!bad) {
      bad = document.createElement('span');
      bad.id = 'errBadge';
      bad.textContent = '⚠';
      bad.style.cssText = 'position:fixed;right:8px;bottom:8px;font-size:13px;cursor:pointer;color:var(--c-text-3);opacity:0.7;z-index:10000;background:var(--c-bg);border-radius:50%;width:24px;height:24px;line-height:24px;text-align:center';
      bad.title = '检测到异常, 点击复制日志';
      bad.addEventListener('click', function () {
        try {
          const txt = '【奇门排盘错误日志】\n' + _errLog.join('\n');
          if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt); }
          _errLog = []; localStorage.removeItem(STORAGE_KEY);
          this.remove(); showToast('错误日志已复制到剪贴板并清空\n请粘贴给开发者', 2600);
        } catch (e2) {}
      });
      document.body.appendChild(bad);
    }
  } catch (e) {}
}

let _handlersInstalled = false;
/** 幂等安装全局 error 与 unhandledrejection 监听(替代原 window.addEventListener 直挂) */
export function installErrorHandlers() {
  if (_handlersInstalled) return;
  _handlersInstalled = true;
  window.addEventListener('error', ev => { logErr('error', (ev.message || '') + ' @' + (ev.filename || '').split('/').pop() + ':' + ev.lineno); });
  window.addEventListener('unhandledrejection', ev => { logErr('rejection', String((ev.reason && ev.reason.message) || ev.reason)); });
}
