<div align="center">

# 阴盘奇门遁甲

**道家阴盘 · 六盘同参 · 三端一核**

时盘、刻盘、心盘、山向、穿壬、命理——六种盘型各臻其用；<br>
桌面、手机、网页——三个平台共用同一份排盘内核。

![version](https://img.shields.io/badge/version-1.6.0-0dc2b3?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)
![platform](https://img.shields.io/badge/platform-Linux%20%7C%20macOS%20%7C%20Windows%20%7C%20Android%20%7C%20Web-lightgrey?style=flat-square)
![calendar](https://img.shields.io/badge/%E5%8E%86%E6%B3%95-tyme4ts-orange?style=flat-square)

[在线体验](https://wrz1911.github.io/daojiayinpan/) · [下载安装包](https://github.com/wrz1911/daojiayinpan/releases/latest) · [六盘详说](#六盘) · [何以立信](#何以立信)

</div>

---

<p align="center">
  <img src="https://raw.githubusercontent.com/wrz1911/daojiayinpan/main/docs/screenshot-android.png" height="680" alt="Android 版 · 时盘完整页面">
</p>

<p align="center"><sub>Android 版 · 时盘 · 滚屏完整截图（信息表、九宫、断局按钮一屏尽览）</sub></p>

---

## 六盘

> 每一盘，都为实战而来。

### 时盘

按时辰起局。阴阳遁、局数、旬首、值符值使、驿马空亡，一眼俱全；支持自选局数。宫位**长按**即得详解——神、星、门、干层层拆解；**短按**点亮「三宫通气」：本宫、先天（过去）、后天（未来）三宫同辉，前因后果一目了然。

### 刻盘

一刻一盘，分柱干支起局。择时而动，细入毫芒。

### 心盘

以心意起局：亲手布置宫位符号，自动推演全盘。盘中既有格局，皆可反推。

### 山向奇门

24 山 360°，按向角度逐度排盘，**13 副盘同屏纵览**；亦可选定山向，细看一局。


### 穿壬

奇门穿大六壬，两式合参：九宫之外，天盘、天将、月将加时、建除列于外圈，四课三传、时运命一应俱全。

### 命理奇门

以出生时间起盘：主盘列四柱、十神、藏干、纳音、地势、空亡、神煞、胎元命宫身宫与旺相休囚死，下接九宫；再附交运、大运、流年，可切换移星换斗、天门地户、长生状态。

---

## 何以立信

排盘工具，算错一字，误人一时。所以本项目把「对拍」当作第一等大事——

- **五千万项对拍，零不一致。** 排盘算法与两个独立的第三方实现逐项比对：时盘/刻盘 171 万项、山向 5054 万项（200 年 × 360 度 × 13 副盘，无一采样缺口）、穿壬 1.7 万项，含局数、值符、值使、马星、空亡与八宫的天地星门神暗干字段。对拍还揪出并修复了马星索引、月将取法、伏吟暗干等多处真 bug。
- **纯原生，轻若鸿毛。** 无框架、无虚拟 DOM、无运行时依赖——纯 HTML + JS，esbuild 压缩后桌面安装包仅 2.5 MB。
- **历法有据。** 农历、节气、干支由开源历法库 [tyme4ts](https://github.com/6tail/tyme4ts) 计算，覆盖年份宽、边界处理稳。

---

## 立即体验

### 在线使用

无需安装，浏览器直接打开：

**https://wrz1911.github.io/daojiayinpan/**

网页版与桌面版共用同一份排盘内核，六盘、断局与调理功能完全一致；需要离线使用或把记录导出到本地文件，请下载安装包。

### 下载安装

从 [最新 Release](https://github.com/wrz1911/daojiayinpan/releases/latest) 获取对应平台安装包：

| 平台 | 文件 |
|------|------|
| Linux | `.deb` / `.rpm` / `.AppImage` |
| macOS | `.zip`（通用压缩包，解压即 `.app`） |
| Windows | `.exe` |
| Android | `.apk`（需 Android 14 及以上） |

> 注：当前线上最新正式版（v1.6.0）macOS 产物若为 `.dmg` 可直接打开挂载；后续版本 macOS 统一改发普通 `.zip` 压缩包（解压即为 `阴盘奇门遁甲.app`）。
>
> **Windows 用户**：exe 未签名，首次运行遇 SmartScreen 提示，点「更多信息」→「仍要运行」即可。
>
> **macOS 用户**：应用未做苹果公证，`.zip` 解压后用**右键点击 App →「打开」→ 再点「打开」**，或到「系统设置 → 隐私与安全性」点「仍要打开」。
>
> **Linux 用户**：Arch 等发行版请用 `.AppImage`——免安装、免 root，赋予执行权限即可运行：
> ```bash
> chmod +x yinpan_*_linux_x86_64.AppImage && ./yinpan_*_linux_x86_64.AppImage
> ```

---

## 本地开发与发版

Linux 桌面安装包（deb / rpm / AppImage）统一由 GitHub Actions CI 构建（本地不打包）。推送 `v*` tag 后会自动构建全平台安装包并发布到 [Releases](https://github.com/wrz1911/daojiayinpan/releases/latest) 与网页版。Android APK 也可在本地用 `npm run build:android` 打包（`-- --release` 打正式签名包需 keystore 与签名口令）。

纯前端开发只需 Node.js（打桌面安装包需 Rust 与系统 WebView 依赖，正式安装包统一由 GitHub CI 构建）：

```bash
npm install --legacy-peer-deps --allow-remote=all   # 安装前端依赖
npm test                                            # 一键完整校验（改 JS/CSS 后提交前必跑）
```

`npm test` 自动完成：esbuild 打包 JS/CSS 压缩产物（入库产物 `qimen_bundle.min.js` 与 `yinpan_app.min.css` 需一并提交）→ **27 盘快照比对** → **66 项全字段核心基准零漂移检查** → `node --test` 全部单元与集成测试 → eslint 检查。改完 JS/CSS 后也可用本地静态服务托管 `qimen_app` 目录（注意入口 HTML 引用的是 `css/yinpan_app.css`，正式构建与 CI 会把 `yinpan_app.min.css` 重命名为它）刷新验证。

## 代码架构与目录结构

本项目采用**纯原生现代 ES Module（ESM）+ CSS / WAAPI / Canvas 2D**，零前端框架、零 TypeScript 编译链、零 polyfill 包袱（单文件硬上限 1000 行）：

| 路径 | 职责 |
|------|------|
| `qimen_app/yinpan.html` | 页面骨架（无内联 `<script>`、零内联 `on*=` 事件，CSP 友好） |
| `qimen_app/js/core/` | **13 个纯计算模块**（奇门/刻盘、金口诀、八字、大运、神煞、山向、穿壬、心盘、先后天规则、历法封装等）：不含 DOM、纯函数 ESM，可直接在 Node/无头沙箱中对拍验证 |
| `qimen_app/js/ui/` | **36 个顶层独立 UI ESM 模块**（另有 `ui/jk-help/` 帮助文案数据分片）：弹窗/抽屉、返回键关闭栈（`dismiss-stack.js`）、排盘与面板渲染、View Transition 与 WAAPI 动效（`motion.js`/`pan-anim.js`，全部尊重 `prefers-reduced-motion`）、轻提示（`toast.js`）、10ms 触感（`haptics.js`）、背景星象（`compass-bg.js`）、盘面共享状态（`pan-state.js`）、回放状态同步（`replay-sync.js`）、备份导入清洗（`import-guard.js`）、温和自动滚动（`gentle-scroll.js`）与启动初始化（`index.js`） |
| `qimen_app/js/yinpan_app.js` | **精简装配入口（约千行）**：显式 `import` 各模块并通过 `deps` 注入共享读取器/回调，不再向 `window` 挂载上百个业务全局函数 |
| `scripts/bundle.mjs` | 基于 esbuild（`target: esnext`、`format: iife`、`minify: true`）把 ESM 依赖图打成单文件 `qimen_bundle.min.js`，HTML 仅引用该产物 |
| `test/*.test.mjs` | 单元/集成测试与红线守护（无全局桥、零内联事件、存档兼容、术语弹窗返回栈、纯函数边界与竞态回归等） |

> 维护者快捷命令说明：
> - `npm run dev` 是监听源码自动重建并**尝试推送到作者私有内网服务器（192.168.1.3）**的工作流；不在该内网时每次保存都会连接失败告警，本地预览不必用它。
> - `npm run release -- X.Y.Z` 会同步版本号并**推送 `main` 与 tag 到 origin**，需要仓库推送权限，仅用于正式发版。在 fork 仓库触发 CI 出 Android release 包时，需先在 fork 仓库自行配置 `KEYSTORE_BASE64` 与 `KEYSTORE_PASSWORD` Secrets，否则签名步骤会失败。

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
