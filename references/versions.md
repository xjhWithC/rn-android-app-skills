# 版本：钉死什么、怎么查、怎么升

## 一、钉版表（本技能验证过的组合）

| 项 | 值 | 谁决定的 | 能不能改 |
|---|---|---|---|
| React Native | `0.81.6` | scaffold `--rn` 参数 | 能，但要用 CLI 重新生成壳 |
| React | `19.1.4` | RN 模板 | 别单独改，跟 RN 走 |
| JDK | 17 | AGP | 换 21 通常也行，但基线是 17 |
| compileSdk / targetSdk | 36 | 模板 `android/build.gradle` | 能改小，但 AndroidX 依赖要跟着降 |
| build-tools | 36.0.0 | 模板 | 跟随 compileSdk |
| NDK | 27.1.12297006 | 模板 | **必须改成机器上真有的**（27.0.12077973 同样可用） |
| Gradle | 8.14.3 | wrapper properties | 别低于 8.13（AGP 要求） |
| AGP | 由 RN gradle 插件带出 | RN | 不要手动指定版本，会打架 |
| AsyncStorage | 2.2.0 | scaffold | 2.x 才支持新架构 |
| safe-area-context | 5.x | 模板依赖 | 跟随 RN |

## 二、怎么查"这个版本到底存不存在"（不要凭记忆）

### npm 侧

```bash
npm view react-native dist-tags --json
npm view react-native@0.81 version          # 精确到小版本
npm view @react-native-async-storage/async-storage versions --json | tail -20
```

或一条 HTTP（不装包也能查）：

```powershell
(Invoke-RestMethod https://registry.npmjs.org/react-native).'dist-tags'
```

### Maven 侧（AndroidX / AGP / Kotlin）

```bash
# 直接 HEAD 一个具体版本的 pom，200 就说明存在
curl -I https://dl.google.com/dl/android/maven2/androidx/core/core-ktx/1.16.0/core-ktx-1.16.0.pom
```

```powershell
try { (Invoke-WebRequest -Method Head -Uri 'https://dl.google.com/dl/android/maven2/com/android/tools/build/gradle/8.9.3/gradle-8.9.3.pom' -UseBasicParsing -TimeoutSec 15).StatusCode } catch { 'missing' }
```

**判据：HTTP 200 = 存在。** 不要用"我记得 8.7.3 可以"这种判断。

### 元数据列表（要看有哪些版本）

```
https://dl.google.com/dl/android/maven2/<group路径>/maven-metadata.xml
https://repo1.maven.org/maven2/<group路径>/maven-metadata.xml
```

## 三、升级 RN 的流程（三步，缺一不可）

1. **先只升壳**：`npx @react-native-community/cli@latest init tmp --version <新版本> --skip-install`，diff 新旧的 `android/`、`babel.config.js`、`jest.config.js`
2. **把 diff 搬过来**，不动业务代码；跑 `tsc` + `jest`
3. **再动业务依赖**：AsyncStorage / safe-area 等原生模块要跟着升，`doctor` + 设备自证

判据：升级后三个门禁全绿 **且** release APK 断 Metro 能启动。

## 四、版本问题的典型症状对照

| 症状 | 大概率原因 |
|---|---|
| 配置阶段报 `NDK not configured` / `No version of NDK matched` | `ndkVersion` 与本机已装 NDK 不一致 |
| `Unsupported class file major version` / `JVM target` 报错 | JDK 版本不对（要 17） |
| `Could not find com.android.tools.build:gradle` | 网络/Maven 镜像，不是版本写错 |
| `Fabric` 相关符号缺失 | 新架构依赖的库版本太老（例如 AsyncStorage 1.x） |
| `Duplicate class com.facebook.react...` | 同一原生模块装了两份（npm 依赖树重复） |
| 装真机报 `INSTALL_FAILED_NO_MATCHING_ABIS` | 只编了 x86_64 |

## 五、为什么不用 `^` 放宽版本

RN 的原生层（Android 代码、Gradle 插件、Hermes）与 JS 层是**成对发布**的。`^` 会把补丁版自动拉上来，而补丁版可能改了原生 ABI 或 Codegen 产物 —— 现象是"本机能跑，CI 上编不过"。本技能一律钉死精确版本。
