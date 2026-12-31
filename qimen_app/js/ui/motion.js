/**
 * 现代视图过渡工具 —— 原生 View Transition API 封装(UI 新红利, 无 polyfill 无依赖)
 * 设计原则: 切盘/换时辰必须即时响应出盘, 过渡动画只是增益, 绝不能让动画阻塞排盘更新。
 *
 * 双端实测结论(2026-12-31):
 *  - Chromium 内核(Android WebView Chrome 124、桌面 Chrome/WebView2): startViewTransition 的 update 回调
 *    在下一帧立即执行, 快照交叉淡化丝滑稳定 —— 启用原生 View Transition。
 *  - WebKit 非 Chromium 内核(桌面 Linux Tauri WebKitGTK、macOS WKWebView): 实测 startViewTransition 的回调
 *    依赖合成器帧调度, 首帧 capture 可延迟 2~3 秒, 在软渲染/遮挡或连续触发时甚至长时间 pending 并阻塞后续
 *    脚本与渲染队列(见 AGENTS.md 结论级坑清单)。因此直接同步执行 updateFn(), 视觉反馈由不依赖快照 capture 的
 *    WAAPI 八宫错峰绽放与值符光晕(pan-anim.js)承担 —— 保证桌面双端 0 延迟秒切且画面仍有华丽入场动效。
 */

let _activeVT = null;

export function prefersReducedMotion() {
  return !!(typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * 判断是否为适合原生 View Transition 的 Chromium 内核 UA(纯函数便于单测):
 * WebKitGTK / WKWebView / Safari 的 UA 含 AppleWebKit 但不含 Chrome/Chromium -> false(走同步降级);
 * Android WebView / Chrome / Edge / WebView2 含 Chrome 或 Chromium -> true。
 */
export function isChromiumUA(ua) {
  if (typeof ua !== 'string' || !ua) return true;
  const isAppleWebKit = /AppleWebKit\//.test(ua);
  const isChromium = /(?:Chrome|Chromium)\//.test(ua);
  if (isAppleWebKit && !isChromium) return false;
  return true;
}

export function shouldUseNativeViewTransition(ua, reducedMotion, hasApi) {
  return !reducedMotion && !!hasApi && isChromiumUA(ua);
}

export function withViewTransition(updateFn) {
  if (typeof document === 'undefined') {
    updateFn();
    return null;
  }
  const ua = (typeof window !== 'undefined' && window.navigator && window.navigator.userAgent)
    ? window.navigator.userAgent
    : (typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '');
  const hasApi = typeof document.startViewTransition === 'function';
  if (!shouldUseNativeViewTransition(ua, prefersReducedMotion(), hasApi)) {
    updateFn();
    return null;
  }
  if (_activeVT && typeof _activeVT.skipTransition === 'function') {
    try { _activeVT.skipTransition(); } catch { /* 已完成则忽略 */ }
  }
  const vt = document.startViewTransition(() => { updateFn(); });
  _activeVT = vt;
  if (vt && vt.finished && typeof vt.finished.finally === 'function') {
    vt.finished.finally(() => { if (_activeVT === vt) _activeVT = null; }).catch(() => {});
  }
  return vt;
}
