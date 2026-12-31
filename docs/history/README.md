# 历史归档目录（docs/history）

> 这里集中存放**已废弃方案、旧环境适配、被推翻的中间结论、试错流水与项目大事记**。
> 这些文件**保留历史原文供追溯**，不代表当前做法，**请勿照此执行命令或修改代码**。
>
> 现行规范入口：[AGENTS.md](../../AGENTS.md) · 现行技术细节参考：[docs/memory/](../memory/)

## 与 `docs/memory/` 的分工约定

| 位置 | 放什么 | 维护方式 |
|---|---|---|
| `AGENTS.md`（根目录） | 现行规范、铁律、结论级坑、维护约定 | 保持精简，每条结论级坑控制在 1–3 行 |
| `docs/memory/` | **现行仍可能复用**的踩坑细节与实现机制参考 | 随代码同步更新；一旦失效或被推翻即移走，不留在原地与新规范打架 |
| `docs/history/`（本目录） | 已废弃平台/环境适配、已停用的打包流程、多轮试错的中间过程、项目演进流水 | 移入时尽量保留原文；只在文件导读或索引里注明「废弃原因 / 已被哪条新规则取代」 |

## 文件索引

| 文件 | 内容与来源 | 废弃 / 归档原因 |
|---|---|---|
| [original-backup/](original-backup/)（含 `AGENTS.md`、`build-env.md`、`ui-ux.md`） | **2026-12-31 整理前 3 个文件的完整原文快照**（正文逐字保留，仅文件顶部加一行归档提示；基于 HEAD 叠加整理前已确认的未提交修改生成） | 兜底保全：专题文件按主题抽取原文段落便于检索；整理前的完整上下文与改写时精简掉的细节在快照里一字不丢 |
| [journal.md](journal.md) | 项目历史大事记（2026-06 至 2026-10 各次重构、对拍、发版与决策流水），原 `docs/memory/journal.md` | 本身就是按时间演进的历史流水账（顶部已附「阅读注意」，列出已被后续推翻或授权的 4 处条目） |
| [windows-and-wsl-env.md](windows-and-wsl-env.md) | Windows 本地构建链、MSYS/`.exe`/PowerShell 适配、WSL 构建与 `DISPLAY`、WSL adb loopback 黑洞与 mirrored 网络、WSLg 桌面 UI 自动化验证 | 2026-10-28 用户决定只在本机 Linux 开发；本机实为原生 Arch Linux（非 WSL）；2026-12-31 起本地不打包 |
| [local-packaging-legacy.md](local-packaging-legacy.md) | 旧本地打 deb/rpm/APK 流程、旧脚本布局快照、旧 CI 缓存基准、旧内网自动同步规则、旧 SDK/JDK/图标 Python 库路径与本地 keystore 流转史、过时待办（含已删 `dist/` 与旧版本号、口令探测流水） | 2026-12-31 起所有安装包统一由 GitHub Actions CI 构建签名；SDK 已迁至 `/home/wrz/Android/sdk`；CI 签名改用 GitHub Secrets |
| [ui-info-table-and-csp-trials.md](ui-info-table-and-csp-trials.md) | CSP 第一版「无内联 script 即可」被推翻结论、盘面排版修复过程、信息表 ①~⑮ 反复压缩像素流水、删 `#zxjRow` 事故、手势矩阵演进期旧描述 | 中间结论多次被后续条目推翻（如横排→竖排、去公历→加回公历）；现行手势矩阵与信息表规范见 [../memory/ui-ux.md](../memory/ui-ux.md) |
| [ui-refactor.md](ui-refactor.md) | 第二阶段 UI 前端层现代化第 1～30 轮分轮重构台账，原 `docs/ui-refactor.md` | 第二阶段重构早已完结并进入长期体验打磨与 Code Review 治理阶段；文中「主入口约 992 行」「71 项测试」「返回键待拍板」等均为中间快照，仅作过程追溯，现行口径以 `AGENTS.md`、`docs/memory/ui-ux.md` 为准 |
| [idroid-macos-research.md](idroid-macos-research.md) | iDroid 手机端 ARM64 macOS guest 环境的 SSH 打通与编译可行性调研（原 `AGENTS.md` 章节） | 未落地的探索性方案（guest 仅 loopback 网络、`.pkg` 与子进程限制等）；用户已明确 Mac 环境仅用 `ssh mac` x86 虚拟机临时验证打 Universal `.zip`，不再折腾手机 iDroid |
| [legacy-202608-lessons.md](legacy-202608-lessons.md) | 2026-08 原始「关键教训」整节（含 `\uXXXX` 中文转义旧结论、旧沙箱敏感词、`auto-fix-20260803` 分支未推送状态及与 AGENTS 铁律重复的条目） | `\uXXXX` 已被 `--charset=utf8` 推翻；其余有效规范已收录进现行 `AGENTS.md` 铁律；分支状态早已过时 |
