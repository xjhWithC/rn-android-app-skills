# Android 平台卷：出包、装不上、白屏

## 一、命令速查

```bash
# 环境
adb devices
adb -e shell getprop ro.build.version.sdk      # API level
adb -e shell wm size && adb -e shell wm density # 分辨率与密度（算 dp 用）

# 安装/启动/日志
adb install -r app-debug.apk
adb -e shell am start -n <pkg>/.MainActivity
adb -e logcat -d -s ReactNativeJS:V ReactNative:V AndroidRuntime:E
adb -e shell am force-stop <pkg>

# Metro 端口转发（debug 包必需）
adb reverse tcp:8081 tcp:8081

# 卸载干净（改了签名/包名后必做）
adb uninstall <pkg>
```

**Windows 上 `adb` 输出中文会乱码**：读 UI 树时用 UTF-8 解码，不要直接 `Get-Content`（会按 GBK 解）。

## 二、SDK / NDK / ABI

| 概念 | 本技能的取值 | 坑 |
|---|---|---|
| compileSdk | 36 | 必须装 `platforms;android-36`，否则配置阶段就失败 |
| build-tools | 36.0.0 | 必须与 compileSdk 同代 |
| minSdk | 24 | 降它要检查所有原生依赖的 minSdk |
| NDK | 27.x | 模板写 27.1.12297006；本机只有 27.0 就改 `ndkVersion` |
| ABI | 真机 `arm64-v8a`，模拟器 `x86_64` | **只编一个 ABI 的包不能跨** |

### 为什么要按 ABI 分机制

```
lib/arm64-v8a/libreactnative.so   ← 真机
lib/x86_64/libreactnative.so      ← 模拟器（Intel/AMD 宿主）
lib/armeabi-v7a/...               ← 老 32 位机（可选）
```

只编 `x86_64` 的包在真机上会报 `INSTALL_FAILED_NO_MATCHING_ABIS`（或装上后崩溃，因为 .so 缺失）。

```bash
# 模拟器开发
./gradlew assembleDebug -PreactNativeArchitectures=x86_64
# 真机 + 模拟器都要
./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a,x86_64
# 交付
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

> PowerShell 小坑：`-PreactNativeArchitectures=arm64-v8a,x86_64` 里的逗号会被解析成数组分隔符，**必须加引号**：
> `.\gradlew.bat assembleRelease '-PreactNativeArchitectures=arm64-v8a,x86_64'`

## 三、debug 与 release 的真实差别

| | debug | release |
|---|---|---|
| JS 来源 | Metro 服务器（HTTP） | APK 内 `assets/index.android.bundle` |
| 离开电脑 | 白屏 | 正常 |
| 体积 | 大（含调试符号、多 ABI） | 小 |
| 签名 | debug.keystore | 模板默认**也是** debug.keystore（能装不能上架） |
| 适用 | 开发迭代 | **交付** |

`assembleRelease` 后要验三件事：

```bash
unzip -l app-release.apk | grep -E 'index.android.bundle|lib/arm64-v8a/libreactnative.so'
# 然后把 Metro 杀掉再启动，界面还在 = 真自包含
```

## 四、edge-to-edge 与 insets

`android/gradle.properties`：

```properties
edgeToEdgeEnabled=true
```

打开后内容会画到状态栏/导航栏下面，必须自己吃 insets：

```tsx
<SafeAreaProvider>
  {/* API 35+ 下 backgroundColor 无效，别写；底色靠根 View + insets */}
  <StatusBar barStyle="dark-content" />
  <Screen />   {/* 内部：paddingTop: insets.top */}
</SafeAreaProvider>
```

组件里：

```tsx
const insets = useSafeAreaInsets();
// 顶部：paddingTop: insets.top
// 底部固定条：paddingBottom: spacing.md + insets.bottom
```

判据：截图里顶部标题不被状态栏压住、底部输入框不被导航栏压住。

## 五、白屏排查顺序（不要乱试）

1. `adb logcat -d -s ReactNativeJS:V` —— 有 JS 异常吗？（最常见：`Application X has not been registered`）
2. `adb reverse --list` —— 端口转发还在吗？（重启模拟器后要重做）
3. `curl http://127.0.0.1:8081/status` —— Metro 活着吗？
4. 应用的 `app.json name` 与 `MainActivity.getMainComponentName()` 一致吗？
5. release 包白屏 ⇒ 十有八九没打 bundle（看 APK 里有没有 `assets/index.android.bundle`）

## 六、签名

demo/内部分发：直接用模板的 debug 证书，能装。
正式：自己生成，**证书丢了就无法给已发布的包升级**。

```bash
keytool -genkeypair -v -keystore my-release.jks -alias mykey \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass **** -keypass **** -dname "CN=..., C=CN"
```

然后在 `android/app/build.gradle` 的 `signingConfigs` 里引用（**不要把口令提交到仓库**，用 `~/.gradle/gradle.properties` 或环境变量）。

## 七、必知的两个"看起来像 bug"的行为

1. **换签名后必须卸载重装**：`INSTALL_FAILED_UPDATE_INCOMPATIBLE` 不是代码问题。
2. **模拟器重启后 `adb reverse` 失效**：Metro 连不上 → 白屏，重跑 `adb reverse tcp:8081 tcp:8081`。
