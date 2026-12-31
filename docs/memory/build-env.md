# 构建 / 环境 / 发布 现行参考

> 本文只保留**当前仍有效**的构建、CI、签名、部署与工具链踩坑细节；现行铁律见 [AGENTS.md](../../AGENTS.md)。
> 已废弃的 Windows/WSL 本地构建、本地安装包打包旧流程、旧 SDK/签名流转记录已迁至 [../history/local-packaging-legacy.md](../history/local-packaging-legacy.md) 与 [../history/windows-and-wsl-env.md](../history/windows-and-wsl-env.md)；演进流水见 [../history/journal.md](../history/journal.md)。
> 整理日期：2026-12-31（已对照当前脚本、`release.yml` 与本机环境核准）。

## 当前构建与 CI 架构

- **分工（2026-12-31 全链升级后）**：**Linux 桌面安装包（deb/rpm/AppImage）本地不打包**，由 CI 在发版时构建（本地裸编译 `npx tauri build --no-bundle` 可用，本机已验证通过）；**Android APK 允许本地打包**，且 **本地与 CI 共用同一个 `scripts/build-android.sh`**（不再维护两份补丁漂移）。
  - 注：本次仅升级 CI 配置中的工具链版本，未主动触发远端 CI 运行；正式跑 CI 在后续发版时进行。
- **工具链版本矩阵（2026-12-31 已升级到最新正式版，不含预览版）**：
  - **语言与系统**：本机 Rust `rustc 1.101.0`（CI `rust-toolchain@stable`）；Node 本机 `26.15.0`、CI 统一 `'26'`（当前最新 LTS，Capacitor 9 要求 Node ≥24）；JDK 本机与 CI 均 **`27`**；`Cargo.toml` `rust-version` 已随 Tauri 2.13 提升到 **`1.92`**（Tauri 2.13 / tauri-build 2.8 的 MSRV 为 1.92，不可调低）。
  - **Android**：Gradle **`9.9.4`**（最新正式版） + AGP **`9.5.3`**（最新正式稳定版） + **`minSdk 34`（Android 14，客户手机均在 14 及以上）** + `compileSdk 37` / `targetSdk 37` + Capacitor **`9.2.1`**。
  - **桌面 Tauri**：`@tauri-apps/cli` **`2.13.1`** + Rust `tauri` **`2.13.1`** / `tauri-build` **`2.8.1`**，插件最新（log `2.10.2`、fs `2.8.0`、dialog `2.9.0`、single-instance `2.5.5`、window-state `2.5.1`）；`time` 已从历史精确锁 `=0.3.36` 解锁升到 **`0.3.55`**。
  - **前端与测试包**：`esbuild 0.28.2`、`eslint ^10.17.0`、`globals ^17.15.1`、`jsdom 31.3.0`；历法库 **`tyme4ts` 已从 `1.5.2` 升级到 `1.5.7`**（`tyme4j-browser.js` 由官方 ESM dist 经 esbuild IIFE 重打包暴露 `window.tyme`，`build.sh` banner 已同步为 `1.5.7`，27 盘快照零漂移）。
- **CI 配置中的工具链与 Actions（`release.yml`）**：
  - Ubuntu runner 全部升级为 **`ubuntu-26.04`**（GitHub 最新 LTS 镜像），macOS / Windows 用 `-latest`。
  - Actions 升到最新主版本：`checkout@v7`、`setup-node@v7`、`setup-java@v6`（temurin 27）、`upload-artifact@v7`、`download-artifact@v8`（替代 node20 旧运行时的 v4）、`action-gh-release@v3`；`rust-cache@v2` / `actions-gh-pages@v4` 保持最新主版本。
  - CI 的 android job 直接调用 `bash scripts/build-android.sh --release --ci`（`--ci` 用官方软件源、跳过内网部署；keystore 与口令由 Secrets 经文件与环境变量传入）。不再引入 `setup-gradle` 的专有商业缓存组件。
  - CI 中 `npm install` 使用自动判断 npm 主版本的写法（npm ≥12 自动追加 `--allow-remote=all`，兼容 Node 26 自带 npm 12 或旧 npm）。
- **Linux 桌面本地裸编译方法（不打包安装包）**：`npm install` 后准备 `web/`（`prepare_web` / `build:bundle` + 同步资源），再跑 `npx tauri build --no-bundle`，产物为 `src-tauri/target/release/app`（约 5.5MB，已实测编译通过、动态库全齐）。Linux 安装包 `build:linux` / `build:appimage` 本地仍被守卫拦截。
- **`.gitattributes` 的 `* text=auto eol=lf` 必须保留**：保证 `qimen_bundle.min.js` 等入库产物在任何平台检出字节一致。
- **版本同步与 `release.sh`**：
  - 版本号落点：`src-tauri/tauri.conf.json`、`package.json`、`package-lock.json`（两处）、`src-tauri/Cargo.toml` 与 `Cargo.lock` 的 `app` 条目、`qimen_app/js/yinpan_app.js` 的 `const APP_VERSION`，以及 `android/app/build.gradle`（存在时才同步）。
  - `versionCode = major*10000 + minor*100 + patch`；`versionName` 用完整三段。
  - `npm run release -- X.Y.Z` 会重建 bundle（失败立即中止）、commit 并推 tag 触发 CI 发版，仅在用户明确指示发版时使用；平时**不主动 push、不主动推 tag**。

### `package.json` scripts 速查与适用边界

`package.json` 保留了历史全部入口，但并非每条都适合在本地执行，按行为分三类：

| 分类 | npm script | 本地行为与前提 |
|---|---|---|
| **本地日常可用** | `build:bundle` | esbuild 生成 `qimen_bundle.min.js` 与 `yinpan_app.min.css`；默认不推内网 |
| | `setup` | 只读检查 `node` / `npm` / `python3`，不安装任何东西 |
| | `release -- X.Y.Z` | 触发 CI 发版；**需要 origin 推送权限**，bundle 失败会中止 |
| | `build:android` | **本地打 APK**：默认 debug（`-- --release` 出正式签名包，需 `android/qimen-release.keystore` 与 `android/gradle.properties` 里的口令；加 `--no-deploy` 可跳过推内网） |
| | `adb:wifi` / `adb:install` / `adb:list` | 无线调试与装机辅助（`device.sh`）；需要真机/网络可达设备与 adb |
| | `dev` | 监听重建 bundle 后**每次都尝试推内网 `192.168.1.3`**；不在该内网时每次保存都报同步失败，纯本地预览直接跑 `build:bundle` 刷新浏览器即可 |
| **本地被守卫拦截** | `build` / `build:linux` / `build:appimage` / `build:windows` | **仅 Linux（及 Windows 辅助项）安装包拦截**：非 CI 只打印指引并 `exit 0`（`CI=true` 时才打包）；Android 不在此列 |
| **不经打包守卫，但本地默认跑不通或有额外条件** | `start` | 直接执行 `./src-tauri/target/release/app`；本地不编译桌面二进制时该文件不存在（`DISPLAY` 兜底值是 `localhost:0`） |
| | `cap:sync` / `cap:open` | 直接调 `npx cap`：需要已存在的 `android/` 生成工程（本地默认未生成），`cap:open` 还需本机装 Android Studio。它们不受 `build.sh` 守卫约束，本地「只走 CI 打包」流程中不使用 |

## 前端 bundle 与 npm 注意事项

- **npm 12 `EALLOWREMOTE`**：npm 12 默认 `allow-remote=none`，而本仓库 `package-lock.json` 中大量包（98 个）锁定 `registry.npmmirror.com`（其余为 npmjs）。安装命令必须写：
  `npm install --legacy-peer-deps --allow-remote=all`（`package-lock.json` 有 integrity 校验兜底，不必改全局配置）。
  注意 npm 12 install 可能往 lock 顶层补 `"license"` 字段，不想带进无关提交可在提交前检查 diff。
- **bundle 结构（统一打包器 `scripts/bundle.mjs`，`build.sh` 的 `cmd_bundle` 与 `dev-local.mjs` 均调用它）**：
  - **ESM 入口依赖图打包**：`bundle.mjs` 生成的入口代码先按 `LEGACY_ORDER` 导入 `'tyme4j-browser.js'`（官方 IIFE 历法包，置最前保证 `globalThis.tyme` 先就绪），再依次 `import './ui/index.js'`（安装术语点击委托、全局错误捕获、Android 返回桥 `__uiHandleBack` 与统一调试对象 `window.__debug`）和 `import './yinpan_app.js'`（主装配入口）；`core/` 与 `ui/` 其余模块以及 `qimen_bazi.js`/`qimen_chuanren.js`/`qimen_mingli.js` 与 `core/` 常量/引擎模块全部由显式 `import` 进入依赖图（旧根目录 `qimen_constants.js`/`qimen_engine_min.js` 不进依赖图）（esbuild `bundle: true` 解析依赖与 tree-shaking）。过渡桥 `legacy-globals.js` 与 `window.QM` 挂载**已彻底删除**（常量统一 `import { QM } from './core/constants.js'`）。
  - esbuild 参数已切为 `minify: true`、`target: 'esnext'`、`format: 'iife'`、`charset: 'utf8'`。**bundle 内是原始中文字面量**（不是 `\uXXXX`），可直接 grep 中文判断改动是否进 bundle。
  - 版权 banner 在**压缩完成后**前置拼接，banner 版本号从 `src-tauri/tauri.conf.json` 的 `version` 字段读取（CI 发版写 tag 版本至此文件；`APP_VERSION` 已迁至 `ui/about-dialog.js`，曾出现主文件正则匹配不到输出 `vunknown` 的问题，已修复）；`tyme4ts v1.5.7` 许可写在 banner 中。
  - CSS 压缩产物为 `qimen_app/css/yinpan_app.min.css`（源文件 `yinpan_app.css` 不覆盖；拷贝到 `web/` 或 `www/` 时重命名为 `yinpan_app.css`）。
- **CSP 与内联 `<script>` 防回归**：`tauri.conf.json` 的 `script-src` 为 `'self'` 不含 `'unsafe-inline'`（桌面端再叠加 nonce，内联 `on*=` 事件属性同样失效），`style-src` 保留 `'unsafe-inline'`（内联 style 大量使用）。全项目内联 `onclick`/`onchange`/`onkeydown`/`oninput` **已于 2026-12-31 清零，`qimen_boot.js` 的 `rebind`/`MutationObserver` 已删除**；所有交互用原生 `addEventListener`/事件委托。`bundle.mjs` 开头剥离 HTML 注释后用 JS 正则检查裸 `<script>`，有则抛错中止。
  - bash 坑：`if cmd; then` 是退出码 0 才进分支，python「发现问题 exit 1」必须配 `if ! cmd; then`。
- **版本戳防浏览器旧缓存**：`build.sh`（生成 `web/`）与 `deploy-web.py`（上传）会注入 `?v=<APP_VERSION>-g<git短hash>[-dirty]` 版本戳，解决两次发版之间 `APP_VERSION` 不变导致的 30 天缓存不更新。

## 签名（CI Secrets 为准）

- **CI 签名来源**：GitHub Secrets `KEYSTORE_BASE64`（keystore 文件 base64）与 `KEYSTORE_PASSWORD`，`release.yml` android job 运行时还原 `qimen-release.keystore`（仓库根）并写入 `android/gradle.properties` 的 `QIMEN_STORE_PASSWORD` / `QIMEN_KEY_PASSWORD`，仓库内零明文口令。
  - **PKCS12 keystore 特性**：store 口令与 key 口令**必须相同**；若用 `keytool -storepasswd` 改口令（选项是 `-new` 不是 `-newpass`），keystore 文件字节会变，**两个 GitHub Secrets 必须一起更新**（只改 `KEYSTORE_PASSWORD` 会导致 CI 拿新口令解旧文件失败）。
  - 密钥信息：别名 `qimen`，SHA-256 指纹 `5376ae5f026f504654380feeee5f4d656536ee6f27a359d74acd0e9d8bfae8a9`（前缀 `5376ae5f`…后缀 `e8a9`）。签名指纹不变即可覆盖安装，换 key 则老用户必须先卸载（丢数据）。
- **备份现状**：正式 gpg AES256 加密备份已于 2026-09-28 执行，位于本机 `~/qimen-sign-backup/qimen-release.keystore.20260928.asc`（恢复明文需备份口令，该口令不存于仓库）。持有明文 keystore 时可用 `bash scripts/backup-keystore.sh [输出目录]` 重新生成加密备份。
- **通用教训**：迁移/克隆项目时，gitignore 掉的文件（密钥、本地配置、生成目录）**不会随 git 走**，必须单独盘点；口令绝不写进任何入库文件（包括 `AGENTS.md`）。

## Android 工具链、NativeShare 与 Capacitor 9 对齐口径

### 本机 Android SDK

- 唯一位置：`/home/wrz/Android/sdk`。当前组件：`cmdline-tools` **24.0**（标准 `cmdline-tools/latest/` 布局）、`platform-tools` **37.0.3**、`build-tools` **37.0.0**（并存 `36.0.0`）、`platforms` **`android-37.0`**（并存 `android-36`）。
- Gradle 的 `compileSdkVersion = 37`（整数 API level）可正常匹配 `android-37.0` 平台（已实测通过）。
- 包管理新命令：`android sdk install/list/update --sdk=/home/wrz/Android/sdk`；旧 `bin/sdkmanager` 兼容可用（提示 deprecated）。
- 核验工具：`apksigner verify --print-certs <apk>`（在 `build-tools/37.0.0/`）与 `aapt2 dump badging`；装机后可用 `adb shell dumpsys package com.qimen.yinpan` 直接回读真实 `minSdk`。

### 本地与 CI 共用 `scripts/build-android.sh`（Capacitor 9 适配）

- **参数**：默认 `assembleDebug`；`--release` 打正式签名包；`--skip-web` 跳过 `www/` 重建；`--no-deploy` 不推内网；`--ci` 用官方源、跳过内网部署（CI 用）。
- **签名材料**：`qimen-release.keystore`（根目录会自动拷入 `android/`）+ 口令（环境变量 `QIMEN_STORE_PASSWORD`/`QIMEN_KEY_PASSWORD` 优先，其次 `android/gradle.properties` 或根目录 `qimen-signing.properties`，均不入库、不打印日志）。
- **Capacitor 9 关键差异（实测 Cap 9.2.1 模板得出）**：
  - **`PluginMethod` 包名变更**：从 Cap 8 的 `com.getcapacitor.annotation.PluginMethod` 移到 **`com.getcapacitor.PluginMethod`**！自研 `NativeSharePlugin` 已改新 import，写旧路径必编译失败。`Plugin` / `PluginCall` / `JSObject` / `CapacitorPlugin` 包名未变。
  - **模板默认值变化**：Cap 9 `variables.gradle` 默认 `minSdk = 26`、`compileSdk = 37`、`targetSdk = 37`（不再是旧模板 23/35/35）。**写死匹配旧数字的 sed 会静默失效**，本脚本统一按属性名正则替换并回读 `grep` 断言（`minSdk 34` 已实机确认）。
  - **`app/build.gradle`**：默认 `minifyEnabled true` 与 `proguard-android-optimize.txt`（本脚本幂等补 `shrinkResources true`）。
  - **`MainActivity` 默认含 `EdgeToEdge.enable(this)`**：脚本保留 `EdgeToEdge.enable(this)` + 透明栏 + `android.R.id.content` insets padding + `setTextZoom(100)` + `registerPlugin` 在 `super.onCreate` 前。已在 Android 17 真机截图核验顶部状态栏与底部手势区均无遮挡。
  - **AndroidX**：沿用 Cap 9 模板官方适配值（core `1.19.1`、appcompat `1.8.0` 等），不硬升可能要求更高 compileSdk 的版本。
- **图标生成铁律（踩坑总结）**：**先删除模板自带的默认机器人 `ic_launcher*.png` 再生成**！绝不能用「旧 PNG 是否存在」判断是否生成成功（模板自带文件会导致判断恒真而跳过）。现行顺序：`convert`（CI ImageMagick 口径）→ `rsvg-convert`+PIL（本机自带）→ Python svglib，最后**回读像素尺寸断言 5 档齐全**。
- **签名与 R8 核验**：PKCS12 的 store/key 密码一致；导出分享四配套为 `registerPlugin` 在 super 前、`FileProvider`、仅 `cache-path share/`、ProGuard 保留 `NativeSharePlugin`；用 zip 读 `classes*.dex` 断言含 `NativeSharePlugin` 与 `shareFile` 字符串验证未被 R8 裁掉。
  - **`NativeSharePlugin` 现有两个 `@PluginMethod`**：`shareFile`（`ACTION_SEND` 系统分享 JSON 备份）与 **`openExternal`**（`ACTION_VIEW` + `CATEGORY_BROWSABLE` 在**系统默认浏览器**打开链接，不强制 chooser、只放行 `http(s)://`；关于弹窗 GitHub 链接 `#aboutRepoLink` 通过 `Capacitor.Plugins.NativeShare.openExternal` 调用，reject 时降级 `window.open('_blank')`）。

## 网页部署（GitHub Pages 与内网 nginx）

- **GitHub Pages 缓存破除（2027 跨年 v1.6.0 实测踩坑修复）**：Pages 固定下发 `cache-control: max-age=600`（10 分钟强缓存），而 `yinpan.html` 若引用固定文件名 `js/qimen_bundle.min.js` / `css/yinpan_app.css`，浏览器在缓存期内根本不发请求（即便服务端 `gh-pages` 已部署新代码，用户打开仍像「网页端没更新」）。**现行方案**：CI `release.yml` 的 `Prepare Pages` 步骤给 `pages/qimen_app/yinpan.html` 的 CSS/JS 引用与根 `pages/index.html` 跳转目标自动注入 `?v=${VER}` 版本参数，并给 HTML 加 `<meta http-equiv="Cache-Control" content="no-cache">`（**仅作用于 Pages 产物目录，不动桌面 Tauri `web/` 拷贝避免协议解析 query 差异**）。紧急手动破除时改 `gh-pages` 分支 HTML 推一个 commit 即可（推 `gh-pages` 分支不会触发 Release CI，Pages 约 40s 完成部署）。
- **GitHub Pages（正式网页）**：仓库 Pages 源已配置为 `gh-pages` 分支根目录（仓库级一次性设置，已完成；`peaceiris/actions-gh-pages` 只推分支不会替仓库开启 Pages）。CI `release` job 自动部署并自检：带重试拉线上 `qimen_bundle.min.js` 断言包含 `"<版本号>"` 版本串。
  - ⚠️ 自检必须断言版本字符串而非 `APP_VERSION=`（esbuild 会 mangle 变量名）。
- **内网 nginx（可选，仅内网可达时）**：`python3 scripts/deploy-web.py`（需 Python `paramiko`；`npm run deploy:web`）。
  - 上传 **4 个文件**：`yinpan.html`、`yinpan_app.min.css`（远端改名 `yinpan_app.css`）、`qimen_bundle.min.js`、`gong_detail_data.js`（`tyme4j` 已并入 bundle，不再单独推 `tyme4j-browser.js`）；上传时注入版本戳并做 sha256 校验。
  - 认证：**优先 SSH 密钥**（默认 `~/.ssh/id_ed25519`，`QIMEN_WEB_KEY` 可覆盖），失败回退口令（环境变量 `QIMEN_WEB_PASS` 或 `.qimen-web-pass`）。
  - 可覆盖项：`QIMEN_WEB_USER`（默认 wrz）/ `QIMEN_WEB_HOST`（默认 192.168.1.3）/ `QIMEN_WEB_PORT` / `QIMEN_WEB_ROOT`（默认 `/srv/http/qimen`）；参数 `--dry-run` 只列出文件、`--with-apk` 顺带推 APK 与下载页。
  - 默认不随 `build:bundle` 自动执行；只有 `npm run deploy:web` 或 `build.sh bundle --deploy` 才显式推。`npm run dev:lan`（`scripts/watch.js`，旧内网工作流备用）监听 `qimen_app/{js,css}` 与 `yinpan.html` 后重建并尝试推内网；**日常 `npm run dev` 已是本机热重载调试（`scripts/dev-local.mjs`），不推内网**。内网服务器缓存策略脚本 `scripts/nginx-cache.sh` 是在服务器上执行的一次性配置工具。

## 真机无线 adb 调试（Linux 可用，`scripts/device.sh`）

- 手机无 root 无法固定 Android 11+「无线调试」随机端口，故用经典 TCP/IP 模式把 adbd 固定为 **5555**。
- 命令（均保留在 `package.json`）：
  - `npm run adb:wifi`（`device.sh wifi`）：地址来源优先级 `--ip` > USB 探测 > 上次成功缓存（`$XDG_CACHE_HOME/qimen-adb-wireless.txt`）> 同网段 5555 扫描；缓存路径里旧名 `qimen-adb-wireless` 是历史命名，不影响功能。
  - `npm run adb:install`（`device.sh install`）：安装 APK（`--release` 选 release 包，识别 debug/release 签名冲突）。
  - `npm run adb:list`（`device.sh list`）：列出已连接设备。
- **注意事项**：
  - 手机重启后 TCP 模式失效，需 USB 连接跑一次 `npm run adb:wifi -- --setup`（执行 `adb tcpip 5555`）。
  - 首次连新设备报 `failed to authenticate` 是手机未授权弹窗，`device.sh` 已内置多次重试（按提示在手机点「允许」即可）。
  - debug 签名与正式签名不同，覆盖安装会报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`（需先卸载，注意卸载清数据）；同正式签名可直接 `adb install -r` 保留数据覆盖。
  - 取本机局域网 IP 用 `ip -4 route get 1.1.1.1`（别用 `ip addr show scope global` 盲取）。

## 新代码语法规约与测试/对拍工具约定

- **JS**：现行已是 **esbuild `target: 'esnext'` 与 ESLint `ecmaVersion: 'latest'`**（切换已完成，严禁回退 `es2020`），新写代码直接用现代 ES 能力（见 AGENTS 铁律二）。`||` → `??` 注意只兜 null/undefined（`NaN` 不被 `??` 接住）；领域纯函数内禁用隐式 `new Date()`。改完必须 eslint **0 errors / 0 warnings**（`npm run lint` 带 `--no-warn-ignored`）+ 快照回归。
- **CSS**：原生 `aspect-ratio`（**禁 `@supports` 旧回退**）/grid/变量/calc/clamp/`:has()`/原生嵌套直接用现代写法；少堆冗余 `!important`；全仓动画遵守 `prefers-reduced-motion`（含 JS WAAPI 守卫测试）。
- **入库回归与对拍工具现状**：
  - `scripts/snapshot.js` + `docs/snapshots/pan-snapshots.json`：**入库的日常回归**（快照文件结构为 `{generated, count: 27, snaps: [...]}`，27 个盘面快照：时/刻盘×9 时间点含交节跨日跨年闰年、山向×8 度数、命理×1），只读比对命令是 `node scripts/snapshot.js`（需 devDependency `jsdom`）。
    - ⚠️ **`node scripts/snapshot.js gen` 会覆盖重写入库快照文件**，只在确认算法/历法改动符合预期时才允许执行；日常回归跑无参模式（默认 `check`），切勿拿 `gen` 把回归红灯直接改成绿灯。
  - **Android 模拟器与 WebView CDP 无头调试（已实测打通，绝不碰手机）**：
    - 启动模拟器后台无窗口模式：`$ANDROID_HOME/emulator/emulator -avd qimen35 -no-window -no-audio -no-boot-anim -no-snapshot -gpu lavapipe -memory 2048`（**必须用 `lavapipe`（Mesa 官方软件 Vulkan ICD）+ ANGLE，不要用 `swiftshader_indirect`**——实测 `swiftshader_indirect` 抓屏时频繁报 `bad color buffer handle` 后触发 qemu `SIGSEGV` 段错误退出；换 `lavapipe` 后连续重绘抓屏压测稳定无崩溃）（`nohup` 脱离终端，约 22s 冷启动完成，Android 15 API 35 自带 WebView Chromium 124）；
    - **所有 ADB 命令强制带 `-s emulator-5554`**（本机常连着用户手机无线 ADB `192.168.1.4:5555`，绝不向手机执行 install/uninstall/input/screencap，绝不碰正式包 `com.qimen.yinpan`）；打 debug 测试包临时把 `build.gradle` `applicationId` 与 `strings.xml` 改为 `com.qimen.yinpan.modtest` / 「星枢测试版」并用 `trap` 恢复原文件，debug 签名无需 keystore；
    - 交互与截图：`adb -s emulator-5554 shell input tap/swipe/keyevent`（注意 Android 数字键码 `KEYCODE_1=8` 起顺推，`5` 是 12，与 Linux 键码不同）、`exec-out screencap -p` 或 `screencap` 后 pull；
    - **WebView CDP 精准调试**：debug 包自带 `webContentsDebuggingEnabled`，执行 `adb -s emulator-5554 forward tcp:9222 localabstract:$(adb -s emulator-5554 shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1)`，Node 26 原生 `fetch('http://127.0.0.1:9222/json/list')` 取 `webSocketDebuggerUrl`，原生 `new WebSocket(...)` 直接发 `Runtime.evaluate`（读 DOM 几何/状态/错误日志）、`Input.dispatchTouchEvent`（真实触控聚焦弹软键盘）与 `Input.insertText`——比手算像素坐标可靠得多；
    - 软键盘机制：全面屏 Insets 透传下软键盘弹出 `innerHeight` 不变，原生 `MainActivity` 模板注入 `--ime-height`（键盘 CSS px 高）供前端计算真实键盘顶缘。
  - `scripts/parity/`（**已入库**，含 `run-all.js`、`run-parity.js`、`test-changsheng.js` 与 `ours-core.js`；其中本项目 ours 侧由 `ours-core.js` 直接动态 `import` `core/` ESM 引擎并预初始化，不再用 `vm` 加载旧根目录脚本）与 `docs/parity/`（对拍报告、十二长生规格与 JSON）：用于对第三方实现的字段级对拍。**运行时依赖外部环境变量指向第三方脚本/CLI**（`QIMEN_THIRD_YINPAN_JS`、`QIMEN_THIRD_CLI_BIN`、`QIMEN_THIRD_SHANXIANG_JS`、`QIMEN_THIRD_LIUREN_JS`、`QIMEN_THIRD_CHUANREN_JS`、`QIMEN_THIRD_MINGLI_JS`）；未设置这些路径时脚本会明确报「未设置 …」退出。本机当前未配置这些第三方文件，故日常无外部基准回归用 `snapshot.js`。
  - 本地临时验证脚本：沿用 `scripts/verify_*.js` / `scripts/verify_*.py` 命名会被 `.gitignore` 忽略，**不入库、不进 CI**；注意仓库当前**不含**任何 `verify_*.js`（旧文档提到的 `verify_rebind_behavior.js` 已不存在）。
