# 历史归档 · 本地安装包打包与旧工具链/签名流程（已停用）

> 本文件归档已废弃方案、旧环境记录或被后续推翻的中间结论（**保留原文，未做改写**），仅作追溯查阅，**不要据此执行命令或修改代码**。
> 现行有效规范见 [AGENTS.md](../../AGENTS.md) 与 `docs/memory/`。归档日期：2026-12-31。
> 背景：自 2026-12-31 起所有安装包（exe/dmg/deb/rpm/AppImage/APK）统一由 GitHub Actions CI 构建签名，本地打包脚本在非 CI 环境只提示不执行。本文件收录此前本地打包、旧 CI 流水、旧内网自动同步、旧 Android SDK/签名路径与待办的原始记录。

## 原 `docs/memory/build-env.md`「脚本布局与入口」(2026-09-24 旧快照)

## 脚本布局与入口

- **脚本布局(2026-09-24 定稿, 只剩 7 个文件)**: 全部收进 `scripts/`, 入口统一为 npm scripts。**Windows 那套已整体删除** —— `build-android.ps1` / `adb-wireless.ps1` / `setup-android.ps1` / `setup-windows.ps1` / `build-windows.sh` 全删, 连 `run-platform.js`(平台派发器)与只有 5 行的 `run-desktop.sh` 也一并去掉; **本项目现在只支持 Linux/WSL 本机构建**, Windows/macOS 交给 CI。最终 7 个:
  · `build.sh` —— **统一构建入口**: `bundle | linux | appimage | android | all`(合并了原 build-bundle / build-tauri / build-appimage, 并把三个脚本里各抄一份的 web 资源同步抽成 `prepare_web()`)
  · `build-android.sh` —— Android 那 9 项 CI 补丁(与桌面链路无关, 独立成文件)
  · `device.sh` —— `wifi | install | list` 子命令(含 WSL loopback 黑洞处理)
  · `setup.sh`(环境体检) · `release.sh` · `deploy-web.py` · `make_launcher_icons.py`
  ⚠️ **本文档 2026-09-24 之前记录里出现的 `build-tauri.sh` / `build_bundle.sh` / `run-desktop.sh` / `adb-wireless.sh` / `*.ps1` 等路径均**已不存在**, 按上表对应到新入口; `npm run build:bundle` 之类的 npm script 名保持不变(底层改成 `scripts/build.sh bundle`)

## 原 `docs/memory/build-env.md`「构建命令」本地打包与旧 CI 缓存基准

- **Linux**:`npm run build:linux`(=`bash scripts/build.sh linux`;rm -rf web → 同步 html/css/4js 资源 → 前端 bundle → npx tauri build)→ 产物 src-tauri/target/release/bundle/{deb,rpm}/阴盘奇门遁甲_1.3.9_amd64.deb
- **⚠️ `npm start` 在 WSL 里需要 DISPLAY(2026-09-24)**: WSLg **是启用的**(`/mnt/wslg` 存在、`/tmp/.X11-unix/X0` 在), 但由 systemd 服务拉起的 shell **不带 DISPLAY**, 于是直接跑二进制会 panic: `Failed to initialize gtk backend!: BoolError { message: "Failed to initialize GTK" }`(退出码 134) —— 看起来像缺库, 其实是缺环境变量。解法 `DISPLAY=:0`, 已在 npm start 里写成 `DISPLAY=${DISPLAY:-:0}` 兜底。起来后仅有 `MESA-EGL: DRI3 error` 警告, 那是 WSL 无 GPU 直通、走软件渲染, 不影响功能
- **Android**:`npx cap sync android`(**必须从项目根执行**;在 android/ 子目录跑报 "platform has not been added" 且 gradle 全 up-to-date 假成功;漏跑 cap sync 会导致 APK 内嵌旧资源——踩过)→ `cd android && ./gradlew assembleRelease` → android/app/build/outputs/apk/release/app-release.apk。**推荐直接用 `npm run build:android`**(一体化脚本, 见下)
- CI(release.yml):test job 已删(用户要求);三桌面 job 用 npx tauri + Swatinem/rust-cache + npm install --legacy-peer-deps;android job 从 Secrets 恢复 keystore + gradle 缓存 action;缓存后 macos 14m37s→4m25s、linux 9m2s→3m39s

## 原 `docs/memory/build-env.md`「CI actions 升级 + runner 锁 ubuntu-24.04」(升级过程记录)

- **CI actions 升级 + runner 锁 ubuntu-24.04(2026-09-24)**: v1.4.3 发版日志三连警告 —— ubuntu-latest 将于 **2026-10-19 迁移 Ubuntu 26**(环境突变, 四平台构建可能集体翻车)、setup-java@v4 弃用、Node20 action 被强制跑 Node24。已做: ubuntu-latest→**ubuntu-24.04**(显式锁定, 到 2027 支持期; 届时需验证 26 再切换)、checkout/setup-node/setup-java→**v5**(target Node24, 警告消除)、gradle/actions/setup-gradle@v3→**v4**(顺带换缓存 key 空间, 解决 v1.4.3 时 gradle-home 缓存 restore 400)。upload-artifact/download-artifact 保持 v4(无 v5, Node20 警告无害)。⚠️ 下次发版后检查日志确认无新警告

## 原 `docs/memory/build-env.md`「Linux 构建链已实测通过」(WSL2/CachyOS, targetSdk 34 旧值)

- **Linux 构建链已实测通过(2026-09-24, WSL2 / CachyOS)**: 补齐了 rustup 工具链(**原状态是只有 shim、一个 toolchain 都没有**, `cargo` 直接报 no active toolchain)、webkit2gtk-4.1 / gtk3 / libsoup3 / pkgconf / base-devel / patchelf / dpkg / rpm-tools / libayatana-appindicator 等系统包。`npm run build:linux` 出 app(5.2M) + deb/rpm(2.5M), **重建产物与入库 bundle 逐字节一致**(git status 干净); `npm run build:android` 出 debug APK(11MB, 多 dex 未混淆属正常), **9 项 CI 补丁逐项核验通过**: versionCode 10402 / versionName 1.4、minSdk 31 / targetSdk 34、hardwareAccelerated=true、权限只剩 INTERNET(SMS 已全清)、图标是 taiji.svg 生成的 5 档 PNG(48/72/96/144/192)

## 原 `docs/memory/build-env.md`「图标生成的 Python 依赖缺口」(旧机 ~/.local 解包 wheel 记录)

- **图标生成的 Python 依赖缺口(2026-10-02 迁移后补齐)**: Arch 的 `python-reportlab 5.0.1` **不带编译版 `_renderPM`**, 其 renderPM 走 `pycairo` extra = **`rlPyCairo` + `freetype-py<2.4` 两者缺一不可**(Arch 仓库只有 python-svglib/python-reportlab/python-cairo, **`freetype-py` 无包**)。只装仓库三个包时 `make_launcher_icons.py` 会报 `cannot import desired renderPM backend rlPyCairo`(缺 freetype-py 时报 `This installation of reportLab has lacks PYCAIRO extra`, 信息有误导性)。本机系统**无 pip**(`ensurepip --user` 也会被 PEP 668 拦下), 故直接把 `rlpycairo-0.4.0` 与 `freetype_py-2.3.0` 的 wheel 解包进 `~/.local/lib/python3.14/site-packages`(免 sudo)。setup.sh 的自检项已加入 `freetype`。⚠️ `build-android.sh` 调用 make_launcher_icons.py 后**无条件打印 `[完成] 图标 → …`**, 生成失败会被日志吞掉 —— 判断图标是否真的重生成要看 res/mipmap-*/ic_launcher.png 的 mtime

## 原 `docs/memory/build-env.md`「网页部署」一次性 Pages 启用与旧内网自动同步规则

- **⚠️ GitHub Pages 必须手动启用一次(2026-09-22)**: README 加"在线体验"链接时发现 `https://wrz1911.github.io/daojiayinpan/` 直接 **404** —— 排查发现 `gh-pages` 分支**早就由 CI 推上去了**(`peaceiris/actions-gh-pages@v4`, 见 release.yml 的 Prepare Pages / Deploy to GitHub Pages 步骤), 但**该 action 只负责推分支, 不会启用 Pages 站点**(仓库 `has_pages=false`)。启用命令: `gh api -X POST repos/wrz1911/daojiayinpan/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'`(得到 build_type=legacy / https_enforced=true)。**注意: `gh api repos/.../pages` 在未启用时返回 404 而不是空对象**, 别把它当成"仓库不存在"。启用后首次构建约 1 分钟; 实测根页 200 并重定向到 `qimen_app/yinpan.html`, 排盘页 4430 字节, 线上 bundle 版本 **v1.4.1**。**此设置是仓库级、一次性的, 不会随 CI 重复部署而丢失**
- **内网网页版(2026-09-22)**: `npm run deploy:web` 把构建产物同步到 **192.168.1.3** 的 nginx, 手机浏览器直接开 **http://192.168.1.3/qimen_app/yinpan.html** 验证, 比装 APK 快得多。**已挂在 `npm run build:android` 之后自动执行**(失败只提示不影响 APK; 加 `-NoDeploy` 可跳过)。细节: 文档根 `/srv/http/qimen`(**属主 wrz, 可直接写, 不需要 sudo**); 推送 5 个文件(yinpan.html / yinpan_app.min.css→重命名为 yinpan_app.css / qimen_bundle.min.js / tyme4j-browser.js / gong_detail_data.js); `--with-apk` 可顺带推 `app-release.apk` 与下载页 `apk.html`。**口令不入库**: 读环境变量 `QIMEN_WEB_PASS` 或项目根的 `.qimen-web-pass`(已 gitignore)。注意另有一份独立拷贝在 `/home/wrz/qimen-web`(与文档根**不是**软链, 本脚本不更新它)
- **自动同步已接进构建(2026-09-24)**: 两条路 —— ①`npm run build` / `build:linux` / `build:bundle` **构建完自动同步**(加 `-- --no-deploy` 跳过; `build:android` 原本就带); ②**`npm run dev`** 监听 `qimen_app/{js,css}` 与 `qimen_app/yinpan.html`, 保存即自动重建+同步(防抖 400ms)。⚠️ watch 必须排除 `qimen_bundle.min.js` / `yinpan_app.min.css` —— 它们是**构建产物**, 不排除会自触发死循环。同步失败只 Warn, **不中断构建**(退出码仍 0)。**认证已改为 SSH 密钥优先**: `deploy-web.py` 先试 `~/.ssh/id_ed25519`(可用 `QIMEN_WEB_KEY` 覆盖), 服务器不接受才回退口令(`QIMEN_WEB_PASS` / `.qimen-web-pass`)。2026-09-24 用 `ssh-copy-id` 给内网机(**hostname archlinux**)的 wrz 授权了本机公钥, 至此**不再需要网页部署口令**; 实测 `npm run deploy:web` **5/5 文件 sha256 一致**, HTTP 拉回比对 md5 亦一致

## 原 `docs/memory/build-env.md`「AGP 9 与 Capacitor 插件生态断裂」含「导出暂缺」中间态的原文（后续已由 NativeSharePlugin 补齐）

- **⚠️ AGP 9 与 Capacitor 插件生态断裂(取舍实录)**: AGP 9 内置 Kotlin, 与 `@capacitor/filesystem/share` 的 `kotlin-android` 旧插件冲突(extension 已注册 + KGP 2.2 的 BaseExtension 被移除); filesystem 8.1.3 只修了 compileSdk 未修 kotlin。**用户拍板"无论如何用 Gradle 9.8, 插件先不管"** → **已从 dependencies 移除两个插件**, JS 侧守卫(`window.Capacitor.Plugins.Filesystem` 判空)保护不炸, **Android 导出备份功能暂缺, 待另实现**(候选: Web Share API `navigator.share`)。@capacitor/android 8.5.2 本体纯 Java 无冲突

## 原 `docs/memory/build-env.md`「JDK 探测」(java-21 default 旧描述)

- **JDK 探测**: build-android.sh 优先 /usr/lib/jvm/java-27-openjdk; 系统 java-21-openjdk 仍是 default(archlinux-java), 仅构建时 export JAVA_HOME

## 原 `docs/memory/build-env.md`「Android 实机构建与补丁守卫」整节（含 ProGuard/file_paths 守卫案例原文）

## Android 实机构建与补丁守卫

- **Android 实机链路打通(Windows 原生, 2026-10-12)**: `npm run build:android -- --release --no-deploy` → **app-release.apk 1.8MB, 21s**(Gradle 缓存热); `apksigner verify --print-certs` 指纹 = `5376ae5f…e8a9` 与手机上已装包**完全一致** → `adb install -r` **覆盖安装 1 秒成功, firstInstallTime 保持 2026-08-15**(数据未丢)。实机截图核验: 信息表/四柱竖排/九宫(八神·九星·八门·天地盘干·暗干)/五行着色/四角马星/外圈隐干/底部按钮全部正常, logcat 无崩溃。**⚠️ 本次揪出两处"守卫写错导致补丁从未落地"的老问题**:
  - **ProGuard 的 keep 规则一直没生效(危害最大)**: build-android.sh 的守卫写的是 `! grep -q 'com\.getcapacitor'`, 而 **Capacitor 模板自带 `-keep class com.getcapacitor.** { *; }`** → 守卫**恒为真** → 整段追加逻辑**永不执行**, `NativeSharePlugin` 的 keep 规则从未写入。后果: R8 裁掉反射加载的插件 → **Android 导出(ACTION_SEND 分享)静默失效**, 而这正是 release 包最难发现的回归(debug 包不混淆, 永远测不出来)。AGENTS 早把它列为"四项配套缺一不可"之一, 却因守卫写法错误一直形同虚设。已改为**三条规则各自检测**(任缺即补)。
    **可复用的验证手法**: 直接查 dex 里的字符串 —— `python -c "import zipfile;b=zipfile.ZipFile(r'<apk>').read('classes.dex');print(b'NativeSharePlugin' in b, b'shareFile' in b)"`, R8 若混淆/裁掉则两者皆 False。本次实测均为 True
  - **file_paths.xml 同类失效**: 守卫只看 manifest 里有没有 `fileprovider`, 而模板态是 `external-path(my_images, path=".")` + `cache-path(my_cache_images, path=".")` —— **授权面覆盖整个外部存储与 cacheDir**(CI 口径只授权 `cacheDir/share`)。已在 else 分支加独立校验并收紧
  - **教训(与 build-android.sh 的 MainActivity 重写同源)**: 幂等守卫的判据必须是**本补丁特有的**特征; 拿"模板可能自带的特征"当判据 → 守卫恒真/恒假, 补丁静默不生效。**改完必须回读产物核实**, 不能只看日志里那句 `[完成] …`

## 原 `docs/memory/build-env.md`「Android 签名」中的旧路径/旧口令存放/丢失找回与中间矛盾记录

- **keystore:android/qimen-release.keystore**,DN=`CN=地天泰, OU=道家阴盘奇门遁甲, O=github.com/wrz1911/daojiayinpan, C=CN`,SHA-256 指纹 5376ae5f...e8a9(**2026-08-15 重生成;旧 CN=王润梓 keystore 归档于 ~/qimen-sign-old/,旧签名 App 无法覆盖安装,用户需先卸载再装新版**),RSA2048/SHA384withRSA/10000 天,别名 qimen
- **keystore 加密备份脚本(2026-09-24)**: `bash scripts/backup-keystore.sh` —— gpg AES256 对称加密到 `~/qimen-sign-backup/qimen-release.keystore.<日期>.asc`, 口令自定(**必须存密码管理器, 口令丢=备份作废**)。恢复: `gpg -d <asc> > android/qimen-release.keystore` + gradle.properties 补口令两行。round-trip 已验证(逐字节一致)。⚠️ **脚本就绪但尚未跑过正式备份** —— 首次请手动执行并抄送 .asc 到离线介质
- **⚠️ 签名材料曾随迁移丢失又找回(2026-09-24)**: 项目从 ~/文档/奇门排盘 迁到 ~/src/daojiayinpan 时 **android/(gitignore 不入库)整个没跟过来**, 本机与 Windows 盘遍寻无果; 最终在**原开发机 192.168.1.3(即内网 nginx 那台, SSH 免密)的 `~/文档/奇门排盘/android/`** 找回 —— `qimen-release.keystore` 与 `gradle.properties` 尾部的两行口令一起 scp 回本地即恢复(指纹已对拍一致)。**教训: 迁移项目时 gitignore 掉的目录(签名/密钥/本地配置)要单独盘点, git 不会替你搬**。另: CI 的 Secrets(KEYSTORE_BASE64/KEYSTORE_PASSWORD)不受本地丢失影响, 但 release job needs android, 本地与 CI 至少要有一路能签
- 签名口令存 android/gradle.properties(QIMEN_STORE_PASSWORD/QIMEN_KEY_PASSWORD,不入库,**口令值只写在该文件,勿再记录到任何入库文件**),build.gradle 用 `project.findProperty()` 读取;**CI:Secrets KEYSTORE_BASE64(keystore 的 base64)+ KEYSTORE_PASSWORD,运行时注入 gradle.properties,仓库零明文密码**;CI APK 与本地签名一致,可覆盖安装升级
- 历史坑:曾经根目录 qimen-release.keystore 与 android/ 下的 keystore 是两个不同文件(CI 与本地签名不一致,覆盖安装失败);旧签名文件已归档 ~/qimen-sign-old/

- **backup-keystore.sh 指纹核对行修复**: 原 grep 无行首锚定+吞 stderr, 首跑输出为空; 改 `^QIMEN_STORE_PASSWORD=` 锚定+去 \r+失败提示。**keystore 正式加密备份已于 2026-09-28 由用户执行**(~/qimen-sign-backup/*.asc)

## 原 `docs/memory/build-env.md`「可靠性工具与修复」中的单次修订批注与小修流水

- **AGENTS.md 142 行"山向暗干引擎侧待改"是过时标注**: 引擎实际已于 2026-09-13(八续)修复(判据仅宫1+_vj归一化, 468组对拍), 本批已更正标注
- **fixYinGanAlign 补 fonts.ready 重算**: 原只跑 10/50/300ms, 中文字体就绪晚于三者时阴干 paddingTop 失准(本文件 219 行老问题收口)

## 原 `AGENTS.md`「算法核心决策」中的 Electron→Tauri 迁移里程碑

5. Electron→Tauri 迁移完成(98MB → 23MB)

## 原 `AGENTS.md`「当前状态与待办(2026-10-28)」过时条目（版本 1.5.0 APK / 本地图标库待修 / build:windows 待清理）

- 版本 **1.5.0**; 本机已产出 v1.5.0 APK(1.9MB, 签名指纹一致, 太极图标), 归档在 `dist/yinpan_1.5.0_android.apk`
- **待修**: `build-android.sh` 的图标生成依赖缺失(svglib / reportlab / rlPyCairo / freetype-py), 失败仍打印 "[完成] 图标 → …" —— 重建 `android/` 时图标会退回 Capacitor 默认。本次已用 `rsvg-convert` + PIL 按 CI 口径(5 档 48/72/96/144/192, #f5f5f5 底)临时补过; 彻底修需装 Python 依赖或把脚本图标步骤改成 rsvg 方案
- **待清理**: `npm run build:windows` 与 `scripts/build.sh windows` 已无使用场景(只在本机开发), 可删

## 原 `AGENTS.md` 构建段中的一次性口令探测记录（非长期规范）

- **CI 签名已配置且验证可用**: GitHub Secrets 含 `KEYSTORE_BASE64` 与 `KEYSTORE_PASSWORD`; tag `v1.5.1` 的 Release workflow 已成功出包。签名口令**不是** `qimen123`(2026-12-31 实测无法解密 `~/qimen-sign-backup/*.asc`, 且 CI Secrets 无需本地口令)。
