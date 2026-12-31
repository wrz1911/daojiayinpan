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

/** 当前是否正在执行原生快照 View Transition(供 pan-anim 避免与快照过渡叠加双重入场动画) */
export function isNativeViewTransitionRunning() {
  return !!_activeVT;
}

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
  let timer = setTimeout(() => { if (_activeVT === vt) _activeVT = null; }, 600);
  if (vt && vt.finished && typeof vt.finished.finally === 'function') {
    vt.finished.finally(() => { if (timer !== null) { clearTimeout(timer); timer = null; } if (_activeVT === vt) _activeVT = null; }).catch(() => {});
  }
  // 超时自清理兜底: 即便 finished Promise 在内核异常下挂起, 600ms 后也复位状态标志, 不永久抑制后续入场动画
  if (timer && typeof timer.unref === 'function') timer.unref();
  return vt;
}

// 正在退场中的弹窗元素集合(幂等防重: 连按返回键或重复点击关闭只播一次退场并只移除一次)
const _exitingDialogs = new WeakSet();

/**
 * 纯函数: 计算「弹窗卡片从来源宫格生长展开/缩回来源宫格」所需的位移与等比缩放(文字不变形)。
 * @param {{left:number, top:number, width:number, height:number}} cardRect 居中卡片矩形
 * @param {{left:number, top:number, width:number, height:number, bottom?:number}} originRect 来源宫格矩形
 * @returns {{dx:number, dy:number, s:number}|null} 非法矩形或来源已滚出屏幕可视区时返回 null(走默认入场)
 */
export function computeSourceTransform(cardRect, originRect) {
  if (!cardRect || !originRect) return null;
  const nums = [cardRect.left, cardRect.top, cardRect.width, cardRect.height, originRect.left, originRect.top, originRect.width, originRect.height];
  if (nums.some(n => typeof n !== 'number' || !Number.isFinite(n)) || cardRect.width <= 0 || cardRect.height <= 0 || originRect.width <= 0 || originRect.height <= 0) {
    return null;
  }
  const viewH = (typeof document !== 'undefined' && document.documentElement && document.documentElement.clientHeight) || 8000;
  const oBottom = typeof originRect.bottom === 'number' ? originRect.bottom : (originRect.top + originRect.height);
  if (oBottom < 0 || originRect.top > viewH) return null; // 来源宫格已滚出屏幕, 退回普通中心缩放

  const dx = (originRect.left + originRect.width / 2) - (cardRect.left + cardRect.width / 2);
  const dy = (originRect.top + originRect.height / 2) - (cardRect.top + cardRect.height / 2);
  const rawScale = Math.min(originRect.width / cardRect.width, originRect.height / cardRect.height);
  const s = Math.min(0.98, Math.max(0.2, rawScale));
  return { dx: Math.round(dx * 10) / 10, dy: Math.round(dy * 10) / 10, s: Math.round(s * 1000) / 1000 };
}

/**
 * 宫详情类弹窗的「从来源宫格生长展开」入场(纯 WAAPI, 取消并接管默认 CSS ui-pop-fade 避免双动画):
 * 不支持时返回 false 保留原 CSS 入场动画自动生效, 零回退垫片。
 */
export function playDialogEnter(el, originRect, duration = 260) {
  if (!el || typeof el !== 'object' || typeof el.animate !== 'function' || prefersReducedMotion()) return false;
  const card = el.firstElementChild;
  if (!card || typeof card.animate !== 'function' || typeof card.getBoundingClientRect !== 'function') return false;
  const info = computeSourceTransform(card.getBoundingClientRect(), originRect);
  if (!info || (Math.abs(info.dx) < 8 && Math.abs(info.dy) < 8)) return false; // 来源本就在屏幕中心附近, 默认缩放已足够自然
  try {
    if (typeof card.getAnimations === 'function') {
      for (const a of card.getAnimations()) { if (a && a.animationName === 'ui-pop-fade') a.cancel(); }
    }
    card.animate(
      [
        { transform: `translate(${info.dx}px, ${info.dy}px) scale(${info.s})`, opacity: 0.2 },
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1 }
      ],
      { duration: Math.max(0, duration), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * 弹窗丝滑退场(纯 WAAPI 零依赖, 安全兜底优先):
 *  - 调用方应先同步完成关闭栈注销(popLayer), 再调用本函数处理 DOM 移除;
 *  - jsdom(无 element.animate)、不支持 WAAPI 的内核或 prefers-reduced-motion 下立即同步执行 removeFn 并返回 false;
 *  - 浏览器中播遮罩淡出 + 首子卡片轻微回缩(150ms), 退场期间设 pointer-events:none 防误触下层宫格;
 *  - finished Promise 与 setTimeout 双兜底(防内核 Promise 挂起导致隐形遮罩残留挡屏), removeFn 保证至多执行一次;
 *  - 传入第 4 参 originRect(来源宫格矩形)时, 卡片向来源宫格方向缩小收回, 形成空间闭环。
 */
export function playDialogExit(el, removeFn, duration = 150, originRect = null) {
  if (typeof removeFn !== 'function') return false;
  if (!el || typeof el !== 'object' || typeof el.animate !== 'function' || prefersReducedMotion() || el.isConnected === false) {
    removeFn();
    return false;
  }
  if (_exitingDialogs.has(el)) return true;
  _exitingDialogs.add(el);

  if (el.style) el.style.pointerEvents = 'none';
  let doneCalled = false;
  let timer = null;
  const finishOnce = () => {
    if (doneCalled) return;
    doneCalled = true;
    if (timer !== null) clearTimeout(timer);
    _exitingDialogs.delete(el);
    removeFn();
  };

  const dur = Math.max(0, Number(duration) || 150);
  try {
    const a1 = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' });
    const child = el.firstElementChild;
    if (child && typeof child.animate === 'function') {
      const info = originRect && typeof child.getBoundingClientRect === 'function'
        ? computeSourceTransform(child.getBoundingClientRect(), originRect) : null;
      child.animate(
        info
          ? [{ transform: 'translate(0px, 0px) scale(1)', opacity: 1 }, { transform: `translate(${info.dx}px, ${info.dy}px) scale(${info.s})`, opacity: 0 }]
          : [{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: 'translateY(6px) scale(0.97)', opacity: 0 }],
        { duration: dur, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
      );
    }
    if (a1 && a1.finished && typeof a1.finished.then === 'function') {
      a1.finished.then(finishOnce, finishOnce);
    }
  } catch {
    // WAAPI 调用异常不阻断关闭, 立即移除
    finishOnce();
    return false;
  }
  timer = setTimeout(finishOnce, dur + 60);
  return true;
}

/**
 * 轻量内容块淡入上浮(供弹窗内部 Tab 切换等局部内容切换使用, 不改 display/布局与内联 style):
 * jsdom 无 animate 或 prefers-reduced-motion 时直接返回 false 不做动作。
 */
export function playSoftFadeIn(el, dy = 6, duration = 190) {
  if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return false;
  try {
    el.animate(
      [{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: Math.max(0, duration), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * 纯 opacity 淡入(绝不包含 transform 位移, 绝不改变元素几何尺寸/位置, 不写内联 style):
 * 专供外圈神将/玄女字与宫内人神/地神等高密度星神字符开启时柔和浮现, 不干扰阴干对齐与宫格正方形测量。
 * fill 默认 none 播完不留合成层残留; jsdom 无 animate 或 prefers-reduced-motion 直接返回 false。
 */
export function playTextFadeIn(el, duration = 180) {
  if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return false;
  try {
    el.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: Math.max(0, duration), easing: 'ease-out' }
    );
    return true;
  } catch {
    return false;
  }
}
