/**
 * 弹窗/抽屉统一关闭栈 —— 支撑 Android 返回键「先关最上层浮层, 无浮层再退后台」(UI 新红利)
 * 工作方式:
 *  - 浮层打开时 pushDismissLayer(closeFn, isOpenFn) 入栈, 返回 release() 供正常关闭时注销;
 *  - 每次入栈前自动清理已失效条目(isOpenFn 返回 false, 例如被自动推算隐藏但未走关闭回调), 防止栈内残留死项;
 *  - 原生 Android OnBackPressedCallback 通过 evaluateJavascript 调用桥入口 window.__uiHandleBack():
 *      返回 true  → 已关掉一个 Web 浮层, Java 消费本次返回不退出 App;
 *      返回 false → 栈内无可关闭浮层, Java 放行系统默认返回(退回桌面, 进程保留后台)。
 * 单通道接管返回键(桌面 Esc 仍走原 desktop-enhancements), 不与 CloseWatcher 双通道竞争。
 */

const _stack = [];

function pruneStack() {
  for (let i = _stack.length - 1; i >= 0; i--) {
    const it = _stack[i];
    if (it.isOpen && !it.isOpen()) _stack.splice(i, 1);
  }
}

export function pushDismissLayer(closeFn, isOpenFn) {
  pruneStack();
  const item = { close: closeFn, isOpen: typeof isOpenFn === 'function' ? isOpenFn : null };
  _stack.push(item);
  let released = false;
  return function release() {
    if (released) return;
    released = true;
    const idx = _stack.indexOf(item);
    if (idx !== -1) _stack.splice(idx, 1);
  };
}

export function closeTopDismissLayer() {
  pruneStack();
  if (!_stack.length) return false;
  const item = _stack.pop();
  item.close();
  return true;
}

export function installBackBridge() {
  if (typeof window === 'undefined') return;
  if (window.__uiHandleBack) return; // 幂等, 只挂一次
  window.__uiHandleBack = () => closeTopDismissLayer();
}
