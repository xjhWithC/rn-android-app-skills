# 10 个实测坑（症状 → 根因 → 改法 → 判据）

> 全部是本机真实踩到并验证过的，不是"听说"。每条都给了可复跑的判据。

## 1. `emulator -list-avds` 一个都不返回

**症状**：明明建过 AVD，`emulator -list-avds` 空；`adb devices` 也空。
**根因**：`ANDROID_AVD_HOME` 被指到一个空目录（例：`%LOCALAPPDATA%\android-avd`），而 AVD 实际在用户目录。
**改法**：进程级覆盖，不要动系统变量：

```powershell
$env:ANDROID_AVD_HOME = "$env:USERPROFILE\.android\avd"
& "$env:ANDROID_HOME\emulator\emulator.exe" -list-avds
```
**判据**：`doctor` 的 `AVD` 行出现名字，且注明来源。

## 2. 构建报 `NDK not configured` / 版本不匹配

**症状**：`[CXX1101] NDK at ... did not have a source.properties`，或 `No version of NDK matched the requested version 27.1.12297006`。
**根因**：RN 0.81 模板把 `ndkVersion` 写死 27.1.12297006，机器上只有 27.0.x。
**改法**：`android/build.gradle` 的 `ext.ndkVersion` 改成机器上真有的版本（`ls $ANDROID_HOME/ndk`）。
**注意 16 KB 对齐**：27.x 能把工程编出来，但**不满足 Play 的上架要求**——
官方口径是 [NDK r28 及更高版本默认编 16 KB 对齐](https://developer.android.google.cn/guide/practices/page-sizes)，r27 及更低必须显式加
`-Wl,-z,max-page-size=16384`（用 CMake 时加 `-Wl,-z,common-page-size=16384`）。
Play 自 **2025-11-01** 起对 targetSdk 35+ 的应用强制，且**在上传时检查**，不过就是直接拒包。
**判据**：`./gradlew assembleDebug` 通过，**且** `zipalign -c -p -v 4 app-release.apk` 对齐检查通过
（新工具链可用 `zipalign -c -P 16 -v 4`）。

## 3. 生成工程后 `java/com/com.example.app/` 这种怪目录

**症状**：包名 `com.example.app`，源码却落在 `android/app/src/main/java/com/com.example.app/`。
**根因**：CLI 的 `--package-name` 拼接行为（把整段包名当单层目录）。**能编过**（Kotlin 不要求目录=包名），所以更难发现。
**改法**：摊平成 `com/example/app/`。`scaffold.mjs` 已自动处理。
**判据**：`android/app/src/main/java/<pkg 各段>/MainActivity.kt` 存在，且**没有**含点号的目录。

## 4. 真机报 `INSTALL_FAILED_NO_MATCHING_ABIS`

**症状**：模拟器能装，同事真机装不上（或装上闪退）。
**根因**：只编了 `x86_64`（模拟器 ABI）。
**改法**：`-PreactNativeArchitectures=arm64-v8a` 或 `arm64-v8a,x86_64`。
**判据**：`unzip -l app.apk | grep lib/arm64-v8a` 有输出。

## 5. debug 包在别人电脑上白屏

**症状**：本机跑得好好的，发给同事/换台机器装完是白屏。
**根因**：debug 包的 JS 来自 Metro（HTTP），离开你的电脑就没有 JS 了。
**改法**：交付一律 `assembleRelease`（JS 打进 `assets/index.android.bundle`）。
**判据**：**杀掉 Metro 进程**后启动仍然有界面。

## 6. 换签名后装不上

**症状**：`INSTALL_FAILED_UPDATE_INCOMPATIBLE`。
**根因**：设备上已装的包是另一张证书签的。
**改法**：`adb uninstall <pkg>` 再装。
**判据**：`adb install` 输出 Success。

## 7. `app.json` 的 name 与 MainActivity 不一致 → 白屏

**症状**：启动后纯白，logcat 里 `Application "X" has not been registered`。
**根因**：`registerComponent(name)` 与 `getMainComponentName()` 不是同一个字符串（改名时改了 `app.json` 没改 Kotlin，或反过来）。
**改法**：两处统一。
**判据**：`adb logcat -s ReactNativeJS` 无该异常。

## 8. `ItemSeparatorComponent` 不作用于 header 之后

**症状**：汇总卡与第一条数据贴在一起，间距比设计小 12dp。
**根因**：separator 只在 item 之间生效。
**改法**：给 `ListHeaderComponent` 外面包一层 `marginBottom: spacing.md`。
**判据**：截图量测 == token 值。

## 9. `new Date('2026-11-21')` 差一天

**症状**：连续天数偶发少 1；或"今天"在 00:00-08:00 之间算成昨天。
**根因**：`YYYY-MM-DD` 被按 UTC 解析，`toISOString()` 输出也是 UTC。
**改法**：手动拆分年月日，构造本地正午 `new Date(y, m-1, d, 12)`；格式化用本地 `getFullYear/getMonth/getDate`。
**判据**：在 `TZ=Asia/Shanghai` 与 `TZ=UTC` 下跑同一组单测，结果一致。

## 10. PowerShell 把中文源码写坏

**症状**：源文件里出现 `鈥?`、`?` 或 BOM，构建/校验报奇怪的解析错。
**根因**：`Get-Content`/`Set-Content` 在 Windows PowerShell 下按 GBK 读、按 UTF-8 带 BOM 写，二次编码。
**改法**：
- 含中文的源码**不要用 shell 做字符串替换**，用编辑器或 Node 脚本
- 确实要写，用 `[System.IO.File]::WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))`
- 已经带 BOM 的 `.gradle`/`.xml` 显式剥掉前 3 字节

**判据**：`node verify.mjs` 不报编码相关问题；文件首字节不是 `EF BB BF`。

---

## 附：两个"不是坑但会被当成坑"

| 现象 | 真相 |
|---|---|
| release 包签名是 `CN=Android Debug` | 模板默认行为，**能装不能上架**；不是失败 |
| `npm install` 后 `package-lock.json` 很久才出现 | npm 在解析完依赖树后才写锁文件，不是卡死 |
