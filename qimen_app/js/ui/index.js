/**
 * UI 启动初始化与应用调试入口(替代原 qimen_boot.js 与 legacy-globals.js 的剩余职责)
 * - 安装术语词条点击委托(initTermTips)与全局错误日志捕获(installErrorHandlers);
 * - 安卓/Capacitor 环境给 body 添加 is-mobile 标记(原 qimen_boot.js 职责, 该文件已删除);
 * - 唯一调试全局 window.__debug: 按铁律一集中暴露核心排盘入口, 供回归基准脚本与开发者控制台调用。
 */
import { initTermTips } from './term-tip.js';
import { installErrorHandlers } from './error-log.js';
import { installBackBridge } from './dismiss-stack.js';
import { panState } from './pan-state.js';
import { qimenChart } from '../core/qimen-engine.js';
import { shanxiangChart } from '../core/shanxiang-engine.js';
import { chuanRenChart } from '../core/chuanren-engine.js';
import { jinkoujueChart } from '../core/jinkou-engine.js';

if (navigator.userAgent.indexOf('Android') > -1 || window.Capacitor) {
  document.body.classList.add('is-mobile');
}

initTermTips();
installErrorHandlers();
installBackBridge();

window.__debug = Object.assign(window.__debug || {}, { qimenChart, shanxiangChart, chuanRenChart, jinkoujueChart, panState });
