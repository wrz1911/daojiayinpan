#!/bin/bash
# 阴盘奇门遁甲 · 本地开发环境说明(原「Android 打包环境体检/自动补装」已停用)
# ------------------------------------------------------------------
# 本地已不做任何安装包打包, 打包与签名全部由 GitHub Actions CI 完成。
# 因此本脚本不再安装 JDK / Android SDK / 图标 Python 库, 只做只读的
# 前端开发环境检查(Node.js / npm / python3)。
set -uo pipefail

echo "== 本地打包策略 =="
echo "   仅 Linux 桌面安装包(deb/rpm/AppImage)不在本地打包, 交给 CI。"
echo "   Android APK 允许本地打包(需 JDK / Android SDK, 本机已具备; release 签名需 keystore 与口令)。"
echo
echo "== 前端开发环境检查(只读) =="
miss=0
for c in node npm python3; do
  if command -v "$c" >/dev/null 2>&1; then
    echo "   [完成] $c: $(command -v "$c") ($("$c" --version 2>&1 | head -1))"
  else
    echo "   [缺失] $c"
    miss=1
  fi
done

echo
echo "== 后续步骤 =="
echo "   本地前端开发: npm install --legacy-peer-deps --allow-remote=all"
echo "                 npm run build:bundle   # 重建入库的前端 bundle(改 JS/CSS 后必跑)"
echo "   触发 CI 打包: npm run release -- X.Y.Z (或手动推送 v* tag)"
exit "$miss"
