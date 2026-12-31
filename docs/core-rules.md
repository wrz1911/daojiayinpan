# 核心计算底座：规则准绳与拍板变更记录

> 本文记录「第一阶段：稳定核心计算底座」的**排盘规则权威来源**、**JS 与 C++ 规则差异的用户拍板结论**与**已执行变更及验证证据**。
> 术数公式细则本身只在权威手册一处维护（下方链接），本文件不整段复制公式，防止两份规则文档漂移。

## 1. 权威规则来源与冻结基准

| 资产 | 位置 | 作用与关系 |
|---|---|---|
| 排盘规则权威手册 | `/home/wrz/jing/yinpanqimen-qt/docs/QIMEN-MANUAL.md` | 《奇门遁甲人工排盘》。第一章人读口径与易错点（第 0 节项目口径、排盘九步、3.9 门迫表）；第二章程序版精确伪代码与测试向量（2.3 时盘、2.5 不变量断言、2.6 向量 A~D、2.7 已知历史口径差异、2.10 刻盘、2.11 心盘、2.12 山向、2.13 穿壬外圈四层） |
| 冻结规则基准 oracle | `/home/wrz/jing/yinpanqimen-qt/tests/data/rule_oracle.json`（说明见同目录 `rule_oracle.md`） | 2026-12-14 由本仓库 `v1.5.1`（commit `3b3113f`）生成冻结，用于对拍 C++ `libqimen`；C++ 测试只读 C++ 仓库内这份冻结文件，**不依赖本仓库源码** |
| oracle 生成器 | `/home/wrz/jing/yinpanqimen-qt/tools/gen_rule_oracle.cjs` | 用 Node `vm` 沙箱 + Proxy 伪 DOM 直接加载核心算法 JS（不加载 `qimen_boot.js`），**证明核心算法可脱离真实浏览器 DOM 做 headless 验证**。运行：`DAOJIAYINPAN_ROOT=/path/to/daojiayinpan node tools/gen_rule_oracle.cjs`（注意它会覆盖指定输出路径，做只读对拍时应在内存拦截 `fs.writeFileSync`） |

### 2026-12-31 升级与去重后，未改口径部分的实测结论
- `tyme4ts` 从 `1.5.2` 升至 `1.5.7` 以及首批 8 个相等常量表合并为 `QM.*` 引用后，当前 JS 对 `rule_oracle.json` **29/29 组全字段零差异**（证明历法升级与常量去重未改变任何术数结果）。
- 山向页面 `doPan` 内联公式与引擎 `shanxiangChart(sxDeg, sxYear)` 在 **360 组（3 年 × 120 角度）**对拍中局数、神、天、地、星、门、暗干 **0 差异**，且 `QM.SHAN_JU` 与手册 2.12 `kMountainJu` 24 项逐项相等——两套物理实现公式相同，后续可直接收口到引擎单一纯函数（注意参数顺序是**度数在前、年份在后**）。
- 穿壬外圈四层（天盘支、天盘干、十二天将顺逆、建除）公式与手册 2.13.2 完全一致：建除按时支（刻支）起建、外圈按该位天盘支查建除（旧 `docs/parity/TIME-PAN-PARITY.md` 写「按月建」系当日月支时支同为戌造成的笔误，已于 2026-12-31 勘误文档，代码未动）。

## 2. 2026-12-31 用户拍板结论（准绳裁决）

针对 C++ 手册新规则与旧 JS 现行行为的差异、以及源码审查发现的硬伤，用户逐项拍板如下：

1. **穿壬默认贵人 → 对齐 C++ 手册规则（修改默认行为）**
   - 默认 `'自动'` 按占时昼夜取贵：`isDay = (shiZ >= 3 && shiZ <= 8)`（卯~申昼用阳贵、酉~寅夜用阴贵；刻家 `shiZ` 已替换为刻支 `keZ`，按刻支定昼夜）。
   - 手动 `'阳贵'` / `'阴贵'` 仅作覆盖，不随占时昼夜改变。
   - 顺逆只看贵人所临地盘位置（`forward = (gr_pos >= 1 && gr_pos <= 5) || gr_pos == 12`，即临亥~辰顺行、临巳~戌逆行），**不反推昼夜**。`guiRen` 返回对象新增 `isDay`（昼夜）、`forward`（顺逆）、`mode`（生效阳/阴贵）、`auto`（是否自动）自解释字段；JS 历史字段 `guiRen.sun` 保留其原含义「天将顺逆」以兼容旧 UI 顺/逆显示（**与 C++ `NobleInfo.sun` 表示昼夜不同，切勿混用**）。
   - UI 下拉框 `crGuiRen` 选项改为 `自动 / 阳贵 / 阴贵`，默认选中「自动」；用户手动选阳/阴贵后改时间触发重算时保留手动选择不跳回自动；`_crVals` 为函数局部状态不落 `localStorage`，无历史存档字段兼容负担。
2. **穿壬用神解析 → 暂不改，保持旧 JS 现状（用户明确拍板）**
   - `chuanRenChart` 中 `yongShen` 取值逻辑（`opts.yongShen[0]` / `opts.yongShen[1]`）**本次原样未动**。
   - 已知边界备忘：手册 2.13.2 支持空/单天干/单地支/干支组合且缺项用日柱补，而当前 JS 若直接传非两字字符串仍可能解析异常（当前 UI 下拉框 `crYongShen` 只提供 60 甲子双字选项，所以正常界面操作不会触发单字路径）。后续若要开放单干/单支输入，须用户再次拍板后再按手册 2.13.2 修改。
3. **已查实硬 bug → 两个都修并更新基准**
   - **门迫常量表 `MEN_PO` 与 `mp` 字段错误（已修）**：
     - 原 `C.MEN_PO` 错表（`休:[1], 生:[8,3,4]... 死/惊/开:[9,2,7,6]`）已修正为正确的「门克宫」表 `{休:[9], 生:[1], 伤:[2,8], 杜:[2,8], 景:[7,6], 死:[1], 惊:[3,4], 开:[3,4]}`（与手册 3.9 完全一致），作为全项目**唯一门迫数据源**（`recalcColors` 直接引用 `QM.MEN_PO`）。
     - `qimenChart` 返回的 `pals[g]` **移除误导性 `mp` 键，统一输出正确的 `isMenPo` 布尔值**；引擎 HTML 字符串中的红 `<FONT>` 与穿壬/命理内嵌九宫的初始 `isMenPo` 同步改读 `isMenPo`。
     - 顺转 1~7 宫预览盘原只传了无效的 `mp` 字段且未调 `recalcColors`，导致预览盘**门迫从不标红**；现已改为标准字段并调用 `recalcColors(rotPalaces)` 重算（实测顺转预览盘门迫标红与门克宫 100% 一致）。
     - 注：手册 2.7 指出 C++ 的 `ChartResult.mp` 是另一历史含义（门伏吟），故 JS 底座废弃 `mp` 命名、统一使用语义明确的 `isMenPo` 后，不再与 C++ 历史 `mp` 字段混淆。
   - **命理 `minute` 漏传（已修）**：
     - `qimen_mingli.js` 的 `mingliChart` 调 `computeBaZiDaYun` 补上 `minute`（穿壬信息表内调用 `computeBaZiDaYun` 处也一并补传 `minute`）。
     - 实测效果：`1992-11-23 23:30` 起运由原来的错误「4年4个月28日（交运 4月21日）」修正为「**4年4个月26日（交运 4月19日）**」（30 分钟差此前被漏传吞掉导致起运差 2 天）；`minute=0` 的样例起运数据完全不变。
     - 同步更正了 `qimen_mingli.js` 中几句「`computeBaZiDaYun` 起运年会给出生年」的过时错误注释（该函数内部早已改取 `baziChart.dayun[1].year`，仅更正注释文字，未改 `mingliChart` 现有渲染取值逻辑）。

### 顺带知悉、按重构原则默认不改的两项
- **穿壬界面「初传/中传/末传/四课」（`tgsz`/`dzsz`）**：手册 2.13 末尾说明它是项目历史保留的另一组字段，并非标准大六壬九宗门三传。按「重构不擅自改术数公式」原则原样保留；若将来要按九宗门重做为独立功能升级，需单独拍板。
- **纯函数内隐式 `new Date()`**：八字/命理中当前大运/流年高亮等多处直接读系统当前年月（如 `qimen_bazi.js:555`、`qimen_mingli.js:196` 等），导致非纯函数（`rule_oracle` 当年需冻结系统日期为 `2026-12-14` 才能复现）。后续收口领域纯函数层时改为**显式接收 `now`（或 `nowYear`）参数、由 UI 适配层传当前时间**，用户界面看到的高亮不变，纯函数变得可重现。

## 3. 本轮变更后的回归验证结果（2026-12-31 实测）
- `npm test` 全绿：统一打包 `scripts/bundle.mjs`（`target=esnext`，单文件 IIFE）+ `snapshot.js`（27 盘快照全一致）+ `core-baseline.js`（**56 项**全字段基准全一致）+ `eslint`（**0 errors**）。
  - 56 项基准 = 原 48 项（其中修正了 `shanxiangChart` 调用参数顺序笔误，改为正确的 `(deg, year)`）+ 新增 3 项引擎 `qimenChart` 纯数据返回 + 5 项引擎 `chuanRenChart` 纯数据返回（覆盖昼/夜自动贵人、手动覆盖、刻家自动贵人）。
- 基准更新前的白名单差分审计确认：时盘 12 项、刻盘 12 项、心盘 3 项、山向页面 8 项**全部零变化**；穿壬页面变化仅限默认自动贵人标签；命理变化仅限修正后的 `isMenPo` 字段与补传 `minute` 后的起运字段（及引擎 `raw` 字符串里门迫红字归位）。
- 手册 2.13 工程向量 `2026-05-23 15:00`（时家）逐项实测吻合：天盘支 `子丑寅卯辰巳午未申酉戌亥`、天盘干 `庚辛壬癸甲乙甲乙丙丁戊己`、阳贵 `pos=12` 且天将 `腾朱六勾青空白常玄阴后贵`、阴贵 `pos=10` 且 `isDay=true`（昼）但逆排、建除序列 `定执破危成收开闭建除满平`。
- `rule_oracle.json`（冻结于 `v1.5.1`）与当前修改后 JS 的对照关系（**预期内差异**）：
  - `chuanren`(4/4)、`mingli`(3/3，固定 `minute=0`)、`shanxiang`(3/3)、`shensha`(4/4)、`jinkou`(6/6) **仍 100% 一致**；
  - `qimenShi` / `qimenKe` 除宫位对象中的 `mp` 键（已按拍板移除并代之以正确 `isMenPo`）外，**其余全部字段（四柱、局数、旬首、空亡、马星、星/门/神/天/地/暗干、`kong/ma/tx/tm/dx/dm`）100% 一致**。后续若需与 C++ 重新做 oracle 对拍，对拍提取器应改为提取 `isMenPo` 并在 C++ 侧按手册 3.9 门克宫比对（不在本仓库擅自动 C++ 项目文件）。

---

## 4. 领域层收口里程碑 2（2026-12-31：八字 / 大运 / 神煞 / 穿壬纯函数 ESM 化）

- 新增 `core/bazi-shensha.js`（唯一 `SHISHEN_ABBR` 表、神煞规则 `SS_RULES` 与 `shenShaOf`/`baziYunShenSha`）、`core/bazi-engine.js`（`baziChart`/`baziXiaoYun`/`baziLiuYue`/`baziLiuRi`/`baziLiuShi`）、`core/bazi-dayun.js`（`computeBaZiDaYun` 从穿壬文件迁回归位八字领域）、`core/chuanren-engine.js`（`chuanRenChart`，消除旧文件自备的 10 份重复常量表改为 `import`）。
- 纯数据契约净化（算法公式逐字未改）：
  1. `computeBaZiDaYun` 的 `qiYunDesc` 改为**不含 `<span>` 的纯文本**（对齐 C++ 公共契约），另返回纯数据 `jiaoYunGan`/`jiaoYunMonth`/`jiaoYunDay`，并移除函数属性 `wxSpanBZ`；穿壬 UI 渲染处改用本地 `wxSpan(jiaoYunGan)` 拼回原色 HTML（实测界面交运行 HTML 与原逐字节相同）。
  2. `baziChart` 返回值去除 `pillars[].ganColor/zhiColor` 与 `curFortune[].ganColor/zhiColor` CSS 颜色字段，八字渲染层改为 `wxColorOf(干)` 实时查色（值完全相等）。
  3. `baziChart`/`computeBaZiDaYun` 所需的「当前年」改为显式必传 `opts.nowYear`（未传抛 `TypeError`）；原过渡桥 `legacy-globals.js` **已彻底删除**（不再向 `window` 挂载带默认年份的兼容函数）；所有 UI、测试与工具脚本调用 `core/` 纯函数时**必须显式传入 `nowYear`**（UI 层在调用处写 `nowYear: new Date().getFullYear()`），保证领域函数自身纯粹、可重现且零 `window` 依赖。
- 测试与 lint 加固：
  - `core-baseline` 白名单审计确认：时/刻/心/山向/穿壬页面盘与 `qimenChart`/`chuanRenChart` 接口**全部零漂移**，仅命理 `pan6` 的 `ml` 纯数据对象按上述纯净化点变更（已更新 56 项基准）。
  - 新增 `test/core-bazi-chuanren.test.mjs`（用 `git show HEAD:...` 的 `v1.5.1` 代码在固定 `FakeDate` 沙箱里做参照实现）：300 组 `baziChart` + 300 组 `computeBaZiDaYun` + 500 组 `chuanRenChart` 对拍零差异，`baziLiuYue/Ri/Shi`/`baziXiaoYun`/`baziYunShenSha` 全等对拍。累计 `node --test` 12 项用例全绿。
  - 修复并堵住 lint 盲区：`npm run lint` 与 `npm test` 现覆盖 `qimen_app/js/core/*.js`，且 `eslint.config.js` 对 `core/` 仅给标准 `es2026` 全局（不给任何 `QM`/`window` 自定义全局），以 `no-undef` 强制领域模块显式 `import`（此次即靠它抓到漏带的 `zi()` 与 `tyme` 别名引用）。
  - jsdom 实测命理五级下钻（大运→流年→流月→流日→流时）与穿壬面板切换 17 项交互全部正常。

---

## 5. 领域层收口里程碑 3（2026-12-31：金口诀 / 辅助神煞盘 / 命理纯函数化与去 location.reload）

- 新增领域 ESM 模块：
  - `core/jinkou-engine.js`（560 行）：从 `yinpan_app.js` 迁出金口诀全部纯计算（`jinkoujueChart`、`jinkoujueShenSha`、旺衰/五子元遁/地分三式/阴课/六亲/先起人元与贵神等），直接 `import` `QM` 常量与 `tyme`，去除 `window.tyme` 静默返回 null 的分支（历法异常由 `calendar.js` 显式抛错）。
  - `core/aux-deities.js`（110 行）：地八神 `buildDiBaShenMap`、人八神 `buildRenBaShenMap`、玄女 `buildXuanNvMap`/`buildXuanNv4Map` 纯映射函数（`SHEN_ABBR`/`MEN_ABBR`/`XING_ABBR` 统一用 `QM` 唯一表，已验证等价）。
  - `core/mingli-engine.js`（70 行）：`mingliChart` 改为**零全局写入的纯函数**（原函数内部偷偷写 `window._sizhuObj`/`window._palaces` 的副作用移至 UI 控制器 `doMingli` 执行后统一写入），`nowYear` 显式必传；奇门/八字/大运依赖全部改为直接 `import`。
- **退役 `location.reload()` 盘型切换补丁**：原 `setPanType` 与 `doPan` 在金口诀面板开着切到非时/心盘时调用 `location.reload()` 并写 `sessionStorage._jkPendingPan` 由 `_jkResumePan` 二次跳盘。现改为 `_closeJinKouPanel()` **原地移除 `#jinkoujueDIV` 节点并重置面板状态**，继续原地执行切盘与排盘。实测：全程 `navigation=0`（零刷新），金口诀 DOM 无残留，且**完整保留用户已选择的年月日时分**（旧 reload 会丢失用户刚选的时间回到默认时间）。
- `yinpan_app.js` 再减少约 770 行实现（降至约 16,300 行）；迁移后 UI 段通过顶部一处显式局部解构从过渡桥 `window` 获取新领域函数引用。`qimen_mingli.js` 删除旧 `mingliChart` 后减至 915 行（后续阶段继续瘦身）。
- 验证：全字段基准 `core-baseline` 扩充至 **66 项**（新增金口诀 6 组引擎接口 + 4 组金口诀/八神/玄女开关 DOM 快照），`npm test` 全绿；`node --test` **16 项全过**，其中金口诀 `jinkoujueChart` 对 C++ 冻结基准 `rule_oracle.json` 全部 6 例逐字段 100% 一致，另与 HEAD 原版对拍金口诀 400 组 + 高级起法 100 组 + 辅助映射 300 组全等。

---

## 6. 领域层收口里程碑 4（2026-12-31：山向多实现合一，消除全部内联重复公式）

- 合并前山向在 `yinpan_app.js` 中有**四套物理实现/重复表**：`getJu`/`getIsYin`（各内联一份 `SHAN_JU` 字面量表）、`SHAN_XIANG_DATA`、`getHuangQuanFull`（内联 `TABLESHA`/`XIANGZHI` 表）、`doPan` 山向分支（72 行手写九宫序 `MAGIC` 与星门公式）以及 `renderShanXiangPan2`（在收到 `doPan` 结果后又重算一遍局数/地盘/天盘/暗干 45 行，并带 `angan[g] || di` 回退）。
- 收口前做了两轮只读全量诊断：
  - 5 年（2024/2026/2027/1986/2030）× 360° 逐度 = **1800 组**主盘 `_palaces`（含全部四害与门迫标记）与盘头字段对照引擎 `shanxiangChart` 中心项：**全部 0 差异**，`angan || di` 回退从未触发差异（`anGanFallbackCases = 0`）；
  - 保存替换前 **1080 组**（3 年 × 360° 逐度）的 `panWrap.innerHTML` 作为逐字节基准。
- 收口改动：
  - `core/shanxiang-engine.js` 新增导出 `shanJuYinYang(deg)`、`getJu`、`getIsYin`、`getHuangQuanFull`、`SHAN_XIANG_DATA`（全部由统一常量表 `SHAN_JU/SX_NAMES/TABLESHA/XIANGZHI` 驱动，零内联重复数组）。
  - `doPan` 山向分支精简为调 `window.shanxiangChart(sxDeg, sxYear)[6]`（中心项）并设置标签后交 `renderShanXiangPan2(it, sxYear)`；`renderShanXiangPan2` 直接消费 `it.palsT` 纯数据并删除内部全部重算代码。
- 验证结果：替换后 **1080 组 `panWrap.innerHTML` / `_palaces` / `shanXiangLabel` 逐字节 100% 相同（0 差异）**（首次比对抓到兜底 `window._anGanColor` 初始化函数被误简化导致暗干少染色，已按真实四害着色逻辑恢复并复测全等）；66 项全字段基准、27 盘快照、`node --test` **17 项**（新增山向 360° 全角度一致性测试）、eslint 全绿；「向角度选局」13 副盘弹窗与「今年/明年/后年」切换实测正常。bundle 减小约 7KB。

---

## 7. 领域层收口里程碑 5（2026-12-31：四害/门迫/移星换斗与心盘推算纯函数化 —— 第一阶段核心底座成形）

- 新增 `core/palace-rules.js`：导出唯一 `MU_RULES`（含壬墓辰在 4 宫）、`XING_RULES`、`XM_RULES` 表，`recalcPalaceMarks(palaces)`（原 `recalcColors` 纯计算逻辑，改用 `MEN_ABBR` 常量替代 `window._MEN_ABBR`）与不可变 `rotatePalaces(palaces)`（原 `applyZhuan` 旋转，不修改入参、返回重算标记的新对象）。主文件保留薄包装 `recalcColors`/`applyZhuan` 保持旧调用方（含 `window.recalcColors` 外部调用）完全兼容。
- 新增 `core/xinpan-engine.js`：从心盘 `autoFillXinpan` 中剥离出纯推算 `computeXinpanFill({anchorData, anchorGong, bgIsYin, sizhuBg, curIsYin})` 与 `xpBuildFw`；返回 `{ juLabel, palaces, anGanMap }`，不写 `_xpData`/`_xpBgPalaces`/`_xpCalcJu`、不碰 DOM、不吞错。主文件 `autoFillXinpan` 改为薄适配器（调纯函数 → 写回页面状态 → 隐藏编辑器遮罩并重绘）。
- 验证：
  - 用纯 DOM 模拟用户操作（心盘点宫 → 点选神/干/星/门 → 点「以此宫推算全盘」按钮并等待异步执行）在 **100 组独立 jsdom 环境**捕获修改前快照，替换后 **100/100 组 `panWrap.innerHTML` 逐字节 100% 相同**。
  - 本轮修复了一次解构替换误删相邻常量行的隐患（被 eslint `no-undef` 当场抓到），并因此**加固了 `core-baseline` 的 `capture()`：新增 `tipText` 采集 `#tip` 元素文本**——66 项用例验证 `tipText` 全为空串（无异常被 `catch` 吞进提示框），重新固化基准。
  - 新增 `test/core-palace-xinpan.test.mjs`（不可变性、8 次旋转回原点、200 组心盘纯函数可重现与入参不变断言），`node --test` 共 **21 项全绿**，66 项基准一致，eslint **0 errors**。
