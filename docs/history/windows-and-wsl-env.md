# 历史归档 · Windows 与 WSL 环境适配（已废弃）

> 本文件归档已废弃方案、旧环境记录或被后续推翻的中间结论（**保留原文，未做改写**），仅作追溯查阅，**不要据此执行命令或修改代码**。
> 现行有效规范见 [AGENTS.md](../../AGENTS.md) 与 `docs/memory/`。归档日期：2026-12-31。
> 背景：项目曾迁移至 Windows / WSL 开发，2026-10-28 用户决定只在本机 Linux 开发，2026-12-31 起本地不再打包安装包。当前为原生 Arch Linux（Wayland），非 WSL。
> 另见同目录 [journal.md](journal.md) 中 `2026-09-21 【已废弃】Windows 开发环境固化` 专题段落（位于流水账末尾）。

## 原 `docs/memory/build-env.md`「开发环境收敛（2026-10-28 用户决定）」

## 开发环境收敛（2026-10-28 用户决定）

- **开发环境收敛: 只在本机 Linux 开发(2026-10-28 用户决定)**: 不再在 Windows 主机(D:\src\daojiayinpan)开发/构建。由此产生的约束:
  · **不需要** `npm run build:windows` / `scripts/build.sh windows`(Windows 本地构建入口, 已无使用场景; 删除与否见待办)
  · `scripts/build.sh` 与 `scripts/build-android.sh` 里的 `to_native()`(cygpath) 与 `has_exe()`(.exe 后缀) 是**历史 Windows 垫片**, Linux 下分别退化为"原样返回""多试一次 .exe", 保留不影响功能, 新代码不必再依赖
  · 不再处理 MSYS 路径、`.exe` 后缀、`local.properties` 反斜杠、CRLF/autocrlf 之类的 Windows 问题; **但 `.gitattributes` 的 `* text=auto eol=lf` 必须保留** —— 它保证入库产物(qimen_bundle.min.js / .min.css)在任何检出环境下逐字节一致, 与"是否支持 Windows"无关
  · CI 的 `windows` job **保留**(发布 Windows exe), 它只跑 `npx tauri build --no-bundle`, 不依赖本地 Windows 脚本
  · 2026-09-21 / 2026-10-04 / 2026-10-12 三段 Windows 记录仅作回溯参考, **不要据此再做适配**

## 原 `docs/memory/build-env.md`「`npm start` 在 WSL 里需要 DISPLAY」

- **⚠️ `npm start` 在 WSL 里需要 DISPLAY(2026-09-24)**: WSLg **是启用的**(`/mnt/wslg` 存在、`/tmp/.X11-unix/X0` 在), 但由 systemd 服务拉起的 shell **不带 DISPLAY**, 于是直接跑二进制会 panic: `Failed to initialize gtk backend!: BoolError { message: "Failed to initialize GTK" }`(退出码 134) —— 看起来像缺库, 其实是缺环境变量。解法 `DISPLAY=:0`, 已在 npm start 里写成 `DISPLAY=${DISPLAY:-:0}` 兜底。起来后仅有 `MESA-EGL: DRI3 error` 警告, 那是 WSL 无 GPU 直通、走软件渲染, 不影响功能

## 原 `docs/memory/build-env.md`「无线调试部署」中的 WSL / Windows 专属段

- **手机重启后 TCP 模式失效**: 用 USB 连一次并跑 `npm run adb:wifi -- --setup` 重设(脚本内 `adb tcpip 5555`)。⚠️ **WSL 下没有 USB 直通**(手机插在 Windows 上, WSL 内核里也看不到设备, `adb devices` 永远为空), 所以 `--setup` 在 WSL 里用不了, 只能二选一: ① **Windows 侧装 platform-tools**, 用 `adb.exe tcpip 5555` 做那一次重设(WSL 只负责后续连接); ② 装 **usbipd-win** 把 USB 转发进 WSL(`winget install usbipd` → `usbipd list` → `usbipd attach --wsl --busid <id>`)。
- **Windows 原生开发时 USB 直连可用(2026-10-12 实测, 无需 usbipd/WSL 那套绕法)**: Windows 侧 `D:\app\dev\androidsdk\platform-tools\adb.exe` 直接看得到 USB 设备(手机开 USB 调试即可), `adb tcpip 5555` 也能直接跑。本次完整流程: `adb devices`(USB 识别 **5d5c76a6**) → `adb install -r` 覆盖安装 → `adb tcpip 5555` → `adb connect 192.168.1.4:5555` → 回读 `getprop service.adb.tcp.port`=5555。之后 **USB 与无线同时在线**(`adb devices` 两条记录), 拔线后无线仍可用。⚠️ 手机重启后 5555 失效, 仍需 USB 插一次重设(与 AGENTS 既有结论一致)
  ⚠️ **WSL 网络必须是 mirrored 模式**, WSL 才能直接 `adb connect` 到手机 —— 实测本机 WSL 与 Windows 同为 **192.168.1.2**(`/etc/wsl.conf` 未设 `networkingMode` 时, 新版 WSL 默认即 mirrored), 手机 192.168.1.4:5555 直连可用, **无需任何端口映射**。若是 NAT 模式(旧 WSL), 手机与 WSL 不同网段, 需在 Windows 上 `netsh interface portproxy` 或直接改用 Windows 侧 adb

- 当前环境: 电脑 **192.168.1.2** / 手机 **192.168.1.4**(SSID "Wrz"), 序列号 **5d5c76a6**, 型号 25102RKBEC, Android 16 (API 36)。手机开着 VPN(tun0) 不影响 adb
- 所有命令需加 `-s 192.168.1.4:5555`, 例如无线安装:
  `D:\devtools\android-sdk\platform-tools\adb.exe -s 192.168.1.4:5555 install -r android\app\build\outputs\apk\release\app-release.apk`
  (实测传 2.08MB 包 **0.7 秒**, 约 2.9MB/s)

- **⚠️ WSL 下 adb 的 loopback 黑洞(2026-09-24 实测定位, 排查花了一轮)**: `adb devices` 会**永久挂起** —— 25 秒零输出、CPU 仅 0.002s、5037 无人监听。`strace` 显示它停在 `connect(3, {sin_port=5037, sin_addr="127.0.0.1"}) = ? ERESTARTSYS`,即**不是 adb 的毛病**: WSL(mirrored)下连接**未被监听的 127.0.0.1 端口不会立刻 ECONNREFUSED, 而是黑洞**, 而 adb client 的启动流程恰恰是「先 connect 探测 server → 失败才 fork 一个」, 于是它永远走不到启动分支。**解法: 绕过探测, 直接 `adb -L tcp:5037 nodaemon server` 进 server 模式**; 5037 一旦有人监听, 后续所有 adb 命令(含手动敲的)立刻恢复(实测 0.03~0.19s)。两条路都已铺: ① **systemd user service** `~/.config/systemd/user/adb-server.service`(ExecStart 就是上面那条 nodaemon, 已 `enable` + `loginctl enable-linger wrz`, 开机即有); ② `scripts/adb-wireless.sh` 里的 `ensure_adb_server()` 兜底(检测到 5037 没监听就自己拉起来)。⚠️ **该黑洞是间歇性的** —— 同一台机器上有时 `adb devices` 直接 0.19s 成功, 所以不能用"现在能跑"来判定问题不存在, 两条路都要留
- **⚠️ 取本机局域网地址别用 `ip addr show scope global`**: WSL 的 DNS 代理 **10.255.255.254 挂在 `lo` 上却带 scope global**, 会被误当成局域网地址, 于是"扫描同网段找手机"扫的是 `10.255.255.0/24`(实测踩到, 扫了个寂寞)。正确取法: `ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}'`

## 原 `docs/memory/ui-ux.md`「桌面版 UI 的自动化验证手法(WSLg / xdotool / magick)」

- **桌面版 UI 的自动化验证手法(2026-09-24, 本次定位就靠它)**: WSLg 可用(`DISPLAY=:0`), 于是 Tauri 界面可以完全脚本化验证 —— ①`setsid nohup ./src-tauri/target/release/app &` 启动; ②`WID=$(xdotool search --name '阴盘' | head -1)` 取窗口; ③`eval "$(xdotool getwindowgeometry --shell $WID)"` 拿到窗口左上角 **X/Y** —— **窗口内坐标必须加上它才是屏幕坐标**; ④`xdotool mousemove $((X+..)) $((Y+..)) click 1` 点击; ⑤`magick import -window $WID out.png` 截图, `magick compare -metric AE a.png b.png null:` 数差异像素(AE 输出的是差异像素个数, 0 = 完全没响应)。⚠️ **三个坑**: a) **`import -window root` 在 ImageMagick 7 下报 "missing an image filename"**, 必须用 `-window <窗口ID>`; b) **`pkill -f 'target/release/app'` 会匹配到自己这条命令行、把自己杀掉**(与 `pkill -f adb` 同一个坑), 要用 `pkill -x app`; c) 窗口内容**会滚动**, 按钮区常在首屏之外, 点之前先 `xdotool click 5` 滚下去并截图确认坐标。**判读结果时别只看"有没有变化"**: 先后天标记的效果是"三宫同时变色+角标", 用 `XIANTIAN_GONG`/`HOUTIAN_GONG` 的映射反查才能确认点中的是哪一宫(本次点击的宫位与预期差一格, 但映射精确吻合, 反而更可信)

## 原 `docs/memory/build-env.md`「Windows 本地构建链（2026-10-28 已废弃）」整节

## Windows 本地构建链（2026-10-28 已废弃）

- **【已废弃 2026-10-28 · 仅作历史参考, 不再适用】Windows 本地构建链打通(2026-10-04, 全链路实测通过)**: 工作区自 Linux 侧同步而来(node_modules 是 linux 平台包、src-tauri/target 是 Linux 产物、local.properties 指向 /home/wrz/...), 本次逐项恢复到 Windows 可用。依赖侧只需一条命令: `npm install --legacy-peer-deps`(秒级换装 @esbuild/win32-x64 + @tauri-apps/cli-win32-x64-msvc, lock 内条目齐全, **不必删 lock/node_modules**)。五个非显然的坑:
  - **bash 必须有**: 构建脚本全是 bash, Windows 终端里 `npm run build:*` 报 `'sh' is not recognized`。把 **`D:\app\dev\Git\bin` 加进用户级 PATH** 即可(Git for Windows 自带 bash 5.3 + sed/awk/grep/find/wc/mktemp, 够用); 仍然**不要**加 `Git\usr\bin`(POSIX find/sort 会遮蔽系统命令)
  - **⚠️ MSYS 路径不能作为参数传给原生 python.exe**: Git Bash 里 `$ROOT` 是 `/d/src/daojiayinpan`, 而 `command -v python3` 解析到的是**原生 Windows** python —— MSYS 只在自身 shell 内认这种路径, **不转换引号内文本**。于是 build.sh 的 CSP 防回归检查 `open('$ROOT/qimen_app/yinpan.html')` 必然 FileNotFoundError, 被判成"yinpan.html 含内联 script"而 Die —— **报错完全指错方向**(实测白查一轮)。修法: 各脚本加 `to_native()`(`cygpath -w`; Linux 无 cygpath 时原样返回), 凡把路径当**参数**交给原生程序的场合先过它
  - **⚠️ Windows 可执行文件带 `.exe`**: `[ -x "$JAVA_HOME/bin/javac" ]` 与 `[ -x "$ANDROID_HOME/platform-tools/adb" ]` 在 Windows 上恒为假 → 把装好的 JDK/SDK 误判成"未配置"。修法: 加 `has_exe()`(两种后缀都试)
  - **⚠️ `local.properties` 是 Java Properties 格式, 反斜杠是转义符**: 写 `sdk.dir=D:\app\dev\androidsdk` 会被解析成 `D:appdevandroidsdk`(反斜杠被吞), Gradle 报 `Could not determine the dependencies of task ':app:compileDebugJavaWithJavac' > java.io.IOException: 文件名、目录名或卷标语法不正确` —— **症状离病因极远**。修法: 写**正斜杠**(`D:/app/dev/androidsdk`, AGP 完全接受, Linux 路径不受影响)
  - **新增 `npm run build:windows`**(=`scripts/build.sh windows`): `prepare_web` + `npx tauri build --no-bundle`。**必须带 `--no-bundle`** —— tauri.conf.json 的 `bundle.targets` 是 deb/rpm/appimage, Windows 上不适用; 产物是裸 `src-tauri/target/release/app.exe`
  **实测基线**: `build:bundle` 重建 1329610 字节, **SHA256 与 Linux 侧入库产物逐字节一致**(`D4B0DCE8…` —— 即 CI 的 `git diff --exit-code` 校验在 Windows 上同样能过); `build:windows` 首次 **1m35s → app.exe 4.3MB**, 启动拉起 12 个 `msedgewebview2.exe`; `build:android` 出 **debug APK 9.7MB**(`BUILD SUCCESSFUL in 30s`)。图标生成的 Python 依赖在 Windows 上**比 Arch 顺利得多**: `python -m pip install --user svglib reportlab Pillow rlPyCairo "freetype-py<2.4"` 一次装成(pycairo 有 cp314 win_amd64 wheel), 实测出 10 个 PNG
  **git/环境适配(4 项)**: ①仓库拷来后 `core.filemode=true` 会把"Windows 无执行位"报成 7 个 `.sh` 的**假修改** → 置 **`core.filemode=false`**(index 内保持 100755, 提交后仓库不变); ②`.gitignore` 末尾两行中文注释是**历史编码损坏**(既非 UTF-8 也非 GBK, read 工具直接报 invalid UTF-8) → 已按 HEAD 原始字节逐行重建为纯 UTF-8(**⚠️ 别用 latin1 往返去改它 —— 会把原本正常的中文行一起变成 mojibake, 本次已踩过并返工**); ③新机器首次 commit 报 `unable to auto-detect email address` → 按历史身份配 `user.name=wrz` / `user.email=stripsss@live.com`; ④GitHub SSH: `ssh-keyscan github.com` 在 Win32-OpenSSH 下**拿不到 host key**(报 `choose_kex: unsupported KEX method sntrup761x25519-sha512@openssh.com`), 要用 `ssh -o StrictHostKeyChecking=accept-new -T git@github.com` 才写得进 known_hosts; **推送仍需 ssh-agent**(服务默认 Disabled, 启动需管理员: `Set-Service ssh-agent -StartupType Automatic; Start-Service ssh-agent; ssh-add`)
