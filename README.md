<div align="center">

# 道家阴盘奇门遁甲

### 道家阴盘 · 六盘同参 · 三端一核

时盘、刻盘、心盘、山向、穿壬、命理——六种盘型各臻其用；<br>
手机、桌面、网页——三个平台共用同一颗排盘内核。

![version](https://img.shields.io/badge/version-1.6.0-0fa897?style=flat-square)
![platform](https://img.shields.io/badge/platform-Android%2014+%20%7C%20Linux%20%7C%20macOS%20%7C%20Windows-1f6f68?style=flat-square)
![stack](https://img.shields.io/badge/stack-ESM%20%C2%B7%20Zero%20Framework-115e59?style=flat-square)
![tests](https://img.shields.io/badge/tests-103%20passing-0d9488?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-c99a3f?style=flat-square)

[**在线体验**](https://wrz1911.github.io/daojiayinpan/) &nbsp;·&nbsp; [**下载安装包**](https://github.com/wrz1911/daojiayinpan/releases/latest) &nbsp;·&nbsp; [核心亮点](#核心亮点) &nbsp;·&nbsp; [六盘同参](#六盘同参) &nbsp;·&nbsp; [快速开始](#快速开始) &nbsp;·&nbsp; [架构设计](#架构设计)

</div>

<p align="center">
  <img src="docs/assets/screenshot-main.png" width="285" alt="时盘主界面 · 玉青玉牌">
  <img src="docs/assets/screenshot-changsheng.png" width="285" alt="长生状态 · 一字简写拼音注音">
  <img src="docs/assets/screenshot-tianmen.png" width="285" alt="天门地户 · 地支五行外圈">
</p>

<p align="center">
  <sub><b>纯净时盘</b> · 玉青玉牌与太极中宫&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;<b>长生状态</b> · 干支与引干一字注音&nbsp;&nbsp;&nbsp;|&nbsp;&nbsp;&nbsp;<b>天门地户</b> · 月将与地支五行外圈</sub>
</p>

---

> **Gitee 代码镜像**：本项目的 Gitee 同名仓库 [wrz1911/daojiayinpan](https://gitee.com/wrz1911/daojiayinpan) 仅为**纯代码镜像与托管备份**，代码自动同步自 [GitHub 主仓](https://github.com/wrz1911/daojiayinpan)，以 GitHub 为准。Gitee 侧**不支持 Pull Request（不合并代码）**；Issues 与 Wiki 可照常使用，维护者会定期查看，但**所有问题处理与代码修改均在 GitHub 主仓进行**，完成后自动同步回本镜像仓库。

## 核心亮点

> 每一盘，都为实战而来；每一处细节，都为顺手而生。

| 纯原生 · 轻若鸿毛 | 玉青质感 · 原生手感 | 术数严谨 · 何以立信 | 细节入微 · 实战友好 |
| :--- | :--- | :--- | :--- |
| 零前端框架、零虚拟 DOM、<br>零 TypeScript 编译链、零 polyfill。<br>纯现代 **ESM + CSS / WAAPI / Canvas 2D**，<br>esbuild `esnext` 打成单文件 bundle，<br>桌面安装包仅约 **2.5 MB**。 | 时/刻/心互切**太极恒驻中宫**，<br>顶栏青玉胶囊滑移、宫详情来源生长、<br>历史抽屉平滑伸缩与胶囊渐变。<br>**10ms** 轻触震动、轻提示 Toast、<br>返回键逐层关浮层；全链路尊重<br>`prefers-reduced-motion`。 | 排盘算法与第三方独立实现<br>**五千万项对拍零不一致**。<br>每次提交必跑 `npm test`：<br>**27 盘快照**、**66 项全字段基准**、<br>**103 项自动化测试**全绿，<br>eslint **0 errors / 0 warnings**。 | 十二长生改作**一字简写拼音注音**，<br>正悬干支上方（含外盘引干）。<br>天门地户地支配**五行色**；<br>长按宫格逐层详解、三宫通气合参；<br>心盘可视化编辑、历史原地刷新；<br>「关于」仓库链接默认浏览器直开。 |

---

## 六盘同参

| 盘型 | 起局与定位 | 招牌能力与交互 |
| :--- | :--- | :--- |
| **时盘** | 按时辰起局：阴阳遁、局数、旬首、值符值使、驿马空亡、四柱一目了然；支持自选局数。 | **长按宫格**得神、星、门、干逐层详解；**短按宫格**点亮「三宫通气」（本宫/先天/后天）。外圈工具齐全：移星换斗、天门地户、长生状态、年/月/日/时神将、地/人八神、玄女 16 诀、金口诀。 |
| **刻盘** | 一刻一盘，分柱干支起局。 | 择时而动，细入毫芒；与时盘共用顺手的宫格交互与外圈体系。 |
| **心盘** | 以心意起局：亲手布置宫位符号，或选锚点要素自动推演全盘。 | 可视化宫位编辑器、**缺项动态引导提示**（不再静默无反应）、心盘专属存档与回放高亮精确回显。 |
| **山向** | 24 山 360°，按向角度逐度排盘。 | **13 副盘同屏纵览**；亦可角度选局细观一局，切出时自动收起不留残影。 |
| **穿壬** | 奇门穿大六壬，两式合参。 | 月将加时、天将、建除列于外圈，四课三传、时运命一应俱全；默认贵人「自动」按昼夜/刻支取贵，支持手动覆盖。 |
| **命理** | 以出生时间起盘：四柱、十神、藏干、纳音、地势、空亡、神煞、胎命身宫、旺相休囚死全列。 | 交运、大运、流年与流月/日/时细节联动；**命理吸顶四柱条**随滚常显；移星换斗、天门地户、长生状态皆可叠用。 |

---

## 何以立信

排盘工具，算错一字，误人一时。本项目把「对拍」与「回归基准」当作第一等大事：

- **五千万项对拍，零不一致**：与两个独立的第三方实现逐项比对——时盘/刻盘 **171 万**项、山向 **5054 万**项（200 年 × 360 度 × 13 副盘，无采样缺口）、穿壬 **1.7 万**项，覆盖局数、值符、值使、马星、空亡与八宫天地星门神暗干。对拍曾揪出并修复马星索引、月将取法、伏吟暗干等多处隐患。
- **冻结基准不漂移**：参照实现经 `git show <冻结 commit>` 加 SHA-256 指纹锁定读取；本仓运行时与日常测试完全走当前 `core/` ESM 引擎。
- **历法有据**：农历、节气、干支由开源历法库 [tyme4ts](https://github.com/6tail/tyme4ts) 计算，覆盖年份宽、交节边界稳。

---

## 立即体验

### 在线使用

无需安装，现代浏览器直接打开：

**<https://wrz1911.github.io/daojiayinpan/>**

> [!TIP]
> 网页版与安装包共用同一份排盘内核，六盘、断局与排盘历史功能一致；离线使用或导出备份文件请下载对应平台安装包。

### 下载安装

从 [**最新 Release**](https://github.com/wrz1911/daojiayinpan/releases/latest) 获取对应平台安装包：

| 平台 | 安装包格式 | 说明 |
| :--- | :--- | :--- |
| **Android** | `.apk` | **需 Android 14（API 34）及以上** |
| **Linux** | `.deb` / `.rpm` / `.AppImage` | Arch 等滚动发行版推荐免安装 `.AppImage` |
| **macOS** | `.zip` | 通用压缩包，解压即为 `阴盘奇门遁甲.app` |
| **Windows** | `.exe` | 安装即运行（CI 构建） |

> [!NOTE]
> **macOS 包格式**：线上旧版若仍显示 `.dmg` 可直接打开挂载；后续版本 macOS 统一发普通 `.zip` 压缩包（解压即 `.app`）。

> [!WARNING]
> **未签名应用的首次打开方式**
> - **Windows**：exe 未做代码签名，遇 SmartScreen 提示时点「**更多信息**」→「**仍要运行**」。
> - **macOS**：应用未做苹果公证，`.zip` 解压后用**右键点击 App →「打开」→ 再点「打开」**，或到「系统设置 → 隐私与安全性」点「仍要打开」。

> [!TIP]
> **Linux 用户免安装运行 AppImage**（免 root，赋予执行权限即可）：
> ```bash
> chmod +x yinpan_*_linux_x86_64.AppImage && ./yinpan_*_linux_x86_64.AppImage
> ```

---

## 快速开始

只需 **Node.js 26+** 即可运行前端开发与完整校验（打桌面安装包才需 Rust 与系统 WebView 依赖，正式安装包统一由 GitHub CI 构建）：

```bash
npm install --legacy-peer-deps --allow-remote=all   # 安装前端依赖
npm test                                            # 一键完整校验(改 JS/CSS 后提交前必跑)
npm run dev                                         # 本机热重载预览 http://127.0.0.1:1450/qimen_app/yinpan.html(不推内网)
npm run dev:desktop                                 # 可选: 启动 Tauri 桌面 debug 窗口热重载调试
```

`npm test` 一条命令自动完成五道关卡：

1. `scripts/bundle.mjs` 用 esbuild 重建入库产物 `qimen_bundle.min.js` 与 `yinpan_app.min.css`；
2. `scripts/snapshot.js` **27 盘快照比对**零漂移；
3. `scripts/core-baseline.js` **66 项全字段核心基准**零漂移；
4. `node --test` 运行全部 **103 项**单元与集成测试；
5. `eslint` 检查（**0 errors / 0 warnings** 零警告守门）。

> 本地用静态服务器托管 `qimen_app` 目录预览源码时，入口 HTML 引用的是 `css/yinpan_app.css` 与 `js/qimen_bundle.min.js`（正式构建与 CI 会把 `yinpan_app.min.css` 拷名为 `yinpan_app.css`）。

<details>
<summary><b>维护者发版与内网命令（点击展开）</b></summary>

- **Android 本地打包**：`npm run build:android -- --no-deploy`（默认打 debug 包且不推内网；正式签名加 `--release` 并提供 keystore 与口令，密钥文件绝不入库）。
- **`npm run dev:lan`**：监听源码重建并**尝试推送作者私有内网服务器（192.168.1.3）**的旧工作流；不在该内网时每次保存都会连接告警，日常开发请用 `npm run dev`。
- **`npm run release -- X.Y.Z`**：同步版本号并**推送 `main` 与 `v*` tag 到 origin**，需要仓库推送权限，仅用于正式发版。推送 tag 后 GitHub Actions 自动构建 Linux / macOS / Windows / Android 安装包、发布 Release 并部署 GitHub Pages。
- **在 fork 仓库出 Android release 包**：需先在 fork 仓库配置 `KEYSTORE_BASE64` 与 `KEYSTORE_PASSWORD` Secrets，否则签名步骤会失败。

</details>

---

## 架构设计

纯原生现代 **ES Module（ESM）+ CSS / WAAPI / Canvas 2D**：领域计算与界面解耦、显式 `import` 与 `deps` 注入、零 `window` 模块互传、单模块硬上限 **1000 行**。

```mermaid
%%{init: {'theme':'base', 'themeVariables': {'fontFamily':'system-ui, sans-serif', 'primaryColor':'#e6f7f3', 'primaryBorderColor':'#0fa897', 'primaryTextColor':'#0f3d38', 'secondaryColor':'#fff8eb', 'tertiaryColor':'#f4fbf9', 'lineColor':'#0fa897', 'clusterBkg':'#fbfefd', 'clusterBorder':'#9adcd2', 'titleColor':'#0f3d38'}}}%%
flowchart LR
  subgraph CORE["core/ · 13 个纯计算领域模块(零 DOM · 纯数据)"]
    C1["奇门/刻盘/山向/心盘/穿壬 引擎"]
    C2["八字 · 大运流年 · 神煞 · 命理组装"]
    C3["历法 tyme4ts · 四害门迫 · 常量表"]
  end
  subgraph UI["ui/ · 36 个顶层交互与渲染模块"]
    U1["宫格渲染 · 宫详情 · 心盘编辑器"]
    U2["历史抽屉 · 返回关闭栈 · 存储导入"]
    U3["动效守卫 · 触感轻提示 · 状态回放"]
  end
  MAIN["yinpan_app.js<br/>精简装配入口(862 行) · 显式 deps 注入"]
  BUILD["scripts/bundle.mjs<br/>esbuild target esnext → qimen_bundle.min.js"]

  subgraph TARGETS["三端同核"]
    T1["Android 14+<br/>Capacitor 9"]
    T2["桌面全平台<br/>Tauri 2"]
    T3["网页版<br/>GitHub Pages"]
  end

  CORE --> UI
  CORE --> MAIN
  UI --> MAIN
  MAIN --> BUILD
  BUILD --> T1
  BUILD --> T2
  BUILD --> T3
```

| 路径 | 职责 |
| :--- | :--- |
| `qimen_app/yinpan.html` | 页面骨架：零内联 `<script>`、零内联 `on*=` 事件，CSP 友好 |
| `qimen_app/js/core/` | **13 个纯计算 ESM 模块**（不含 DOM、显式传时间/年份参数），可被 Node 直接 import 单测与对拍 |
| `qimen_app/js/ui/` | **36 个顶层 UI 模块**（另含 `ui/jk-help/` **21** 个帮助文案数据分片）：弹窗/抽屉、宫格渲染、动效与 `prefers-reduced-motion` 守卫、历史存储与导入清洗、返回栈等 |
| `qimen_app/js/yinpan_app.js` | **精简装配入口（862 行）**：由重构前 17,085 行巨兽瘦身而来，只做模块装配、状态交接与 `deps` 注入 |
| `scripts/bundle.mjs` | esbuild 打包器（`target: esnext`、`format: iife`、`minify: true`），将 ESM 依赖图与 tyme4ts 打成单文件 bundle |
| `scripts/build-android.sh` | Android Capacitor 9 构建模板：生成全面屏 `MainActivity` 与 `NativeSharePlugin`（系统分享与默认浏览器打开） |
| `test/*.test.mjs` | **31 个测试文件、103 项测试**：覆盖快照/基准、无全局桥、零内联事件、reduced-motion 守卫、动效与交互生命周期等红线 |

### 文档地图

| 文档 | 内容 |
| :--- | :--- |
| [`AGENTS.md`](AGENTS.md) | 项目工程铁律、操作纪律、术数口径与结论级坑清单（AI 与维护者必读） |
| [`docs/core-rules.md`](docs/core-rules.md) | 术数排盘规则准绳与拍板变更记录 |
| [`docs/memory/ui-ux.md`](docs/memory/ui-ux.md) | 现行 UI / 交互 / 视觉细节与实现机制参考（持续同步） |
| [`docs/memory/build-env.md`](docs/memory/build-env.md) | 工具链版本矩阵、CI、签名、Capacitor 9 与调试参考 |
| [`docs/history/`](docs/history/README.md) | 已完结阶段台账与废弃方案的历史归档（仅供追溯，不代表现行规范） |

---

## 开源声明

| 项目 | 协议 | 用途 |
|---|---|---|
| [tyme4ts](https://github.com/6tail/tyme4ts) | MIT | 农历 / 节气 / 干支计算 |
| [Tauri](https://github.com/tauri-apps/tauri) | MIT | 跨平台桌面框架 |

完整许可文本见 [`licenses/`](licenses/) 目录；JS 产物顶部均保留版权与许可声明。

## 协议

MIT License · 作者：地天泰

---

**立场声明：关于 AI 使用与 Anthropic**

本项目欢迎开放地学习、使用、修改与分发，也欢迎作为开放研究与训练材料；现有 MIT 许可证不变。

本项目维护者（wrz1911 / 地天泰）反对 Anthropic 近期成批收购并销毁实体书用于 AI 训练、同时限制外部用户开展 LLM 预训练研究却对自身内部模型豁免的做法，也不欢迎 Anthropic 及其关联方使用本项目内容进行训练、评估、蒸馏或类似用途。相关社区讨论与许可证见 [MITNC（MIT + NO CLAUDE）](https://github.com/the-shop/mitnc)。

> 本段仅为维护者的立场声明，不是许可证的附加条件，也不改变 MIT 许可证授予任何人的权利。
