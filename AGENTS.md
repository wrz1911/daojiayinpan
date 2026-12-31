# 奇门排盘(道家阴盘)项目记忆

> 项目: 道家阴盘奇门遁甲(六盘: 时/刻/心/山向/穿壬/命理) · 作者 地天泰 · 仓库 github.com/wrz1911/daojiayinpan
>
> 现行技术细节参考在 `docs/memory/`，已废弃方案与演进流水在 `docs/history/`（日常不必读）：
> - [构建/环境/发布参考](docs/memory/build-env.md) — 工具链版本矩阵、CI、签名、Android/Cap 9 构建细节、npm 与对拍工具
> - [UI/交互/CSP 参考](docs/memory/ui-ux.md) — 零内联 CSP 与模块化现状、手势矩阵、信息表与状态开关规范、验证手法、存档规则
> - [历史归档 docs/history/](docs/history/README.md) — 废弃方案与 [大事记](docs/history/journal.md)

---


## 北极星升级目标与阶段边界（2026-12-31 用户拍板）

- **升级 = 重构**：本项目是 LLM 大规模应用前就存在的老项目（后被 LLM 整理合并历史），早期积累了大量不合理结构。本次重构在**术数算法/公式、排盘结果、既有功能与用户历史存档不变**的前提下，把源码升级为现代原生 JS 轻量应用；**UI 美化放到最后单独阶段做**（早期前端未美化）。
- **设计理念**：借鉴作者 C++ 项目分层规范 `~/jing/libliui/docs/APP-LAYERING.md` 的**理念**——领域算法与界面解耦、值对象交付、显式输入与单向状态流、错误显式不静默回退、纯逻辑 headless 可独立验证。**只取理念不照搬 C++ 类模板语法，且按小项目体量轻量化落地**（不引入前端框架 / Store 库 / TS 重写，不搞过度分层；仍用纯原生 + esbuild 打成单个轻量 bundle）。
- **层次术语约定（纯前端项目无服务器后端）**：
  - **「后端底座」= 核心计算与规则领域层**：常量表、排盘/规则纯函数（奇门时/刻/山向、穿壬、八字、命理大运流年、金口诀、玄女16诀、神煞计算等），输入显式参数对象，输出**纯数据对象**（不拼 HTML/颜色 `<span>` 标签、不碰 DOM、不依赖隐式 `window`）；**不是 Tauri 的 Rust 层，也不是服务器后端**。
  - **「UI 前端」= 界面展示与交互层**：HTML/DOM 渲染、事件绑定与页面交互、CSS 样式。
- **阶段推进现状（2026-12-31 核对）**：第一阶段（核心计算底座 `core/`）、第二阶段（UI 前端层 ESM 模块化重构）、第三阶段（Android 实机回归）与视觉玉青美化均已完成落地；**当前处于长期体验打磨与整体 Code Review 治理阶段**（围绕用户边用边提的具体反馈细化交互丝滑度、视觉细节与死代码/旧写法清理）。
- **发版与推送后置不变**：未经用户明确发版指令，**不主动 push、不推 tag、不触发远端 CI**；日常测试优先用 **Android 模拟器（`emulator-5554`，`-gpu lavapipe`）**，经用户授权可将测试包 `com.qimen.yinpan.modtest`（「星枢测试版」）**静默 `install -r` 推真机**（绝不启动弹窗、绝不碰正式包）。

---

## 两条不变铁律（应万变，不再加第三条）

> 原则管方向，测试与 lint 管底线；其它具体细则交由 ESLint 与基准测试脚本自动执行，不堆条文。

### 铁律一：Agent 可维护性（为改代码的人与 AI 而写）

让 Agent 改任一功能时能在少量文件内读全上下文、显式看懂依赖、改完一条命令自证未破坏功能，改一处不会静默波及另一盘型。执行判据：

- **小文件一次读全**：单模块 200～600 行为宜，硬上限 1000 行（超了说明职责该拆）。改某模块前必须完整读完该文件。
- **显式依赖、禁 `window` 互传**：跨模块引用一律 `import/export`；禁止用 `window.xxx` 做模块间传值或隐式共享状态（调试全局只集中在入口文件一个 `window.__debug = { ... }` 对象里）。
- **单一数据源**：常量表全项目仅一份（不复制表）；当前盘型/时间/开关状态只在一处状态模块维护（禁闭包与 `window` 双写同步）；业务数据只从领域函数返回值读取，**禁止用正则从 DOM / `innerHTML` / HTML 字符串里反抠业务数据**。
- **领域纯函数与显式错误**：计算/规则函数不碰 DOM、不读写 `localStorage`、内部禁止偷偷 `new Date()` 取系统时间（需要「当前」显式传 `now` 参数），参数与返回值写 JSDoc 结构注释；**错误显式不静默**——非法输入返回/抛出带「字段+实际值+原因+建议」的错误，严禁空 `catch` 吞错或 `parseInt(x) || 27` 把非法值悄悄改成默认日期排错盘。
- **盘型差异集中配置，可一键自证**：各盘型的能力（是否支持自选局、长短按行为、默认开关）集中在一张盘型能力表，不散落裸数字 `panType === N` 分支；切盘统一重置状态，**严禁 `location.reload()` 暴力刷新**。改完必须跑测试/基准比对全绿，禁止只靠「肉眼看差不多」验收。

### 铁律二：零旧平台包袱，吃尽新红利（为现代运行环境而写）

> 运行基线：Android **`minSdk 34`（Android 14）** 起步（客户设备均在 14+，作者参考机已 Android 17 / API 37）；Linux 桌面用现代 **WebKitGTK 4.1 / GTK3 最新栈**；网页端面向现代浏览器内核。**标准 Stage 4 + 目标内核实测支持的新能力，一律原生用透。**

- **原生使用现代 JS 与 CSS 红利**：直接原生用 `import/export`、解构/展开、模板字符串、`Set` 集合运算（`difference`/`intersection`/`union`）、`Object.groupBy`、不可变数组 `toSorted/toReversed/with`（禁止就地改共享数组）、`structuredClone`、`Map.getOrInsertComputed`、`Promise.try`、JSON `import attributes`（`with { type: 'json' }`）等实测支持的新能力；CSS 原生用 `@layer`、`:has()`、原生嵌套、`@container` 容器查询、`subgrid`/`gap`/`clamp` 等现代能力替代手算像素对齐与 `!important` 战争。
- **现代构建与 lint 目标（已切换落地，严禁回退）**：esbuild `target: 'esnext'`（让新语法直接透传，esbuild 不认字面 `es2026`）与 ESLint `ecmaVersion: 'latest'` 均已生效，不得退回 `es2020`。
- **禁止兼容垫片与入乡随俗**：不引 polyfill、不写「老 WebView 不支持就用旧 API 模拟」的分支、不堆过时 CSS 前缀与回退；重构到哪块就用现代写法写哪块，不因旧代码是 `var`/`+` 拼接就跟着写旧风格。
- **工具链保持最新正式版**：Rust stable、Node LTS、JDK、Gradle/AGP、Capacitor、Tauri、Ubuntu runner 与 CI Actions 保持最新正式线（不盲目上 alpha/beta/rc，不用引擎未实装特性如当前 V8 未实现的 `Math.sumPrecise`）。
- **唯一边界：不丢老用户存档**：不背旧平台包袱 ≠ 可破坏用户数据。老用户手机 `localStorage` 历史记录必须可读；若数据结构需升级，在存储入口写集中的格式转换函数一次转净，不在业务代码里撒 `if (老字段)` 兼容碎片。

---

## 重构地基与规则准绳（第一阶段：稳核心计算底座）

- **本机快速调试已就绪**：`npm run dev`（网页热重载 `127.0.0.1:1450/qimen_app/yinpan.html`，不推内网）、`npm run dev:desktop`（Tauri debug 窗口热重载，改 JS/CSS 不重编 Rust，退出自动回收子进程）。推内网旧流程改名为 `npm run dev:lan`。
- **ESM 打包已打通（2026-12-31）**：统一打包器 `scripts/bundle.mjs`（`build.sh bundle` 与 `dev-local.mjs` 共用），用 esbuild `stdin import` 依赖图 + `bundle: true` + `format: 'iife'` + `target: 'esnext'` 打成单文件 `qimen_app/js/qimen_bundle.min.js`（HTML 与测试加载方式不变）。**新模块可以直接写 `import/export`**；存量经典 IIFE 脚本列在 `bundle.mjs` 的 `LEGACY_ORDER` 中按序执行；已转纯 ESM 的文件（`qimen_bazi.js`、`qimen_chuanren.js`、`qimen_mingli.js`）已从 `LEGACY_ORDER` 移除，改由顶层 `export` 并通过消费者显式 `import` 自动进入依赖图（esbuild 自动 tree-shake 未被 import 的备用导出）。ESLint 已切 `ecmaVersion: 'latest'`、`sourceType: 'module'`。
- **回归底线已建好（一键 `npm test`）** = `bundle.mjs` 重建 + `snapshot.js`（27 盘轻量快照）+ `core-baseline.js`（**66 项**全字段核心基准 `docs/snapshots/core-baseline.json`，含时/刻/心/自选局/山向页面盘、穿壬/命理页面盘、引擎 13 副盘原始返回，以及引擎 `qimenChart` / `chuanRenChart` 纯数据接口原始返回，`isDeepStrictEqual` 深比对；`capture()` 已含 `tipText` 采集 `#tip` 文本，防 `try/catch` 把运行时异常吞进提示框而基准漏报）+ `eslint`（**0 errors**，覆盖根目录与 `core/`、`ui/` 子目录；2026-12-31 整体 review 清理后 warnings 已从 61 一路清至 **0（0 errors / 0 warnings）**，基线正式收紧为 **0 errors / 0 warnings 零警告守门，严禁新增 warning 或用 eslint-disable 掩盖**）。
- **领域层目录 `qimen_app/js/core/`（纯 ESM、纯数据、零 DOM/window）已开建（2026-12-31 第一刀完成）**：
  - `core/package.json` 声明 `{"type":"module"}`，因此 `core/` 下 `.js` 可被 `node --test` **直接 import**（不经打包器）单测；根 `package.json` 不加 `"type"` 以免破坏 CJS 测试脚本。
  - 领域模块清单：`core/constants.js`（纯数据常量唯一源）、`core/calendar.js`（tyme 唯一入口）、`core/qimen-engine.js`（时/刻 `qimenChart` 纯数据无 `raw`）、`core/shanxiang-engine.js`（山向 `shanxiangChart(deg, year)`）、`core/bazi-shensha.js`（神煞 `shenShaOf/baziYunShenSha` + 唯一十神表 `SHISHEN_ABBR`）、`core/bazi-engine.js`（`baziChart/baziXiaoYun/baziLiuYue/Ri/Shi`，**无 `ganColor/zhiColor`**）、`core/bazi-dayun.js`（`computeBaZiDaYun` 已归位八字领域，**`qiYunDesc` 为无标签纯文本**、新增 `jiaoYunGan/Month/Day` 纯数据、不返回函数）、`core/chuanren-engine.js`（`chuanRenChart` 纯函数，用神解析按拍板未动）。
  - 新落地模块补充：`core/jinkou-engine.js`（金口诀 `jinkoujueChart`/神煞/遁法/地分/阴课/六亲等纯计算，已对拍 `rule_oracle.json` 6 例全等）、`core/aux-deities.js`（地/人八神与玄女映射纯函数）、`core/mingli-engine.js`（`mingliChart` 纯数据组装，**内部不写 `window._palaces`/`_sizhuObj`**，由 UI 控制器 `doMingli` 写入全局状态；`opts.nowYear` 必传）。
  - 新增 `core/palace-rules.js`（四害/门迫标记 `recalcPalaceMarks` 与不可变移星换斗 `rotatePalaces`，以及唯一 `MU_RULES/XING_RULES/XM_RULES` 表；旧 `recalcColors/applyZhuan` 保留薄包装供存量调用）与 `core/xinpan-engine.js`（心盘纯推算 `computeXinpanFill` + `xpBuildFw`，无全局/DOM 副作用；主文件 `autoFillXinpan` 瘦身为 ~25 行 UI 薄适配器）。
  - **第一阶段核心计算底座已完结**：时/刻、山向、心盘推算、穿壬、八字/大运/神煞/流月日時、命理组装、金口诀、八神/玄女映射、四害/门迫/移星换斗全部收口进 `core/`（**13 个纯 ESM 模块**）。后续第一、二、三阶段均已完成，进入长期打磨与 Review 治理。
  - **山向双实现已合一（2026-12-31）**：`core/shanxiang-engine.js` 统一导出 `shanxiangChart` 及 `shanJuYinYang/getJu/getIsYin/getHuangQuanFull/SHAN_XIANG_DATA`；`doPan` 山向分支原 70 行内联手写公式与 `renderShanXiangPan2` 内部 45 行重复暗干重算**已全部删除**，主盘直接取 `shanxiangChart(deg, year)[6]`（中心项 offset=0）交 `renderShanXiangPan2(it, sxYear)` 渲染。已用冷启动直进山向 **1080 组（360° 逐度 × 3 年）`panWrap.innerHTML` 逐字节比对证明 0 差异**（注意主盘值符显示为「天X」不带星，而 13 副盘选局面板显示「天X星」带星，两者保持原样）。
  - **禁用 `location.reload()` 已落地**：原 `setPanType`/`doPan` 在金口诀开启切盘时用 `location.reload()` + `sessionStorage._jkPendingPan` 整页刷新跳盘，已改为幂等 `_closeJinKouPanel()` 原地移除面板 DOM 与重置面板状态（不刷新页面、不丢用户已选时间；`yinpan_app.js` 代码体零 `location.reload`）。
  - **`nowYear` 显式传参契约**：`core/` 内 `baziChart(opts)` 与 `computeBaZiDaYun(opts)` **强制要求显式传整数 `opts.nowYear`**（不传抛 `TypeError`，内部零 `new Date()`）；旧 `window` 桥已退役, UI 调用方一律显式 import 并传 `nowYear: new Date().getFullYear()`。`qimen_bazi.js`（220 行）与 `qimen_chuanren.js`（344 行）已瘦身为**纯 UI 渲染模块**。
  - **lint 覆盖纪律**：`npm run lint` = `eslint --no-warn-ignored qimen_app/js/*.js qimen_app/js/core/*.js qimen_app/js/ui/*.js qimen_app/js/ui/**/*.js`（历史参照旧文件 `qimen_constants.js`/`qimen_engine_min.js` 列入 eslint `ignores` 不参与活跃模块 lint）；`eslint.config.js` 对 `core/*.js` **不注入任何项目自定义 window 全局**（强制 `no-undef` 显式 import）。
  - **过渡桥 `legacy-globals.js` 已删除（第 24 轮）**：`window.QM` 与 `QM.wxSpan` 桥接彻底退役——常量 `QM` 一律 `import { QM } from './core/constants.js'`，五行着色 `wxSpan` 一律 `import` 自 `ui/grid-view.js`；唯一调试全局 `window.__debug`（挂 `qimenChart/shanxiangChart/chuanRenChart/jinkoujueChart`）统一在 `ui/index.js` 安装。任何文件调用 `core/` 函数一律顶层 `import`，禁止重新挂 `window.QM` 或 `window.__uiModules` 中转。
  - 前端 `renderPan(engineData)` 已改为直接消费引擎 `pals` 结构化数据（删除 87 行 `<td>` 正则反抠）；`window._raw` 已全项目退役（天门地户/`shen12` 改读 `_qrData`/`_sizhuObj`）。
  - `core-baseline` 与 `node --test test/*.test.mjs`（全量测试数与测试文件数随开发递增，**现行以 `npm test` 实跑输出为准**：2026-12-31 最新为 **103 项测试、31 个测试文件**，含独立 UI 组件单测、集成测试与金口诀对拍 `rule_oracle`）已固化纯数据契约(66 项全字段基准)（含手册向量 A~D 断言、新旧引擎 2000 组随机对拍、500 组山向对拍、领域源码零 window/DOM/HTML 静态检查）。
  - 旧 `qimen_constants.js` 与 `qimen_engine_min.js` **已不进 bundle**；本仓测试与对拍已完全不依赖磁盘旧文件：`core-engine`/`core-bazi-chuanren`/`core-jinkou-mingli` 的参照实现统一经 `git show <冻结commit>:...` 读取（`core-engine` 另加 SHA256 指纹断言），`scripts/parity` 的 ours 侧经 `scripts/parity/ours-core.js` 直接动态 `import` 当前 `core/` ESM 引擎。磁盘上的两份旧文件仅因隔壁 `yinpanqimen-qt/tools/gen_rule_oracle.cjs` 重生成 `rule_oracle.json` 时仍按文件名从磁盘读取而暂留（待隔壁脚本改为读冻结 git 基线后即可物理删除，已向用户说明）。
  - 老 WebView 垫片退役：`needJsSquare`（原 3 份 `aspect-ratio` JS 量宽回写兜底）与金口诀 `_jkFitFont`（`clamp` JS 计算 + resize/orientationchange 全局监听写内联字号）已全部删除；宫格正方形统一由 `.pan-cell{aspect-ratio:1/1}` 保证，金口诀字号阶梯由 CSS 原生变量 `--jk-fs/--jk-if/--jk-cf: clamp(...)`（`:root`）承接。
  - 注意 `core-baseline.js` 的 `collect()` 末尾 `JSON.parse(JSON.stringify(cases))` 不可删（规整 jsdom realm 数组原型，防 `isDeepStrictEqual` 误判）。
- **排盘规则权威文档与冻结基准（在 C++ 项目 `yinpanqimen-qt` 中，只链接引用不整段复制，避免两份规则文档漂移）**：
  - **本仓库底座准绳与拍板变更记录：[`docs/core-rules.md`](docs/core-rules.md)**（含 2026-12-31 用户三项拍板：①穿壬默认贵人改「自动」按昼夜/刻支取贵且手动可覆盖；②用神解析暂保持旧 JS 现状不改；③门迫 `MEN_PO`/`mp` 硬 bug 与命理漏传 `minute` 硬 bug 已修并更新基准——底座统一用 `isMenPo` 门克宫、废弃旧 `mp` 键；`shanxiangChart(sxDeg, sxYear)` 参数为度数在前年份在后）。
  - 规则手册：`/home/wrz/jing/yinpanqimen-qt/docs/QIMEN-MANUAL.md`（第一章人读口径与易错点；第二章 2.1～2.13 LLM/程序版伪代码、2.5 不变量断言、2.6 测试向量 A~D、2.7 已知历史口径差异、2.10~2.13 刻/心/山向/穿壬精确规则）。
  - 冻结规则基准：`/home/wrz/jing/yinpanqimen-qt/tests/data/rule_oracle.json`（由本仓库 `v1.5.1` commit `3b3113f` 经 `tools/gen_rule_oracle.cjs` 的 Node `vm` 沙箱生成，覆盖时 6/刻 3/山向 3×13/穿壬 4/命理 3/神煞 4/金口诀 6；2026-12-31 实测当前 JS 升级 tyme 1.5.7 后对其 **29/29 组全字段一致**）。
  - 常量首步去重已完成（8 个相等表合一为 `QM.*` 引用）；**4 个同名不同值不可合并**：`SHEN`/`SHEN_ABBR`（`QM` 用「螣蛇」、主文件局部用「腾蛇」）、`XING`（`QM` 数组 vs 局部全名映射对象）、`ZHI2G`（`QM` 数组 vs 局部地支映射对象）。

---

## UI 前端层现行规范（第二阶段重构已完结，约束长期有效）

> 历史分轮重构台账已归档至 [`docs/history/ui-refactor.md`](docs/history/ui-refactor.md)（仅作过程追溯，勿按其中旧快照执行）；现行交互与视觉规范见 [`docs/memory/ui-ux.md`](docs/memory/ui-ux.md)。

- **UI ESM 目录 `qimen_app/js/ui/`**（含 `package.json {"type":"module"}`，UI 组件可被 `node --test` **脱离主应用直接 import 测试**）：
  - `ui/` 模块之间**直接 `import/export`**；`ui/` 内部**严禁生成内联 `onclick`/`onchange` 等事件属性字符串**，事件一律用原生 `addEventListener` 或容器事件委托（在 Tauri CSP 下原生可用，不依赖 `rebind`）；
  - `ui/palace-dialog.js` 等纯组件通过 **`createXxxDialog(deps)` 依赖注入**（数据/回调由调用方显式传入），组件内部**零 `window` 引用**（`ui/palace-dialog.js` 已有源码无 `window`/无 `on*=` 的测试断言）；
  - 跨模块调用一律在文件顶层显式 `import` ESM 导出函数（原过渡命名空间 `window.__uiModules` 已于第 24 轮彻底删除）；主文件 `yinpan_app.js` 为精简装配入口（现行 **862 行**，硬上限 1000 行），仅保留少量内部薄包装函数供既有调用点复用。
- **Android 系统返回键已接入关闭栈**：原生 `MainActivity` `OnBackPressedCallback` 调用 `window.__uiHandleBack()`，经 `ui/dismiss-stack.js` 先关最上层弹窗/抽屉，全部关完才走系统返回。
- **`rebind` 已彻底退役删除（2026-12-31）**：全项目内联 `onclick`/`onchange`/`onkeydown`/`oninput` 已清零；`qimen_boot.js` 已于第 24 轮删除（Android `is-mobile` 标记并入 `ui/index.js`，`window.tyme4j` 别名退役、调用处改 `import { tyme } from 'core/calendar.js'`）。**严禁在 HTML/模板中再写内联 `on*=` 属性**（Tauri CSP 禁 `unsafe-inline` 会直接失效），统一用原生 `addEventListener` 或事件委托；已有 `test/ui-no-inline-events.test.mjs` 自动拦截。
- 已完成模块：`ui/palace-dialog.js`（宫位解释弹窗）、`ui/grid-events.js`（宫格短按统一事件委托，排除副盘）、`ui/grid-view.js`（共享九宫格 `buildPaipanGrid` 与纯着色函数 `siHaiSpan/colorSpan/wxSpan/anGanColor`）、`ui/xinpan-editor.js`（心盘宫位编辑器与局数弹窗）、`ui/term-tip.js`（术语释义词条与弹窗；原 `qimen_click_tips.js` **已删除**）。 `ui/replay-sync.js`（存档回放内存 `panState`/外圈缓存同步，保持非命理屏幕 `r.html` 快照不变）、`ui/import-guard.js`（备份导入 DOM 级 XSS 清洗与参数/心盘字段白名单重建）、`ui/gentle-scroll.js`（程序化延迟自动滚动：延迟窗口内用户触控/滚轮/按键立即取消，同组互斥，`scrollBehavior()` 在 reduced 模式下用 `'auto'` 替代平滑滚动）。 宫格行高同步与阴干对齐统一收口于 `ui/grid-align.js`（`syncPanRowHeights`/`alignYinGan`/`fixYinGanAlign`/`scheduleYinGanAlign`，供主盘、移星换斗、向角度选局、命理四处复用，字号参数显式区分；全项目 JS 不再含 `aspect-ratio` 检测垫片）。标记四害/门迫统一用 `core/palace-rules.js` 的 `recalcPalaceMarks`（旧 `recalcColors` 名称已废）。
- **显式 `import` 已打通到存量 UI 文件**：`qimen_bazi.js`、`qimen_chuanren.js`、`qimen_mingli.js` 已在各自 IIFE 外顶层 `import` 直引 `core/` 与 `ui/` 模块（含 `termSpan`、`qimenChart`、`computeBaZiDaYun`、`baziChart`、`baziYunShenSha`、`baziLiuYue/Ri/Shi`、`tyme`）；八字/大运/神煞/流月日時等函数均显式 `import` 自 `core/`（`legacy-globals.js` 已删除）。需要 `nowYear` 的 `core/` 纯函数在 UI 调用处显式写 `nowYear: new Date().getFullYear()`。
- **后续原则**：任何文件调用 `core/` 领域函数或 `ui/` 组件，一律**顶层 `import`** 直接引用（严禁新增 `window` 函数中转）。

---

## 项目概况（工具链已全线最新，2026-12-31）

- **唯一开发环境**：本机 Linux `/home/wrz/jing/daojiayinpan`（原生 Arch Linux KDE Wayland，非 WSL）。不做 Windows 本地适配与回归；CI `windows` job 保留给用户发 exe。
- **技术形态与版本**：纯 HTML+JS → Tauri `2.13.1` 桌面 + Capacitor `9.2.1` Android + GitHub Pages 网页版；Rust `1.101.0`（`rust-version` 声明 `1.92`）、Node `26`（CI 统一）、JDK `27`、Gradle `9.9.4`、AGP `9.5.3`、Android `minSdk 34` / `targetSdk` / `compileSdk` `37`。
- 当前版本 **1.6.0**（`package.json` 与 `src-tauri/tauri.conf.json` 均为 1.6.0；`bundle.mjs` banner 版本读 `tauri.conf.json`，发版 `npm run release` 同步；`versionCode = major*10000+minor*100+patch`）。
- **前端打包现状（现行 ESM bundle）**：`yinpan.html` 静态引用 `css/yinpan_app.css`（本地 `build:bundle` 与 CI 会把 `yinpan_app.min.css` 拷成此名）与 `js/qimen_bundle.min.js`（由 `scripts/bundle.mjs` 用 esbuild 按 ESM `import` 依赖图打包：`format: 'iife'`、`target: 'esnext'`、`minify: true`）；`tyme4ts` 浏览器版并入 bundle 最前，`gong_detail_data.js` 懒加载。Android 本机打包用 `bash scripts/build-android.sh --no-deploy`（Capacitor 9 模板生成 `MainActivity` 与 `NativeSharePlugin`）。
- 网页版线上地址：https://wrz1911.github.io/daojiayinpan/ （发版时由 CI 部署 gh-pages）。

## 仓库与安全/发布操作纪律（非重构风格铁律，长期有效）

1. **CSP 纪律**：不写内联 `<script>`，不新增内联 `onclick/onchange/onkeydown`（Tauri 2 nonce 会禁内联事件）。事件用 `addEventListener` / 容器委托绑定；`bundle.mjs` 保留内联 `<script>` 检查；`rebind` 与 `qimen_boot.js` 均已彻底删除。
2. **入库 bundle 必须重建**：`qimen_bundle.min.js`、`yinpan_app.min.css` 为入库产物，CI lint 会 `npm run build:bundle` 后 `git diff --exit-code` 校验；改 JS/CSS 后必须重建并一起提交。改完直接跑 `npm test`（内含全目录 `npm run lint` 与快照/基准回归，不要只查根目录漏掉 `core/` 和 `ui/`）。
3. **签名与密钥安全**：`qimen-release.keystore`、`qimen-signing.properties`、`.qimen-web-pass`、`android/` 均在 `.gitignore`。keystore 别名 `qimen`，证书 SHA-256 指纹 `5376ae5f…e8a9`（换密码不换私钥已实测一致；换 key 才会让老用户必须卸载）。**任何 keystore 口令、GPG 口令绝不写进仓库文件**。`npx cap sync` 必须从项目根执行。
4. **发布与 Git 纪律**：
   - **不主动 push、不推 tag、不触发 CI**（除非用户明确指示发版/推送）；提交信息不加 `Co-Authored-By`；`git commit` 不接管道（防管道退出码掩盖失败）。
   - **发布前实测确认**：发版前通过本机网页调试、Linux 桌面裸编译或本地 Android release APK 装机实测确认六盘正常、**经用户点头后才 push tag**；CI 安装包是推 tag 后的产物，用于发版后核验，不作发版前验收依据。
   - `.gitattributes` 的 `* text=auto eol=lf` 不能删（保证跨平台入库产物字节一致）。
5. **用户协作偏好与 README 定位**：README 面向用户与开源访客——首屏突出产品定位、玉青徽章、实拍截图、六盘亮点与快速上手，辅以简洁架构概览（可用玉青 Mermaid 图）；冗长内部踩坑流水、内网细节放 `AGENTS.md` / `docs/memory/` 或用 `<details>` 折叠收纳；README 的「开源声明 / MIT / 立场声明」必须保留。优化建议逐项拍板；明确不做：SignPath、macOS 公证（用 README 提示代替）、暗色跟随系统、桌面自动更新、Android 文件化持久化（注：2026-10 历史「不做结构拆分」的旧决定**已被本次 Agent 可维护性模块化重构取代**，不再适用）。

## 构建与本地验证命令

### 桌面原生 Tauri 测试环境：本机 Wayland 直接调试（首选，用户 2026-12-31 21:05 已明确解锁授权）

- **用户最新明确授权**：「可以转回本机的屏幕了，你可以随意用了，还是在本地的 Wayland 好调试」——**本机 KDE Wayland 会话直接启动原生 Tauri App 调试是首选方式**，允许弹测试窗口与截取 App 窗口；远程 `ssh note` 纯内存 headless cage 方案保留为备用（原 note 流程要点见 `docs/memory/build-env.md`）。
- **本机环境参数**：本机是 KDE Plasma（`kwin_wayland`，socket `/run/user/1000/wayland-1`）。后台 shell 默认没有会话环境变量，运行 GUI/截图/DBus 命令前必须显式带：
  `export XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-1 GDK_BACKEND=wayland DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus`
- **标准本机原生实测流程（已全部实测打通）**：
  1. 本机 `npm test` 全绿后按 CI 拷 `web/`（`yinpan_app.min.css` 拷为 `web/qimen_app/css/yinpan_app.css`、`qimen_bundle.min.js`、`gong_detail_data.js`、`yinpan.html`），`cd src-tauri && cargo build --release`（增量约 50s）——release 二进制已内嵌前端资源，直接运行 `src-tauri/target/release/app` 即是最新代码；后台用 `nohup ... >/tmp/qm-native.log 2>&1 &` 启动脱离当前 shell；
  2. **键盘输入必须用 `ydotool`，不要用 `wtype`**：KWin **不支持 `wtype` 的 `virtual-keyboard` 协议**（发键静默失败）；先启动一次守护 `nohup ydotoold --socket-path=/tmp/.ydotool_socket >/tmp/ydotoold.log 2>&1 &`（当前用户在 `input` 组免 sudo），之后每次命令带 `YDOTOOL_SOCKET=/tmp/.ydotool_socket`：
     - 按键：`ydotool key 106:1 106:0`（KEY_RIGHT=106，LEFT=105，ENTER=28，ESC=1，BTN_LEFT=272）；鼠标左键点击用 `ydotool key 272:1 272:0`（不要用 `ydotool click 0x110`）；
     - 打字：`ydotool type -d 25 -- "文本"`（本机旧版只认短参数 `-d` 不认 `--delay`，且字符串前加 `--`）；
     - 相对移动：`ydotool mousemove -- -100 -20`（**负数参数前必须加 `--`**，否则被当成选项报错）；
     - 滚轮：`ydotool mousemove -w -- 0 -8`（向下滚为负，向上滚回顶用正数大值如 `0 30`）；
  3. **截图用 KWin 内部 `ScreenShot2`，不要用 `spectacle`**：本机 `spectacle -f` 与连续调用的 `-a` 都会偶发 `core dumped` 崩溃；`wtype` 亦不可用。已验证稳定方案：用 KWin 一次性 script（`qdbus6 org.kde.KWin /Scripting loadScript <file>` + `start`，在 script 里 `console.info("QMGEOMJSON " + JSON.stringify({handle:String(w.internalId), x:..., y:..., w:..., h:..., cx:Math.round(workspace.cursorPos.x), cy:...}))` 从 `journalctl --user --since "5 seconds ago" --no-pager` 读回）拿窗口 `internalId` 和 `frameGeometry` 与光标坐标；再用 Python `gi.repository.Gio` 调 `org.kde.KWin.ScreenShot2` 的 `CaptureWindow`（D-Bus 路径 `/org/kde/KWin/ScreenShot2`、接口 `org.kde.KWin.ScreenShot2`，参数用 `GLib.Variant.parse(GLib.VariantType.new('(sa{sv}h)'), "('<handle>', {'include-decoration': <true>}, 0)")` 传管道写端 `os.dup(w_fd)`，`call_with_unix_fd_list_sync(name, path, iface, 'CaptureWindow', params, None, 0, 10000, fd_list, None)` 注意第 9 参才是 `fd_list`），读回的是 **raw RGBA 像素**（元数据含 width/height/stride/scale，用 `PIL.Image.frombytes('RGBA', (w,h), raw, 'raw', 'RGBA', stride)` 转 PNG 保存），用 `select` 带超时读管道防 EOF 卡死。**不弹任何截图窗口、不怕遮挡、颜色准确**；
  4. **精准点击坐标映射（已验证误差 ≤1px）**：`CaptureWindow` 截图含四周各 20 逻辑像素阴影边距，截图物理像素 `(px, py)` 对应屏幕逻辑坐标 `sx = frameGeometry.x - 20 + px / scale`、`sy = frameGeometry.y - 20 + py / scale`（scale 通常 1.5）。移动鼠标时用闭环：循环读 `workspace.cursorPos`（记为 `cx, cy`）计算与目标差值 `dx=tx-cx, dy=ty-cy`，`ydotool mousemove -- dx dy` 迭代至 `|dx|,|dy|<=1` 再 `ydotool key 272:1 272:0` 点击；
  5. **读运行中 localStorage 数据**：文件在 `~/.local/share/com.qimen.yinpan/localstorage/tauri_localhost_0.localstorage`（WAL 模式；不确定时遍历 WebKit 进程 `/proc/<pid>/fd` 找 `.localstorage` 链接）。把 `.localstorage`、`-wal`、`-shm` 三个文件拷到 `/tmp` 副本后用 `sqlite3` 查询（value 为 UTF-16LE bytes 用 `.decode('utf-16le')`）；**清理测试数据必须在 App 退出后用 sqlite3 删除测试 key 再重启 App**，否则会被 WebKit 内存回写覆盖。测试结束务必清理自己创建的测试存档与 `~/Documents/qimen/backups.json` 测试备份，勿动用户其它数据。
- **Android 测试包静默推送真机（用户 2026-12-31 21:55 明确授权）**：用户授权「适当的静态、静默的推送到安卓真机也可以」——可将最新代码打独立测试包 **`com.qimen.yinpan.modtest`（「星枢测试版」）静默覆盖推送到手机无线 ADB `192.168.1.4:5555`**：
  - 纪律红线：① **绝不碰正式包 `com.qimen.yinpan`**（不覆盖/卸载/clear 其数据）；② 所有手机 ADB 命令显式带 `-s 192.168.1.4:5555`（与模拟器 `-s emulator-5554` 严格区分）；③ **「静默」= 只用 `adb install -r` 安装，绝不执行 `monkey`/`am start` 自动启动测试 App 或弹界面打断用户当前手机操作**（装完让用户自己点「星枢测试版」图标体验）；④ 不改手机系统 `ui_night_mode` 等主题设置；
  - 签名匹配：手机上已有 `modtest` 测试包为本机 `~/.android/debug.keystore`（`CN=Android Debug`）签名，直接用 `scripts/build-android.sh --no-deploy`（不加 `--release` 即默认 debug 签名）打包即可 `install -r` 覆盖；临时改 `build.gradle` `applicationId` 与 `strings.xml` 时建议用精确 `sed` 在 `trap` 中只还原包名与应用名，避免覆盖脚本其它字段；
  - 真机如需读运行状态：测试包 debug 自带 WebView 调试，手机 USB/无线连接下也可经 `adb -s 192.168.1.4:5555 forward` 连 `webview_devtools_remote_*` CDP（但**未经用户同意不要主动在手机 App 内执行改变其数据/界面的 JS**——静态推送以装好交给用户自测为主）。

- **进程清理铁律**：只按 `/proc/<pid>/cmdline` 的 `argv[0]` 精确路径匹配并排除自身/父进程，绝不用 `pkill -f` 或整段 cmdline 子串匹配杀进程。

## macOS 临时验证环境（`ssh mac` x86 Mac 虚拟机，仅备用）

- **入口与定位**：内网 Mac 直接 `ssh mac` 免密登录。这台 Mac 是 **macOS 26.7.3 QEMU x86_64 虚拟机**（OpenCore 引导，虚拟机型 `iMac20,1`，24 逻辑核 / 20 GiB 内存 / 可用约 64 GiB），仅供临时验证；**Windows 构建不用本机管（交 GitHub CI）**，平时前端验证仍以 Android 模拟器 / 真机与本机 Wayland 为主；手机 iDroid 内的 ARM macOS 不再折腾（早期未落地调研已归档至 [`docs/history/idroid-macos-research.md`](docs/history/idroid-macos-research.md)）。
- **已装工具链（全在用户目录免 sudo）**：Node `v26.15.1` 在 `~/opt/node26/bin`；Rust `1.101.0 stable` 在 `~/.cargo/bin`（已加 `x86_64-apple-darwin` 与 `aarch64-apple-darwin` 双 target）；Xcode `26.5` 已就位。`~/.cargo/config.toml` 已配 `rsproxy.cn` sparse 镜像（该机 NAT 下 `static.rust-lang.org`/`github.com` DNS 不通，拉 crates/rustup 需走镜像与 `RUSTUP_DIST_SERVER=https://rsproxy.cn`）。
- **用户拍板的产物格式**：必须编译 **Universal 双架构（`--target universal-apple-darwin`）**，且**只打普通 `.zip` 压缩包（不打 `.dmg`）**——`--bundles app` 生成 `.app` 后用 `ditto -c -k --sequesterRsrc --keepParent` 压缩。CI `.github/workflows/release.yml` macos job 已同步出 `yinpan_<VER>_macos.zip`（本地未 push）。本机 x86_64 只能直接运行 zip 中的 `x86_64` slice。
- **本地源码与一键脚本**：Mac 上源码在 `~/qimen-src`（本机 `git archive HEAD` 导出经 scp 传入，**不依赖 push**），一键脚本在 Mac `/tmp/qimen-build.sh`（增量改前端只需覆盖 `qimen_app/` 并重建 bundle/备 `web/`）；Mac 原生 WKWebView 离屏截图工具在 `mac:/tmp/wkv_shot`（无需 TCC 录屏权限）。
- **网络与安全**：Mac 为 QEMU SLIRP NAT（guest `10.0.2.15`），访问本机 Arch 宿主走 `http://10.0.2.2:<端口>`。sudo 密码**严禁明文写入仓库或 commit**（用户会话提供或仓库外离线备份 `/home/wrz/.secrets/mac-wrz-sudo` 权限 0600）。

---

## 算法核心决策（术数口径，重构不得擅动）

1. 天盘 = 地盘顺时针 BAGUA 旋转复制，**不参与阴阳遁，不做寄干独立计算**
2. 心盘 diMap 直接从引擎背景数据提取，不重算局数
3. autoFillXinpan 的复杂寄干修正已删（现仅存推算诊断块）
4. MiSans 字体、iconfont 全部移除 → 系统字体栈 + taiji.svg
5. **长生状态（`showState`/`#btn2`）现行展示口径**：每干一字标准简写注音（**生/沐/冠/临/旺/衰/病/死/墓/绝/胎/养**）精确居中悬浮干字正上方；四正宫取本宫地支，四维宫按**本宫地盘首干阴阳定阳支/阴支**后查天干长生；双干/寄干每干一列，不改 `core` `CHANGSHENG` 原表；外盘引干也按所在宫同口径标长生（坎 1 底部引干的注音排在字下方不挤动引干）；天门地户外圈末字地支配 `wxSpan` 五行色（神名与建除色不动）。细节见 `docs/memory/ui-ux.md`。

## 结论级坑清单（都踩过，别再踩）

| 坑 | 结论 |
|---|---|
| 幂等守卫拿模板自带特征当判据 / 拿模板自带文件存在当「已生成」 | 判据恒真/恒假 → 补丁或生成静默跳过。先删模板旧产物再执行，按本补丁特有特征与尺寸/内容回读断言 |
| 补丁 sed 硬匹配模板默认值（如 `=35`） | 模板升级默认值即变导致静默失效。按属性名正则替换任意值 + `grep` 回读断言 |
| `sed` 分隔符与正则内容冲突（如 `s\|a\|b\|` 里含 `\|`） | sed 报 `unknown option to 's'` 中断或静默失败，正则含 `\|` 时换其它分隔符 |
| CSS 改了不生效 / `!important` 覆盖 | 先 grep 该选择器全部出现（含媒体查询），实测 computed 值（重构美化期用 `@layer` 根治） |
| 行内 `display:none` 被 `''` 重置 | `el.style.display=''` 是移除行内样式，会回落 CSS；显隐状态收拢统一判断 |
| 删容器导致 `if(元素)` 守卫死代码 | 删 DOM 元素前先 grep 所有 `getElementById` 与 `if(el)` 引用 |
| 值类型漂移（`panType` 字符串/数字混用、`NaN` 被 `??` 漏过） | 入口统一归一化类型并校验；`??` 只兜 null/undefined 不兜 NaN |
| `pkill -f` 匹配自身命令行自杀 | 杀进程按 PID 或正则字符类（如 `[t]auri dev`），不用会匹配自身 bash 字符串的 `pkill -f` |
| 用 CDP `Page.captureScreenshot` 抓 View Transition 过渡中间帧出现「纯白屏图」 | 这是 CDP 截图在 VT 活动期的机制伪影（抓不到合成后的过渡层 buffer），并非真实闪屏！验证切盘过渡真实观感用模拟器 `adb shell screenrecord --time-limit 3 --size 540x1200 /sdcard/vt.mp4` 直录 SurfaceFlinger 输出，pull 后用 `ffmpeg` 抽帧并用 PIL 统计亮度/像素（实测 121 帧零白屏）。「太极恒驻中宫」共享过渡：**仅时(1)/刻(2)/心(3)互切**给主盘中宫 `<td>` 设 `view-transition-name: taiji-core` 并令 `old/new` `animation:none` 做垫底恒显（太极稳驻中宫）；**切往或切出山向/穿壬/命理**时因 `setPanType` 也会挂 `mode-shi` 且信息区偏移，必须由 `body.taiji-hold-off` 临时禁用（在 `vt.ready` 后移除），否则太极会在非中心位置悬停（已有 `ui-taiji-transition-scope.test.mjs` 守护） |
| `playDialogExit` 关闭单例弹窗后极短时间内重开，新弹窗「闪一下立即消失」（`style.display` 被改回 `none`） | `playDialogExit` 的关闭回调由 `animation.finished` Promise 微任务与 `setTimeout(dur+60)` 触发；重开时 `anim.cancel()` 引起的 reject 微任务**在同步 `open()` 设完 `display='flex'` 之后才异步执行**，把新弹窗误隐藏。必须用**序号令牌守卫**：模块级 `_closeToken` 在 `open()` 时递增，关闭时捕获 `myToken` 并在回调里先判断 `if (myToken !== _closeToken) return;` 才隐藏；重开前同时 `overlay.getAnimations().forEach(a => a.cancel())` 清除 `fill:'forwards'` 的 `opacity:0` 填充 |
| Wayland 下 `spectacle -a` 截到别的窗口（`win.is_active() == False`）或母本多场景状态串扰 | 母本 `run_step` 每场景前会执行 `CLEAN` 并 `click_pan(1)` 重置回时盘，多场景勿假设上一场景 DOM 还在；Wayland 焦点未抢到时 `spectacle -a` 拍的是别的窗口。本机原生 Tauri 窗口现统一用 **KWin `ScreenShot2`（Gio D-Bus 直取窗口 RGBA 像素）** 截图（不用 `spectacle -f` / 连续 `-a`，本机实测会 `core dumped`），详见上方「桌面原生 Tauri 测试环境：本机 Wayland 直接调试」节 |
| 在 WebKitGTK 下把排盘切盘包进 `startViewTransition(cb)` | **2026-12-31 实测（WebKitGTK 2.x 最小 HTML 对照验证）**：极简 HTML 的 `evaluate_javascript` 毫秒级返回，但调用 `startViewTransition(cb)` 后 `cb` 依赖合成器帧调度——软渲染（`HardwareAccelerationPolicy.NEVER`）或 Xvfb/遮挡下 `cb` 可 >6 秒不执行并阻塞后续脚本与渲染队列；真实 Wayland 前台窗口也要延迟 ~1.5~3 秒才 fire。排盘工具切盘必须秒出，故 `ui/motion.js` 的 `withViewTransition` 只对 Chromium 内核 UA（含 `Chrome/`/`Chromium/` 的 Android WebView/Chrome/WebView2）启用原生快照过渡；WebKitGTK/WKWebView 一律同步执行 `updateFn()`，视觉反馈交由 WAAPI 八宫绽放与值符光晕（无需快照 capture）承担。**WebKitGTK 截图验证纪律（用户拍板：不用 XVFB，优先真实 Wayland 窗口）**：不用 Xvfb（Xvfb 下 X 形根光标会被 `ffmpeg draw_mouse` 混入截图、无合成器时 `backdrop-filter` 采样错位产生伪影），也不要用 `get_snapshot`（本机无 `python-cairo` 转换器报错）；应在真实 Wayland 会话（`GDK_BACKEND=wayland WAYLAND_DISPLAY=wayland-1`）用置顶 `Gtk.Window`（`win.set_keep_above(True); win.stick(); win.present()`，并断言 `win.is_active()` 为真防 KWin 遮挡暂停 frame clock），单窗口复用 + IIFE 包裹 `evaluate_javascript`（避免全局重复 `const` 报 `Script error. @:0`）+ `spectacle -b -n -a -e -o <file>` 后台截活动窗口（无鼠标指针、不含标题栏）。另：桌面 1280px 宽屏下 `#panHead` 左列的 `margin-top`（如 182px）是原版 `desktop-enhancements.js` 的 `initWideCenter()` 刻意做的「左列相对右侧九宫盘垂直居中」，不是 Grid bug，不要强写 `grid-row` 或清零 margin 去破坏它 |
| 弹窗卡片全局写 `overflow:hidden` 配毛玻璃 | 心盘编辑器 `#xpEditorCard` 与宫详情卡片本身靠内联 `overflow-y:auto` 滚长文，`overflow:hidden` 会截断滚动；只有纯短内容卡片（关于/帮助）才能加 `overflow:hidden` 配合 `::before` 顶光带 |
| 用 `position:fixed; z-index:0` 做背景画布但父容器只写 `z-index` 不写 `position` | `position:static` 下 `z-index` 被忽略为 `auto`，定位画布按 CSS 绘制顺序会画到非定位父容器白底**上面**（文字之下），导致纯白宫格透出背景星云发灰、像半透补丁。必须给父容器显式 `position:relative; z-index:1` 建立层叠上下文（本项目 `#mainDIV` 已修） |
| 在 `border-collapse` 表格中对外扩 `box-shadow` 框线或对 `<td>` 播 `transform` | ① 表格 `box-shadow` 外扩会被 DOM 后绘制的相邻白底 TD 盖住部分边（只剩左/上），画框要用元素自身 `border`；② **绝不能对 `<td>` 播 `transform`（scale/translate）入场动画**：table-cell 会因此被提升为独立 GPU 合成层且动画后不立即回收，在软件合成器下导致中宫光晕/背景纹理错位画到上方离9宫等邻格（实测深色系离9宫出现方形错位光块）。WAAPI 入场一律作用在宫格内普通容器 `.pan-cell` 上（见 `ui/pan-anim.js`） |
| `border-collapse` 表格格线改浅后多标记开启时文字「跨宫连读」 | Chromium 在非整数 DPR（如 2.625）下会把 collapsed border 宽度对齐物理像素，实测 `td` `borderTopWidth` 计算值为 `2/2.625 = 0.761905px`（2 物理像素）——细线只能靠颜色对比度撑辨识度；若把宫格内格线改浅（如浅玉灰），开启地八神/人八神后每行「地盘干+地八神+门」三字并列会看着像跨宫连成一串。内格线保持足够对比度（当前浅 `#5d7a72` / 深 `rgba(110,165,156,0.52)`）；表格外框画 `outline` 不画 `table` border，保持 `td` 宽度零影响且不被相邻白底遮边。另：中宫太极若出现随其旋转的半透明灰白方块，根因是伪元素上的 `filter: drop-shadow` / `mask` 离屏缓冲层叠加无限旋转动画产生离屏层渲染伪影并带来每帧离屏模糊开销；已彻底去除（外环改用纯 CSS `dashed` border 刻度环），后续给太极伪元素加装饰时不要重新引入 `filter`/`mask` |
| 在 Android 上仍用旧 `content.setPadding` + `CONSUMED` 或指望 `env(safe-area-inset-bottom)` 做全屏安全区 | **2026-12-31 全屏 edge-to-edge 实测架构（已取代旧写法，后续勿退回）**：Android 15 targetSdk 35 下 `setStatusBarColor` 被系统忽略，且 SystemUI 对未延伸窗口强制画不透明保护底色（浅 `#FAFAFA` / 深 `#303030`），App 容器背景刷色完全染不到。现代实现：`MainActivity`（`scripts/build-android.sh` heredoc 模板）用 `applyFullBleedInsets()` 清掉 `DecorView` 与父链 padding（`DecorView` 自身有 `padTop=状态栏高`，实测根因在此）并**透传 `WindowInsets` 绝不消费**，让 WebView 铺满全屏；同时由原生 `WindowInsets` 把 `sys.top`/`sys.bottom` 换算 CSS px 注入 `<html>` 变量 `--native-safe-top` / `--native-safe-bottom`（Chromium 的 `env(safe-area-inset-bottom)` 实测返回 0 不可靠，故原生精确注入）。前端 CSS `:root` 定义 `--native-safe-*: 0px` 默认值（桌面自动为 0）并派生 `--topbar-h`/`--bottombar-h` 单一变量驱动 `#topBar`/`#bottomBar`/`body`/命理 `--topbar-h` 吸顶，背景色 `#d5efe6`（浅）/`#131f2e`（深）从状态栏到顶栏、从底栏到手势条同色无缝。铁律二：统一块禁止再写 `-webkit-` 冗余前缀或 `var(env())` 多层回退垫片 |

## 前端动画性能与功耗实测基准（2026-12-31 模拟器 + Firefox 实测）

- **背景画布（`ui/compass-bg.js`）**：节流目标约 12fps，Android 15 模拟器实测前台 2 秒绘制 25 次（12.5fps）达标；页面隐藏（`document.hidden` + `visibilitychange`）650ms 内绘制 **0 次**（完全停止零耗电），回前台准时恢复；`prefers-reduced-motion` 下经真实 Firefox `ui.prefersReducedMotion=1` 验证两次采样像素 hash 完全一致（静态零重绘）。注意 Android WebView 不支持 CDP `Emulation.setEmulatedMedia` 的 `prefers-reduced-motion` feature，也不能靠改 `animator_duration_scale` 触发，验证 reduce 用 Firefox `ui.prefersReducedMotion` 或单测 mock MediaQueryList。
- **View Transition 快照开销环境差异**：无窗口 swiftshader（软件 GPU）模拟器上，`startViewTransition` 切盘平均帧间隔 29.6ms（最大 117ms），纯同步切盘平均 24ms（最大 83ms）——差值主要是软件光栅化全屏快照位图的开销，**不代表真机硬件 GPU 的光栅化耗时**；勿因模拟器软件跑分擅自砍掉已落地的 `startViewTransition` 切盘/换时辰特性，性能争议以真机硬件 GPU 数据为准。减少快照负担的有效手段是「VT 期间不叠加宫格入场动画」（已落地 `isNativeViewTransitionRunning` 去重）和只给必要小组件设 `view-transition-name`（盘型选中胶囊 `pan-type-pill` 恒启用，中宫 `taiji-core` 仅时/刻/心互切启用）。

## 维护约定

- `AGENTS.md` 保持精简：顶部只放目标边界与两条不变铁律，下方放操作纪律、现行坑与命令；**`docs/memory/` 只放现行仍有效的踩坑细节**，被推翻的方案与试错流水移入 `docs/history/`。
- 工具链、签名、调试环境与文档口径已同步对齐（2026-12-31 大整理：完结的 UI 重构台账与未落地 iDroid 调研移入 `docs/history/`）；当前处于持续体验打磨与 Code Review 治理阶段，改动同步维护本文件、`README.md` 与 `docs/memory/`。

## Android 真机回归与 CDP 调试经验（2026-12-31 实测）

- **保护用户真机正式版存档的方法**：真机装有正式包 `com.qimen.yinpan` 时，测试用临时改 `android/app/build.gradle` 的 `applicationId` 为 `com.qimen.yinpan.modtest`（`namespace` 不变，FileProvider `authorities` 用 `${applicationId}` 占位符天然兼容）打 debug 包（`build-android.sh --no-deploy` 跳过推内网），与正式包共存安装；测完只卸载 `.modtest` 并用备份恢复 `applicationId`。来源：本项目第 29/30 轮真机实测。
- **真机 WebView CDP 自动化防挂起纪律**：经 `adb forward tcp:<port> localabstract:webview_devtools_remote_<pid>` 连 CDP 时，`fetch` 必须加 `AbortSignal.timeout`、WebSocket `open` 必须加超时、脚本级设 12~15 秒强制 `process.exit` 兜底（App 退后台或退到桌面时旧 socket 可能半挂起不响应也不报错，无超时会让 Node 永久挂起）。构建装机与 CDP 交互分成 <30 秒的小步 bash 脚本跑，不要把「卸载测试包的 EXIT trap」和可能超时的长脚本放在同一进程（超时杀 bash 触发 trap 会把正在测的包卸掉）。来源：第 30 轮实测踩坑复盘。
