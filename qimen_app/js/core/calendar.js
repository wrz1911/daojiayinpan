/**
 * 历法库唯一直接入口（领域层适配 tyme4ts 浏览器构建）
 * tyme4j-browser.js 为官方 tyme4ts 经 esbuild 打包的 IIFE 浏览器版，执行后挂 globalThis.tyme。
 * 领域模块一律 `import { tyme } from './calendar.js'`，不再各自探测 window.tyme / window.tyme4j。
 */
import '../tyme4j-browser.js';

const tyme = globalThis.tyme;
if (!tyme || typeof tyme.SolarTime?.fromYmdHms !== 'function') {
  throw new Error('tyme4ts 历法库未正确初始化: globalThis.tyme.SolarTime 不可用');
}

export { tyme };
