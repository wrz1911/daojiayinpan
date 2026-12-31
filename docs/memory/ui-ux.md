# UI / 交互 / CSP / 产品行为 现行参考

> 本文只保留**当前仍有效**的 UI、交互、CSP 与存档规范及踩坑细节；现行铁律见 [AGENTS.md](../../AGENTS.md)。
> 已被推翻的第一版 CSP 结论、2026-09-22 信息表 ①~⑮ 像素压缩试错流水、演进期互相矛盾的手势旧描述与 WSL 验证脚本原文，已迁至 [../history/ui-info-table-and-csp-trials.md](../history/ui-info-table-and-csp-trials.md) 与 [../history/windows-and-wsl-env.md](../history/windows-and-wsl-env.md)。
> 整理日期：2026-12-31（2026-12-31 晚间二次复核：已按第二阶段重构完结后的 ESM 模块与状态收口现状更新）。

## CSP 与事件绑定（现行机制：内联事件清零 + 纯程序化事件委托）

> **重构完结状态（2026-12-31）**：`qimen_boot.js` 文件与 `rebind`/`MutationObserver` 解析执行器**已于第二阶段第 24 轮彻底删除**（其历史原文与中间态保留在 [../history/original-backup/ui-ux.md](../history/original-backup/ui-ux.md) 供追溯，**严禁再按旧 rebind 机制编写代码**）。

- **两层 CSP 根因（均已验证）**：
  1. Tauri **编译期**为 HTML 内联 `<script>`/`<style>` 算 sha256 注入 CSP（`tauri-codegen`）；且按 CSP 规范，`script-src` 一旦出现 hash/nonce，同行的 `'unsafe-inline'` 即被忽略。
  2. 更根本的一层：**Tauri 2 运行时会注入自己的 nonce**（`__TAURI_SCRIPT_NONCE__`）并追加进 CSP。因此**只要桌面端配置了 CSP，HTML 内联 `onclick/onchange/onkeydown` 就永远无效**，与 HTML 里有没有内联 `<script>` 无关。
- **现行统一解法（纯程序化绑定 + 容器/文档级事件委托）**：
  - **内联 `on*=` 属性全项目清零**：模板字符串与 HTML 中不写任何 `onclick=`/`onchange=` 等属性；渲染出的 DOM 内联事件属性为 0，由防回归测试 `test/ui-no-inline-events.test.mjs`（断言 `qimen_boot.js` 文件不存在、HTML 与六盘渲染后 DOM 零内联 `on*`）自动拦截。
  - **原生事件绑定**：模块内使用 `el.addEventListener(...)`、`.onclick = fn` 或 `data-*` 属性驱动的容器事件委托（例如金口诀 `data-jk`/`data-jkadv` 挂一次委托在常驻 `#jinkoujueDIV`、宫格短按/长按统一委托在 `ui/grid-events.js` 与 `ui/xianhou-mark.js`）。**不依赖 `window` 全局函数供内联调用**（`window.onGongShortPress` 等旧导出均已退役）。
  - **HTML 禁止裸内联 `<script>`**：由 `scripts/bundle.mjs` 在打包前剥离 HTML 注释后用正则 `/<script>[^<]/` 检查，发现即抛错中止构建（不能仅靠 `build.sh`）。
- **相关验证教训（仍有效）**：
  - 验证事件绑定可靠性必须覆盖「只改 DOM 不靠旧兜底」的按钮与面板，并在施加**真实 Tauri CSP HTTP 响应头**的 WebKitGTK 环境下端到端点击验证，不能只在宽松的浏览器里测。
  - 判断桌面端 CSP 实际行为以运行时实际生效 CSP / 事件触发结果为准，不要只看配置文件里写了 `'unsafe-inline'`。
  - jsdom 验证「恰好触发一次」时，闭包内部引用无法被 `window` 上的 spy 拦截，用**功能结果**（如面板 DOM 出现/消失、数据字段变化）反推次数更可靠（jsdom 测试需 `runScripts:'outside-only'` + `w.eval(bundle)` 注入，并补 `matchMedia`/`requestAnimationFrame`/`scrollIntoView` stub）。

## 信息表与宫格布局（现行规范）

  - **天门地户外圈地支五行着色（用户反馈）**：`tianmenDihu()`（`#btn3`）中 `fullName` 为「月将神名 2 字 + 地支 1 字」（如「神后子」「大吉丑」），原先整体无色。现仅对**末字地支**调用现成的 `wxSpan(lastCh)`（走 `.wx-mu/huo/tu/jin/shui` 引用 `--wx-*` 变量，**不改色值**）着色，**月将神名前两字保持默认正文色、建除字保持 `cx-theme` 玉青色不动**（竖排以 `<br>` 分隔三层，横排顺序拼接）。

- **十二长生「标准一字简写拼音注音」（用户多轮反馈收口：参考新版原生注音悬浮、双干/寄干单独分列、不碰边框、尽量贴近字正中央上方、一字简写）**：`showState()`（`#btn2`）为每个天干与地盘干字各自渲染**一个标准一字简写注音**（通行口诀「**生、沐、冠、临、旺、衰、病、死、墓、绝、胎、养**」：长生→生、沐浴→沐、冠带→冠、临官→临、帝旺→旺，其余 7 个本为单字），悬浮在该干字**正中央上方**。定支与查表规则（`outer-ring.js` `_palaceBranch` / `_changshengOneAt`，仅 UI 显示层，**不改 `core/constants.js` 的 `CHANGSHENG` 原表**）：
  - **四正宫**取本宫唯一地支（坎1=子、离9=午、震3=卯、兑7=酉），与项目原表全称规范化后 40/40 完全一致；
  - **四维宫**（巽4 辰巳、坤2 未申、乾6 戌亥、艮8 丑寅）跨一阴一阳两支，按奇门传统四维定支法以**本宫地盘首干阴阳定支**（阳干甲丙戊庚壬取阳支、阴干乙丁己辛癸取阴支，经典文献例「丁在巽配地盘乙取巳=帝旺(旺)、配地盘丙取辰=衰」「庚在艮配地盘乙取丑=墓、配地盘丙取寅=绝」已写测试锁定）；
  - 天干在该地支的长生按**阳干顺行/阴干逆行**从 `QM.CS` 与起支表（甲亥11 乙午6 丙寅2 丁酉9 戊寅2 己酉9 庚巳5 辛子0 壬申8 癸卯3）计算再映射标准一字简写——使每个干字（含双干天盘与寄干地盘每个字）**一一对应一列单字注音**（如寄干「壬丙」各顶一字，不再把两字连气词挤成 4 字串）。
  - **外盘引干（阴干/暗干 `.yinGan`）尺寸与长生注音（用户反馈）**：① 窄屏原 CSS `#panWrap #content td.yinGan { font-size:12.5px !important }` 使引干比宫内干小，现改为 **`font-size:var(--pan-fs-sm) !important; line-height:var(--pan-lh-sm) !important`**（与宫内 `#pan .panItem` 同源变量，当前同为 14px/22px，宫格字号调整时自动联动；**与长生开关无关，常态即与宫内同大**）。② 引干本身就有四害（盘内 `anGanColor(ag, g)` 已按所在宫四害规则着色）和长生（用户明确「引干也一样的，落在所在宫的那个长生状态就是」）：开启长生状态时 `_renderYgCsRuby()` 按引干**所在宫 `g`** 的定支（`_palaceBranch(g, pals)`，与宫内干完全同一宫定支算法）查 `#yinGan{g}` 显示天干（支持双字暗干/寄干逐字拆列）的长生并取标准一字简写，以**独立页面级浮层 `#ygCsLayer`**（挂在 `body` 末尾、`pointer-events:none`、页面绝对坐标换算含 `pageXOffset/pageYOffset`）渲染 `#stateYg{g}`（8.5px、居中于各引干字精确中心正上方、行盒顶在字 Range.top 上方 9px），**不改动 `yinGan` 内部 DOM 与四害 span**；坎卦（底部 `yinGan1`）引干的注音排在**引干字下方**（用户明确要求「坎卦的引干长生排在干的下方，这样点击长生按钮的时候就不会动态挤到下方」：注音行盒顶取 `字Range.bottom + 1.2px` 落于下方默认空白区，其余 7 个引干注音排在字上方头顶）；**严禁再给 `yinGan1` 临时改 `paddingTop` 或做任何让位位移**（测试锁定开关长生前后 `paddingTop` 保持原值不变、模拟器实测位移 0.000px），`_clearYgCsRuby` 仅负责移除 `#ygCsLayer`。`syncToggleBtns` 在外圈切换导致行高变化时若长生开启会幂等刷新引干注音位置（不重播动画），`resetOuterStates` 与关闭分支同步清理。
  - **定位与不碰框兜底（`_renderCsRuby` + `_solveCentersForFs`）**：用递归文本节点 + `Range.getBoundingClientRect()`（先判方法存在，jsdom 无此方法回退盒估算）直接测每个干字的精确屏幕字中心 `cx`（统一换算为相对 `st` 定位祖先 `cr.left/top` 的局部坐标，防坐标系混用）；注音为 **8.5px 单字（比干字窄）**，容器 `#stateTian{g}/#stateDi{g}` 绝对定位、`width:0; height:10.5px; margin/padding:0; overflow:visible; pointer-events:none`，行盒顶置于干字行盒顶上方 9px（墨水离下方字笔画顶约 1px、离上行字笔画底约 6px），子 `<span>` 显式 `display:inline-block` + `transform:translateX(-50%)` 居中于各干字中心；`_solveCentersForFs` 做最小二乘中心夹紧底线（硬约束离 `td` 内框线左右 ≥`2.2px`、上下 ≥`2px` 且两列不重叠，软目标中心偏差平方和最小——单字注音正常情况下全部满足，实测**逐列中心偏差全部 0.00px、离左框净距 4.37px**）。开启瞬间 `playTextFadeIn` 纯 opacity 淡入（自带 reduced 守卫），`fonts.ready` 幂等重定位，`resize` 开启时重算；关闭清空 `innerHTML` 并恢复初始 `top:25%/bottom:26%` 占位样式。切盘/重排沿用 `doPan` 的 `resetOuterStates()` 重置。
- **关于弹窗 GitHub 链接「在默认浏览器中打开」（用户反馈）**：`ui/about-dialog.js` 原地址仅为纯文本 `<span>` 不可点；现改为 `<a id="aboutRepoLink" href="https://github.com/wrz1911/daojiayinpan" target="_blank" rel="noopener noreferrer">`（玉青下划线 URL + 下方灰字「点击在默认浏览器中打开」提示，视觉沿用现有变量不改色值）。点击调用 `_openRepoInBrowser`（`preventDefault` + `stopPropagation` 防冒泡触发遮罩误关弹窗、`lightTap` 轻触反馈）：**Android Capacitor 下优先调原生插件方法 `window.Capacitor.Plugins.NativeShare.openExternal({ url })`**——该方法定义在 `scripts/build-android.sh` 模板的 `NativeSharePlugin.java`（`@PluginMethod public void openExternal`，复用已在 `MainActivity` `registerPlugin` 注册的 `NativeShare` 插件无需改注册代码），内部用 `new Intent(Intent.ACTION_VIEW, Uri.parse(url))` + **`addCategory(Intent.CATEGORY_BROWSABLE)`**（确保交给浏览器而非被 GitHub App 等拦截）、不强制 `createChooser`（有默认浏览器直接打开默认浏览器，未设置才由系统弹选择器）、仅放行 `http(s)://` URL，并已纳入 `build-android.sh` 回读校验 grep。原生 reject（如旧包无此方法）或无桥环境降级 `_openRepoFallback`（Tauri `shell.open` 优先，否则 `window.open(url, '_blank', 'noopener,noreferrer')` 并置 `opener=null`）。
- **中宫太极恒驻（`taiji-core`）仅作用于时/刻/心互切（用户反馈切山向/命理时太极悬停不自然）**：`setPanType` 对 t=4/5/6 也会加 `body.mode-shi`（`t===6` 再叠加 `mode-mingli`），若只用 `body.mode-shi` 选择器，山向/穿壬/命理的中宫 `<td>` 也会带上 `view-transition-name:taiji-core`，与旧盘太极配对并因 `::view-transition-old/new(taiji-core){animation:none}` 在偏移位置常显悬停。现 `taiji-core` 三条 CSS 选择器均加 `body:not(.taiji-hold-off)` 约束；主文件顶栏盘型 radio `onclick` 判断 `panType`（源）与 `t`（目标）都在 `1..3` 时才正常启用太极恒驻，否则切盘前给 `body` 加临时类 `taiji-hold-off`，在 `vt.ready`（**新快照捕获完成后**）移除（带 `_taijiHoldSeq` 序列号防连切时旧 `vt` 回调误删新 `vt` 的临时类；无原生 VT 降级路径同步立即恢复）。**不要改 `setPanType` 里 `mode-shi` 类的赋值**（其它字号 CSS 变量依赖它），只通过 `taiji-hold-off` 控制 `taiji-core`。
- **顶栏 6 盘型胶囊分布（手机分散、宽屏不动）**：原文件后部 `#topBar` 统一写了 `gap:3px; justify-content:center`，使手机上 6 个盘型胶囊挤成中间一小团（用户反馈「挤在一起显得太小气」）。现限定 **`@media (max-width:1099px)`**（单栏/手机宽度）改为 `justify-content:space-between !important`、左右各留 `12px` 边距、胶囊左右内边距 `11px`（`<=360px` 窄屏降为边距 `8px`/内边距 `8px`/字号 `12px` 自适应）：6 胶囊在手机屏内均匀分散铺满整行（412px 宽下间隙实测均约 `20.5px`）；**电脑宽屏（`>=1100px`）保持原有 `justify-content:center` 聚拢规则完全不动**。
- **字号与行高基础**：
  - Android WebView 字体缩放由 `MainActivity.java` 中 `setTextZoom(100)` 固定（CI / `build-android.sh` 模板写入），不随系统 `font_scale` 放大。
  - 标头/小字行使用独立行高变量 `--pan-lh-xs`；相关规则须带 `!important` 覆盖 `#panHead #headTable td` 的统一行高规则。
- **四柱竖排**：时/刻/心/命理/穿壬的四柱（五柱）干支竖排（`<br>` 分隔）并加大字号，统一挂专属 class **`sizhu-v`**（CSS 选择器 `#panHead #headTable .sizhu-v` 控制字号）。**山向例外**：山向的「干支」行虽也用 `sizhu` class，但它是单柱横排，**不加 `sizhu-v`**。用专属 class 而非全局变量就是为了精确排除山向。
- **日期行与月将**：日期行显示公历时间与精简农历 + 月将，形如 `日期 | 2026-09-22 23:31:00 八月十三【月将巳】`（农历去「年份/括号/末尾日」）。完整农历（含「日」）收口在 `ui/pan-state.js` 的 `nongliFull` 字段（`panState().nongliFull`），**不再双写 `window._nongliFull`**。
  - `_doSave`（在 `ui/storage-panel.js`）通过 `deps.getNongliFull()`（宿主注入 `() => panState().nongliFull`）拼接 `params` 里的 `year/month/day/hour/minute` 生成时间串，**不要读 DOM `innerText`**（DOM 文案调整不会污染存档格式）。
  - **历史筛选切换丝滑刷新（用户反馈「历史里点刻盘切换跳跃性太大」修复）**：原 `_renderHistorySheet(true)` 整段重写 `bottomSheet.innerHTML`（连标题与筛选胶囊行一起销毁重建），导致胶囊颜色高亮失去 CSS transition 瞬跳，且时盘多记录与刻盘空状态切换时抽屉高度瞬间塌缩/暴涨上百像素。现改为原地局部刷新：复用标题（仅改 `#sheetCountLabel` 文本）与筛选胶囊节点（仅改 `style.backgroundColor/color`，自动触发 CSS 已有的 `background-color/color .2s` 过渡），只更新外层 `#sheetHistoryBody` 内的列表/空状态 HTML 并同步 `bindHistorySheetEvents()`；主体走 `playTextFadeIn` 纯透明度淡入（无位移），抽屉高度差 >4px 时用 WAAPI `height` 230~240ms 平滑过渡（不带 `fill:forwards` 播完自动回 auto 高度，重切时取消上一次 `_sheetHeightAnim`，尊重 `prefers-reduced-motion` 与 jsdom 无 animate 跳过，**不碰 `sheet.style.transform` 以遵守「原地刷新不重滑」测试约束**）。
  - **历史筛选与保存 `mode` 隔离**：`_saveMode` 只由主文件 `setPanType` 写入（存 `mode` 与底栏计数读取它），抽屉内筛选状态为 `storage-panel.js` 私有 `_historyFilter`（打开抽屉时初始化为当前盘 `mode`，筛选胶囊含「命理」，不再污染存档 `mode`）。
  - **存档回放状态同源（`ui/replay-sync.js`）**：`loadSaved` 贴入 `r.html` 或重绘命理盘后，调用主文件注入的 `syncReplayState`——时/刻盘按恢复时间经 `qimenChart` 重算纯数据写入 `panState` 与外圈 `_qrData`（自选局从 `r.html` 还原 `customJu`；**返回值 HTML 丢弃，屏幕保持 `r.html` 原快照视觉不动**）；山向/心盘/命理也同步各自的 `palaces`/`kongGongs` 等共享字段，杜绝回放后点外圈天门地户/神将或长按宫解释读到上一张盘。
  - **备份导入白名单与清洗（`ui/import-guard.js`）**：`_importJSON` 对分享备份（不可信输入）执行 DOM 级清洗（移除 `script/iframe/object/embed/base/link/meta` 与所有 `on*` 属性、`javascript:`/`vbscript:` 链接，含实体解码后的绕过）+ `params`/`_xp*` 白名单重建（剥 HTML 特殊字符/整标签，`mode` 与 `params.panType` 强制自洽），**空 HTML 坏记录直接丢弃**，Toast 如实报告有效导入条数与过滤条数。测试：`test/ui-replay-import.test.mjs`。
- **局数行与自选局**：节气与局数合并在一行（`节气区间 + [自选] + 阴遁X局`）。自选局控件位于时间行 `#timeRow` 内的 **`#zxjSpan`**，**仅时盘(1)/刻盘(2)显示**，心盘(3)/山向(4)/穿壬(5)/命理(6)隐藏（心盘是自定义局，本就不该有自选局）。
  - 旧的空容器 `#zxjRow` 已删除；`setPanType` 的显隐逻辑**直接对 `#zxjSpan` 判断**（不能包在 `if(zxjRow)` 里，否则 `zxjRow` 为 null 导致整块死代码、切回时盘自选局不恢复）。
- **宫格九宫结构**：
  - `#pan` 使用 `table-layout:fixed` 三列均分，不用特殊列宽百分比（避免中列宫格因 `aspect-ratio:1/1` 被压矮导致星门/干门行错位）；行首符号 `float:left`（`.panItem span:nth-of-type(1){float:left}`）让神/星/门/干等 inline/block 混排符号同高对齐。
  - 外圈 `#waipan1~12` 与中宫暗干 `yinGan` 都是**功能性内容**（中宫规则「中宫不写、寄坤二」，四角 `#ma1~#ma4` 为马星位），不是多余占位空白，不要当冗余删掉。
  - 中文字体就绪较晚时阴干对齐需重算（`fixYinGanAlign` 已补 `fonts.ready` 监听）。
  - **对齐逻辑单一来源（`ui/grid-align.js`）**：`syncPanRowHeights(scope)`（将 `#pan` 前三行高写入 `#leftTable`/`#rightTable`）与 `alignYinGan(scope, { applyBaseStyle, fontSize, lineHeight })`（内部均为**先集中读完几何再统一写样式的两阶段批读批写**；组合入口 `fixYinGanAlign` 更进一步把行高与阴干坐标一次性全读完再统一写入，全程**零写后重读强制同步布局**；`scheduleYinGanAlign` 连续调用自动取消上一轮未到期 timer 防堆积，`resize` 经 `requestAnimationFrame` 合帧节流每帧至多对齐一次；有 `test/ui-grid-align.test.mjs` 用 Proxy 统计读写顺序与样式等价守护） 供时/刻主盘（`15px`/`25px`）、移星换斗副盘（`applyBaseStyle:false` 只回写 `paddingTop`）、向角度选局（默认参数）、命理盘（`var(--pan-fs-sm)`/`var(--pan-lh-sm)`）四处共用；原有 4 份手写重复循环与 `qimen_mingli.js` 的 `_noAR` 垫片已删。
  - **三宫通气标记与 `#xhBar` 生命周期**：`#xhBar` 三宫说明卡由 `_showXhBar` 插在 `#panWrap` 之后（同为 `#panWrap` 兄弟节点，重绘 `panWrap` 不会带走它）。`createGongInteraction` 暴露 `clearMark()`（即 `_clearXianhouMark`，同步清零 `_xhBase` 并移除宫格标记类/角标/`#xhBar`）；主文件保存实例于 `_gongInteraction`，在 `doPan` 开头与回放 `onReplayAuxSync` 中调用——重排、切盘、回放后旧盘的「三宫通气」说明卡绝不残留到新盘（`test/ui-xianhou-lifecycle.test.mjs` 守护）。
  - **心盘编辑器锚点引导与主次按钮**：引擎 `computeXinpanFill` 要求锚点宫必须齐「八神/天盘干/地盘干」才起课（缺则返回 `null`）；原编辑器缺项点「以此宫推算全盘」完全静默无反应。现 `xinpan-editor.js` 在前端预检缺项（与引擎条件一致），在 `#xpFillHint`（预留 `min-height:18px` 防高度跳动）显示「请先点选本宫：…」，点选符号实时更新剩余缺项、选齐自动消隐，缺项时不关闭弹窗；选齐后正常推算并关闭。次级「关闭」用浅灰玉底 + 玉色细边框圆角胶囊（`#xpCloseBtn`），与上方深玉青主按钮主次分明，配 `:active` 微缩过渡并兼容 reduced-motion。
  - **内联兄弟面板与历史删除确认约定（架构盘点）**：所有挂载在 `#result` 内的内联兄弟面板**只有 2 个**：`#xiangjuDIV`（山向选局，经 `closeXiangJu()` 在 `setPanType` 非山向与回放时关闭清空）与 `#jinkoujueDIV`（金口诀，经 `doPan` 的 `resetToggles()` / `_closeJinKouPanel()` 按盘型收起）；另 `panWrap` 后的内联兄弟卡 `#xhBar`（三宫说明卡）经 `_gongInteraction.clearMark()` 在 `doPan` 与回放时清理。**今后新增任何 `panWrap` 外的内联兄弟面板必须同步在 `setPanType`/`doPan`/回放中显式清理**。历史列表的删除按钮 `.sheetDelBtn` **保留原有 `window.confirm('确认删除这条记录？')` 同步确认**（已有 confirm 防误删保护，`ui-storage-compat.test.mjs` 以 `w.confirm = () => true` 锁定同步删除约定，**不要另加节流锁死连删或擅改异步确认弹窗**，仅对 `×` 热区做了 `min-width:26px` 微调减少误碰标题）。
  - **向角度选局与穿壬外圈隔离/间距（用户实测反馈修复）**：
    - 向角度选局面板 `#xiangjuDIV` 挂载在 `#result` 内（是 `#panWrap` 的**兄弟节点**），切盘重绘 `panWrap` 不会自动清掉它；故 `xiangju-panel.js` 导出幂等 `closeXiangJu()`（关闭并清空内容），主文件 `setPanType` 在非山向（`t !== 4`）时调用，回放 `onReplayAuxSync` 亦统一调用，保证山向选局副盘绝不带到其它盘型（`test/ui-xiangju-panel.test.mjs` 守护全部 5 种目标盘型）。
    - 穿壬外圈 12 张 4 层卡片（天干/天将/天盘支/建除，`.cr-card` 绝对定位）由 `yinpan_app.js` 的 `layoutCrOuter` 定位，四向与宫格边框间距原为 `1px` 导致外圈字贴压青玉边框；现统一改为 **`6px`**，横排 4 字 `.cr-hrow` 字间距 `4px`（`test/ui-chuanren-layout.test.mjs` 守护不回流）。
  - **金口诀渲染结构**：`toggleJinKouJue` 只负责开关状态/容器挂载/动效滚动（约 21 行，有 ≤45 行测试守护），具体渲染拆为 `jinkou-panel.js` 内 `_jkCellHtml`/`_jkGridCellsHtml`/`_jkInfoTableHtml`/`_jkInputAreaHtml`/`_renderJinKouPanel`；先起法报数区的 `#jkAdvNum` 外层容器**只由 `_jkAdvNumSection` 生成一次**，`_jkAdvNumHtml` 生成一次含输入框的骨架与结果子区 `<div id="jkAdvNumResult">`；**报数输入 `_jkSetNum` 只更新 `#jkAdvNumResult` 子区、绝不销毁重建 `<input>`**（原每次 input 重建输入框再 focus+setSelectionRange 的做法在本机 WebKitGTK 真机实测连续输入 `15` 只进 `5` 吞首字符——`type=number` 不支持 `setSelectionRange`，重建节点导致焦点/光标时序错乱；改为不碰输入框节点后连打光标连续不丢字），仅在 `document.activeElement !== inp` 时才补 `focus()`。有测试断言输入框节点引用不变。回放时 `onReplayAuxSync` 同步附属面板：时盘下若金口诀开着则调 `_jkPanel.refresh()` 原地按回放时间重绘（防下方残留回放前旧盘金口诀），非时盘则 `_closeJinKouPanel()` 干净关闭，并收起向角度选局副盘。
  - **Android 报数软键盘防遮挡（真机模拟器实测打磨）**：全面屏 Insets 透传模式下，软键盘弹出时 WebView `innerHeight` 与 `visualViewport.height` **不缩小**，键盘直接覆盖页面底部导致输入框和起法结果全被挡住（且输入框靠近文档底部时 `scrollY` 已到底滚不动）。因此 `MainActivity`（由 `scripts/build-android.sh` 模板统一生成）在现有 Insets 透传监听中额外读取 `WindowInsetsCompat.Type.ime()` 的键盘高度注入 CSS 变量 `--ime-height` 并派发 `qm-ime-change` 事件（不引入任何第三方键盘插件）。`jinkou-panel.js` 在报数框 `focusin` 及聚焦时的 `qm-ime-change` 事件（60ms 同组互斥合并动画帧回调）调用 `_jkAlignNumAboveKeyboard()`：用 `viewH - imeH` 算出键盘顶缘，**先临时给 `<html>` 补 `imeH + 24` 的 `padding-bottom` 撑开底部滚动余量**，仅在结果区下沿超出键盘顶缘时经 `gentle-scroll`（尊重触控取消与 reduced 行为）将其滚到键盘上方可视区 36% 处；键盘收起或输入框 `focusout` 自动还原原 `padding-bottom`。
  - **底部抽屉软键盘避让（同一 `--ime-height` 通道纯 CSS 方案）**：`#bottomSheet` 原来固定内联 `bottom:0`，在 Android 软键盘弹出时整个「保存排盘」抽屉连同聚焦输入框会被完全挡住（真机实测 `sheetTop=735` 落在键盘覆盖区 `y>579` 内）。现在 `#bottomSheet` 设 `bottom:var(--ime-height, 0px) !important` 并将 `transition` 补为 `transform 0.3s ..., bottom 0.2s ease-out !important`——键盘弹出时抽屉平滑顶到键盘顶缘上方，收起时落回底部，与原 `transform` 滑入滑出完全独立互不干扰（未注入变量时回退 `0px` 桌面零影响）；`prefers-reduced-motion` 下只将 `#bottomSheet` 的 `transition-property` 限为 `transform !important`（关掉 `bottom` 过渡但**保留 `transform` 过渡**，因 `_closeSheet` 依赖 300ms 定时器隐藏）。同时 `_closeSheet` 开头对聚焦的 `INPUT/TEXTAREA` 做安全 `blur()`，关抽屉与软键盘收起同步进行。
  - **减弱动态效果（`prefers-reduced-motion`）铁律与按压手感**：
    - 所有 WAAPI `.animate()` 调用点所在函数（或外层闭包函数）必须有 `prefersReducedMotion()` / `reduced-motion` 守卫，由 `test/ui-reduced-motion-guard.test.mjs` 静态全仓扫描强制拦截，并用真实 DOM 模拟 reduced 开关做动态对照测试；
    - CSS `@media (prefers-reduced-motion: reduce)` 除 `animation:none` 外，对纯 CSS 状态驱动的按压微缩放元素（`.btn`、顶栏胶囊、底栏按钮、金口诀宫位/起法胶囊、历史条目、心盘按钮等）关闭 `transform` 过渡、保留颜色/透明度过渡；**底部抽屉等由 JS 定时器管理生命周期的滑入滑出不可硬关 transition**（会造成视觉与定时器错位）；
    - 心盘编辑器 `.xp-btn` 按压回弹统一由 CSS 常态 `transition: transform .16s cubic-bezier(0.22,1,0.36,1)` 承担（原先松手后 WAAPI `scale(0.92→1)` 会先跳回 1 再缩回造成二段顿跳，已删，保留 `lightTap()` 震动）；
    - 外圈「十二长生」开启时宫内 `stateTian`/`stateDi` 小字与神将/玄女统一走 `playTextFadeIn(el, 180)` 纯 opacity 柔和淡入（无 transform，不影响阴干与宫格几何）。单独模块动画细节一律先经 `motion.js` 的 `prefersReducedMotion()` 判断，不散写 `matchMedia`。
    - **延迟自动滚动统一走 `ui/gentle-scroll.js`**：任何展开面板后的自动定位滚动禁止裸写 `setTimeout(() => window.scrollTo(...), ms)`，改用 `scheduleGentleScroll(fn, delay, groupKey)`——延迟窗口内用户手指碰屏（`pointerdown`/`touchstart`）、滚轮（`wheel`）或按键（`keydown`）立即取消，绝不与用户抢屏幕；同一 `groupKey` 连续调用只保留最后一次（如连续展开不同大运/流年表只滚到最后一张表）；`behavior` 一律取 `scrollBehavior()`（系统减弱动态模式下返回 `'auto'` 立即定位，否则 `'smooth'`）。原 6 处裸 `setTimeout` 滚动（天门地户 600ms、移星换斗 20ms、向角度选局 200ms、金口诀 120ms、命理流年表 40ms）已全部收口，由 `test/ui-gentle-scroll.test.mjs` 守护。
- **通用 CSS/表格教训**：
  - 表格内做视觉分组分行时，优先在**同一个 `<td>` 内放块级 `<div>`**，不要随意新增跨列 `<tr>`（新 `<tr>` 边框自成一块，视觉上像多塞了一个表格）。
  - 融合两个相邻表格区域时分隔线只留一条：注意 `#headTable td` 默认有四边 `border`，首行 cell 需 `border-top:none!important`；给 `.form-card` 补左右边框与表宽对齐。

## 手势与宫位交互（已按源码核准）

### 真实行为矩阵

源码依据：`ui/xianhou-mark.js`（`LONG_PRESS_PAN_TYPES = [1, 2, 4, 6]`、`SHORT_PRESS_RESERVED = [1, 2, 6]`、短按 `toggleXianhouMark` 分发与三宫标记渲染）、`ui/grid-events.js`（宫格长短按统一事件委托）与 `ui/palace-dialog.js`（`showPalace`）。

| 盘型 (panType) | 短按 | 长按（550ms） | `showPalace` 路由 |
|---|---|---|---|
| 1 时盘 / 2 刻盘 / 6 命理 | 先后天三宫标记（`toggleXianhouMark`） | 宫位解释（`showPalace`） | 弹宫位解释 |
| 3 心盘 | 宫位编辑器（`onGongShortPress` 调 `showPalace` → 内部转 `showXinpanEditor`） | 先后天三宫标记（`toggleXianhouMark`） | 路由到宫位编辑器 |
| 4 山向 | **无短按行为**（宫格按 `noClick` 渲染，无 onclick 属刻意） | 宫位解释（`showPalace`） | 弹宫位解释 |
| 5 穿壬 | **无短按行为** | **无** | 直接 return（无解释） |

- ⚠️ **命名陷阱**：常量名 `SHORT_PRESS_RESERVED = [1, 2, 6]` 是早期「留白预留」遗留的名字，但其分支**实际执行的是 `toggleXianhouMark`（三宫标记）**，不要望文生义以为这三个盘短按是留白。
- **`panType` 类型坑**：`panType` 有来自存档/会话恢复的**字符串来源**，所有比较前统一 `parseInt(panType, 10)`（`isLongPressPanType` 与 `setPanType` 已做归一化）；写新判断不要直接 `panType === 1` 严格比。

### 交互实现关键细节

- **长按防误触与合成 click 拦截（`_bindGridLongPress`，document 级事件委托）**：
  - 心盘(3) 虽不在 `LONG_PRESS_PAN_TYPES` 里，但也纳入长按监听（走 else 分支的三宫标记）。
  - Android WebView 在 `touchend` 后会补发合成的 `mousedown`/`mouseup`/`click`：① `begin` 里**绝不能重置**抑制标志（合成 mousedown 会再进一次 `begin` 把标志清掉）；② 长按成立时置位 `suppressClick`，在 document 的 **capture 阶段** `stopPropagation()` + `preventDefault()` 拦掉紧随的 click；③ 加 **1.5 秒超时兜底**复位标志，防止系统手势吃掉 click 后误拦下一次真短按。
- **符号简称与全名归一化**：`showPalace` 的解释表（`SHEN_INFO`/`XING_INFO`/`MEN_INFO` 及 `*_FULL`/`WUCHENG_*`）键全是全名（`九天/天柱/生门`），而山向/命理盘面数据（经 `deps` 注入与 `ui/pan-state.js` 传递，不再挂 `window._palaces`）存的是**简称**（`天/柱/生`）。`showPalace` 开头的 `_toFull(val, ABBR)` 会先反查转全名，四套盘才共用同一解释数据，**勿去掉归一化**（否则满屏 `undefined`）。
  - JS 优先级坑：`'八神·'+(ABBR)[x]||x` 因 `+` 优先于 `||` 会得到非空串 `'八神·undefined'`，必须写 `'八神·'+((ABBR)[x]||x)`。
- **先后天三宫标记（`toggleXianhouMark`）**：
  - 高亮本宫 + 先天宫 + 后天宫（各带「本/先/后」角标）并在**盘面下方**（插在 `#panWrap` 之后、`#mainDIV` 玉牌内）插入 `#xhBar` 玉牌说明卡（卦名/五行/盘面符号/关键词/卦意首句/角色与读法）。数据映射 `XIANTIAN_GONG` / `HOUTIAN_GONG` / `GONG_GUA`。
  - 副盘复用同一批 `gong` id 且渲染在 `#panWrap > #yixinghuandouDIV` 内，取宫格必须经 `_findMainGong()` 排除副盘；角标绝对定位需 td `position:relative`；高亮用 `box-shadow: inset 0 0 0 3px` 不撑表格布局。
  - 重排盘后标记自动消失（以 DOM 为准判断）；本宫/先天宫空亡有动态提示文案。
  - 宫格生成时**不写内联 `onclick`**，也不导出 `window.onGongShortPress`；统一由 `ui/grid-events.js`（配合 `xianhou-mark.js` 的交互规则）在文档级事件委托中分发短按/长按，捕获阶段只拦截落在同一宫格上的长按后合成 click（不误吞随后点击其他按钮/弹窗关闭按钮的 click，与 `ui/step-repeat` 同规范），副盘（`#yixinghuandouDIV`/`#xiangjuDIV` 等）按容器排除。
- **玄女16诀在心盘**：心盘 `#btnTable3` 按钮顺序为 `btnXuanNv` → `btnJinKou`（地八神/人八神不加心盘）。`outer-ring.js` 中玄女16诀通过内部 `_shiZhi()`/`_isYin()`（转调 `deps.getShiZhi` / `deps.getIsYin` 读取器，最终读自 `ui/pan-state.js` 的 `shiZhi`/`isYin`）取值，**不再读 `window._shiZhi`/`window._isYin`**——**给新盘型接入外圈功能时，先确认目标盘型排盘路径已通过 `setPanState` 写入对应的 `shiZhi`/`isYin`**。
- **穿壬外圈阴干移入（`doChuanRen`）**：渲染后 RAF 把外圈 `yinGan` 移入宫格 `topRow`，**逻辑必须幂等**（移入后清空原 `yg.textContent` + 移入前移除 `.cr-anGan` 标记 span），否则重复执行显示两次。
- **其它现行 UI 事实**：
  - bottomBar 三按钮顺序：`排盘历史 / 关于 / 保存`（「关于」居中为用户指定）；关于弹窗 = 应用名 + `APP_VERSION` + 作者「地天泰」+ 项目地址。
  - 全局错误静默记录：`window.onerror` / `unhandledrejection` → localStorage ring buffer 30 条，有错时右下角显示 ⚠，点击复制日志并清空。
  - 测试与调试边界：**现行测试统一放在仓库根 `test/*.test.mjs`**（由 `npm test` 经 `node --test` 执行，不在产品页面内嵌测试面板）；产品内调试诊断日志代码（`_xpErrors` / `_xpOpLog`）与盘图截图（html2canvas）已按用户要求移除——不要加回。（注：历史早期曾删除旧内嵌测试页，与当前 `test/` 目录无关。）

## CDP / 真机交互验证手法（现行可用）

- **改代码后测试必须 `am force-stop` 再 `am start`**：只 `am start` 只是把已在运行的 Activity 带到前台，不重载页面，测到的还是旧 CSS/JS。另：应用会通过 localStorage 恢复上次盘型，测指定盘型前要先点对应 radio 并回读确认 `input[name=panType]:checked`（同时注意 WebView 在后台会挂起 JS，CDP 前要确保应用在前台）。
- **CDP 测点击坐标**：`getBoundingClientRect()` 取坐标后**不能在测量与触摸之间插入等待**（延迟滚动/重排会让坐标落到别的元素上）。可靠步骤：① `scrollIntoView({behavior:'instant'})`；② `document.elementFromPoint(x,y)` 反查确认 `hit` 就是目标元素（不中就重试）；③ 测量后立即 `Input.dispatchTouchEvent`。
- **验证触摸分发因果链用事件探针**：光看弹窗有没有开容易误判，在目标宫格挂 click 监听、在 document 挂 capture 监听，长按后比对 `probe.gong` 与 `probe.doc`：`doc>0 且 gong=0` 即证明「click 已派发但被长按接管层在捕获阶段正确拦截」（同时可读 `document.getElementById('xpOverlay')?.style.display` 确认状态）。
- **CDP 直连 Android WebView**：应用开启 `webContentsDebuggingEnabled`，可用 `adb forward tcp:9230 localabstract:webview_devtools_remote_<pid>`（**换非 9222 端口**，9222 常被桌面浏览器占用），HTTP 取 `/json` 的 `webSocketDebuggerUrl`；Python `websocket-client` 连接须加 `suppress_origin=True`（否则 403）。

## 持久化与存档（现行规则）

- **主存档**：localStorage `qimen_saved`（排盘历史 JSON 数组，上限 100 条）。
- **桌面端（Tauri）**：额外写文件 `documentDir/qimen/backups.json` 双保险（保存时 `_doSave` 存 localStorage 后调 `_syncToFile`），启动时 `_initStorage → _syncFromFile` 从文件同步覆盖 localStorage。
- **Android**：仅 localStorage（卸载即丢数据），备份靠用户手动「导出」走 `NativeSharePlugin` 分享文件；导入走本地白名单校验 + 合并。
- **明确不做**：Android 文件化持久化（Capacitor Filesystem 写 DATA 目录）用户已于 2026-08-15 明确终止，**不要再提议重做**。
