# iDroid 手机端 ARM64 macOS 环境调研记录（历史归档）

> **【历史归档导读 · 2026-12-31】** 本文为早期针对手机内 iDroid（`dev.idroid.panel`）ARM64 macOS guest 环境的 SSH 打通与编译可行性调研原文，**属于未落地的探索性方案**（guest 网络仅 loopback、需用户手动开远程登录、工具链安装存在 `.pkg`/子进程杀限等障碍）。用户后续明确 **Mac 环境仅作临时验证备用（走 `ssh mac` 的 x86 Mac 虚拟机编译 Universal 普通 `.zip` 包，不折腾手机 iDroid）**，故归档备查，**请勿照此去配置或打扰用户手机**。

---

## iDroid 手机端 ARM64 macOS 调研与远程连接指南（用户 2026-12-31 提供真机环境并实测确认在跑 macOS）

- **定位（为什么这就是我们要的 ARM 环境）**：用户手机中已安装 iDroid 并成功运行 **ARM64 macOS 且开启了硬件加速**（Metal 经 `metal2vulkan` 走手机 GPU）。iDroid 是 KernelSU 作者 weishu（tiann）的开源项目：**不是模拟器也不是 hypervisor 硬件虚拟机**，而是用自研 `ikernel`（seccomp 拦截系统调用 + 模拟 Mach IPC / IOKit）让 Apple 未修改的 **arm64** 二进制直接跑在 **ARM64 安卓手机 CPU** 上（原生执行速度）。来源：[官方 README](https://github.com/tiann/iDroid) 与 [docs/architecture.md](https://github.com/tiann/iDroid/blob/main/docs/architecture.md)。
- **用户手机实测现状（只读探测，未动手机界面与排盘包）**：
  - 包名 `dev.idroid.panel`，版本 **`0.14.1`**（versionCode 2097），`base.apk` 已用 `adb pull` 到 `/tmp/idroid-phone.apk` 并用 `aapt2 dump strings` 提取验证；
  - macOS 在后台运行（`MainActivity visible=false`，iDroid 退后台 guest 继续运行）；
  - 手机 TCP 监听列表：**`22` 与 `2222` 均未监听**（直接 SSH 当前连不上）；`5900`（VNC 桌面）与 `5555`（无线 ADB `192.168.1.4:5555`）正在监听；
  - 安装包内全部 SSH 字符串（仅 4 句）明确写明：密码用于 **bootstrap（iOS 越狱引导环境）的 root/mobile 账户**、「登录 **iOS**」、「下次启动 **iOS** 生效」——**网上流传的「2222 端口 + 默认用户 alpine」SSH 只属于 iOS 模式，macOS 模式没有这套内置 SSH**！
- **macOS guest 能否 SSH 登录？——能跑 macOS 原生 OpenSSH，但非开箱即用**：
  - macOS guest 是原生 macOS，自带 `/usr/sbin/sshd`（系统设置 → 通用 → 共享 →「远程登录」）；官方仓库有专门针对 macOS guest SSH 的内核修复：
    - 已合并：[PR #1092](https://github.com/tiann/iDroid/pull/1092) 实现 Darwin `setitimer/getitimer`（否则自带 sshd 报 `login grace time setitimer failed` 拒绝会话）；
    - 已合并：[PR #3836](https://github.com/tiann/iDroid/pull/3836) 修复 pty `chown` 属主使 `ssh -t` 交互式会话可保持；
    - [Issue #5641](https://github.com/tiann/iDroid/issues/5641)：v0.13.0 root sshd 因 `chroot("/var/empty")` 返回 `ENOSYS` 导致连接即断，2026-12-30 已标完成（`chroot(2)` 后续已补），用户 0.14.1 是否含完整修复需实测。
  - **网络限制（关键！）**：官方 `docs/architecture.md`「Guest networking」明确写：**guest 内监听 socket 仅接受 loopback（`127.0.0.1`）连接**，不直接暴露到 Wi-Fi 局域网——所以电脑直接 `ssh darwin@192.168.1.4` 连不通（实测 22/2222 也 Connection refused）；而 guest 的 TCP loopback 与 Android 宿主 loopback 共享。
  - **推荐连接方式（免插 USB，用现有无线 ADB 端口转发）**：
    1. 用户在 iDroid 的 macOS 中打开「系统设置 → 通用 → 共享 → **远程登录**」（或在 Mac 终端执行 `sudo /usr/sbin/sshd`），确认 sshd 监听在 22；
    2. 电脑执行 `adb -s 192.168.1.4:5555 forward tcp:12222 tcp:22`；
    3. 电脑执行 `ssh -p 12222 darwin@127.0.0.1`（macOS guest 默认登录账密为 **`darwin` / `darwin`**，用户已自行改过则用改后密码；本机连前先确认 SSH 横幅 `SSH-2.0-OpenSSH...`）。
  - **SSH 未通时的备选远程方式**：官方「电脑桌面模式」（电脑装 `scrcpy 3.3+` 经 ADB 把 macOS 投屏到电脑窗口操作，见 [官方 macOS 使用文档](https://github.com/tiann/iDroid/blob/main/site/docs/macos/index.html)）；macOS 的 `~/Downloads` 与 Android 文件管理器 SAF 位置「**Mac 下载**」双向共享（由 DocumentsProvider 提供，不在 `/sdcard` 下，adb 直接 push 到 `/sdcard/Download` 后可在 guest 文件选择器里选取）。
- **用于编译 Universal / 跑 ARM 验证的可行性与坑（区分主干已合入与 PR 分支实验）**：
  - 已见验证（注意多为 PR 分支环境验证、PR 本身未合并主干 `merged_at: null`）：[PR #4294](https://github.com/tiann/iDroid/pull/4294)（sandbox-exec 写规则）在 macOS guest 内 `brew install node` 成功，`node -v` 为 `v26.15.1`；[PR #5164](https://github.com/tiann/iDroid/pull/5164) 分支环境在 OnePlus Pad 3（骁龙 8 Elite）上装 Xcode 27.3 + CLT + Homebrew 并跑 CLI 构建。
  - **装 Node 避开 `.pkg`**：官方 macOS 文档写明 DMG 提取工具不支持 `.pkg`；[Issue #3639](https://github.com/tiann/iDroid/issues/3639) 报告 `installer -pkg` 报 `Error trying to locate volume at /`（12-30 关闭完成）。**装 Node 优先用 Homebrew（`brew install node`）或官方 arm64 tarball 解压，Rust 用 rustup 官方脚本（免 `.pkg`）**。
  - **安卓子进程限制（phantom process killer）**：rustc/clang 并行编译 fork 子进程多，必须确认 iDroid 初始引导的「解除安卓子进程限制（Allow processes）」已完成，否则编译中途被系统杀进程。
  - **资源与稳定性**：macOS guest 官方要求 65GB 空闲磁盘（固件下载约 14GB），双架构 Rust `target/` 还需额外预留 10GB+；长时间编译少开重图形窗口（已知 WindowServer IOSurface 耗尽崩溃风险：[Issue #5394](https://github.com/tiann/iDroid/issues/5394)）。
  - **任何往这台手机 iDroid 内装工具链/编译的正式动作前先与用户确认时机，绝不频繁打扰手机前台，绝不 push/tag/触发 CI。**
