# 历史大事记归档

> 本文是 AGENTS.md 的历史流水账归档，按时间记录项目演进（原文未改写）。
> 现行规范与铁律见 [AGENTS.md](../../AGENTS.md)。
> 归档时间 2026-10-28；2026-12-31 自 `docs/memory/` 迁入 `docs/history/`。
> 原始来源：迁移自历史会话记忆（FACT.md / JOURNAL.jsonl），2026-08-15。

> ⚠️ **阅读注意（2026-12-31 整理补充，流水原文未改）**：本文件是历史流水账，记录了当时的认知与状态，以下条目已被后续事实推翻或经用户授权变更：
> 1. 「2026-09-13(七续)」称「穿壬无参照物，不能对拍」——**已被同文「(十二)」纠正**：参照应用②实际有 `mod=chuanren` 模块，穿壬四课三传已完成对拍。
> 2. 文中「验证/测试脚本一律只做本地调试，不入库、不进 CI」的旧约定——**后续用户已授权入库 `scripts/snapshot.js`（27 盘快照回归）与 `scripts/parity/`（对拍工具）**；`.gitignore` 对本地临时验证/调试文件的忽略模式为 `scripts/verify_*.js`、`scripts/verify_*.py`（以及 `scripts/cdp*.js`、`scripts/_*.html`、`qimen_app/_*.html`），用其它文件名编写的正式工具不受该规则限制。
> 3. 「2026-09-13(八续)」之前的「山向暗干引擎侧待改 / 双实现统一暂缓」标注——**均已于 2026-09-13(八续)修复闭环**，引擎暗干判据已改为仅宫1 + `_vj` 归一化。
> 4. 末尾「2026-09-21 Windows 开发环境固化」整段为已废弃的 Windows 本地环境记录（另见 [windows-and-wsl-env.md](windows-and-wsl-env.md)）。

## 历史大事记（JOURNAL 摘录）


- 2026-09-24 凌晨:**v1.4.3 发布** —— CSP nonce 根因修复(桌面版四按钮点击无反应, 见上文 rebind 方案)+ 版本戳加 git hash(两处: build.sh 与 deploy-web.py)+ CI android job 补 apt-get update。本地全链路收口: release APK(keystore 从原开发机 192.168.1.3 找回, 指纹对拍一致)→ 无线装手机(覆盖安装不丢存档)→ 内网 7/7 同步(含 APK+下载页); 三端实测: 桌面(.on 描边/toggle/面板展开)+ 手机 CDP(四按钮接管+toggle 闭环)+ jsdom 21 项。⚠️ tag 重发过一次: 首发时 CI android job 因 apt 缓存过期 404 失败 → 修 workflow 后 release.sh 幂等重发(同版本删旧 tag 重建, 设计验证有效)

- 2026-06-27:用户想打包安卓 App,最终走 Capacitor
- 2026-06-30:vinput 4 个 bug 修复、rime 词库集成(总量 ~100 万→118 万,table.bin 64MB)
- 2026-07-01/02:算法澄清重构 + Electron→Tauri 迁移,体积 98MB→23MB
- 2026-08-13:5 步优化完成(引擎去重+use strict / window.QM 常量+山向下沉 / esbuild 打包+懒加载 / CSS 变量+暗色 / 测试+CI),分支 auto-fix-20260803 未 push;第二轮优化评估后用户决定「先到这」
- 2026-08-13 晚:重编译所有平台(Linux+Android,tauri-cli 改项目内安装 2.11.4;cargo install 被沙箱拦截);deb/rpm 1.3.5 + APK 1.8M
- 2026-08-14:修复心盘编辑器(h 未声明 strict 抛错被吞,提交 d35b7a5);删测试(e6f0b69);清理诊断(8c31e85,-1943 字节);穿壬阴干显示两次修复(a142517,幂等);v1.3.8 发布(签名密码去明文、穿壬性能、CI 加速、keystore 换新);v1.3.9 当前
- 2026-09-13:项目自 ~/文档/奇门排盘 迁移至 ~/src/qimen(Android SDK、Gradle 缓存、git/gh 配置一并迁移);随后全量自动化修复:①穿壬八字空亡改用旬映射(原 `gIdx*12+zIdx` 公式在数学上不成立,4 柱错 3,10 组日期对拍已通过)②心盘存档统一回闭包状态(此前保存读 window._xpData、恢复写 window._xpData,而渲染读闭包变量,导致存档恒为空)③14 处空 catch 补 _logErr(仅错误上报机制自身保留静默以免递归)④清除 AGENTS.md/setup-apk.sh 明文签名口令,改由 QIMEN_KEYSTORE_PASSWORD 环境变量传入 ⑤release.sh 补全 package-lock.json(两处)/Cargo.toml/Cargo.lock/android build.gradle 的版本同步 ⑥Cargo.toml 元数据填充并版本对齐 1.3.10 ⑦修正 setup-apk.sh 的 keystore 路径错位(曾生成到项目根,而 build.gradle 指向 android/ 下)⑧清理 .gitignore 重复项与 .desktop 旧路径。bundle 已重建(149625 字节)并验证可逐字节重现
- 2026-09-13(续):以第三方实现为参照校准山向口径。参照物 `参照应用①(base.apk)`(某山向排盘应用(APICloud 应用),JS 明文位于 assets/widget/),反编译分析 `nsb/dqm31.js`。结论:①**马星——引擎写错**:其内联表 `[2,8,11,5]` 的索引 1/2 颠倒,应为 `QM.YIMA = [2,11,8,5]`(寅亥申巳);参考实现按 ma[1..4] 四角布局(左下/右下/左上/右上 = 寅/亥/巳/申)反推恰与 QM.YIMA 一致;修正后 216 组对拍 **108 → 0** 不一致 ②**值符——主盘写错**:`if(zfzsF===5)zfStar='芮'` 属多余替换,参考实现 `zfstr = zf[zfzss]` 直接取本位星(宫5='禽')不做替换;移除后 216 组对拍 **23 → 0**,值使寄坤2('死')保留 ③三条同源佐证:`zfzs(jus,xss,yyp)` 宫位公式与主盘等价、`jieguo(度数)` 每 30°一支自「丑」起与 SX_ZHI 一致、魔数 `"163468725"` 与本项目完全相同 ④**值使门落中宫取「死」**(寄坤2,2026-09-13 用户定夺):参考实现显示 ZS[5]='中',**不采纳**;主盘 `if(zfzsF===5)zsMenH='死'` 与引擎 `MEN[FZHUAN[dgg]]` 两端对拍 216 组 **0 不一致**,证实「值符落宫」与「旬首仪所在宫」两条件在本项目中等价,该口径在两端同时生效
- 2026-09-13(再续)自动化优化:①**CI 新增独立 lint job**(跑 `npx eslint qimen_app/js/*.js`;no-undef/no-redeclare 为 error 级 —— 此前 eslint 配好了却从未在 CI 调用过)②**死代码清理**(renderPalace×2、_storagePath、getKeGan、jieqiParts、waipanOrder、引擎解构中的 KE_Y/KE_N),ESLint **44→39 warnings**,bundle **149605→146905 字节**
- 2026-09-13(三续)**时盘/刻盘全字段大范围对拍通过**:以参照应用② `第三方排盘脚本` 的 `paipan()` 为参照物,新增可复跑回归脚本 **`scripts/verify_refimpl_pan.js`**(记录型 fake DOM 替换 jQuery,把引擎算出的服务端变量 yinYang/juNum/currentYi/shiGan/shiZhi/maXingPos/type 灌入参照实现后读回 8 宫比对)。矩阵 13 年(2018-2030)× 7 个日期(1/15、3/20、5/5、6/21、9/23、11/8、12/22,覆盖交节)× 24 小时 × 2 个分钟点(5/55,使同小时落不同刻)= **4368 时间点**,每点 42 项(8 宫 × 5 字段 di/tian/xing/men/shen + 值符 + 值使),时盘/刻盘各 183456 项 → **366912 项 0 不一致**(含 30 例甲干柱、23 点子时跨日、0 点偶时 tMin 分支)。踩坑:①参照实现源码的 `var` 落在 eval 局部作用域无法改写,须先 `replace(/\bvar\b/g,'')` 让其落 globalThis,再 `new Function` 执行并显式 `globalThis.paipan=paipan` 导出;②其 `tianPanStart`/`zhiFuGong`/`isFuYin` 是模块级状态且 `paipan()` 不重置,每次调用前必须清零,否则状态串味;③**刻盘必须以刻柱**(刻干/刻支/刻旬首)喂入参照实现,误用时柱会得到 1200 项整体错位(天/星/门/神整体偏移、地盘却一致,是可诊断特征);④严格模式下给 node 的 getter-only `global.navigator` 赋值抛 TypeError,须改 `Object.defineProperty`
- 2026-09-13(四续)**暗干纳入对拍,并顺带裁决伏吟暗干分歧**:`scripts/verify_refimpl_pan.js` 每点扩到 **48 项**(增 `anGan`),矩阵不变 → 时盘/刻盘各 209664 项、**合计 436800 项 0 不一致**。参照实现 `paipan()` 的暗干规则:①常规 `yinGan[panZhuan[i]] = di[panZhuan[(i-e+8)%8]]`,其中 `e = panZhuan.indexOf(menStartGong) - panZhuan.indexOf(b)`(b 为天盘起点);②伏吟判据 **仅看宫1** —— `#di1==#tian1 && #di1==#yinGan1`;③伏吟时从宫5起飞布干,且**连写两遍,第二遍以坤2地盘干为首**(`startQi=$("#di2").html().substr(0,1)`)**覆盖**第一遍(第一遍用 `甲`?currentYi:shiGan),中宫一律寄坤2(`2==yinGanGong` 前置追加、`5==yinGanGong` 直接覆盖)。**→ 由此裁决 AGENTS.md 前条"待裁定"项:参照应用②山向模块 `第三方山向脚本` 同一判据写作 `if(angan[1]==tiangan[1]&&angan[1]==digan[1])`(第 5 行,同样仅宫1;另有 `if(angan[1]==tiangan[1])` 分支),与主盘 `renderShanXiangPan2` 的 `angan[1]===tg2[1]===di2[1]` 一致,而引擎 `palsT.anGan` 的全八宫判据(`tiangan[g]===digan[g]`)与参照实现不符 → 山向暗干应以主盘口径为准,引擎侧**已于 2026-09-13(八续)修复**(判据改仅宫1 + _vj 归一化, 468 组对拍通过; 本条"待改"标注当时未同步更新, 2026-09-28 复核引擎代码确认已修)(阴盘时/刻盘的 `pals.anGan` 是第三份独立实现,已实测与参照实现 436800 项全等,勿与 `palsT` 混为一谈)**
- 2026-09-13(五续)**以参照应用②服务端为基准定位并修复一处真 bug:月将(太阳过宫)取错**。起因是核对 1986-12-11 14 时(用户指定),把「参照应用②服务端变量」与「我们引擎」逐字段并列后,局数/阴阳遁/旬首仪/时干/时支/刻柱 **13/16 例全等**,唯一差异出在 `yueJiang`:服务端给 `寅`,我们给 `丑`。根因:`qimen_engine_min.js` 用**农历月**做月将索引 —— `yueZhi=(lM+1)%12; jiang=HE[yueZhi]`,而 `C.HE=[1,0,11,10,9,8,7,6,5,4,3,2]` 这张表本就是**按中气**编排的,索引错位后逢节气偏移/闰月必错。修复:`yueZhi = Math.floor(ti/2)`(节气序号 `ti` 0=冬至,偶数为中气 → 中气序),13 例跨 12 个中气的实测 **13/13 与服务端全等**(大寒→子、雨水→亥、春分→戌、谷雨→酉、小满→申、夏至→未、大暑→午、处暑→巳、秋分→辰、霜降→卯、小雪→寅、冬至→丑)。**注意山向的月将是另一套独立实现**(引擎 344 行 `(13-_cY%12)%12`、前端 `getHuangQuanFull` 同式,按年干支),山向 468 组已验证,未动。修后 bundle 146905→146912 字节,`verify_refimpl_pan.js` 回归 436800 项仍 0 不一致(月将不在其 48 项内)
- 2026-09-13(五续附)**澄清 `maXingPos` 是编码差异而非 bug**:参照应用②服务端结果页只有 `#ma1`~`#ma4` 四个元素(位于盘体**四角外侧**),故其 `maXingPos ∈ 1..4` 是**四角编号** —— 1=巽4(左上)、2=坤2(右上)、3=艮8(左下)、4=乾6(右下);我们引擎给的是**宫位编号**(顺次为 4/2/8/6)。7 个时/刻支样本(子丑寅未酉戌)换算后与服务端**全部吻合**,驿马三合规则 `YiMa=[2,11,8,5]`(地支%4 索引 → 寅/亥/申/巳)两边一致。故马星无需改动;仅需知晓两套编号的对应关系(`{4:1, 2:2, 8:3, 6:4}`)。另:参照应用②排盘类型 `type` 的完整含义由 `pages/mod_yinpan.html` 确认 —— **1=时盘 2=刻盘 3=年盘**(此前 type=3 语义存疑,非"心盘")
- 2026-09-13(六续)**大跨度年份自动验证**。两路并行:
  ① **服务端基准**(新增 `scripts/verify_refimpl_server.py`)—— 直接调参照应用②服务端 `doYinpan`→`第三方脚本` 读回**服务端算出的变量**逐字段比对。矩阵 1901-2100 步长 5 × 4 个日期(3/20、6/21、9/23、12/22)× 3 个时辰(0:30/8:30/14:30)× 2 盘型 = **960 点**,结果:`yueJiang` **0 不一致**、`yinYang` **0 不一致**;其余 97 项差异**全部落在 1941 年刻盘**(该年服务端返回 `shiZhi='卯'` 而 `realShiZhi='辰'`、刻柱与其自身其他年份的算法互相矛盾,判定为**参照应用②服务端 1941 年特例**,非本项目问题)。另 1898-1900 年服务端农历表与我们存在已知差异(时盘局数差 1),故脚本默认从 **1901** 起
  ② **本地布局**(`verify_refimpl_pan.js` 年份矩阵扩到 1950-2050 步长 2)→ **17136 时间点 × 48 项 × 2 盘型 = 1713600 项,0 不一致**
  顺带**修复 `jieqi` 显示**:原式 `${STN[ti===0?23:ti-1]}～${STN[ti]}` 显示的是"上一节气～当前节气"(1986-12-11 显示"小雪～大雪",实应"大雪～冬至"),改为 `${STN[ti]}～${STN[(ti+1)%24]}`;经 402 例同时刻独立复算 **400/402 一致**,2 例差异均为 **7/7 23:30**(引擎按"子时算次日"推进到 7/8,节气随之变,属既定设计)。注:前端 `yinpan_app.js` 的节气列本就自行用 `tyme term.getName()+"~"+next(1).getName()` 重算,引擎该字段只出现在 `raw` 文本里,故此前未暴露
  踩坑:自查脚本里 `ke?A:B` 而 `ke∈{1,2}` 恒为 truthy,导致**时盘误走刻柱分支**(实测把 1026 项虚假差异一次性消到 92 项)——布尔语义必须写 `ke===2`
- 2026-09-13(七续)**五种盘型的对拍覆盖状态定案**(参照物=参照应用②(APK))。实测参照应用② `js/Mobile/tools/` 下只有 **bazi / jinkoujue / liuyao / meihua / qimen / shanxiang / yinpan / ziwei** 八个模块:
  | 本项目盘型 | 参照物 | 状态 |
  |---|---|---|
  | 1 时盘 | 参照应用② yinpan + 服务端 | ✅ 布局 1713600 项 + 服务端 960 点 |
  | 2 刻盘 | 同上 | ✅ 同上 |
  | 3 心盘 | **无** | ⛔ **参照应用②没有心盘功能**(其 `type=3` 是「年盘」,与本项目心盘无关),**用户明确指示跳过,不再尝试对拍** |
  | 4 山向 | 参照应用② shanxiang + 参照应用① APK | ✅ 主盘 468/468 + 13 副盘 1456/1456 |
  | 5 穿壬 | **无** | ⛔ **参照应用②无大六壬模块** —— `pages/mod_daliuren.html` 与 `mod_xiaoliuren.html` 均为 58 字节的 `Failed opening file on this server` 报错页,`tools/` 下无对应目录;金口诀 `jinkoujue.js` 也不含月将表(仅 6 处同名 `jiang` 变量),无法作交叉校验。**穿壬无参照物,不能对拍** |
  → **凡有参照物的盘型已 100% 收口**;心盘与穿壬属"无参照"范畴,后续只能靠术数口径自洽或人工核对,不再列为对拍待办
- 2026-09-13(八续)**山向「向角度选局」渲染 + 对盘验证,并修掉伏吟暗干两处 bug**。装 jsdom 30.0.1 后可在 Node 里跑**真实页面渲染链路**(`runScripts:'outside-only'` + 手动 eval 注入;外部 script 标签走 file:// 会加载失败, 且需补 `matchMedia`/`requestAnimationFrame`)。三个脚本分工:
  | 脚本 | 验什么 | 规模 |
  |---|---|---|
  | `verify_refimpl_pan.js` | 布局算法(时/刻盘), 我们算的变量喂参照应用②前端 | 1713600 项 ✓ |
  | `verify_shanxiang_render.js` | **渲染忠实性**: 我们的 DOM vs 我们的数据层 | 32760 项 ✓ |
  | `verify_shanxiang_vs_refimpl.js` | **端到端对盘**: 我们的 DOM vs 参照应用②算法 | 69498 项 ✓ |
  修复(均由对盘暴露, 全部集中在**伏吟局暗干**, 其余局数/值符/值使/马星/空亡/旬首/地盘/天盘/星/门/神 全程一致):
  ① **伏吟判据写错** —— 原为"全部天盘==地盘"(遍历八宫), 参照实现 `第三方山向脚本的 paipanrest` 是 `if(angan[1]==tiangan[1] && angan[1]==digan[1])`, 即**仅宫1**、且拿**已排好的常规暗干宫1**去比。改为逐字一致后 134 项差异归零。
  ② **`_vj` 少一次归一化** —— 伏吟分支要先把值归一到六仪下标(1..9); 原实现只在 `hCyl%10==0` 分支做了查找, 其余情况**直接拿天干索引当六艺下标**。参照实现是无条件归一化 `for(j=1;10>j && v!=liuyi[j];j++)`, 其 `liuyi` 存**天干索引**(戊=4…), 我们的 `LIUYI` 存**干字符**, 故须先取干字符 `GAN[hCyl%10]` 再回查下标 —— 二者等价。此 bug 使伏吟局暗干整盘错位。
  **至此 AGENTS.md 里的"待裁定:伏吟局暗干排列"已闭环**: 参照实现给出明确裁断, 无需术数裁定。
  另记两处**非 bug 的对照结论**: ⓐ 参照应用② `maXingPos`(仅 `#ma1`~`#ma4` 四个元素)是**四角编号**(1=巽4左上/2=坤2右上/3=艮8左下/4=乾6右下), 我们给宫位编号, 换算表 `{4:1,2:2,8:3,6:4}`; ⓑ 「向角度选局」面板的年是 **`今年 + xjuYear` radio 偏移(今年/明年/后年)**, **不读** `selShanXiangYear` 下拉框, 故该面板只能测这三个年份。参照应用②对应的 `adjustJu(year,degree)` 同样是 ±30° 每 5° 共 13 盘、同样用当前年(但它用 `Math.abs(a)` 处理原始度数, 对负数度数与我们的 `((d%360)+360)%360` 不同)
  踩坑: 本机自查脚本又出两次假警报 —— `>([^<]*)<` 正则读渲染值遇 `<span>` 只能得空串(读 DOM 一律用 `textContent`); `'use strict'` 下直接 `eval` 参照实现, 其脚本级 `function`/`var` 不落全局, 须用**间接 eval** `(0,eval)(src)`
- **📌 约定(2026-09-13 用户明确要求):验证/测试脚本一律只做本地调试, 不入库、不进 CI。** 现有 4 个脚本(`scripts/verify_refimpl_pan.js`、`scripts/verify_refimpl_server.py`、`scripts/verify_shanxiang_render.js`、`scripts/verify_shanxiang_vs_refimpl.js`)已 `git rm --cached` 撤出跟踪(文件保留在本地 `scripts/`), 并由 `.gitignore` 的 `scripts/verify_*.{js,py}` 兜住;`.github/workflows/` 中确认未引用任何一个, CI 只跑 `npx eslint qimen_app/js/*.js` + 各平台构建。**今后新增任何验证脚本请沿用 `scripts/verify_*` 命名以自动被忽略, 不要再提交、也不要在 CI 里调用。** 本地复跑前置: `npm install --no-save jsdom`(jsdom 不在 package.json 里), 参照物在 `~/src/refimpl`(可用 `THIRD=` 覆盖)。
- 2026-09-13(九续)**澄清一次"疑似度数起点差 5°"的误报,并修掉对拍脚本的循环论证**。用户报「山向 2026 年 45° 向角度选局, 我们第一句 15~19 阴遁2, 参照应用② 20~24 阴遁5」。实测: 直接调参照应用② `adjustJu(2026,45)` 得到 `#0 未山丑向 15~19 阴遁2局 / #1 20~24 阴遁5局`, 与用 jsdom 跑我们 App 真实渲染的结果 **13/13 逐字一致**(度数区间+山向名+局数), 扩到 33 个基础度数 × 13 盘 × 54 项 = **23595 项 0 不一致** → **两边完全一致, 无 bug**。根因是**参照应用②的交互陷阱**: 其结果页按钮写死 `onclick="$('#content2').toggle();$(document).scrollTop(500)"`, 而第一个盘高约 500px, 点开后首盘正好被滚出视野, 用户看到的"第一句"实为第二盘(同理, 输入 50° 时首句才是 20~24)。我们的实现是滚到 `#btnXiangJu` 按钮位置(面板在其下方, 首盘始终可见), 无此问题。
  **同时修掉 `verify_shanxiang_vs_refimpl.js` 的循环论证**(本次争议恰好命中该盲区): 原实现用**我们的 `degStart`** 反推 `degIdx`(`Math.floor(o.degStart/5)`) 去调参照应用②, 等于把"两边起点是否一致"这一最该验的点**假设掉了**, 故根本测不出起点类问题。现改为**照抄参照应用② `adjustJu` 的公式**独立生成序列 `b=floor((abs(deg)+360)%360); for(a=-30;a<=30;a+=5) idx=floor((b+a+360)%360/5)`, 并把**度数区间**纳入比对项。改后起点 15/20/25/30… 逐个吻合, 证实起点本就一致。
  附: 度数分隔符两边同为 **U+FF5E**(参照应用②源码写 `\uff5e`, 我们 `degStart+'～'+degEnd` 也是该码位), 首次比对报的 ✗ 是提取脚本的假警报。
- 2026-09-13(十续)**山向「向角度选局」大范围年×角度对拍 —— 全部通过, 山向测试结束**。为支撑大矩阵, 对拍脚本做了两处改造: ①jsdom **启动一次复用**(原每次渲染新建, 大矩阵下慢到不可用); ②**数据层脱离 DOM**, 直接在 Node global 上 `eval` 我们的引擎(参照应用②的 `loadThird()` 已把 `window/document` 指向 global 并铺好 shim), 因为复用 jsdom 到 1080 次渲染时会 **OOM**(`Ineffective mark-compacts near heap limit`), 而数据层根本不需要 DOM。
  | 层次 | 矩阵 | 结果 |
  |---|---|---|
  | **数据层** | **200 年(1901-2100 逐年) × 360 度数(0-359 逐度) × 13 副盘** | **50544000 项 0 不一致** ✓ |
  | 渲染层 | 3 年(今年/明年/后年) × 72 度数(步长 5) × 13 副盘 | 154440 项 0 不一致 ✓ |
  | 渲染忠实性 | 3 年 × 14 度数 × 13 副盘(DOM vs 数据层) | 32760 项 0 不一致 ✓ |
  | 时盘/刻盘布局(回归) | 17136 时间点 × 48 项 × 2 盘型 | 1713600 项 0 不一致 ✓ |
  数据层的"年"是逐年全覆盖、"角度"是逐度全覆盖, **两者均无采样缺口**; 渲染层受 jsdom 内存限制用 72 个角度(步长 5, 覆盖全部 5° 区间)。比对项含度数区间/局数/值符/值使/马星/空亡 + 8 宫 × (di/tian/xing/men/shen/暗干)。
  **→ 山向奇门测试到此结束**(主盘 468 组、13 副盘 1456 组、渲染忠实性与端到端对拍均已收口), 本轮**未改动任何产品代码**, bundle 无需重建。
  新增参数(仅本地): `SPAN_FROM`/`SPAN_TO`/`SPAN_STEP` 控制数据层年份序列, `SPAN_DEGS` 控制数据层角度矩阵, `DEGS` 控制渲染层角度, `YEAROFFS` 控制渲染层年份(仅 0/1/2)。
- 2026-09-13(十一)**历法库对照结论:tyme4ts vs 参照应用②的 Lunar —— "更精确"要分层次说, 不能笼统下结论**。
  | 维度 | 结论 |
  |---|---|
  | 出身 | **同为 6tail 出品**, `tyme4ts` README 自述「可以看作 [Lunar] 的**升级版**, 拥有**更优的设计和扩展性**」—— 注意官方强调的词是"设计/扩展性", 不是"精度" |
  | **年份覆盖** | **tyme 明显更宽**: 实测 1000 / 1500 / 1800 / 2200 / 3000 年均可正常排出农历与节气; Lunar 系(lunar-javascript)通常只覆盖 **1900-2100** |
  | **边界正确性** | **tyme 更可靠**: 1900-01-31 = 庚子年**正月初一**、1900-02-28 = 正月廿九、1900-03-01 = 二月初一(即正月 29 天), 完全自洽且与公认历表一致。而参照应用②服务端在 1900 年附近与我们的局数差 1(局数公式含农历月/日), 说明其 Lunar 在此边界有偏差 —— 这正好是 lunar-javascript 覆盖范围的起点, 边界处理易错 |
  | 算法层修正 | tyme CHANGELOG 收录了若干 Lunar 时代的错误修复, 如「**修复:农历闰月干支错误(应随上月)**」「优化:优化节气推移」「修复:法定假日和农历传统节日的错误」 |
  | **主流范围内精度** | **无高下可言**: 1901-2100 逐年 × 逐度 × 13 副盘共 **50544000 项对拍完全一致**, 时盘/刻盘 1713600 项亦一致 —— 在本项目实际使用的年份范围内, 两者农历与节气结果**没有可观测差异** |
  **→ 准确表述**: tyme 的优势在于**覆盖年份宽得多、边界更稳、且修掉了 Lunar 的若干已知错误**, 设计与扩展性也更好; 但**没有证据表明其天文计算在本项目使用的范围内"更准"** —— 两者同源, 一致才是常态。对外(如 README/宣传)不要写"算法更精确"这类无依据的表述。
- 2026-09-13(十二)**纠正此前误判: 参照应用②【有】穿壬模块, 并完成对拍 + 修掉一个真 bug**。前一条(七续)曾断言"参照应用②无大六壬模块", 那是**只看了 `js/Mobile/tools/` 的目录名**得出的错误结论 —— 实际入口在 `pages/app_p1.html` 的模块清单里, 有一个 **`mod=chuanren`「奇门穿壬」**。教训: **判断参照物有无某功能, 要查模块入口清单, 不能只看资源目录**。该模块结构:
  - `pages/mod_chuanren.html` + `js/Mobile/tools/chuanren/chuanren.js`(提交页; 参数 `shenType`/`shen`/`guiren`/`nian`/`realTime`, 用神可选日柱/月柱/自选)
  - `第三方穿壬脚本`(渲染: 地盘/天盘/八神/九星/八门/暗干 + 十二天干/天将/月将加时/建除/十二命 + 值符值使)
  - `第三方六壬脚本`(四课三传; 函数 `lrstr`/`sgzx`/`zfs`)
  - API: `?mod=chuanren&act=doChuanren` → `{id}` → `?mod=chuanren&act=第三方穿壬脚本&id=N&ruid=`; 结果页内联服务端变量 `riGan/yueGan/riZhi/yueZhi/shiGan/shiZhi/yueJiang/yinYang/juNum/currenYi/xunZhiPos/timestr`
  **对拍**(新增本地脚本 `scripts/verify_chuanren_vs_refimpl.js`): 144 个时间点 × (十二天干/十二天将/月将加时/建除 各 12 + 值符/值使) = **7200 项 0 不一致** ✓
  **修掉一个真 bug(值符/值使中宫口径)**: `qimen_chuanren.js` 里 `juMap` 构造漏了 `if(g!==5)` 的反面 —— 原文是**主动排除宫5**(`if(g!==5)juMap[g]=...`)且旬首仪落宫循环**又 `continue` 跳过 g2===5**, 导致六仪在中宫时 `dgGong` 恒为 0, 下面 `if(dgGong===5)` 分支成死代码, 退化为 `FZ2[1]` → 值符"蓬"/值使"休"。参照实现的口径是 `jiuXing[5]='禽'`(值符取本位星不替换) + `baMen[宫5→2]='死'`(值使寄坤2)。已修为允许宫5 参与匹配、且中宫时 `zfVal='天禽星'`/`zsVal='死门'`。**这与山向早先修过的口径完全一致** —— 中宫处理在本项目里是反复出错的点。
  **参照应用②自身的缺陷(非我们问题)**: `第三方穿壬脚本` 里 `var y,m,r,t,f,nm,ys,gr,nn,moshi;` **声明了 `nm`(年命)却从未赋值**, 使其 `lrstr(...,nm,...)` 收到的年命恒为 `undefined`、渲染串里出现字面量 "undefined"。对拍时把它补成 `nian` 才公平。
  **我们尚无的功能**: 参照应用②的**十二命**(`命兄妻子财疾移役禄田德母`, 按 `ming12` + 时支/月将推宫位)在我们项目里**不存在**(全代码 grep 无此表), 对拍单列不计。
  **待办**: 四课三传(`第三方六壬` 串)尚未对齐 —— 我们有 `tgsz`/`dzsz`(四课干支)但格式与参照应用②的 `第三方六壬` 渲染串不同, 且参照应用②侧含上述 undefined 缺陷, 需要一个专门的解析对比。
- 2026-09-13(十三)**穿壬四课三传对拍完成 —— 穿壬全项收口**。在上一轮 7200 项基础上补齐四课三传, 并把**用神维度**(日柱/月柱)纳入矩阵: 144 个时间点 × 2 种用神 × (十二天干/十二天将/月将加时/建除 各12 + 值符 + 值使 + 天干四课×4 + 地支四课×4 + 三传×3)= **17568 项 0 不一致** ✓
  **四课三传的对齐方式**: 参照应用②的 `lrstr(a,b,h,g,e,c,d,m)` 返回 4 行字符串(`　　` 分隔、`<br>` 换行), 行序为 `b[4] f[4]` / `b[3] f[3] d[1]` / `b[2] f[2] d[2]` / `b[1] f[1] d[3]`, 其中 `b`=天干四课、`f`=地支四课、`d[1..3]`=时/运/命。我们的对应物是 `tgsz[1..4]`/`dzsz[1..4]`, 而"时运命"就是 时支/月将/年命。(`sm` 在 `chuanRenChart` 里是局部量、未导出, 但其语义即此三项, 不必改产品代码。)
  **两处曾导致误判的对齐陷阱**: ①**必须保留 `<br>` 再解析** —— 用 `clean()` 把标签去掉会让 4 行边界消失, 字段错位(我因此一度以为四课全错); ②**`lrstr` 的年命参数期望"生肖"而非地支** —— 函数内 `mstr()` 是 生肖→地支 的映射, 传地支会落进它的缺省分支(`...:"亥"`), 得到恒为"亥"的假值。
  **参照应用② chuanren 模块自身有三处缺陷**(均非我们问题, 对拍时需绕开或补齐):
  ⓐ `第三方穿壬脚本` 里 `var y,m,r,t,f,nm,...` 声明后 **`t` 从未赋值**, 致 `sgzx(Math.floor(t))`→`sz=undefined`→`e[]`(月将加时盘)整盘算错;
  ⓑ 同处 **`nm`(年命)也从未赋值**, 表面症状是渲染串里出现字面量 `"undefined"`;
  ⓒ `第三方六壬脚本` 的 `mstr()` 生肖表**漏了"猪"**, 落到缺省分支返回"亥"(恰与猪同支, 故仅"猪"以外的非法输入才会显形)。
  → 因此**四课三传必须直接调 `lrstr()` 并自行喂正确参数**, 不能经由 `第三方穿壬脚本`(它对 a/b 两个入参都是坏的)。
  **十二命**按用户要求**不做**(参照应用②有「命兄妻子财疾移役禄田德母」十二宫, 我们项目无此功能)。
  本轮**未改动产品代码**, bundle 无需重建。
- 2026-09-13(十四)**解析参照应用②「命理奇门」模块, 并据此修掉本项目一处错别字(司令→司命)**。
  **⚠ 首先纠正一个抓取错误**: 参照应用②模块清单里有两个名字相近的入口, 排在同一行 ——
  `mod=qimenmingli` 的入口名是「**阳盘命理**」, `mod=mingli` 的入口名才是「**命理奇门**」(其 `<title>` 为「阴盘命理奇门」)。
  **教训: 判定"某入口对应哪个 mod"必须读 `pages/app_p1.html` 里 `iconTitle` 与 `uniGo(actionFile+'?mod=...')` 的配对, 不能凭 mod 名猜。** 我第一轮把 `qimenmingli` 当成了命理奇门, 解析错了模块(该份解析本身无误, 已另存 `阳盘命理-完全解析.md`)。
  **「命理奇门」= 阴盘奇门 + 命理层**, 与本项目**同流派**。关键事实:
  - **参数比阳盘命理精简**: 只有 `name/gender/birthday/gongli/nongli/address/xiaLing/realTimeType/ziType/isExist` 十个字段, **没有** `way/jiGong/anGan/mode/flyMode` 那些排盘算法选项 —— 阴盘排法固定, 无需选。
  - **内联数据表与本项目逐字相同**: `qiyi`/`jiuXing`/`jiuXing2`/`baMen`/`baMen2`/`baShen`/`shenJue`/`ZhiGan`/`ShishengYang`/`ShishengYin`/`gongGua` 全一致(阳盘命理用的是"天蓬/休门"式**全名**表, 与本项目**不同**; 阴盘命理用的是与本项目相同的**单字**表)。
  - **命理层**: `shen12(1..4)` 按**年/月/日/时四柱分别起十二神将**(占卜盘只用时柱); `tianmenDihu()` 月将加时排十二月将全名 + 建除十二神; `state()` 十二长生(以日干查表按宫取"胎养/死墓/旺衰"等双字标签); `sihai()` 四害着色; `yun()`+`liunianShen()`+`year2jiazi()` 大运/流年/十神。
  - **与本项目结构对应**: `tianmenDihu` 的 `tianShen`+`shiJian` ≡ 我们引擎的 `TMS`+`DHS`(且 `jiang` ≡ `yuejiangPos`); `shen12`+`shenJiang`+`shenJue` ≡ 我们的 `SHENJIANG_NAMES`+`SHENJUE`; 外圈同样渲染到 `#waipan1..12`。DOM 差异: 它只有 `#kong1`/`#kong2` **两个**空亡位, 而阳盘命理有 `nianKong`/`yueKong`/`riKong`/`shiKong` 四个。
  - **★ 修掉的真错别字**: 本项目 `SHENJIANG_NAMES` 第 11 位写作「**司令**」, 参照实现是「**司命**」(十二神将标准名 青龙·明堂·天刑·朱雀·金匮·天德·白虎·玉堂·天牢·玄武·**司命**·勾陈, 司命主寿夭)。已改 `qimen_constants.js:69` 与 `yinpan_app.js:1336` **两处**, bundle 重建并校验(含「司命」、不含「司令」)。因两字等长, bundle 字节数不变(146868)。
  - API: `doMingli` → `{id}` → `第三方命理脚本`; **有重名检测**(status "2" = 该客户姓名已存在, 弹「前往查看/重新排盘」)—— 命理模块以"客户"为单位建档, 这是占卜类模块没有的。
  - 回归: 时盘/刻盘 1713600 项、穿壬 17568 项均仍 0 不一致(该表只影响外圈十二神将显示, 不进排盘算法)。
- 2026-09-13(十五)**发布 v1.3.11 + 轮换 keystore 口令(安全事件处置)**。
  **① 发布**: `bash release.sh 1.3.11` —— 版本号 7 处同步(`tauri.conf.json`/`package.json`/`package-lock.json` 两处/`Cargo.toml`/`Cargo.lock`/`yinpan_app.js` 的 `APP_VERSION`/`android build.gradle` → versionName 1.3.11 + versionCode **10311**), 推送 `c7ab20c..346cd9a`(18 个提交)+ tag `v1.3.11`。**注意 release.sh 只 sed 源码不重建 bundle, 所以 `APP_VERSION` 要本地先重建进包**(本次已做), 否则直接用仓库内 bundle 的场景会显示旧版本号。lint job 14s 通过; android job 2m58s 成功。
  **② 安全事件**: 发布前扫描待推送内容, 发现 **keystore 明文口令曾进公开仓库历史** —— 引入于 `1eb8509`("更新项目记忆"), 清除于 `75d88d7`。仓库为 **PUBLIC**, 故该口令已泄露。本次推送**清除了最新版中的它**(`origin/main:AGENTS.md` 已无), 但**历史提交仍可被翻出**。
  **③ 处置: 轮换口令**(keystore 为 **PKCS12** 类型 ⇒ store 口令与 key 口令**必须相同**, 只需改一次):
  ```bash
  keytool -storepasswd -keystore android/qimen-release.keystore -storepass '<旧>' -new '<新>'
  ```
  ⚠️ 选项是 `-new` **不是** `-newpass`(JDK 26 的 keytool 会报"非法选项")。改后用 `keytool -list -v` 验证 **SHA-256 指纹不变**(`53:76:AE:5F:…:E8:A9`), 因此**老用户可覆盖安装, 无需卸载**。
  **④ 配套更新**(缺一不可):
  - `android/gradle.properties` 的 `QIMEN_STORE_PASSWORD`/`QIMEN_KEY_PASSWORD`(该文件被 `.gitignore` 的 `android/` 覆盖, 不入库)
  - GitHub Secrets **两个都要改**: `KEYSTORE_PASSWORD`(新口令) **和 `KEYSTORE_BASE64`** —— 因为 `keytool -storepasswd` 会**重新写入 keystore 文件**, base64 内容随之变化, 只改口令会让 CI 拿到"新口令 + 旧文件"而必然失败。
  - 改 Secrets 时遇到 GitHub API 连续返回 502/500, 属临时故障, **重试即成功**(务必检查 `gh secret set` 的退出码, 别用无条件的 `echo done` 掩盖失败)。
  **⑤ 纪律**: 口令**只**写在 `android/gradle.properties` 与 GitHub Secrets, **绝不进任何入库文件** —— 包括 AGENTS.md 这类"记忆文件"(本次泄露正是记进 AGENTS.md 造成的)。AGENTS.md 只记录"已轮换"这一事实, 不记录口令值。
- 2026-09-13(十六)**补全 MIT 许可声明**(用户要求"补充 mit 许可 tyme 补全")。核查出**三处缺失**:
  ① **`tyme4j/` 被 `.gitignore` 忽略 ⇒ `tyme4j/LICENSE` 从未入库** —— 也就是分发产物里**没有任何 tyme4ts 的许可文本**。而上游 tyme4ts 虽在 `package.json` 标了 `"license": "MIT"`,其 **dist 产物自身不含版权头**(`tyme4j/dist/index.js` 以 `"use strict";` 开头),所以不能指望它自带。→ 复制为 **`licenses/tyme4ts-LICENSE`** 入库(该路径不被忽略)。
  ② `qimen_app/js/tyme4j-browser.js`(tyme4ts 的浏览器构建产物,300749 字节)顶部无任何版权声明 → 补 **390 字节 MIT banner**(含库名/版本/仓库地址/`Copyright (c) 2024 6tail`/许可指引)。
  ③ `qimen_app/js/qimen_bundle.min.js` 无版权头 → `scripts/build_bundle.sh` 增加 banner 拼接,**同时含本项目与 tyme4ts 双方声明**。踩坑: **esbuild 会把 legal comment 挪到文件末尾**, 且 **stdin 管道模式不支持 `--banner:js`**, 故改为**压缩完成后再把 banner 前置拼接**;banner 里的版本号从 `yinpan_app.js` 的 `APP_VERSION` 自动抽取。
  另补 `package.json` 的 `"license": "MIT"`;README「开源声明」段补充 `licenses/` 目录指引与产物版权说明。
  ⚠️ **注意**: 本次补全是在 v1.3.11 的 CI 构建**已触发之后**推送的, 所以 **v1.3.11 的构建产物里不含这些 banner**, 下次发布(v1.3.12 起)才会带上。bundle 146868 → 147225 字节, 功能与版本号验证正常。
- 2026-09-13(九续附)**与参照应用②对照时的通用注意事项**(踩过多次, 汇总):
  ⓐ 结果页元素 id 与列含义**错位** —— 山向页 `id="nianzhu"` 实为月柱、`yuezhu`→日柱、`rizhu`→时柱(刻盘时 `shizhu` 为刻柱); 勿按字面理解。
  ⓑ 阴盘页只有 `#ma1`~`#ma4` 四个马星位, 其 `maXingPos∈1..4` 是**四角编号**(1=巽4左上 2=坤2右上 3=艮8左下 4=乾6右下), 我们给宫位编号, 换算表 `{4:1,2:2,8:3,6:4}`。
  ⓒ 「向角度选局」面板年份 = **今年 + `xjuYear` radio 偏移**(今年/明年/后年), **不读** `selShanXiangYear` 下拉框; 参照应用②侧 `adjustJu` 更是**恒用 `(new Date).getFullYear()`**, 故该面板只能在今年对比。
  ⓓ **首句滚动陷阱**(见上条): 参照应用②写死 `scrollTop(500)`, 首盘滚出视野。
  ⓔ 读渲染值一律用 `textContent` —— 渲染会在干支外包 `<span class="cx-xingmu">` 等着色标签, 用正则 `>([^<]*)<` 只能得到空串。
  ⓕ 参照实现是脚本级 `function`/`var`, 在 `'use strict'` 下**必须用间接 eval** `(0,eval)(src)` 加载, 否则裸名找不到。主盘 `renderShanXiangPan2` 内 42 行"重算暗干"与引擎 `palsT.anGan` 在 1728 组(年×角度×宫)对拍中**170 组不一致**;已确认案例 2024年90° 为伏吟局,**地盘与天盘两边逐宫完全一致,仅暗干不同**。且两边伏吟判据不同:主盘仅判断宫1(`angan[1]===tg2[1]===di2[1]`),引擎判断全部八宫(`tiangan[g]===digan[g]`)。**因需术数裁定,山向双实现统一(P0 优化)暂缓**,待用户定夺后推进
- 2026-09-21 **【已废弃 2026-10-28 · 仅作历史参考】Windows 开发环境固化**(项目自 Linux `~/src/qimen` 迁至 Windows `D:\src\daojiayinpan` 后, 构建链的几处 Linux 假设逐项收口并落库):
  - **`sh`/`bash` 必须在 PATH** —— 所有构建脚本都是 bash 脚本, 而 Git for Windows 默认只把 `Git\cmd`(仅 git.exe)放进 PATH, 于是 `npm run build:bundle` 直接报 `'sh' is not recognized`。修法: 把 `C:\Program Files\Git\bin` 追加到**用户级** PATH(**不要**加 `Git\usr\bin`: 其 POSIX `find`/`sort` 会遮蔽系统同名命令)。验证 `sh -c 'sed --version|head -1'` 与 `echo abc|wc -c` 均可用(build_bundle.sh 依赖 sed/wc/mktemp)
  - **新增入口**: `npm run build:windows`(=`scripts/build-windows.sh`: 同步 web 资源 → `npx tauri build --no-bundle`, 与 CI windows job 一致)、`npm run setup:windows`(环境自检, `-Install` 自动补 Git PATH 与 Rust)。**`npm run build:linux` 与 `npm start` 在 Windows 上不适用** —— 前者打 deb/rpm; 后者的 `run-desktop.sh` exec 的是无扩展名的 `app`, 而 Windows 产物是 `app.exe`; 开发请用 `npx tauri dev`
  - **实测基线**: Rust 1.98.1(`stable-x86_64-pc-windows-msvc`) + MSVC 14.51.36231 + Windows SDK 10.0.26100 + WebView2 153 → `build:windows` 耗时 **3.0 分钟**, 产物 `src-tauri/target/release/app.exe` **4.33MB**; 启动后拉起 `msedgewebview2.exe` 子进程, 运行时正常
  - ⚠️ **VS 2026 陷阱**: VS 2026 的内部版本号是 **18**, 目录为 `C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools` —— **`vswhere` 必须带 `-prerelease` 才能识别它**(不带时 `-requires ...VC.Tools.x86.x64` 返回空, 会把已装好的 MSVC 误判为"未安装")。好消息: rustc 自身的工具链探测不受影响, **无需** vcvarsall 环境(最小链接测试 `rustc main.rs` → 运行即通过)
  - **行尾策略已固化**: 新增 `.gitattributes`(`* text=auto eol=lf`)。此前全局 `core.autocrlf=true` 让 Windows 工作区变 CRLF, 导致每次本地重建产物后 `git status` 出现 2 个**假修改**(`git diff` 内容实为空, 须手动 `git checkout` 才干净)。**这条是硬需求**: `qimen_bundle.min.js` 是入库产物, CI 有"重建后 `git diff --exit-code`"校验, 行尾不稳定会让该 job 误报; 固化后不再依赖任何本地 git 配置
  - **新机器/新克隆的顺序**: `npm run setup:windows`(先体检) → `npm install --legacy-peer-deps` → `npm run build:windows`
  - **git 身份**: Windows 上原本未配置, 首次 `git commit` 会以 `fatal: unable to auto-detect email address` 直接失败(机器名回退成 `user@host.(none)`); 已按 263 次历史提交的身份配好全局 `user.name`/`user.email`。换机器遇到同样报错时补这两项即可(`setup:windows` 会检出此项)。另: 远端是 SSH, 私钥带口令且 `ssh-agent` 服务默认停止 —— 推送前需在**管理员**终端 `Set-Service ssh-agent -StartupType Automatic; Start-Service ssh-agent; ssh-add`
  - **Android 构建链(可选)**: `npm run setup:android` 一键装 JDK 21(默认微软 OpenJDK 21 CDN, 失败自动回退 Adoptium) + Android SDK(commandline-tools / platform-tools / platforms;android-35 / build-tools;35.0.0)。**全程免管理员、无 UAC**: zip 解压到 `D:\devtools\jdk-21` 与 `D:\devtools\android-sdk`, 环境变量只写用户级(JAVA_HOME / ANDROID_HOME / ANDROID_SDK_ROOT / PATH), 不碰系统目录。`sdkmanager` 的许可与组件安装由脚本喂 `y` 完成; ⚠️ **新版 sdkmanager 会打印 "sdkmanager is deprecated", 且组件装好后退出码仍可能非 0 —— 成败必须以产物(aapt2 / android.jar / adb)核实, 只看退出码会误报失败**
  - **工具链已统一到 `D:\devtools\`**: `jdk-21` / `android-sdk` / `rustup` / `cargo` / `npm-cache` / `pnpm-store`(Gradle 缓存将落到 `gradle`)。用户级环境变量: `JAVA_HOME` / `ANDROID_HOME` / `ANDROID_SDK_ROOT` / `RUSTUP_HOME=D:\devtools\rustup` / `CARGO_HOME=D:\devtools\cargo` / `GRADLE_USER_HOME=D:\devtools\gradle`。迁移后实测 `cargo init+build`(输出 Hello, world!) / `javac 21.0.12.1` / `adb 1.0.41` / `sdkmanager` 全部正常; 跨盘用 `robocopy /MOVE /E`(退出码 0-7 均成功, 可中断重跑)
  - ⚠️ **改 npm 配置别用 `npm config set`**: 本机上它会以 `EPERM: operation not permitted, open 'C:\Users\strip\.npmrc'` 失败(文件被其他进程以共享模式持有), 而同一条路径用 PowerShell `Set-Content` 能写成功 —— 诊断: `[IO.File]::Open($p,'Open','Write','FileShare.ReadWrite')` 可打开, 而 `File.WriteAllText` 报 Access denied(它用的共享模式更严)。**结论: 直接改 `.npmrc` 用 `Set-Content`, 且保持无 BOM**(PS 5.1 的 `-Encoding UTF8` 会加 BOM; npm 能容忍, pnpm 的 rc 最好也写无 BOM)
  - ⚠️ **pnpm 命令当前不可用**(与本项目无关, 本项目用 npm): `pnpm store path` 报 `the global target of the pnpm shim points back at the shim` —— PATH 里优先命中 `%LOCALAPPDATA%\pnpm\bin\pnpm.exe`(自指 shim), 而 npm 全局那份可用的 `pnpm.cmd`(`%APPDATA%\npm`)排在后面。要修需处理 shim, 注意**同一 bin 目录里还有 `dsh` 的 shim, 别误删**
  - **Windows 本地打 debug APK(2026-09-22 实测通过)**: `npx cap add android` → `npx cap sync` → `cd android; .\gradlew.bat assembleDebug`, 首次 2m49s, 产物 `android/app/build/outputs/apk/debug/app-debug.apk` **4.81MB**, 打包内容已核验(bundle/tyme4j/gong_detail/css/html 全部进了 `assets/public/`)。**两处网络坑必须先处理**, 且 `android/` 是生成目录(不入库), 每次 `cap add android` 都会重建、改动会丢:
    ① `android/gradle/wrapper/gradle-wrapper.properties`: 官方 `services.gradle.org` 下载 Gradle 8.11.1 会失败(跟随重定向后连接被拒), 且 wrapper 默认 `networkTimeout=10000`(10 秒)对国内拉 200MB 太短 → 换成腾讯镜像 `https://mirrors.cloud.tencent.com/gradle/gradle-8.11.1-all.zip` + `networkTimeout=120000`
    ② `android/build.gradle`: 在 `google()` / `mavenCentral()` 之前插入阿里云镜像(`https://maven.aliyun.com/repository/google` 与 `/public`) —— 实测响应 11ms vs `google()` 1198ms
    ⚠️ **改 wrapper 配置时别用 `-replace 'distributionUrl=.*'`**: PowerShell 的 `-replace` 默认**不区分大小写**, 会连 `validateDistributionUrl=true` 一起改坏(实测踩到, 已重写该文件修正)
  - **本地包已与 CI 完全对齐(2026-09-22)**: `scripts/build-android.ps1` 复现了 release.yml 里 android job 的**全部 9 项定制** —— minSdk 31 / targetSdk 34、不透明状态栏(含 values-night 暗色定义)、R8 混淆 + shrinkResources + optimize 规则、ProGuard 保留 Capacitor 与 JavascriptInterface、硬件加速、移除 5 个 SMS 权限、versionName 取两段(1.4.0 → "1.4")/versionCode = major*10000+minor*100+patch、taiji.svg 生成的 5 档图标(Windows 上无 ImageMagick, 用 `scripts/make_launcher_icons.py` 的 svglib + Pillow 复现"#f5f5f5 底 + 等比缩放 + 居中 + extent")。**实测从零重建**(先删掉整个 android/)产物 **2.08MB**, 与 CI 的 2.03MB 基本一致, 配置逐项核对相同; 覆盖安装后 R8 版真机运行正常无崩溃
  - **签名材料放仓库根**: `qimen-release.keystore` + `qimen-signing.properties`(口令, 两者都已 gitignore)。放根目录是因为 **android/ 是生成目录, `cap add android` 会把密钥连同口令一起重建掉**; 脚本会自动把根目录的材料搬进工程, 所以"删掉 android/ 重新构建"不会丢签名能力
  - **本地 debug 包与 release 包的差别**: debug 用 Android Debug 证书、无 R8(4.81MB), 且**无法覆盖安装**到已有正式签名版的手机上(报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`)
  - **本地 release 构建已实测(2026-09-22)**: 从原开发机(192.168.1.3, Arch, 用户 wrz)取回 `android/qimen-release.keystore` 与其 gradle.properties 口令后, `npm run build:android -- -Release` 出包 **3.75MB**, `adb install -r` **覆盖安装成功且数据保留**(判据: `firstInstallTime` 未变, 仍是 2026-08-15), 启动后时盘排盘/五行着色/九宫格渲染均正常。**签名核验**: `apksigner verify --print-certs <apk>` 的 SHA-256 必须等于 `5376ae5f026f504654380feeee5f4d656536ee6f27a359d74acd0e9d8bfae8a9`(也可 `adb pull` 手机上已装的 APK 反查该值); 远端三处副本(文档/奇门排盘、文档/奇门研究、src/qimen-flutter)指纹完全相同, 是同一密钥的多份拷贝。⚠️ **本地 debug 包无法覆盖安装**: 签名不同会报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`
  - ⚠️ **keystore 路径的两种约定别混**: 本地把密钥放 `android/qimen-release.keystore`, 故 Gradle 里写 `rootProject.file('qimen-release.keystore')`(rootProject 即 android/); 而 **CI 把密钥放在仓库根**, 其注入的是 `file('../qimen-release.keystore')`。写错会报 `Keystore file '…\qimen-release.keystore' not found`(本次踩到, 已修正脚本)
  - **Windows 本地不产出** deb/rpm/AppImage(Linux 链路), 一律由 CI 构建; APK 本地可构建, 但 **release 签名需要 `android/qimen-release.keystore` + `android/gradle.properties` 的口令**(`android/` 不入库, 需从原开发机拷入), 缺密钥时只能打 debug 包
  - npm 11 的 allowScripts 会拦截 esbuild 的 postinstall, **实测无影响**(`@esbuild/win32-x64` 二进制随依赖装好, `npx esbuild --version` 正常), 不必批准

---

## 2026-12-31（跨年夜收官）：真 v1.6.0 定型、正式发布与阶段性封板固化

> 本节为 2026-12-31 长周期重构与体验打磨收官时固化记录，供后续会话/过两天继续更新时快速对齐上下文，无需翻聊天流水。

### 1. 为什么旧 `v1.6.0` 是「假 1.6.0」
- 旧远端 `main` 与旧 `v1.6.0` tag 指向提交 `527f40b`：只把版本号数字改成了 `1.6.0`，源码主体仍是旧 1.5.x 架构，没有包含后续 78 个提交的 ESM 重构与体验重构。用户拍板将其定性为「假 1.6.0」并授权删除重发。

### 2. 真 1.6.0 的核心技术成果（已落库于 commit `ea8e4bc`）
- **纯原生现代 ESM 架构**：零前端框架、零 TS 编译链、零 polyfill；esbuild `target: 'esnext'` 打包 `qimen_bundle.min.js`；ESLint `ecmaVersion: 'latest'`。
- **领域与界面解耦**：`core/` **13 个纯计算 ESM 模块**（零 DOM/window/隐式 `new Date()`，`nowYear` 显式传参）；`ui/` **36 个顶层 UI 模块**（另 `ui/jk-help/` 21 个文案分片）；主入口 `yinpan_app.js` 从 **17,085 行精简至 862 行**（铁律上限 1000 行），仅做显式 `deps` 注入与装配。
- **CSP 与旧包袱清零**：全项目零内联 `<script>`、零内联 `on*=` 事件；`rebind`、`qimen_boot.js`、`legacy-globals.js`（`window.QM`）、`window.__uiModules` 均已删除；唯一调试全局 `window.__debug` 集中在 `ui/index.js` 安装；`needJsSquare` 与金口诀 `_jkFitFont` 等老 WebView 垫片已删（原生 `aspect-ratio` + CSS `clamp`）。
- **回归守门 `npm test`**：`bundle.mjs` 重建 → 27 盘快照零漂移 → 66 项全字段 `core-baseline.json` 零漂移 → `node --test` **103 项全过**（31 个测试文件）→ eslint **0 errors / 0 warnings**（0 warnings 零警告守门，严禁 `eslint-disable` 掩盖）。参照基线经 `git show <冻结 commit>` + SHA-256 锁定。
- **文档整理与 README 焕新**：归档 `docs/ui-refactor.md` → `docs/history/ui-refactor.md` 与 iDroid 未落地调研至 `docs/history/idroid-macos-research.md`；重写玉青主题 `README.md`（徽章、3 张同局模拟器透明圆角样机图 `docs/assets/screenshot-*.png`、四宫格亮点表、彩色 Alerts、玉青 Mermaid 架构图），完整保留开源声明与 AI 立场声明。

### 3. 本轮打磨落地的代表性交互/视觉（现行口径）
- **十二长生「一字简写拼音注音」**：每干一字标准简写（**生/沐/冠/临/旺/衰/病/死/墓/绝/胎/养**）0 偏差正中悬浮干上方；四正宫取本宫地支，四维宫按本宫地盘首干阴阳定阳/阴支；双干/寄干每干一列；不改 `core` `CHANGSHENG` 原表。
- **外盘引干（`.yinGan` / `anGan`）**：窄屏字号由 12.5px 改为与宫内同源的 `var(--pan-fs-sm)`（14px，常态同大）；开启长生时按**所在宫**同口径在引干头顶标一字长生；**坎卦底部引干 `yinGan1` 注音排在字下方**，严禁临时改 `paddingTop` 往下挤（开关长生位移 0.000px）。
- **天门地户**：末字地支配 `wxSpan` 五行色（`--wx-*` 变量零改色值），月将神名与建除（`cx-theme`）颜色不动。
- **顶栏与历史抽屉**：手机宽度（`max-width:1099px`）6 盘型胶囊 `space-between` 均匀分散（宽屏不动）；历史筛选改原地局部刷新（复用胶囊行触发颜色渐变 + WAAPI `height` 平滑伸缩 + 列表纯淡入），空状态文字显式居中；历史删除保留 `window.confirm` 同步确认约定（测试锁定）。
- **状态生命周期与残留清零**：向角度选局 `#xiangjuDIV`、三宫说明卡 `#xhBar` 均在切盘/重排/回放时显式清理（`panWrap` 兄弟节点切盘清理规则写入 `ui-ux.md`）。
- **心盘与输入体验**：心盘「以此宫推算全盘」缺八神/天盘干/地盘干时显示动态缺项提示、选齐消隐；金口诀报数输入框不再每次 input 重建节点（修连打吞字）；原生 `--ime-height` 桥让报数框与底部保存抽屉避开软键盘。
- **中宫太极恒驻**：仅限**时(1)/刻(2)/心(3)互切**启用 `taiji-core`；切往/切出山向/穿壬/命理时以临时类 `body.taiji-hold-off` 在 `vt.ready` 前禁用，防止非中心位置太极悬停（`ui-taiji-transition-scope.test.mjs` 守护）。
- **关于弹窗链接**：GitHub 仓库地址改为可点击链接，原生 `NativeSharePlugin.openExternal`（`ACTION_VIEW` + `CATEGORY_BROWSABLE`）在手机默认浏览器打开。

### 4. 真机正式包替换与发布结果（已实测核验）
- **用户手机（无线 ADB `192.168.1.4:5555`）最终状态**：
  - 手机只剩正式包 **`com.qimen.yinpan`（「道家阴盘」）**，版本已由 `1.5.1`(10501) 通过 **`install -r` 无损覆盖升级为 `1.6.0`(10600)**——未卸载正式包，**原排盘历史 `localStorage` 存档完整保留**；
  - Debug 测试包 **`com.qimen.yinpan.modtest`（星枢测试版）已卸载**。卸载前其私有数据备份在电脑持久目录 **`/home/wrz/qimen-dist/backup-modtest-data-20261231.tar`**（原 `/tmp` 副本防重启清空已做持久化拷贝）；
  - 本机正式签名的 release APK 同时留存于 **`/home/wrz/qimen-dist/yinpan_1.6.0_signed_release.apk`**（2.0 MB）。本机正式 keystore `qimen-release.keystore` 与密码位于 `android/gradle.properties`（`QIMEN_STORE_PASSWORD`/`QIMEN_KEY_PASSWORD`），证书 SHA-256 为 `5376ae5f…e8a9`。
- **GitHub 真 `v1.6.0` 发版结果**：
  - 已删除旧 Release `v1.6.0` 与远端/本地旧 tag（`527f40b`），`main` 推送至 `ea8e4bc`（78 个提交 fast-forward），重推 `v1.6.0` tag 指向 `ea8e4bc`；
  - **CI Release workflow run `52993540316` 全部 6 个 job（lint / android / macos / linux / windows / release）`success`**；于北京时间 **2026-12-31 23:54:45** 正式发布 GitHub Release `v1.6.0`（Latest）：<https://github.com/wrz1911/daojiayinpan/releases/tag/v1.6.0>；
  - 产物共 6 个：`yinpan_1.6.0_android.apk`、`yinpan_1.6.0_linux_amd64.deb`、`yinpan_1.6.0_linux_x86_64.AppImage`、`yinpan_1.6.0_linux_x86_64.rpm`、`yinpan_1.6.0_macos.zip`、`yinpan_1.6.0_windows.exe`；`gh-pages` 网页版已由 CI 自动重新部署。
- **本机收工状态**：Android 模拟器 `qimen35` 已关闭（其它 QEMU/Mac 虚拟机未动），adb `forward` 已清理，后台 CI 监控已停，仓库工作区干净，会话无自动续跑 goal。

### 5. 过两天回来继续更新时的注意点
- 若要继续打**静默测试包**到手机，`.modtest` 已被卸载：需重新打 `modtest` debug 包装（会与正式包并存），装完记得恢复 `applicationId` / `strings.xml`；若用户满意也可继续用正式签名包 `install -r` 更新正式包（保留数据）。
- 若测试数继续增加，README 徽章与正文中的 `103` 与 `AGENTS.md` 中的测试数属快照数字，可按 `npm test` 实跑更新（非硬锁测试）。

> **2026-12-31 23:59 补记（Pages 缓存修复）**：v1.6.0 发布后用户反馈「GitHub 网页端好像没有更新」，排查确认服务端 `gh-pages`（commit `168785f`）与线上 bundle 已含新代码（`taiji-hold-off`/`openExternal`/`stateYg` 均在），根因是 Pages `max-age=600` + 固定文件名 `qimen_bundle.min.js` 导致浏览器用本地旧缓存。已直接给 `gh-pages` 分支 HTML 与根跳转注入 `?v=1.6.0` 与 `Cache-Control: no-cache` 推送生效（线上已验证含 `?v=1.6.0`），并把该缓存破除逻辑固化进 `.github/workflows/release.yml` 的 `Prepare Pages` 步骤（以后发版 CI 自动带版本参数，无需重推 tag 或重跑编译）。
