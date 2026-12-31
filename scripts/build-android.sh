#!/bin/bash
# 阴盘奇门遁甲 · Android 一体化构建(本地与 CI 共用, Capacitor 9 适配版)
# ------------------------------------------------------------------
# 本地与 CI 统一调用本脚本, 避免两份补丁漂移。
# 用法:
#   npm run build:android                          # debug APK
#   npm run build:android -- --release             # release 签名 APK(需 keystore 与口令)
#   npm run build:android -- --release --no-deploy # 不推内网
#   CI: bash scripts/build-android.sh --release --ci
#     (--ci 使用官方软件源、跳过国内镜像替换与内网部署)
#
# 签名材料来源(不入库):
#   · keystore: android/qimen-release.keystore 或仓库根 qimen-release.keystore(自动搬入)
#   · 口令: 环境变量 QIMEN_STORE_PASSWORD / QIMEN_KEY_PASSWORD, 或 android/gradle.properties, 或根目录 qimen-signing.properties
set -uo pipefail

RELEASE=0; SKIP_WEB=0; NO_DEPLOY=0; CI_MODE=0
usage() { awk 'NR>1 && /^#/ { sub(/^# ?/, ""); print; next } NR>1 { exit }' "$0"; exit 0; }
for arg in "$@"; do
  case "$arg" in
    -Release|--release|release) RELEASE=1 ;;
    -SkipWeb|--skip-web|skip-web) SKIP_WEB=1 ;;
    -NoDeploy|--no-deploy|no-deploy) NO_DEPLOY=1 ;;
    --ci|--CI|ci) CI_MODE=1; NO_DEPLOY=1 ;;
    -h|--help|help) usage ;;
    *) echo "未知参数: $arg"; exit 2 ;;
  esac
done

# 工具链版本(2026-12-31 全面升级到最新正式版)
GRADLE_VERSION="9.9.4"
AGP_VERSION="9.5.3"
MIN_SDK="34"       # Android 14(客户设备均在 Android 14 及以上)
TARGET_SDK="37"
COMPILE_SDK="37"

if [ -t 1 ]; then
  C_CYAN=$'\033[36m'; C_GREEN=$'\033[32m'; C_GRAY=$'\033[90m'
  C_RED=$'\033[31m'; C_YELLOW=$'\033[33m'; C_WHITE=$'\033[97m'; C_RST=$'\033[0m'
else
  C_CYAN=; C_GREEN=; C_GRAY=; C_RED=; C_YELLOW=; C_WHITE=; C_RST=
fi
Step() { echo; echo "${C_CYAN}== $*${C_RST}"; }
Ok()   { echo "   ${C_GREEN}[完成] $*${C_RST}"; }
Info() { echo "   ${C_GRAY}$*${C_RST}"; }
Bad()  { echo "   ${C_RED}[失败] $*${C_RST}"; }
Warn() { echo "   ${C_YELLOW}$*${C_RST}"; }
Die()  { Bad "$*"; exit 1; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PY="$(command -v python3 || command -v python || true)"
has_exe() { [ -x "$1" ] || [ -x "$1.exe" ]; }

# ---------- 0. 环境 ----------
Step '环境检查'
if [ -z "${JAVA_HOME:-}" ] || ! has_exe "${JAVA_HOME:-}/bin/javac"; then
  for c in /usr/lib/jvm/java-27-openjdk /usr/lib/jvm/java-21-openjdk /usr/lib/jvm/java-17-openjdk /usr/lib/jvm/default; do
    has_exe "$c/bin/javac" && { JAVA_HOME="$c"; break; }
  done
fi
[ -n "${JAVA_HOME:-}" ] && has_exe "$JAVA_HOME/bin/javac" || Die 'JAVA_HOME 未配置或无效 —— 需 JDK 27'

if [ -z "${ANDROID_HOME:-}" ] || ! has_exe "${ANDROID_HOME:-}/platform-tools/adb"; then
  for c in "$HOME/Android/sdk" "$HOME/Android/Sdk" "$HOME/.devtool/Android/Sdk" /opt/android-sdk /usr/local/lib/android/sdk; do
    has_exe "$c/platform-tools/adb" && { ANDROID_HOME="$c"; break; }
  done
fi
[ -n "${ANDROID_HOME:-}" ] && has_exe "$ANDROID_HOME/platform-tools/adb" || Die 'ANDROID_HOME 未配置或无效'

export JAVA_HOME ANDROID_HOME
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
Ok "JDK  : $("$JAVA_HOME/bin/javac" -version 2>&1)"
Ok "SDK  : $ANDROID_HOME"

# ---------- 1. www 资源 ----------
if [ "$SKIP_WEB" = 0 ]; then
  Step '1/7 准备 www 资源'
  rm -rf www
  mkdir -p www/qimen_app/css www/qimen_app/js
  cat > www/index.html << 'HTMLEOF'
<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><meta http-equiv="refresh" content="0;url=qimen_app/yinpan.html"></head><body></body></html>
HTMLEOF
  npm run build:bundle 2>&1 | tail -2 | while IFS= read -r l; do Info "$l"; done
  cp qimen_app/css/yinpan_app.min.css www/qimen_app/css/yinpan_app.css
  cp qimen_app/js/qimen_bundle.min.js www/qimen_app/js/
  cp qimen_app/js/gong_detail_data.js www/qimen_app/js/
  cp qimen_app/yinpan.html www/qimen_app/
  Ok "www 资源就绪: $(find www -type f | wc -l) 个文件"
else
  Step '1/7 跳过 www 资源准备(--skip-web)'
fi

# ---------- 2. Android 工程 ----------
Step '2/7 Android 工程'
if [ ! -d android ]; then
  Info 'android/ 不存在, 执行 npx cap add android ...'
  npx cap add android 2>&1 | tail -4 | while IFS= read -r l; do Info "$l"; done
  [ -d android ] || Die 'cap add android 失败'
  Ok 'android 工程已生成'
else
  Ok 'android/ 已存在, 跳过创建'
fi

# ---------- 3. cap sync(必须从项目根跑) ----------
Step '3/7 同步 web 资源到工程(cap sync)'
npx cap sync 2>&1 | tail -4 | while IFS= read -r l; do Info "$l"; done || Die 'npx cap sync 失败'
[ -f android/app/build.gradle ] || Die 'cap sync 异常, 找不到 app/build.gradle'
Ok 'cap sync 完成'

# ---------- 4. 版本与镜像配置 ----------
Step '4/7 Gradle / 镜像 / local.properties'
wrapper='android/gradle/wrapper/gradle-wrapper.properties'
if [ "$CI_MODE" = 0 ]; then
  gradle_url="https\\://mirrors.cloud.tencent.com/gradle/gradle-${GRADLE_VERSION}-all.zip"
else
  gradle_url="https\\://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-all.zip"
fi
if [ -f "$wrapper" ]; then
  sed -i -E "s|^distributionUrl=.*|distributionUrl=${gradle_url}|" "$wrapper"
  grep -q '^networkTimeout=' "$wrapper" && sed -i 's|^networkTimeout=.*|networkTimeout=120000|' "$wrapper" || echo 'networkTimeout=120000' >> "$wrapper"
  grep -q "gradle-${GRADLE_VERSION}-all.zip" "$wrapper" || Die 'gradle wrapper distributionUrl 回读校验失败'
  Ok "Gradle wrapper → ${GRADLE_VERSION} (镜像/源已核验)"
else
  Die '找不到 gradle-wrapper.properties'
fi

if [ "$CI_MODE" = 0 ]; then
  bg='android/build.gradle'
  if ! grep -q 'maven\.aliyun\.com' "$bg"; then
    sed -i -e "s|google()|maven { url 'https://maven.aliyun.com/repository/google' }\n        google()|" \
           -e "s|mavenCentral()|maven { url 'https://maven.aliyun.com/repository/public' }\n        mavenCentral()|" "$bg"
  fi
  Ok 'Maven 镜像 → 阿里云(本地加速)'
fi
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties
Ok 'local.properties 已写入'

# ---------- 5. SDK / AGP / R8 / 补丁(Cap 9 适配, 通用正则 + 回读断言) ----------
Step "5/7 CI 对齐补丁(Gradle ${GRADLE_VERSION} / AGP ${AGP_VERSION} / minSdk ${MIN_SDK} / targetSdk ${TARGET_SDK})"
vg='android/variables.gradle'
[ -f "$vg" ] || Die '找不到 variables.gradle'
sed -i -E \
  -e "s|minSdkVersion[[:space:]]*=[[:space:]]*[0-9]+|minSdkVersion = ${MIN_SDK}|" \
  -e "s|targetSdkVersion[[:space:]]*=[[:space:]]*[0-9]+|targetSdkVersion = ${TARGET_SDK}|" \
  -e "s|compileSdkVersion[[:space:]]*=[[:space:]]*[0-9]+|compileSdkVersion = ${COMPILE_SDK}|" "$vg"
grep -q "minSdkVersion = ${MIN_SDK}" "$vg" && grep -q "targetSdkVersion = ${TARGET_SDK}" "$vg" && grep -q "compileSdkVersion = ${COMPILE_SDK}" "$vg" \
  || Die 'variables.gradle 版本回读校验失败'
Ok "variables.gradle → minSdk ${MIN_SDK} / compileSdk ${COMPILE_SDK} / targetSdk ${TARGET_SDK} (AndroidX 沿用 Cap 9 适配版)"

bg='android/build.gradle'
[ -f "$bg" ] || Die '找不到顶层 android/build.gradle'
sed -E -i "s|classpath 'com.android.tools.build:gradle:[^']+'|classpath 'com.android.tools.build:gradle:${AGP_VERSION}'|" "$bg"
sed -i 's|delete rootProject.buildDir|delete rootProject.layout.buildDirectory|' "$bg"
grep -q "gradle:${AGP_VERSION}" "$bg" && grep -q 'layout.buildDirectory' "$bg" || Die 'AGP / buildDir 补丁回读校验失败'
Ok "AGP → ${AGP_VERSION}, layout.buildDirectory 已适配 Gradle 9"

appGradle='android/app/build.gradle'
resDir='android/app/src/main/res'
manifest='android/app/src/main/AndroidManifest.xml'

if [ -f "$appGradle" ]; then
  sed -i -E 's,minifyEnabled[[:space:]]+(false|true),minifyEnabled true,' "$appGradle"
  grep -q 'shrinkResources' "$appGradle" || sed -i '/minifyEnabled true/a\            shrinkResources true' "$appGradle"
  sed -i 's|proguard-android\.txt|proguard-android-optimize.txt|g' "$appGradle"
  grep -q 'minifyEnabled true' "$appGradle" && grep -q 'shrinkResources true' "$appGradle" || Die 'R8 配置回读失败'
  Ok 'app/build.gradle → R8 + shrinkResources + optimize'
fi

pg='android/app/proguard-rules.pro'
if [ -f "$pg" ]; then
  grep -q 'com\.getcapacitor' "$pg" || printf '%s\n' '-keep class com.getcapacitor.** { *; }' >> "$pg"
  grep -q 'NativeSharePlugin' "$pg" || printf '%s\n' '-keep class com.qimen.yinpan.NativeSharePlugin { *; }' >> "$pg"
  grep -q 'JavascriptInterface' "$pg" || printf '%s\n' '-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }' >> "$pg"
  Ok 'proguard-rules.pro → 三条 keep 规则齐备'
fi

if [ -f "$manifest" ]; then
  grep -q 'hardwareAccelerated' "$manifest" || sed -i 's|<application|<application android:hardwareAccelerated="true"|' "$manifest"
  grep -q 'xmlns:tools' "$manifest" || sed -i 's|<manifest |<manifest xmlns:tools="http://schemas.android.com/tools" |' "$manifest"
  if ! grep -q 'permission\.SMS' "$manifest"; then
    sed -i 's|<application|    <uses-permission android:name="android.permission.SMS" tools:node="remove" />\n    <uses-permission android:name="android.permission.RECEIVE_SMS" tools:node="remove" />\n    <uses-permission android:name="android.permission.SEND_SMS" tools:node="remove" />\n    <uses-permission android:name="android.permission.READ_SMS" tools:node="remove" />\n    <uses-permission android:name="android.permission.BROADCAST_SMS" tools:node="remove" />\n<application|' "$manifest"
  fi
  if ! grep -q 'permission.VIBRATE' "$manifest"; then
    sed -i 's|<application|    <uses-permission android:name="android.permission.VIBRATE" />\n<application|' "$manifest"
  fi
  if ! grep -q 'fileprovider' "$manifest"; then
    sed -i 's|</application>|  <provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.fileprovider" android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths"/></provider>\n    </application>|' "$manifest"
  fi
  mkdir -p "$resDir/xml"
  printf '%s\n' '<?xml version="1.0" encoding="utf-8"?>' '<paths>' '    <cache-path name="share" path="share/" />' '</paths>' > "$resDir/xml/file_paths.xml"
  grep -q 'fileprovider' "$manifest" && grep -q 'path="share/"' "$resDir/xml/file_paths.xml" || Die 'Manifest / FileProvider 回读失败'
  Ok 'Manifest → 硬件加速 + 移除 SMS + FileProvider(仅 cacheDir/share)'
fi

# 图标: 先清掉模板自带的默认机器人 PNG(防止残留旧文件被误判为已生成!),
# 再按优先级用 convert(CI 口径) / rsvg-convert+PIL / Python svglib 生成, 最后回读校验尺寸与文件存在。
if [ -f taiji.svg ]; then
  rm -f "$resDir"/mipmap-*/ic_launcher.png "$resDir"/mipmap-*/ic_launcher_round.png 2>/dev/null
  rm -f "$resDir"/mipmap-anydpi-v26/*.xml "$resDir"/drawable*/ic_launcher*.xml 2>/dev/null
  gen_ok=0
  if command -v convert >/dev/null 2>&1; then
    for spec in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
      dn="${spec%%:*}"; sz="${spec##*:}"
      convert -background '#f5f5f5' -density 300 taiji.svg -resize "${sz}x${sz}" -gravity center -extent "${sz}x${sz}" "$resDir/mipmap-$dn/ic_launcher.png" || Die "convert 生成 $dn 图标失败"
      cp "$resDir/mipmap-$dn/ic_launcher.png" "$resDir/mipmap-$dn/ic_launcher_round.png"
    done
    gen_ok=1
  elif command -v rsvg-convert >/dev/null 2>&1 && [ -n "$PY" ]; then
    "$PY" - "$resDir" <<'ICON_PYEOF'
import os, subprocess, sys
from PIL import Image
res_dir = sys.argv[1]
base_tmp = os.path.join(res_dir, '_icon_rsvg_tmp.png')
subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', '-b', '#f5f5f5', 'taiji.svg', '-o', base_tmp], check=True)
base = Image.open(base_tmp).convert('RGBA')
for name, px in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    im = base.copy(); im.thumbnail((px, px), Image.LANCZOS)
    canvas = Image.new('RGBA', (px, px), (0xF5,0xF5,0xF5,255))
    canvas.paste(im, ((px-im.width)//2, (px-im.height)//2), im)
    d = os.path.join(res_dir, 'mipmap-' + name)
    os.makedirs(d, exist_ok=True)
    canvas.save(os.path.join(d, 'ic_launcher.png'))
    canvas.save(os.path.join(d, 'ic_launcher_round.png'))
os.remove(base_tmp)
print('rsvg-convert + PIL 生成 5 档太极图标完成')
ICON_PYEOF
    gen_ok=1
  elif [ -n "$PY" ] && [ -f scripts/make_launcher_icons.py ]; then
    "$PY" scripts/make_launcher_icons.py taiji.svg "$resDir" || Die 'Python 图标生成脚本失败'
    gen_ok=1
  fi
  [ "$gen_ok" = 1 ] || Die '未找到可用的图标生成工具(convert / rsvg-convert / python svglib)'
  [ -n "$PY" ] || Die '需要 python 校验图标'
  "$PY" - "$resDir" <<'VERIFY_ICON_PY'
import os, sys
from PIL import Image
res_dir = sys.argv[1]
for name, px in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    for fn in ('ic_launcher.png', 'ic_launcher_round.png'):
        p = os.path.join(res_dir, 'mipmap-' + name, fn)
        assert os.path.isfile(p) and os.path.getsize(p) > 0, f'缺图标 {p}'
        assert Image.open(p).size == (px, px), f'{p} 尺寸错误'
print('5 档 10 个图标 PNG 尺寸与存在性全部回读校验通过')
VERIFY_ICON_PY
  Ok '图标 → taiji.svg 5 档太极 PNG 已覆盖生成并回读尺寸核验'
fi

Step '5.5/7 写入 MainActivity 与 NativeSharePlugin'
mainAct='android/app/src/main/java/com/qimen/yinpan/MainActivity.java'
nsp='android/app/src/main/java/com/qimen/yinpan/NativeSharePlugin.java'
mkdir -p "$(dirname "$mainAct")"
cat > "$mainAct" << 'MAEOF'
package com.qimen.yinpan;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private volatile boolean backInFlight = false;
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // registerPlugin 必须在 super.onCreate 之前(Bridge 在 super 内创建)
        registerPlugin(NativeSharePlugin.class);
        super.onCreate(savedInstanceState);
        // 固定 WebView 字体缩放为 100%
        getBridge().getWebView().getSettings().setTextZoom(100);

        // 全屏 edge-to-edge: WebView 铺满屏幕含状态栏与手势条区域, 由前端 CSS env(safe-area-inset-*) 推出内容安全区
        EdgeToEdge.enable(this);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        applyFullBleedInsets();
        applySystemBarAppearance();

        // 现代 OnBackPressedDispatcher 接管返回手势/返回键: 优先让 Web 弹窗栈关闭最上层浮层, 无浮层时放行系统默认返回
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // 防重入: 上一次异步 JS 栈查询尚未返回时忽略连按, 避免并发关掉两层弹窗或重复触发系统默认返回
                if (backInFlight) return;
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) { runSystemDefaultBack(); return; }
                backInFlight = true;
                try {
                    wv.evaluateJavascript("(window.__uiHandleBack ? window.__uiHandleBack() : false) ? '1' : '0'", value -> {
                        backInFlight = false;
                        if (value == null || !value.contains("1")) runSystemDefaultBack();
                    });
                } catch (Exception e) {
                    backInFlight = false;
                    runSystemDefaultBack();
                }
            }

            private void runSystemDefaultBack() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    // 实测 DecorView 自身被设置了 paddingTop=状态栏高度(约128px), 导致子级 LinearLayout 被排在 y=128 而非全屏。
    // 这里对 DecorView 与 content 及其父级容器统一清零 padding, 并将 WindowInsets 原样透传(绝不 CONSUMED),
    // 让 WebView 铺满全屏且 CSS env(safe-area-inset-top/bottom) 正常生效。
    private void applyFullBleedInsets() {
        View content = findViewById(android.R.id.content);
        if (content == null) return;
        View decor = getWindow().getDecorView();
        androidx.core.view.OnApplyWindowInsetsListener passThrough = (v, insets) -> {
            v.setPadding(0, 0, 0, 0);
            return insets;
        };
        ViewCompat.setFitsSystemWindows(decor, false);
        ViewCompat.setOnApplyWindowInsetsListener(decor, passThrough);
        decor.setPadding(0, 0, 0, 0);
        View p = content;
        while (p != null && p != decor) {
            ViewCompat.setFitsSystemWindows(p, false);
            ViewCompat.setOnApplyWindowInsetsListener(p, passThrough);
            p.setPadding(0, 0, 0, 0);
            android.view.ViewParent par = p.getParent();
            p = (par instanceof View) ? (View) par : null;
        }
        // 单独在 content 上监听系统栏真实高度, 换算为 CSS px 注入 <html> CSS 变量(比 env(safe-area-inset-bottom) 更可靠)
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
            Insets sys = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            injectSafeAreaVars(sys.top, sys.bottom, ime.bottom);
            return insets; // 继续透传给 WebView
        });
        ViewCompat.requestApplyInsets(decor);
    }


    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance();
        syncSafeAreaVars();
    }

    private void syncSafeAreaVars() {
        View decor = getWindow().getDecorView();
        WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(decor);
        if (rootInsets == null) return;
        Insets sys = rootInsets.getInsets(WindowInsetsCompat.Type.systemBars());
        Insets ime = rootInsets.getInsets(WindowInsetsCompat.Type.ime());
        injectSafeAreaVars(sys.top, sys.bottom, ime.bottom);
    }

    // 同时注入软键盘高度 --ime-height(全面屏 Insets 透传下 WebView innerHeight 不缩小, 前端靠它精确定位键盘顶缘)
    // 并派发 qm-ime-change 事件供聚焦中的输入框在键盘弹出/收起时自动对齐到可视区。
    private void injectSafeAreaVars(int topPx, int bottomPx, int imeBottomPx) {
        WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv == null) return;
        float d = getResources().getDisplayMetrics().density;
        final int topCss = Math.round(topPx / d);
        final int botCss = Math.round(bottomPx / d);
        final int imeCss = Math.round(imeBottomPx / d);
        wv.post(() -> wv.evaluateJavascript(
            "document.documentElement.style.setProperty('--native-safe-top','" + topCss + "px');" +
            "document.documentElement.style.setProperty('--native-safe-bottom','" + botCss + "px');" +
            "document.documentElement.style.setProperty('--ime-height','" + imeCss + "px');" +
            "window.dispatchEvent(new Event('qm-ime-change'));", null));
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applySystemBarAppearance();
        applyFullBleedInsets();
    }

    private void applySystemBarAppearance() {
        View root = findViewById(android.R.id.content);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), root);
        boolean lightUi = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES;
        c.setAppearanceLightStatusBars(lightUi);
        c.setAppearanceLightNavigationBars(lightUi);
    }
}
MAEOF

cat > "$nsp" << 'NSPEOF'
package com.qimen.yinpan;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "NativeShare")
public class NativeSharePlugin extends Plugin {
    @PluginMethod
    public void shareFile(PluginCall call) {
        String data = call.getString("data", "");
        String name = call.getString("name", "qimen_backup.json");
        try {
            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, name);
            try (FileOutputStream fos = new FileOutputStream(f)) {
                fos.write(data.getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(getContext(),
                    getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.putExtra(Intent.EXTRA_TITLE, "保存排盘数据");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(Intent.createChooser(i, "保存排盘数据"));
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("share failed: " + e.getMessage(), e);
        }
    }

    // 在系统默认浏览器打开外部网页(带 CATEGORY_BROWSABLE 确保交给浏览器而非 GitHub App 等应用拦截;
    // 不用强制 createChooser, 有默认浏览器直接唤起默认浏览器; 仅放行 http/https 安全链接)
    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
            call.reject("invalid url");
            return;
        }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            getContext().startActivity(i);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("open external failed: " + e.getMessage(), e);
        }
    }
}
NSPEOF

grep -q 'registerPlugin(NativeSharePlugin.class)' "$mainAct" && grep -q 'OnBackPressedCallback' "$mainAct" && grep -q 'WindowInsetsCompat.Type.ime()' "$mainAct" && grep -q 'import com.getcapacitor.PluginMethod;' "$nsp" \
  && grep -q 'ACTION_SEND' "$nsp" && grep -q 'public void openExternal' "$nsp" && grep -q 'CATEGORY_BROWSABLE' "$nsp" || Die 'MainActivity / NativeSharePlugin 写入回读校验失败'
Ok 'MainActivity(Cap9 edge-to-edge + setTextZoom100) + NativeSharePlugin(Cap9 PluginMethod) 写入并核验通过'

# ---------- 6. 版本号与签名 ----------
Step '6/7 版本号与签名配置'
if [ -n "$PY" ]; then
  pkgVer="$("$PY" -c "import json;print(json.load(open('package.json'))['version'])")"
else
  pkgVer="$(grep -m1 '"version"' package.json | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')"
fi
IFS='.' read -r vMaj vMin vPat <<< "$pkgVer"
verCode=$(( vMaj * 10000 + vMin * 100 + vPat ))
sed -i -E \
  -e "s|versionCode [0-9]+|versionCode $verCode|" \
  -e "s|versionName \"[^\"]*\"|versionName \"$pkgVer\"|" "$appGradle"
grep -q "versionName \"$pkgVer\"" "$appGradle" || Die 'versionName 回读校验失败'
Ok "版本号 → $pkgVer / $verCode"

if [ ! -f "android/qimen-release.keystore" ] && [ -f qimen-release.keystore ]; then
  cp qimen-release.keystore android/qimen-release.keystore
  chmod 600 android/qimen-release.keystore
  Ok 'keystore: 仓库根 → android/'
fi

gp='android/gradle.properties'
if [ -n "${QIMEN_STORE_PASSWORD:-}" ] && ! grep -q '^QIMEN_STORE_PASSWORD=' "$gp" 2>/dev/null; then
  {
    printf 'QIMEN_STORE_PASSWORD=%s\n' "$QIMEN_STORE_PASSWORD"
    printf 'QIMEN_KEY_PASSWORD=%s\n' "${QIMEN_KEY_PASSWORD:-$QIMEN_STORE_PASSWORD}"
  } >> "$gp"
  chmod 600 "$gp"
  Ok '口令已从环境变量写入 android/gradle.properties'
fi
[ -f "$gp" ] || touch "$gp"
if ! grep -q 'QIMEN_STORE_PASSWORD' "$gp" && [ -f qimen-signing.properties ] && grep -q 'QIMEN_STORE_PASSWORD' qimen-signing.properties; then
  { echo; cat qimen-signing.properties; } >> "$gp"
fi

hasKey=0; [ -f "android/qimen-release.keystore" ] && hasKey=1
hasPwd=0; grep -q '^QIMEN_STORE_PASSWORD=' "$gp" && hasPwd=1
Info "keystore: $([ "$hasKey" = 1 ] && echo 存在 || echo 无)   口令配置: $([ "$hasPwd" = 1 ] && echo 有 || echo 无)"

if [ "$RELEASE" = 1 ]; then
  [ "$hasKey" = 1 ] && [ "$hasPwd" = 1 ] || Die 'release 构建缺 keystore 或口令(QIMEN_STORE_PASSWORD / QIMEN_KEY_PASSWORD)'
  if ! grep -q 'signingConfigs' "$appGradle"; then
    cat >> "$appGradle" << 'GRADLEEOF'

android {
    signingConfigs {
        release {
            storeFile rootProject.file('qimen-release.keystore')
            storePassword project.findProperty('QIMEN_STORE_PASSWORD')
            keyAlias 'qimen'
            keyPassword project.findProperty('QIMEN_KEY_PASSWORD')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
GRADLEEOF
    Ok '已注入 release 签名配置'
  else
    Ok '签名配置已存在'
  fi
fi

# ---------- 7. 编译 ----------
task='assembleDebug'; [ "$RELEASE" = 1 ] && task='assembleRelease'
Step "7/7 编译 ($task)"
[ -f android/gradlew ] && chmod +x android/gradlew
start=$(date +%s)
( cd android && ./gradlew "$task" --no-daemon ) > /tmp/qimen-gradle-last.log 2>&1 || { tail -35 /tmp/qimen-gradle-last.log; Die "gradle 编译失败(完整日志 /tmp/qimen-gradle-last.log)"; }
tail -8 /tmp/qimen-gradle-last.log

kind=debug; [ "$RELEASE" = 1 ] && kind=release
apk="android/app/build/outputs/apk/$kind/app-$kind.apk"
[ -f "$apk" ] || Die "未找到产物 $apk"
Ok "产物: $ROOT/$apk ($(du -h "$apk" | cut -f1), 耗时 $(( ($(date +%s) - start) / 60 )) 分钟)"

if [ "$NO_DEPLOY" = 0 ] && [ "$CI_MODE" = 0 ]; then
  Step '推送网页版到内网服务器(可 --no-deploy 跳过)'
  if [ -f scripts/deploy-web.py ] && [ -n "$PY" ]; then
    "$PY" scripts/deploy-web.py || Warn '内网推送未成功(不影响 APK)'
  fi
fi
