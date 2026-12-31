# 第二阶段：UI 前端层现代化重构台账

> **【历史归档导读 · 2026-12-31】** 第二阶段 UI 前端层重构早已完结，项目现已进入持续体验打磨与整体 Code Review 治理阶段。本文档为第 1～30 轮分轮重构过程台账，文中「主入口约 992 行」「33 个 UI 模块」「71 项测试」「warnings 零新增」「返回键行为待拍板」等均为当时中间快照，**仅作过程追溯，请勿按其中旧口径执行**。现行口径以根目录 `README.md`、`AGENTS.md` 与 `docs/memory/` 为准。

> **✅ 重构完结总览（最终落地快照，2026-12-31 后续轮次汇总）**
>
> 本文下方按轮次记录了重构过程；其中部分「过渡约定」与「待拍板项」在后续轮次已经完成或推翻。为避免误读，**最终真实状态以此总览与根目录 `AGENTS.md` 为准**（下方历史轮次原文保留作过程追溯）：
>
> - **主入口瘦身**：`yinpan_app.js` 从重构前的 **17,085 行**降至 **约 992 行**（单模块硬上限 1000 行全程守住），只做模块装配与 `deps` 注入。
> - **模块分层**：拆出 **`core/` 13 个纯计算 ESM 模块**（无 DOM、显式传 `nowYear`）与 **`ui/` 33 个 UI ESM 模块**（弹窗、抽屉、动效、存储、返回栈、轻提示、触感、盘面状态 `pan-state.js` 等）。原根目录 `qimen_constants.js`、`qimen_engine_min.js` 等纯计算已迁入 `core/`（旧文件仅为对拍/parity 沙箱保留参考，不进入运行时打包图）。
> - **彻底删除的文件与全局桥（非仅精简）**：`qimen_boot.js` 与 `rebind`/`MutationObserver` 解析器**已删除文件**（有测试断言其不存在）；过渡桥 `legacy-globals.js`、`window.QM`、`window.__uiModules`、全局 `window.onGongShortPress` **均已删除（代码引用为 0）**。统一调试全局 `window.__debug` 集中在 `ui/index.js` 安装（含 `qimenChart/shanxiangChart/chuanRenChart/jinkoujueChart/panState`）。
> - **内联事件**：全项目 HTML 与动态模板 **零内联 `on*=`**，统一 `addEventListener` 与容器/文档事件委托；`qimen_boot.js` 精简到 19 行再删除都是过程节点。
> - **Android 返回键（下方第 30 轮「待拍板项」已实现）**：新增 `ui/dismiss-stack.js` 关闭栈与 `installBackBridge()`（`window.__uiHandleBack`），配合 Android 原生 `OnBackPressedCallback` 实现「**有弹窗/抽屉先关最上层浮层，全部关完再退后台**」；桌面 `Esc` 走同一关闭栈。
> - **现行质量红线（以 `npm test` 为准）**：`scripts/bundle.mjs` 打 bundle（版本 banner 读 `src-tauri/tauri.conf.json`）→ `scripts/snapshot.js`（**27 盘快照零漂移**）→ `scripts/core-baseline.js`（**66 项全字段基准零漂移**）→ `node --test test/*.test.mjs`（当前 **71 项测试全绿**，含 `ui-no-inline-events`、`ui-no-global-bridges`、存档兼容与竞态测试）→ eslint（**0 errors**，warnings 零新增）。
> - **平台方向**：以**手机 Android 端**为第一核心场景；桌面正式产物改由 GitHub CI 出普通 `.zip`（本仓库本地配置已同步，未 push）。

> 目标：视觉外观与交互位置保持原样的前提下，把巨型 IIFE 拆成 `ui/` ESM 模块、消除内联 `onclick` 与 `rebind` 解析器、清退跨模块 `window` 互传。
> 原则：每拆一块就跑 `npm test`（66 项全字段基准含 `tipText` 错误监控 + 27 盘快照 + `node --test` + 严格 eslint）与 jsdom 交互回归；存量 `rebind` 在剩余内联 `onclick` 清零前保留兜底。

## 1. 目录与过渡约定

- `qimen_app/js/ui/`：UI 层 ESM 模块目录（含 `package.json {"type":"module"}`，可被 `node --test` 脱离主应用直接 import 测试）。
  - `ui/index.js`：UI 模块汇总，挂到唯一过渡命名空间 `window.__uiModules` 供尚未 ESM 化的 `yinpan_app.js` 调用（禁止再新增零散 `window.函数名` 导出）。`ui/` 模块之间直接 `import`。
  - 纯组件采用 `createXxx(deps)` 依赖注入（数据、回调显式传入）；纯组件内**零 `window` 引用**、**零内联 `on*=` 事件字符串**，事件用原生 `addEventListener` 或容器事件委托。
- eslint 对 `qimen_app/js/ui/*.js` 配独立规则：允许浏览器 DOM 全局，不注入任何 `QM` 等业务自定义全局，`no-undef` 强制显式 import/注入。
- `yinpan_app.js` 原位置留薄注入调用点，方便主文件剩余部分调用新组件。

## 2. 内联事件与 `rebind` 退役进度（已于 2026-12-31 全部清零！）

- **状态：`rebind` 已彻底退役删除**。`qimen_boot.js` 从 221 行精简至 19 行（仅保留 Android `is-mobile` class 标记与 `window.tyme4j = window.tyme` 别名），删除全部 `MutationObserver`、`parseInline`、`runInline` 解析执行器。
- **清零范围**：
  - `yinpan.html` 静态 `onchange`/`onkeydown` 9 处 → 全部改由主文件初始化段程序化 `.onchange`/`.onkeydown` 绑定（`shanXiangDegKey` 直接赋 `sxDeg.onkeydown` 保留原生 `this` 指向）；
  - `qimen_chuanren.js` 6 处 `onchange="doChuanRen()"` → 由 `doChuanRen` 中已有的循环绑定接管；
  - `qimen_mingli.js` 7 处 `onclick` + 2 处 `onchange` → 大运格改 `data-yun-idx` 接入文件内已有的 document 点击委托；输入框/性别改由 `doMingli` 内 `.onchange` 绑定；三个 `.ml-btns` 按钮由 `_bindActionButtons` 按归属绑定（`_mingli*Btn` 与原内联逻辑一致）；
  - `yinpan_app.js` 按钮模板（时/刻/心/山向的 `btn1..7`、`btnDiShen` 等）`onclick` → 全部移除，并在 `_bindActionButtons` 的 `btns` 表补齐此前漏掉的 4 个按钮（`btnDiShen/btnRenShen/btnXuanNv/btnJinKou`）；
  - **4 处延迟绑定空窗修复**：原山向/时/刻/命理/穿壬只有 `setTimeout(_bindActionButtons, 10/50)`，删除 `rebind`（原靠 MutationObserver 微任务即时接管）后会暴露前 10~50ms 点击空窗，已全部改为**同步 `_bindActionButtons()` 首绑 + 定时器幂等复查**；
  - 金口诀面板内所有 `onclick`/`onchange`/`oninput`（地分格、下拉框、radio/checkbox、报数输入框）→ 改 `data-jk`/`data-jkadv`/`data-jk-set` 属性，统一挂一次在常驻容器 `#jinkoujueDIV` 上的事件委托（子区 `innerHTML` 重绘不影响委托）；
  - `_showHelpDlg` 说明弹窗 5 处 `onclick` → 原生闭包内事件监听（目录 `data-help-bi`、关闭 `data-help-close`、遮罩），删除 `window._helpGo`；
  - `toggleXiangJu` 面板 5 处内联属性 → 移除，「更改」按钮用 `[data-xj-refresh]` 匹配已有的程序化绑定。
- **验证铁证**：
  1. jsdom 下六大盘型全部按钮/下拉框/输入框真实点击测试 34 项断言全过（含同步立即点击、金口诀全套内部控件、命理大运委托切换），页面 `[onclick],[onchange],[onkeydown],[oninput]` 数量为 **0**；
  2. **原生 WebKitGTK（`/usr/lib/webkit2gtk-4.1/MiniBrowser`）+ `tauri.conf.json` 一字不差的严格 CSP HTTP 响应头（`script-src 'self'`，禁 `unsafe-inline`）端到端实测**：通过 HTTP 响应头施加真实浏览器强制 CSP，页面在 WebKitGTK 中运行并回传自检 JSON——初始自动排盘、宫格三宫标记、移星换斗、金口诀展开与课内点宫、宫位弹窗打开与 `×` 关闭、时辰下拉框重排 **9 项全部通过，且 stderr 无任何 CSP Refused 违规日志**！
  3. 新增防回归测试 `test/ui-no-inline-events.test.mjs`：断言 `qimen_boot.js` 不含 `MutationObserver`/`rebindEl`、`yinpan.html` 与六盘渲染后 DOM 零内联事件属性。

## 3. 已完成组件与模块

### 第 5 轮：宫位解释弹窗 `ui/palace-dialog.js`（约 270 行）
- 由 `yinpan_app.js` 的 `showPalace` 抽取为 `createPalaceDialog(deps)` 纯组件，内部零 `window`、零 `onclick`。
- tab 切换改为 tabs 容器事件委托；遮罩点击关闭（`e.target === overlay`）、`×` 关闭按钮原生事件监听全部收在组件内；自增序号 `_dialogSeq` 替代 `Date.now()` 生成 tabId。
- 根治旧版 `×` 按钮内联 `while` 语句被 `rebind` 拒绝解析（报「桌面版可能无响应」警告）导致桌面端可能点 `×` 关不掉弹窗的隐患；`window.switchPalaceTab` 已删除。
- 验证：20 组视觉 DOM HTML（去 `onclick` 后）逐字节一致、100 次真实 tab 点击切换状态一致；新增独立单测 `test/ui-palace-dialog.test.mjs`（含源码零 `window`/零 `on*=` 断言）。

### 第 6 轮：宫格短按事件委托 `ui/grid-events.js`（约 50 行）
- 替代原先三套叠加机制：`buildPaipanGrid` 内联 `onclick` + `rebind` 转换 + `_bindActionButtons` 给所有 `[id^="gong"]` 补挂 `el.onclick` 的循环。
- `buildPaipanGrid` 不再输出 `onclick`（宫格 `<td>` 干净）；`_bindActionButtons` 中的宫格循环绑定已删除；启动时在 IIFE 尾部通过 `initGridEvents({ onShortPress })` 挂一次 document 冒泡委托。
- 委托排除副盘容器 `#yixinghuandouDIV`（移星换斗预览盘）与 `#xiangjuDIV`（向角度选局盘），**修复了 `_bindActionButtons` 绕过 `noClick` 给副盘绑短按、心盘模式下点副盘会误写主盘 `_xpData` 的旧隐患**。
- 与长按抑制兼容：原 `_bindGridLongPress` 在 document 捕获阶段拦截长按后的 click，本模块在冒泡阶段监听，天然收不到被拦截的 click（已实测长按弹解释框且不误触短按三宫标记）。
- 验证：11 项 jsdom 宫格交互断言全过（主盘点击三宫标记/取消、长按出弹窗、副盘不误触、零 `rebind` 警告）；新增独立单测 `test/ui-grid-events.test.mjs`。

### 第 8 轮：术语释义弹窗 ESM 化与顶层 `import` 打通
- 新建 `ui/term-tip.js`（约 175 行）：`createTermTips({ getTable })` 工厂 + 默认共享实例导出 `termSpan`/`showTermTip`/`initTermTips`；零 `window` 引用（数据表经 `import { QM }` 惰性查 `QM[table]`），关闭按钮用 `addEventListener`。
- `qimen_bazi.js`、`qimen_chuanren.js`、`qimen_mingli.js` 在各自 IIFE 外顶层**显式 `import { termSpan }`** 替代 `window.termSpan` 调用（移除 6 处 `window.termSpan` 判断/调用），`window.termSpan`/`window.showTermTip` 不再挂全局。
- **原 `qimen_click_tips.js` 已从 `bundle.mjs` 的 `LEGACY_ORDER` 移除并删除文件**（首个完全删除的旧文件，功能完整迁移至 ESM）；`docs/memory/build-env.md` 中旧的 `cat` 拼接顺序与 `es2020` 描述同步更新为现行 `bundle.mjs` ESM 打包说明。
- 验证：命理盘 **105 个词条 `outerHTML` 与旧版逐字节 100% 一致**，4 类弹窗点击内容、别名「国印」归一、缺失提示、按钮/背景/Esc 三种关闭方式均与旧版一致；新增独立单测 `test/ui-term-tip.test.mjs`（3 项测试，含源码零 `window` 断言），`node --test` 达 **30 项全绿**。

### 第 9 轮：三个 UI 文件顶层 `import` 直引 `core/` 并摘除 7 个桥 `window` 挂载
- `qimen_bazi.js`：顶层 `import { baziChart }`（替代 `window.baziChart`，UI 处显式传 `nowYear: new Date().getFullYear()`）。
- `qimen_chuanren.js`：顶层 `import { computeBaZiDaYun, qimenChart }`（替代 `window.computeBaZiDaYun` 与全部 4 处 `window.qimenChart` 判断/调用，显式传 `nowYear`）。
- `qimen_mingli.js`：顶层 `import { baziChart, baziLiuYue, baziLiuRi, baziLiuShi } from './core/bazi-engine.js'`、`import { baziYunShenSha } from './core/bazi-shensha.js'`、`import { tyme } from './core/calendar.js'`，替换原 `window.baziChart`/`baziLiuYue`（6 处）/`baziLiuRi`/`baziLiuShi`/`baziYunShenSha`/`window.tyme`（6 处）等引用。
- 确认全项目源码对 `computeBaZiDaYun/baziChart/baziXiaoYun/baziYunShenSha/baziLiuYue/baziLiuRi/baziLiuShi` **零 `window` 引用且零裸调用**后，从 `legacy-globals.js` **删除这 7 个 `window` 挂载及对应 import**，`window.tyme` 在命理模块也不再使用。bundle 减小约 1KB。
- 验证：`npm test` 全绿（66 项全字段基准 **100% 零漂移**、27 盘快照一致、30 项 `node --test` 全过、eslint 0 errors）。

### 第 10 轮：主文件 `yinpan_app.js` 顶层 `import` 化 + 大幅退役 `window` 桥与死挂载
- 主文件在 IIFE 外顶层 `import` 全部已迁移的 `core/` 函数（时/刻、山向、穿壬、命理、心盘推算、四害/门迫/移星换斗、金口诀与神煞、八神/玄女映射，金口诀与八神等同名 `import` 直接绑定局部名），删除原先顶部 `const {...} = window` 解构与约 15 处 `window.qimenChart`/`mingliChart` 等调用（命理调用处显式传 `nowYear`）。
- **`legacy-globals.js` 从 66 行缩至约 30 行**：内部过渡挂载全部删除，只保留 `window.QM`（含 `QM.wxSpan`）和铁律一指定的统一调试对象 `window.__debug`（含 `qimenChart/shanxiangChart/chuanRenChart/jinkoujueChart`）；`scripts/core-baseline.js` 改用 `w.__debug.*` 调用。eslint `no-undef` 验证零残余隐式全局引用。
- **清除 36 个「内联事件时代遗留」的死 `window` 导出**：如 `window.panChange`/`setNow`/`_jkPick`/`_jkSet`/`_jkAdvHtml`/`adjDays`/`onZxjChange`/`editTitle`/`toggleXiangJu` 等（原本只为内联 `onclick`/`onchange` 全局查找而导出；内联事件删除后全部无人读取），只删挂载赋值保留内部局部函数引用，相关按钮点击回归实测正常。另删 3 处因此失去用途的死代码（`setNow`、`GAN10/ZHI12` 别名变量、已被现有 `onchange` 替代的 `clampShanXiangDeg`）。
- **备忘（发现的功能函数未接 UI 入口，待用户定夺）**：`yinpan_app.js` 中 `delChecked()`（删除当前盘型分类的全部历史记录）与 `_exportJSON()`（导出历史记录 JSON 备份到下载目录/文件）**函数已完整实现，但当前界面没有按钮绑定调用它们**（eslint 报 `no-unused-vars` warning）。本轮予以保留未删，后续整理存档面板 UI 时向用户确认：是补上「导出 JSON / 清空本类记录」按钮入口，还是删除这两个死函数。

### 第 11 轮：`qimen_bazi.js` 与 `qimen_chuanren.js` 去 IIFE 转为纯 ESM 导出模块
- 两个已基本纯 UI 化的渲染文件去掉 `(function(){...})()` 外壳，内部函数改为模块顶层声明并 `export`：
  - `qimen_bazi.js`：`export { baziMainRows, baziJiaoYunBlock, renderBazi, showBaziPan }`，`QM.WX_OF` 改为顶层 `import { QM } from './core/constants.js'`（去掉 `window.QM` 读取）；
  - `qimen_chuanren.js`：`export { renderChuanRen, renderChuanRenInputs }`，`QM` 同样改为顶层 `import`。
- 调用方改显式 `import`：`qimen_mingli.js` 顶层 `import { baziMainRows, baziJiaoYunBlock } from './qimen_bazi.js'`，`yinpan_app.js` 顶层 `import { renderChuanRen, renderChuanRenInputs } from './qimen_chuanren.js'`（替换 `window.renderChuanRen...` 调用与存在性判断）。
- `scripts/bundle.mjs` 的 `LEGACY_ORDER` 移除这两个文件（不再靠数组顺序 import，完全由 ESM 依赖图自动拉入）；esbuild tree-shaking 自动把无人 import 的备用 `renderBazi`/`showBaziPan` 摇出 bundle（源码仍保留导出），**bundle 减小约 3.5KB**。`window.baziMainRows`/`baziJiaoYunBlock`/`renderChuanRen`/`renderChuanRenInputs` 4 个全局挂载不再存在。
- 验证：修改前后时盘（11,071B）、穿壬（28,985B）、命理（35,595B）三盘 `panWrap.innerHTML` **100% 逐字节完全相同**；`npm test` 全绿（66 项基准、30 项单测、eslint 0 errors）。

### 第 12 轮：九宫格渲染与着色工具收口 `ui/grid-view.js`（消除 `window._colorSpan` 等互传）
- 新建 `ui/grid-view.js`（约 135 行，纯字符串生成、零 `window`、不碰 DOM）：
  - 导出 `siHaiSpan`、`colorSpan`、`wxSpan`（基于 `core/constants.js` 的 `WX_OF` 单一实现，`legacy-globals.js` 的 `QM.wxSpan` 也改为复用它消除重复代码）、`anGanColor`（暗干逐字四害着色纯函数，替代原全局 `window._anGanColor` 及其「需先跑时盘才初始化」的冷启动兜底补丁）、`buildPaipanGrid`（共享九宫格渲染）与 `initGridViewMaps`（注入主文件含「腾蛇→蛇」的简写映射表，保证视觉一致）。
- 调用方全部改顶层显式 `import`：主文件 `yinpan_app.js`、`qimen_chuanren.js`、`qimen_mingli.js` 中所有 `window.buildPaipanGrid`/`window._colorSpan`/`window._siHaiSpan`/`window._wxSpan`/`window._anGanColor` 引用全部改为 import 函数。
- **废弃 `recalcColors` 冗余薄包装名**：全项目统一调用 `core/palace-rules.js` 导出的 `recalcPalaceMarks`（主文件本地 `recalcColors` 包装与 `window.recalcColors`/`window.buildPaipanGrid`/`window._siHaiSpan` 等挂载均已删除）。
- 验证与教训（供后续切片重构借鉴）：
  - 修改前六盘 `panWrap.innerHTML` 快照比对：改后 **时/刻/心/山向/穿壬/命理六盘 HTML 全部逐字节 100% 相同**（包体再减约 1.2KB）；
  - 切片迁移时**不可在前段长度已变的字符串上复用旧 `index()` 下标切后段**（本轮因此切偏过 `renderXinpan` 开头，已依据函数逻辑精确恢复并验证）；每次切片都重新 `index()` 或从后往前删，并把 `let x = x`（TDZ 自引用）列入扫描清单；
  - **测试覆盖盲区发现**：心盘初始态本来就是空符号，只测初始 HTML 无法覆盖映射逻辑——故新增 `test/ui-xinpan-integration.test.mjs`（等待页面初始自动排盘稳定后，模拟填入 5 要素并点自动推算，断言非空全名映射、暗干和宫格单字简写 DOM）。`node --test` 达 **31 项全绿**。

### 第 13 轮：错误日志与 HTML 转义工具 ESM 化（消除 `window._logErr`/`window._esc`）
- 新建 `ui/error-log.js`：导出 `logErr(src, msg)`（`localStorage` 的 `qimen_errlog` 读写、30 条滚动截断、右下角 `⚠` 角标创建与点击复制清空逻辑逐字保持原行为）与幂等 `installErrorHandlers()`（统一挂 `error` 和 `unhandledrejection` 监听，在 `ui/index.js` 启动时调用一次）。
- 新建 `ui/format-util.js`：导出纯函数 `escHtml(v)`（五种特殊字符转义，防导入分享备份中的不可信字符串 XSS）。
- 清退效果：`yinpan_app.js` 内嵌的 `_errLog`/`_logErr`/`escHtml` 定义与两行全局事件监听改为 import；`qimen_bazi.js`、`qimen_chuanren.js`、`qimen_mingli.js` 中的 **16 处 `window._logErr` 跨文件调用**与 `qimen_mingli.js` 的 `window._esc` 全部改为顶层 `import { logErr }` / `import { escHtml }` 直接调用；`window._logErr` 与 `window._esc` 不再挂全局。
- 新增单测 `test/ui-error-log.test.mjs`（转义五字符/null、localStorage 30 条截断、角标点击清空、错误监听幂等不双写），`node --test` 达 **34 项全绿**（eslint 0 errors）。

### 第 14 轮：三宫通气标记与宫格长短按交互收口 `ui/xianhou-mark.js`
- 新建 `ui/xianhou-mark.js`（约 240 行）：`createGongInteraction(deps)` 工厂 + `install()`，把原先散在主文件里的短按分发 `onGongShortPress`、三宫通气标记 `toggleXianhouMark`/`_showXhBar`/`_findMainGong`/`_clearXianhouMark` 与长按 `_bindGridLongPress` IIFE **整套收进 `ui/` 一个模块闭环**。零 `window` 业务全局读写（`_gridLpBound` 全局标志也改为模块内局部 `_lpInstalled`），盘型、宫位数据、空亡、映射表、`GONG_INFO` 与 `showPalace` 回调均由 deps 注入。
- `ui/xianhou-mark.js` 内部直接 `import { initGridEvents } from './grid-events.js'` 挂载短按委托，不再经由主文件回调 `onGongShortPress`。
- 主文件删除上述全部函数与 `window.onGongShortPress` 导出、文件尾部的旧 `initGridEvents` 调用，改为调用 `window.__uiModules.createGongInteraction({...}).install()` 一次注入依赖。测试 `test/ui-xinpan-integration.test.mjs` 里的 `w.onGongShortPress(4)` 改为真实点击宫格 DOM（走完整事件委托链路）。
- 验证：**11 组场景逐字节对比 11/11 通过**（时/刻/命理各 3 宫短按标记宫号与角标、`#xhBar` HTML、再点同宫取消；本宫空亡警告分支 HTML；心盘长按出三宫标记且松手不误开心盘编辑器）；34 项单测全绿，66 项基准零漂移。
- 进度指标：`yinpan_app.js` 中 `window.xxx =` 挂载赋值次数当前为 **73 处**（初期 125 处，已减少约 52 处）。

### 第 15 轮：`qimen_mingli.js` 去 IIFE 转为纯 ESM 导出模块（三个非主渲染文件全部 ESM 化完成）
- `qimen_mingli.js` 去掉 IIFE 外壳，13 个 `window.xxx = function` 转为模块顶层 `function` 声明；内部 **数十处绕 `window.mingliXxx` 自调用改为直接局部函数调用**；两个内部状态标志 `window._mlDayIdx`/`_mlLnDelegated` 改为模块私有 `let` 变量；清理 `window.mingliSyncStickyBar` 别名挂载。
- 顶层 `export` 主文件所需的 `renderMingli, renderMingliInputs, mingliYun, mingliFixLayout, mingliBtn, mingliState`（另 `showMingliYixing`/`mingliLiuyue` 保留 `export` 供备用并由 esbuild tree-shake）；`yinpan_app.js` 顶层 `import` 这些函数替代全部 `window.renderMingli`/`window.mingliYun`/`window.mingliBtn` 等 15 处调用与存在性判断。
- `bundle.mjs` 的 `LEGACY_ORDER` 移除 `'qimen_mingli.js'`，改由主文件 `import` 依赖图自动拉入。包体减小约 1.4KB。`window` 上不再存在任何 `mingli*` 或 `renderMingli*` 函数挂载。
- 验证：捕获并对比了命理 **4 个交互阶段**（初始渲染 → 点击大运 3 → 点击流年选年 → 点击流月展开流日）的 `panWrap.innerHTML`，**S1~S4 全部逐字节 100% 相同**；`npm test` 全绿（66 项基准、34 项单测、eslint 0 errors）。
- （注：下述第 16 轮已进一步把两张释义数据表 ESM 化并移除出 `LEGACY_ORDER`。）

### 第 16 轮：两张释义数据表 ESM 化并删除旧文件（`LEGACY_ORDER` 仅剩 3 项）
- 新建纯 ESM 数据模块 `ui/tips-shensha.js`（`export const SHENSHA_TIPS`，382 行）与 `ui/tips-terms.js`（`export const SHISHEN_TIPS / ZHANGSHENG_TIPS / NAYIN_TIPS`，224 行），内部零 `window`、零 IIFE。
- `ui/term-tip.js` 改为显式 `import` 这 4 张表组成模块内 `TIP_TABLES`，默认实例 `getTable` 直接查 `TIP_TABLES`，**不再读取 `QM`、也不再依赖 `core/constants.js`**；无释义提示中的开发者指引文件名同步更新为真实新路径（`ui/tips-shensha.js`/`ui/tips-terms.js`）。
- **删除旧文件 `qimen_shensha_tips.js` 与 `qimen_term_tips.js`**（第 8 轮 `qimen_click_tips.js` 之后第二批彻底删除的旧文件），并从 `bundle.mjs` 的 `LEGACY_ORDER` 移除。现在 **`LEGACY_ORDER` 只剩 3 项**：`tyme4j-browser.js`（外部历法库）、`qimen_boot.js`（19 行引导）、`yinpan_app.js`（待继续拆解的主文件）。`QM` 常量对象上也不再被塞入文案表。
- 验证：新增单测验证默认实例直接读到真实 `SHENSHA_TIPS` 数据且 `QM` 上不含文案表；`npm test` 全绿（35 项 `node --test`、66 项基准、eslint 0 errors）。

### 第 17 轮：心盘宫位编辑器与坤 2 局数弹窗拆分为 `ui/xinpan-editor.js`
- 新建 `ui/xinpan-editor.js`（160 行，零 `window` 读写）：导出 `createXinpanEditor(deps)` 工厂，返回 `{ open, openJuSelect }`，内部封装原主文件中的 `showXinpanEditor(g)`（约 115 行）与 `showJuSelectForKun2(gan)`（约 43 行）及卡片内事件委托。`xpBuildFw` 直接 `import` 自 `core/xinpan-engine.js`；阴阳遁、局数写入、编辑器状态、重绘与自动推算均通过 deps 注入（`getXpData`/`getXpManual` 读取器规避 `loadSaved` 整体替换 `_xpData` 引用导致的闭包过期问题）。
- 顺带消除 3 个全局临时挂载：`window._xpOverlay`、`window._xpAutoFillAnchor`（改为闭包局部常量 `anchorGong`）、`window._yinRT`（改为局部 `let _yinRT` resize 防抖定时器）。`setEditGong` 仍通过注入回调同步现有的 `window._xpEditGong`（供 `renderXinpan` 宫格高亮读取，待后续状态模块统一收敛）。
- 按铁律二把编辑器内的旧 WebView `while` 父节点遍历改为现代原生 `e.target.closest('.xp-btn')`；主文件移除因迁出而闲置的 `xpBuildFw` import，eslint warnings 维持 68 不增。
- 主文件通过 `window.__uiModules.createXinpanEditor({...})` 初始化 `_xinpanEditor` 并保留 `function showXinpanEditor(g)` 薄包装供宫格短按交互调用；`ui/index.js` 注册 `createXinpanEditor`。
- 验证：修改前后对比宫 2 编辑器 `#xpEditorCard.outerHTML`（11,125 字节）、坤 2 选「戊」后 `#xpJuSelect.innerHTML`（720 字节）与局数按钮点击移除、关闭后 `display`/`_xpEditGong` **6 项全部逐字节一致**；实测「以此宫推算全盘」回调能正确推算九宫并关闭编辑器。`npm test` 全绿（35 项 `node --test`、66 项基准零漂移、eslint 0 errors）。当前 `yinpan_app.js` 为 15208 行。

### 第 18 轮：内置教材数据与帮助弹窗剥离（`yinpan_app.js` 从 15,208 行降至 2,847 行）
- **背景发现**：主文件原 15,208 行中有 **12,070 行（约 80%）是金口诀内置教材纯文案对象 `JK_HELP`**（14 章、11,272 条字符串），另有 216 行玄女资料 `XN_HELP` 和 79 行帮助弹窗 `_showHelpDlg`/`showJinKouHelp`/`showXuanNvHelp`。
- **新增纯 ESM 数据模块（全部单文件 ≤900 行，严格遵守铁律一 1000 行硬上限）**：
  - `ui/jk-help/part-01.js` ~ `part-21.js`（21 个纯字符串数组分片，每片 ≤845 行，按原章序存放、原文本行零改写）；
  - `ui/help-jk-data.js`（约 60 行组装器）：静态 `import` 21 个分片，拼回 14 个 `{ t, rows }` 章对象并导出 `JK_HELP`；已用 Node `assert.deepStrictEqual` 校验与原 `JK_HELP` **章数、章标题、全部 11,272 条字符串 100% 深度全等**；
  - `ui/help-xn-data.js`（217 行）：导出 `XN_HELP`（同样通过 `deepStrictEqual` 全等校验）。
- **新增 `ui/help-dialog.js`（90 行）**：导出 `showHelpDialog(dlgId, DATA)`、`showJinKouHelp()`、`showXuanNvHelp()`，内部显式 `import` 数据模块与 `logErr`（错误源标签仍用原 `'xnHelp'`），零 `window` 挂载、原生事件委托（lazy 单章渲染、非 lazy 滚动定位、目录跳转、关闭按钮、遮罩关闭）。
- **主文件清理**：`yinpan_app.js` 顶层 `import { showXuanNvHelp, showJinKouHelp }` 供原有 `_bindXnLongPress` 长按绑定直接调用，删除内嵌数据与弹窗函数。用 `difflib` 做改前备份与改后全文件 opcode 审计，确认**全文件仅 4 处差异**（+1 行 import，3 个原块整体替换为迁移指引注释），其余代码逐行未动。
- **lint 覆盖**：`eslint.config.js` 的 UI 规则 `files` 增加 `'qimen_app/js/ui/**/*.js'`，`package.json` 的 `lint` 同步加入 `qimen_app/js/ui/**/*.js`，确保 `ui/jk-help/` 子目录数据分片同样受「禁项目自定义全局、no-undef」约束。
- **验证与测试补强**：真实模拟 `mousedown` 长按 600ms 打开金口诀与玄女帮助弹窗，对比弹窗完整 HTML（161,222 字节 / 19,332 字节）、目录切章后 `#jkHelpDlg-body` HTML（75,746 字节）、按钮关闭与遮罩关闭共 **11/11 项逐字节一致**；新增 `test/ui-help-dialog.test.mjs`（3 条用例守护数据规模/章标题/lazy 切章/非 lazy items 分支/三种关闭方式），`node --test` 达 **38 项全绿**、66 项基准零漂移、eslint 0 errors（warnings 维持 68）。

### 第 19 轮：存档、历史列表与底部滑出面板收口 `ui/storage-panel.js`（守护 localStorage 兼容铁律边界）
- 新建 `ui/storage-panel.js`（约 500 行，符合 200~600 行宜区间，零 `window` 业务全局读写）：导出 `STORAGE_KEY = 'qimen_saved'` 常量（主文件改为 `import` 它保持单一数据源）与 `createStoragePanel(deps)` 工厂，完整承接 `_fsWrite/_fsRead/_syncToFile/_syncFromFile`（localStorage + Tauri 文件备份同步）、`_ensureSheet/_openSheet/_closeSheet` 底部滑出面板、`savePan/_doSave`、`showSavedList/_renderHistorySheet/_delRecord/_filterHistory/loadSaved` 以及 `delChecked/_exportJSON/_importJSON`（含导入白名单清洗与防 XSS 过滤）。
- 跨模块状态仍由主文件单一持有（时间 `Y/M/D/hr/mn`、`_saveMode`、山向 `_xjuDegSaved/_xjuYearSaved`、命理 `_mlVals`、心盘 `_xpData` 等 9 个 `_xp*` 字段），通过注入读取器与写回回调（`getTime/restoreTime/getSaveMode/setSaveMode/getXju/setXju/getMlVals/setMlVals/getXpRecord/restoreXp` 等）显式访问；命理重算与渲染函数通过 `deps` 注入。主文件只保留 `savePan`/`showSavedList` 两个薄包装供 `_renderBottomBar` 调用，`_initStorage` 改为 `_storagePanel.syncFromFile()`。
- **删除两处重复的 `window.loadSaved` 全局挂载**（已确认全项目源码与测试零外部读取）。`delChecked`/`_exportJSON` 这两个尚未在界面放按钮的功能函数作为控制器返回方法（`deleteAllInMode`/`exportToDownload`）保留未删。
- 验证与排障：
  - 修改前捕获了覆盖「时盘保存 → 心盘编辑保存 → 历史过滤 → 回放到时盘 → 老版命理存档回放 → 回放到心盘 → 删除记录」的 **16 项基准**，迁移后 **16/16 全部一致**（仅列表保存时间因跨分钟墙钟差异归一化比对；时盘回放后 `panWrap.innerHTML` 11,755 字节逐字节一致）。
  - 过程中抓到一次**字符串字面量被正则误替换**（`\bpanType\b` 把选择器 `'input[name="panType"]'` 里的 `panType` 也替换成了 `getPanType()`，导致 radio 切盘找不到元素）——eslint 无法检查字符串内部内容，被**逐字节行为基准比对当场抓获**。教训记入纪律：标识符正则替换后必须扫描所有替换结果出现的行，确认没有落在字符串字面量内。
  - 另证实一个原代码既有小 bug（未改动，仅记录待后续拍板）：`_doSave` 中计算 `zhiFu` 摘要时 `for (let g in window._palaces)` 遍历出的键已是 `'gong1'`，代码又拼 `'gong'+g` 变成 `'gonggong1'`，使存档的 `zhiFu` 字段恒为 `null`。
  - 新增 `test/ui-storage-compat.test.mjs` 集成测试永久守护铁律唯一兼容边界（老用户 `localStorage` 存档可读：含老版 `html` 文本节点 `id="name"`/`id="gender"` 回读姓名性别重算、心盘 `_xpData` 恢复等）。`npm test` 达 **39 项全绿**、66 项基准零漂移、eslint **0 errors / 67 warnings**（较上轮减少 1 个 warning）。
  - 当前 `yinpan_app.js` 已降至 **2407 行**（初期 17,085 行 → 本轮累计减少约 14678 行），`window.xxx =` 挂载赋值降至 **64 处**。

### 第 20 轮：金口诀面板与地/人八神收口 `ui/jinkou-panel.js`（主文件降至 2,000 行以下）
- 新建 `ui/jinkou-panel.js`（526 行，落在 200~600 行宜区间）：导出 `createJinKouPanel(deps)`，把原先分散在主文件**三处**（八神状态与 `paintDiBaShen`、`_jk*` 状态机与主面板渲染、`_jkAdvHtml`/`_jkAdvNumHtml`/`_closeJinKouPanel`/`_jkFitFont` 高级起课与字号自适应）的代码合并进一个内聚控制器。
  - **状态私有化**：`_jkShow`、`_jkDifen`、`_jkGuiren`、`_jkDfType` 等 9 个金口诀参数状态和 `_diShenShow/_diShenMap/_renShenShow/_renShenMap` 4 个八神状态全部收进控制器闭包，外部通过 `isOpen()`、`resetToggles()`、`updateBaShen()`、`closePanel()` 显式交互。
  - **直接 import 纯函数**：排课与遁法/六亲/隐课/先起法函数（`jinkoujueChart` 等 6 个 + `JK_WX_NAME/JK_ZHI_WX`）直接 `import` 自 `core/jinkou-engine.js`，八神 map 函数 `import` 自 `core/aux-deities.js`，`QM` 常量来自 `core/constants.js`，`wxSpan` 来自 `ui/grid-view.js`；主文件对应不再使用的两条 `import` 同步清理（warnings 未新增，维持 67）。
  - **桥接接口**：`getTime`（时间入参）、`syncToggleBtns`（主盘按钮 `.on` 高亮统一同步，主文件 `_syncToggleBtns` 的 `btnJinKou` 改读 `_jkPanel.isOpen()`）、`consumeXnLongPress`（玄女长按后抑制首次金口诀切换）由主文件注入。
- 主文件清理与薄桥：`renderPan` 的八神四行改为 `_xn4Map = ...; _jkPanel.updateBaShen(...)`；`doPan` 重置开关行中八神与金口诀三项改为 `_jkPanel.resetToggles()`；删除 `window.buildDiBaShenMap`/`window.buildRenBaShenMap` 两个全局挂载。`toggleJinKouJue`/`toggleDiBaShen`/`toggleRenBaShen` 保留薄包装与 3 个 `window` 挂载——专门供验收脚本 `scripts/core-baseline.js` 原调用序列（含 `toggleJinKouJue(true)` 只重排不关闭的既有语义）使用，以保全 66 项基准安全网语义不变。
- 验证：修改前捕获 12 组金口诀真实交互基准（打开面板 35KB HTML、点宫切中宫、报数勾选与输入 15、贵人/换将/昼夜 radio 切换、地/人八神开关矩阵、关闭、重开、切穿壬盘移除、切回时盘重置后再开八神），迁移后 **12/12 全部逐字节一致**、`window.buildDi/RenBaShenMap` 确认消失。
- 新增 `test/ui-jinkou-panel.test.mjs` 集成测试守护「点宫不重排输入区 `#jkDifen` 节点引用、报数输入只更新 `#jkAdvNum` 内部并保留数值与恢复焦点、`.jk-sel` 唯一高亮、切盘原地移除」等核心委托行为。`node --test` 达 **40 项全绿**，66 项全字段基准（含 `ui.jinkoujue` 与八神开关项）零漂移，eslint 0 errors。
- 主文件体量：`yinpan_app.js` 当前 **1939 行**（第 17 轮前为 15,208 行，重构初期为 17,085 行），`window.xxx =` 挂载赋值约 **62 处**。

  - 补充纪律：bash 跑测试管道一律加 `set -o pipefail`（本轮 `npm test | grep` 因 `grep` 返回 0 掩盖了新测试一处错误假设导致的 fail 1，已纠正断言并复验全绿）。

### 第 21 轮：外圈与功能开关组收口 `ui/outer-ring.js`（`qimen_mingli.js` 改 ESM import 调外圈）
- 新建 `ui/outer-ring.js`（334 行，单例 ESM 模块）：合并迁入天门地户 `tianmenDihu`、年月日时十二神将 `shen12`、十二长生 `showState`、玄女十六字诀 `xuanNv16`、外圈清空 `clearWaipan`、移星换斗顺转预览 `showYixing`、按钮高亮同步 `_syncToggleBtns` 与玄女/金口诀共用的按钮长按帮助绑定。
  - **互斥状态单一数据源**：`_tmdhShow`/`_shenShow`/`_stateShowing`/`_xnShow` 四个互斥开关状态与 `_qrData`（排盘结构化缓存）、`_xn4Map`（玄女四维映射）、`_xnLongPressed`（长按抑制标志）全部收进模块闭包，提供 `resetOuterStates()`、`setQrData()`、`updateXuanNv4Map()`、`consumeXnLongPress()` 显式接口；主文件 `_jkPanel` 的 `consumeXnLongPress` 直接复用 `_outerRing.consumeXnLongPress`。`btnJinKou` 高亮通过注入的 `getJinKouOpen` 回调读取。
  - 纯计算与常量直接 `import`：`QM`、`buildXuanNvMap`/`buildXuanNv4Map`、`rotatePalaces`/`recalcPalaceMarks`、`buildPaipanGrid`/`colorSpan`/`anGanColor`、`showJinKouHelp`/`showXuanNvHelp`。清理原 `showYixing` 中未使用的死局部变量（`ag`/`sab`/`xab`/`mab`/`spanYx`/`yxColor`）。
- **跨文件互传清理**：`qimen_mingli.js` 顶层 `import { clearWaipan, tianmenDihu, showState, showYixing } from './ui/outer-ring.js'`（单向依赖无环），替换原来 5 处 `if (window.xxx) window.xxx()` 防御式调用。
- **window 挂载清退（11 个）**：删除 `tianmenDihu`/`shen12`/`showState`/`showYixing`/`clearWaipan`/`xuanNv16`/`applyZhuan`/`buildXuanNvMap`/`buildXuanNv4Map`/`SHENJIANG_NAMES`/`SHENJUE` 挂载。`core-baseline.js` 的玄女开关改为真实点击 `#btnXuanNv`（66 项基准仍零漂移），`ui-no-inline-events.test.mjs` 改为点击 `#btn1`。
- **排障与全项目孤儿审计（重要收获）**：
  1. 首轮 `outer-ring.js` 把原切片尾部 3 行 `window` 挂载一起带入新模块，被「全局键必须消失」断言抓获清除；
  2. 后续审计抓到 `_mingliYixingBtn` 内残留的 `if (window.showYixing) window.showYixing()`——因 `window.showYixing` 挂载已删，这会导致**命理盘点击移星换斗按钮静默不展开副盘**（当时基准和单测未覆盖此按钮路径）！已改为直接调用薄包装 `showYixing()`，并**扫描全项目所有 `window.fn(...)` 调用做孤儿审计**确认再无第二处；
  3. 顺手清掉主文件 5 个闲置 import 与 1 个无调用薄包装，eslint warnings 从 67 降至 **62**。
- 验证：修改前 **16 组外圈基准**（移星换斗 55KB HTML、互斥切换、长生、长按抑制序列）迁移后 **16/16 逐字节一致**；新增 `test/ui-outer-ring.test.mjs` 覆盖时盘互斥/长生独立/挂载清零及**命理盘 `#btn1` 移星副盘展开与 `ringKind` 记账**。`npm test` 达 **41 项全绿**、66 项基准零漂移、eslint 0 errors / 62 warnings。
- 主文件 `yinpan_app.js` 当前 **1633 行**（初期 17,085 行），`window.xxx =` 挂载赋值降至 **51 处**。

### 第 22 轮：心盘子系统与向角度选局整体收口（`yinpan_app.js` 降至 1322 行）
- **新建 `ui/xinpan-panel.js`（264 行，单例 ESM 模块）**：把心盘的数据状态、背景数据、渲染、自动推算、编辑器与存档读写适配全部收进同一模块闭环，主文件不再持有任何 `_xp*` 变量。
  - 11 个闭包状态（`_xpData`、`_xpManual` 与 9 个 `_xpBg*`/`_xpCalcJu`）及初始 8 宫空数据初始化全部移入模块私有；
  - **消除 `window._xpEditGong` 全局变量**：改为模块私有 `_xpEditGong`（`xinpan-editor` 的 `setEditGong` 回调与 `renderXinpan` 读写同一闭包变量），`test/` 与 `scripts/` 已确认零外部读取；
  - 模块内部直接 `import` `createXinpanEditor`（不再绕 `window.__uiModules`）、`computeXinpanFill`（`core/xinpan-engine.js`）、`recalcPalaceMarks`（`core/palace-rules.js`）、`buildPaipanGrid`/`colorSpan`/`wxSpan`/`anGanColor`（`ui/grid-view.js`）、`QM`（`ZHI2G`/`MA_POS`）；
  - 导出 `initXinpanPanel(deps)`、`renderXinpan`、`clearXinpan`、`openXinpanEditor`（直接传给主文件 `_palaceDialog` 的 `openXinpanEditor` 配置项）、`resetXinpanBg`、`hasXpBgPalaces`、`applyXpBgResult`（封装原 `doPan` 里 16 行背景提取代码）以及 **`getXpRecord`/`restoreXp`**——这两个函数原本在第 19 轮以 23 行内联回调形式留在主文件中转，现在直接搬进心盘模块导出，主文件 `_storagePanel` 配置简写为 `getXpRecord, restoreXp` 两行；
  - 保留 `renderXinpan` 写 `window._palaces`/`_kongGongs`/`_shiZhi`/`_isYin` 四个共享盘面键（外圈/移星换斗/三宫标记当前从这里读取，待后续统一盘面状态模块时收敛）。
- **新建 `ui/xiangju-panel.js`（112 行）**：承接山向向角度选局 `toggleXiangJu`/`refreshXiangJu`（13 副盘/大组选局渲染），`_xjuDegSaved`/`_xjuYearSaved` 收为模块私有变量并导出 `getXju`/`setXju`/`clearXjuDegSaved`（`getXju`/`setXju` 直接传给 `_storagePanel` 替代原内联箭头函数，`clearXjuDegSaved` 供 `doPan` 调用）。直接 `import` `shanxiangChart` 纯函数；顺手删掉纯写不读的死变量 `_expectedPals`（及主文件遗留声明）和未使用的 `origDisplay`，并清理主文件闲置的 `_computeXinpanFill` import（eslint warnings 维持 62 未新增，其中主文件本身只剩 4 个历史 unused 警告）。
- **验证**：
  - 心盘捕获 **8 组全链路基准**（初始空盘 HTML、宫 4 编辑器卡片 11KB HTML、手动填 5 要素关闭重绘、自动推算全盘、坤 2 选戊弹局数窗与选 5 局、存档 9 个 `_xp*` 字段、切走时盘后回放恢复心盘），迁移后 **8/8 全部逐字节一致**，且 `window._xpEditGong` 确认不存在；
  - 选局捕获 **5 组基准**（初始 124KB HTML、改度数 200、切明年 radio、关闭、`errLog`），**5/5 全部逐字节一致**；
  - 新增 `test/ui-xiangju-panel.test.mjs`（`test/ui-xinpan-integration.test.mjs` 与 `test/ui-storage-compat.test.mjs` 亦持续守护心盘非空推算与回放），`node --test` 达 **42 项全绿**，66 项基准零漂移，eslint 0 errors。
- 进度指标：`yinpan_app.js` 当前 **1322 行**（初期 17,085 行，已削减 15763 行 / 92.3%），`window.xxx =` 挂载赋值 **44 处**（初期 125 处）。

### 第 23 轮：五个辅助/工具模块剥离 —— 主文件正式跌破 1000 行硬上限（973 行）
- 本轮新增 5 个内聚的 `ui/` ESM 模块，全部在主文件原调用时机接入：
  - `ui/grid-align.js`（89 行）：导出 `shanXiangDegKey`、`scheduleYinGanAlign`、`fixYinGanAlign` 与 `needJsSquare`（`needJsSquare` 同时供主文件 `doChuanRen` 等处 import 复用保持单一数据源，`_ygaBound` 改模块私有）；
  - `ui/bottom-bar.js`（42 行）：导出 `renderBottomBar(opts)`，从 `./storage-panel.js` import `STORAGE_KEY`（单一数据源），历史条数按注入的 `getSaveMode` 计算，三个按钮回调 `onHistory`/`onSave`/`onAbout` 注入；主文件删去 `savePan`/`showSavedList` 两个无外部调用的薄包装，只留 `_renderBottomBar` 薄包装注入回调；
  - `ui/about-dialog.js`（33 行）：导出 `showAbout`（含 `APP_VERSION`/`APP_AUTHOR`/`APP_REPO` 常量与键盘提示 `pointer:fine` 判断）；
  - `ui/desktop-enhancements.js`（114 行）：原两个自执行 IIFE 转显式初始化函数 `initKeyShortcuts(doPanFn)` 与 `initWideCenter()`，在主文件原位置各调用一次（`initKeyShortcuts(doPan)`），保留 Esc 关浮层、数字键切盘、方向键调时辰、`MutationObserver` 宽屏左列居中全部行为；
  - `ui/palace-briefs.js`（44 行）：`export const GONG_INFO/SHEN_INFO/XING_INFO/MEN_INFO` 四组简介数据（`let` 改 `const`），已用 Node `deepStrictEqual` 核对与原文本 **100% 全等**。
- 顺带清理主文件中迁空后留下的纯注释墓碑行与多余连续空行（仅注释与空白，零代码语句改动）与闲置的 `STORAGE_KEY`/`escHtml` import。
- 验证：捕获底栏 HTML、关于弹窗 HTML、按钮关闭、遮罩关闭、键盘按 `2` 切刻盘、`Esc` 关弹窗、`errLog` **7 项基准全部一致**；新增 `test/ui-bottom-bar-about.test.mjs`（底栏三按钮、关于版本与键盘提示、快捷键切盘与 Esc、`palace-briefs` 四表各 8 项与无 `window` 检查）。`npm test` 达 **44 项全绿**、66 项基准零漂移、eslint **0 errors / 61 warnings**（再降 1 个）。
- **里程碑指标**：主文件 `yinpan_app.js` 当前 **973 行**——**正式达到并低于铁律一「单文件 1000 行硬上限」**（第 17 轮时为 15,208 行，重构初期为 17,085 行，累计削减 **16112 行 / 94.3%**）；`window.xxx =` 挂载赋值降至 **44 处**（初期 125 处，减少 81 处）。

### 第 24 轮：三座过渡桥（`window.QM` / `window.__uiModules` / `window.tyme4j`）与两个桥文件彻底退役
- **删除两个文件**：`qimen_app/js/legacy-globals.js` 与 `qimen_app/js/qimen_boot.js` 已物理删除。`scripts/bundle.mjs` 的 `LEGACY_ORDER` 现在只剩 **`['tyme4j-browser.js', 'yinpan_app.js']`**（官方历法库 IIFE 和主控制器 IIFE），其它自有模块 100% 由 ESM `import` 依赖图拉入。
- **`window.__uiModules` 退役**：主文件仅剩的 2 处 `window.__uiModules.createPalaceDialog` / `createGongInteraction` 改为顶部 `import { createPalaceDialog } from './ui/palace-dialog.js'` 与 `import { createGongInteraction } from './ui/xianhou-mark.js'`；`ui/index.js` 不再挂载任何组件对象桥。
- **`window.QM` 与 `QM.wxSpan` 退役（零掉色守护）**：
  - 主文件 `var QM = window.QM || {}` 改为 `import { QM } from './core/constants.js'`；
  - `qimen_chuanren.js` 本地 `wxSpan` 与 `qimen_mingli.js` 的 `wx` 原来读 `QM.wxSpan`（靠 `legacy-globals` 副作用挂载），全部改为显式 `import { wxSpan as _wxSpanGrid } from './ui/grid-view.js'`（与原 `QM.wxSpan` 是同一个函数实体），`qimen_mingli.js` 中不再使用的局部 `QM` 声明同步删除。
- **`window.tyme4j` 别名退役**：主文件节气计算处的 `window.tyme4j.SolarDay` 改为 `import { tyme as _tyme } from './core/calendar.js'` 后使用 `_tyme.SolarDay`。
- **职责归并**：原 `qimen_boot.js` 的 Android `is-mobile` class 标记与 `legacy-globals.js` 的唯一调试全局 `window.__debug`（4 个排盘函数）统一移入 `ui/index.js`（`ui/index.js` 现仅负责启动初始化与 `__debug` 安装，不挂任何业务全局函数/桥对象）。
- **同步修正工程与文档**：
  - `test/ui-no-inline-events.test.mjs` 首项测试更新为断言 `qimen_boot.js` 已删除且 bundle 不含 `rebindEl`（原测试直读 `qimen_boot.js` 文件）；
  - 删除 `scripts/dev-local.mjs` 中无调用者且已失效的 `getBundleOrder()`（正则解析 `build.sh` 早已不存在的 `cat` 列表）；
  - 全面更新 `AGENTS.md` 中 8 处仍写着 `legacy-globals.js`/`window.QM`/`__uiModules`/`qimen_boot.js` 的过时规则描述，明确禁止复活这些桥；
  - 新增 `test/ui-no-global-bridges.test.mjs` 永久断言 `window.QM`/`__uiModules`/`tyme4j` 为 `undefined`、`__debug` 四函数可用且官方 `window.tyme` 正常。
- **验证**：
  - **五行着色零丢失专项比对**：时/穿壬/命理/山向四盘及命理切大运后的 `panWrap.innerHTML`（含 85 处 `class="wx-..."` 五行色类）修改前后 **5 份全部逐字节一致**；
  - `npm test` 全绿（**46 项** `node --test`、66 项全字段基准零漂移、27 盘快照一致、eslint 0 errors / 61 warnings）；
  - **本机 `npm run dev` 实测**：后台启动开发服务器，用 `curl` 验证 `/qimen_app/yinpan.html`、JS bundle（1,373,866 字节，与正式构建完全相同）与 CSS 均 HTTP 200 正常返回，随后干净停止进程并确认 1450 端口完全释放、无孤儿进程残留。

### 第 25 轮：主文件 `yinpan_app.js` 去 IIFE 外壳转为纯 ESM 模块，`LEGACY_ORDER` 仅剩历法库
- **去 IIFE 外壳**：删除原第 29 行 `(function(){`、第 30 行 `'use strict';` 和文件末尾最后一行 `})();`（保留内部原缩进字节不动，零字符串内容误改风险）。经扫描确认 IIFE 内声明与顶部 `import` 标识符**零重名冲突**、零 `eval`/`new Function` 依赖动态作用域；去掉外壳后经 eslint `sourceType: 'module'` 严格校验 0 errors。`yinpan_app.js` 现为 **960 行纯顶层 ESM 模块**（原重构前是 17,085 行的封闭 IIFE）。
- **`LEGACY_ORDER` 仅剩 `['tyme4j-browser.js']`**：`'yinpan_app.js'` 从存量 IIFE 列表移除，`scripts/bundle.mjs` 入口 `entryCode` 显式按序 `import './tyme4j-browser.js'` → `import './ui/index.js'`（安装错误捕获、术语委托、`__debug`）→ `import './yinpan_app.js'`（主 ESM 模块，内部其余依赖全经顶层 `import` 自动拉入）。
- **顺手清退 16 处确认内外零读取的 `window` 死挂载**（挂载前全量核查了主文件非赋值 `window` 读取、其它 JS 文件裸标识符引用、`test/`、`core-baseline.js` 与 `snapshot.js`）：`SHEN_ABBR`/`XING_ABBR`/`MEN_ABBR`（含重复挂载与 `_SHEN_ABBR`/`_XING_ABBR`/`_MEN_ABBR` 变体）、`window.Today`、`window.panType`（旧值从不更新无人读）、`window.showPalace`、`window.XING`/`MEN`/`SHEN`/`ZXJ_NAMES`。保留的仅为测试脚本直接调用的 `doPan`/`setPanType`/`toggle*` 桥与跨文件共享的状态键。`window.xxx =` 挂载赋值降至 **28 处**（初期 125 处，已减少 97 处）。
- **测试同步**：`test/ui-no-global-bridges.test.mjs` 更新断言 `LEGACY_ORDER` 为 `['tyme4j-browser.js']` 并检查主文件不含原 IIFE 壳特征、具备顶层 `import`（首次写成宽泛正则误匹配了内部第 78 行一个单行闭包小 IIFE，已改为精确匹配原外层壳特征字符串并通过）。
- **本机真实 WebKit + 严格 Tauri CSP 端到端实测（非 jsdom）**：在隔离的 `/tmp` 目录（不修改仓库源文件）放置最新 bundle/CSS/HTML（仅外部引入一个自检 `smoke.js`），用本地 Python HTTP 服务对每个响应下发与 `src-tauri/tauri.conf.json` **完全一致的 CSP 响应头**（`script-src 'self'` 禁内联与 eval），启动 `/usr/lib/webkit2gtk-4.1/MiniBrowser` 实际加载页面并通过**真实点击 `input[name="panType"]` radio** 依次切换 时→刻→心→山向→穿壬→命理→时：
  - **CSP 违规事件 0 条**（`securitypolicyviolation` 监听为空）；
  - **`window.onerror` 运行时异常 0 条**、内部 `localStorage.qimen_errlog` 为 `null`；
  - 六张盘 `panWrap` 全部渲染出正确盘面（时盘阳遁4局、山向丁山癸向阴遁7局、命理生肖马等），所有盘 **DOM 内联 `on*` 事件属性数为 0**；
  - 全局检查 `QM`/`__uiModules`/`tyme4j` 均为 `undefined`，`__debug` 四函数与 `window.tyme` 正常。测完按进程组 PID 清理 MiniBrowser 并删除 `/tmp` 临时文件。
- `npm test` 全绿（**46 项** `node --test`、66 项全字段基准零漂移、27 盘快照一致、eslint 0 errors / 61 warnings）。

### 第 26 轮：时间状态与会话命理数据退出 `window` 双写（`window.xxx=` 降至 17 处）
- **新建 `ui/session-time.js`（20 行纯状态 ESM 模块，零库零 `window`）**：以模块闭包 `_time` 对象持有 `{ Y, M, D, hr, mn }`，导出 `getSessionTime()` / `setSessionTime(Y, M, D, hr, mn)`。主文件在 `doPan` 更新时间处和模块初始化处用一次 `setSessionTime(Y, M, D, hr, mn)` 替代原先 5 行 `window.Y=Y...` 双写（共删两处 10 行双写赋值）。
  - 消费方改显式读取：`qimen_mingli.js` 中全部 19 处代码里的 `window.Y/M/D/hr/mn` 读取改为 `_st().Y` 等（`import { getSessionTime as _st }`，注释保持原样不被替换污染）；`qimen_bazi.js` 中读取 `window.Y` 等的逻辑改为 `getSessionTime()`；主文件自身 `jinkou-panel` 的 `getTime` 注入也从读 `window.Y` 改为直接读局部变量 `Y`。测试脚本与基准脚本原先均不读 `window.Y` 等键，故运行时 `window.Y/M/D/hr/mn` **彻底不再产生**。
- **`window._mlData` 单一数据源收归 `qimen_mingli.js`**：
  - `qimen_mingli.js` 内新增私有 `let _mlDataCurrent = null` 与导出 `getMingliData()` / `setMingliData(d)`，模块内部 13 处 `window._mlData` 读写改为直接读写 `_mlDataCurrent`；
  - 主文件 `doMingli` 写入改 `setMingliData(data)`，按钮分发与 `isMl` 判定的 4 处读取改 `getMingliData()`；
  - `ui/storage-panel.js` 两处回放赋值 `window._mlData = d2 / null` 改为通过注入的 `setMingliData(d2 / null)`（主文件注入该函数引用）；
  - 只读消费者收口到铁律允许的调试对象：主文件末尾在 `window.__debug` 上挂 `getMingliData` 读取函数，`scripts/core-baseline.js` 的命理快照 `ml` 字段与 `ui-outer-ring`/`ui-storage-compat` 两个测试中的只读断言改调 `w.__debug.getMingliData()`（读取的是同一个数据对象引用）。`window._mlData` 不再挂载。
- **验证与统计**：`test/ui-no-global-bridges.test.mjs` 补充断言 `w.Y/M/D/hr/mn` 与 `w._mlData` 全部为 `undefined`。`npm test` 全绿（**46 项** `node --test`、66 项全字段基准零漂移——含 `ml` 字段走新读取器后逐字段一致、27 盘快照、eslint 0 errors / 61 warnings）。主文件 `yinpan_app.js` 为 **958 行纯 ESM**，`window.xxx =` 赋值降至 **17 处**（14 个不同键，初期 125 处累计减少 108 处）。

### 第 27 轮：主文件 `window` 赋值彻底归零，跨模块 `window` 互传基本肃清
- **新建 `ui/pan-state.js`（约 24 行纯状态 ESM 模块）**：统一管理当前盘面共享视图字段（`palaces`/`kongGongs`/`maPosId`/`sizhuObj`/`yueJiang`/`shiZhi`/`isYin`/`nongliFull`），导出 `panState()`（读取当前状态对象）与 `setPanState(patch)`（写入更新）。
  - 主盘 `renderPan`、命理 `doMingli`、心盘 `xinpan-panel.js` 的 `renderXinpan` 原先写 `window._palaces = ...` 等位置全部改为 `setPanState({...})`（命理宫格填充先组局部对象 `_mlPals` 再一次 `setPanState` 写入）；
  - 主文件注入给 `outer-ring`（`getPalaces`/`getShiZhi`/`getIsYin` 等）、`storage-panel`（`getNongliFull`/`getPalaces`）、`palace-dialog`（`getPalace`）和 `xianhou-mark` 的读取器全部改读 `panState().xxx`，不再读 `window`；
  - `xinpan-panel.js` 删除了从未有任何赋值的死分支 `window._rawBg`（原第一阶段退役 `window._raw` 后该分支已恒不可达）。
- **函数入口与测试/基准读取统一收口到唯一调试对象 `window.__debug`**：
  - 主文件原先单独挂在 `window` 上的 `doPan`、`setPanType`、`toggleJinKouJue`、`toggleDiBaShen`、`toggleRenBaShen` 五个函数不再单独挂 `window`，改为在文件末尾统一 `Object.assign(window.__debug, { doPan, setPanType, toggleJinKouJue, toggleDiBaShen, toggleRenBaShen, getMingliData })`（`__debug` 由先执行的 `ui/index.js` 创建，函数引用与语义完全不变）；
  - `ui/index.js` 在 `__debug` 初始对象上增加 `panState` 只读访问器函数（供基准脚本与测试只读查看盘面状态）；
  - 同步更新 `scripts/core-baseline.js`、`scripts/snapshot.js` 和 **8 个测试文件**：`w.setPanType(`/`w.doPan(`/`w.toggle*(` 调用改走 `w.__debug.*`；`w.window._palaces`/`w._kongGongs`/`w._maPosId`/`w._sizhuObj` 只读读取改走 `w.__debug.panState().palaces` 等。
- **零散 `window` 变量清理与安全收窄**：
  - 穿壬布局 resize 监听引用缓存 `window._crLayoutPrev` 改为主文件模块私有局部变量 `let _crLayoutPrev = null`；
  - 宫位解释弹窗的数据表读取器由任意动态全局索引 `getDataTable: (name) => window[name]` 收窄为**白名单映射**（从 `palace-dialog.js` 正则提取实际使用的 11 个 `*_FULL`/`WUCHENG_*`/`GEJU_81` 表名生成映射，每次调用动态读取 `window.<表名>` 以兼容 `gong_detail_data.js` 懒加载后赋值，禁止探测其它任何 `window` 属性）。`window.GONG_FULL` 仅保留作为懒加载外部数据脚本 `gong_detail_data.js` 自身的加载完成标志与数据源。
- **全项目 `window` 审计结果**：扫描 `yinpan_app.js`、`qimen_bazi.js`、`qimen_chuanren.js`、`qimen_mingli.js` 及全部 `ui/*.js`（剥注释），除浏览器原生 API（`addEventListener`/`innerWidth`/`localStorage`/`matchMedia` 等）、宿主平台桥（`__TAURI__`/`Capacitor`）、历法库 `window.tyme`、唯一调试对象 `window.__debug` 与懒加载数据表外，**自有代码之间已无任何 `window` 业务状态或函数互传**！主文件 `window.xxx =` 赋值从初期 **125 处降至 0 处**。
- **验证**：`test/ui-no-global-bridges.test.mjs` 扩充断言：`window` 上 14 个旧函数/状态键全部 `undefined` 且对应入口在 `__debug` 可调用。`npm test` 全绿（**46 项** `node --test`、66 项全字段基准零漂移、27 盘快照一致、eslint 0 errors / 61 warnings）。主文件 `yinpan_app.js` 当前 **959 行纯 ESM**。

### 第 28 轮：构建/发版脚本版本号断链修复 + 真实 WebKit 严格 CSP 全链路交互回归（第二阶段本机收尾）
- **构建链静态审计（为后续阶段排雷）**：全量检查 `scripts/*.sh`、`*.mjs`、`*.js` 和 `.github/workflows` 是否残留已删除旧文件（`qimen_boot.js`/`qimen_click_tips.js`/`legacy-globals.js` 等）引用——结果 **0 残留**；Android 打包 `scripts/build-android.sh` 前端走 `npm run build:bundle` 拷 `www/` 后 `cap sync`，链路健康。
- **发现并修复版本号提取/同步断链（重要）**：
  - `scripts/build.sh` 的 `prepare_web` 用 `sed` 从 `yinpan_app.js` 提取 `const APP_VERSION` 注入 `?v=` 缓存戳——该常量已在第 23 轮迁到 `ui/about-dialog.js`，原提取会得空值导致版本戳变成 `-g<hash>` 残缺格式。已改为从权威 `package.json` 的 `"version"` 提取（实测输出 `1.5.1`），并更新 `cmd_bundle` 上方过时的「6 个 IIFE 拼接」注释；
  - `scripts/release.sh` 用 `sed` 把发版版本写回 `qimen_app/js/yinpan_app.js` 的 `APP_VERSION`，且 `git add` 列表不含新文件——已把 `sed` 目标与 `git add` 清单同步修正到 `qimen_app/js/ui/about-dialog.js`（**仅编辑脚本文件并做 `bash -n` 语法检查，绝不执行 `release.sh`、不 commit/push**）；
  - 新增版本一致性守护测试：断言 `ui/about-dialog.js` 的 `APP_VERSION` 必须与 `package.json` 的 `version` 相等，防止未来版本号两处脱节。
- **真实 WebKit（MiniBrowser）+ 严格 Tauri CSP 全链路交互回归（隔离 `/tmp` 环境、外部自检脚本、严格 `script-src 'self'` 响应头）**：在真实 WebKit 内用原生 DOM 事件序列完成 **7 大场景**测试并全部通过：
  1. **宫位详情懒加载回填**：主盘宫 4 完整长按序列（`mousedown`→620ms→`mouseup`→`click` 补发被长按抑制器正确消费）→ 宫位解释弹窗打开 → 动态 `<script>` 懒加载拉取真实 `gong_detail_data.js`（258KB）→ 第 27 轮的白名单 `getDataTable` 读取回填正文成功（弹窗 HTML 7,235 字节）；
  2. **存档保存与回放**：底栏保存 → 输入名称 → 保存成功 → 点 radio 切刻盘 → 历史面板切「全部」过滤 → 回放该时盘记录成功自动切回时盘（radio `'1'`）；
  3. **金口诀与地/人八神**：金口诀打开、点宫切地分为 `'6'`、地八神 8 字与人八神 8 字全部正确铺上；
  4. **外圈互斥与移星换斗**：天门地户开启 → 玄女开启顶掉天门地户（互斥正确）→ 玄女关闭 → 移星换斗展开「顺转 1~7 宫」副盘；
  5. **心盘编辑器与自动推算**：宫格点击开编辑器 → 选 5 要素 → 「以此宫推算全盘」→ `panState().palaces.gong4.men === '杜门'` 且宫格 `men4` 显示简写「杜」；
  6. **关于弹窗与键盘快捷键**：关于弹窗显示 `v1.5.1`、`Escape` 键关闭正常（含中途多次 `Esc` 关浮层均正常）；
  7. **全程质量红线**：`securitypolicyviolation` **0 条**、`window.onerror` **0 条**、`localStorage.qimen_errlog` 为 **null**（无任何被 try/catch 吞掉的内部异常）、DOM 内联 `on*` 属性 **0 个**、零散 `window` 全局（`QM`/`__uiModules`/`doPan`/`_palaces`）全部 `undefined`。测完按进程组 PID 清理 MiniBrowser 并删除 `/tmp` 临时目录。
- 最终仓库 `npm test` 全绿（`node --test` 达 **47 项全绿**、66 项全字段基准零漂移、27 盘快照一致、eslint 0 errors）。**第二阶段本机 UI 现代化整理与桌面/WebKit 验证已全部完成并稳定。**

## 第三阶段：Android 实机回归（2026-12-31 起）

### 第 29 轮：Android 实机首轮打包、安装与 WebView 全链路回归（真机全通过）
- **环境探测与设备连接**：本机 JDK 27（`/usr/lib/jvm/java-27-openjdk`）、SDK `/home/wrz/Android/sdk`、Gradle 9.9.4 缓存均就绪；工程 `android/variables.gradle` 已是 **`minSdkVersion = 34` / `targetSdkVersion = 37` / `compileSdkVersion = 37`**（符合铁律二 minSdk 34 基线）。`adb connect 192.168.1.4:5555` 一次连通：真机型号 **`25102RKBEC`（myron）**，系统 **Android 17（SDK 37）**，WebView 内核 **`com.google.android.webview 150.0.7871.181`（Chrome 150）**。
- **严格保护用户现有正式版与存档**：手机原本装有正式包 `com.qimen.yinpan`。本轮**绝不卸载或覆盖正式包**，采取独立包名方案：临时将 `android/app/build.gradle` 的 `applicationId` 改为 `com.qimen.yinpan.modtest`（`namespace` 与 Java 包名保持不变，`android/` 目录被 `.gitignore` 忽略），执行 `bash scripts/build-android.sh --no-deploy` 打 debug 包（**跳过最后推送网页到内网的步骤**，不传 release 不碰 keystore 密码）。**BUILD SUCCESSFUL in 18s**，产出 12MB debug APK，与正式包在手机上共存安装。
- **CDP 实机自动化验证（Node 26 原生 `WebSocket` 零依赖，经 `adb forward tcp:9234` 直连 WebView 调试 socket）**：
  1. **环境与平台桥**：`Capacitor.getPlatform()` 返回 `'android'`，`document.body` 带 `is-mobile` class（原 `qimen_boot.js` 职责迁入 `ui/index.js` 后在真机正常生效），原生分享插件 `Capacitor.Plugins.NativeShare` 桥接存在；
  2. **六盘整盘真实 radio 点击切换**：刻盘、心盘、山向（丁山癸向阴遁7局）、穿壬（阳遁9局伏吟）、命理（生肖马）、时盘（阳遁9局）全部正确排盘，DOM 内联 `on*` 事件属性全为 **0**；
  3. **金口诀与八神**：真实点击打开金口诀面板、点宫切地分为 `'7'`、地八神与人八神各 8 字全部正确渲染，再点关闭复原；
  4. **心盘编辑器与自动推算**：点击宫格开编辑器 → 选 5 要素 → 点自动推算 → `panState().palaces.gong4.men === '杜门'`，宫格显示简写 `'杜'`；
  5. **老用户 `localStorage` 历史存档兼容实机验证（铁律唯一边界）**：先切到刻盘（让当前默认过滤不是命理），通过 CDP 在**测试包**的 `localStorage['qimen_saved']` 写入模拟早期版本的命理存档（`params` 无 `gender`/`name`，仅 `html` 文本节点含 `<span id="name">老李</span><span id="gender">女</span>`），打开历史面板切「全部」过滤并点击回放——**自动切到命理盘（radio `'6'`）、输入区恢复姓名「老李」、重算出的 `mlData.gender === '女'`**！老格式存档在真机 Android WebView 上完整可读；
  6. **真实触屏事件与保存**：用 CDP `Input.dispatchTouchEvent` 按屏幕真实 CSS 坐标发送 `touchStart`/`touchEnd` 点击底部「保存」按钮 → 成功弹出「保存排盘」抽屉 → 填入标题点击保存成功写入 `localStorage`；
  7. **真机截图肉眼检查**：`adb exec-out screencap` 截取 1200×2608 真机画面并人工查看——六盘型单选栏、时间选择器、干支五行着色、九宫格门迫/入墓/空亡/马星/暗干标记、三行功能按钮矩阵、底部固定栏与手势安全区全部排版整齐、视觉无漂移；
  8. **全程质量红线**：`window.onerror` 为 0、CDP `Runtime.exceptionThrown` **0 条**、`window.__testUnhandled` **空数组**、`localStorage.qimen_errlog` 为 **null**。
- **测后干净还原**：卸载测试包 `com.qimen.yinpan.modtest`（`am force-stop` + `uninstall`），确认手机 `pm list packages` **只剩原正式包 `com.qimen.yinpan` 未受任何影响**；移除 `adb forward` 端口映射，用备份恢复 `android/app/build.gradle` 的 `applicationId "com.qimen.yinpan"`，删除全部 `/tmp` 临时脚本与截图；回仓库重跑 `npm test` **47 项单测全绿、66 项基准零漂移**。

### 第 30 轮：Android 特有系统能力真机回归（原生分享、后台恢复、深色模式、返回键现状记录）
- 继续沿用**独立测试包 `com.qimen.yinpan.modtest`**（不覆盖用户正式版 `com.qimen.yinpan`），测试完彻底卸载清理。
- **原生分享插件 `NativeSharePlugin.shareFile` 端到端实测（通过）**：
  - CDP 调用 `Capacitor.Plugins.NativeShare.shareFile({ data: <JSON字符串>, name: 'qimen_r30_test.json' })` → Promise 正常 **resolve `{ ok: true }`**（无 reject）；
  - `adb shell run-as` 读取测试包私有目录 `cache/share/qimen_r30_test.json`：文件真实写入（111 字节），内容与传入 JSON **逐字节 100% 一致**；
  - `dumpsys activity` 确认当前前台 Activity 变为系统原生分享选择器 **`com.android.intentresolver/.ChooserActivity`**；按一次系统 Back 键后前台正确回到测试包 `MainActivity`（FileProvider 占位符 `${applicationId}.fileprovider` 授权链路正常）。
- **切后台（HOME）再恢复前台（通过）**：排定 `2024-11-08 14:25` 时盘并写入页面内存标记 `window.__aliveMark` → 按 HOME 退到系统桌面 `com.miui.home` → 重新拉回前台：`aliveMarkPreserved: true`（**页面未重载**）、时间选择器保持 `2024-11-8-14-25`、盘面保持 `2024-11-08 14:25` 立冬阴遁局，`qimen_errlog` 为 `null`。
- **深色模式切换与恢复（通过）**：记录手机原夜间模式为 `no` → `cmd uimode night yes` → WebView CSS 变量自动切换为深色主题（`--c-bg: #1a1a2e`、`--c-text` 浅色、`body` 背景 `rgb(26,26,46)` 文字 `rgb(230,230,240)`），因 `AndroidManifest` `configChanges` 含 `uiMode` **Activity 与页面均未重载**（内存标记仍在），`qimen_errlog` 为 `null`；真机截屏肉眼确认深色下文字清晰、五行色与门迫红字对比度好、**状态栏时间/电池等图标在深色下呈白色清晰可读**。测后已将手机夜间模式恢复为原值 `Night mode: no`（用 `trap` 兜底保证中途异常也能恢复）。
- **系统返回键（Back）现状记录（非崩溃、非 bug，列为待用户拍板项）**：打开 Web 内弹窗后按系统 Back 键，测试包进程 PID 保持不变（未崩溃未杀进程），但 App 直接退到手机桌面（`topResumedActivity` 变为系统 Launcher）——即 **Capacitor `BridgeActivity` 默认 `moveTaskToBack` 行为，没有先关闭 Web 内弹窗**。属产品现状交互，本轮未改动；是否改为「有弹窗先关弹窗、无弹窗再退后台」待用户拍板。
- **真机自动化调试经验（已记入 AGENTS.md）**：连接 WebView CDP 的 `fetch`/`WebSocket` 必须设置硬超时（`AbortSignal.timeout` + 进程级定时器强制退出），防 App 退后台休眠时 socket 半挂起造成脚本无限等待；长时间运行的构建+装机脚本不要在末尾把「恢复环境 trap」与易阻塞的 CDP 测试混在同一 bash 进程里（避免超时杀进程时 trap 提前卸载正在调试的包导致后续步骤报 Activity 不存在）。分步 <30s 短脚本执行最稳。
- 测试后手机 `pm list packages` 仅剩原正式包 `com.qimen.yinpan`，夜间模式恢复 `no`，无残留 `adb forward`，本地 `build.gradle` 恢复原 `applicationId`，回仓库 `npm test` **47 项全绿、66 项基准零漂移**。**第三阶段 Android 实机核心回归全部通过。**
