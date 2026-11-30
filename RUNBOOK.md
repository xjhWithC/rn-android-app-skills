# RUNBOOK：真要把环境与工程跑起来时

> 顺序固定：体检 → 装环境（仅缺的）→ 生成 → 跑 → 出包 → 收尾。
> 每一步都有"判据"和"失败怎么办"，不要跳步。

## 0. 体检

```bash
node scripts/doctor.mjs
```

| 结果 | 动作 |
|---|---|
| FAIL=0 | 直接进 §2 |
| 只有 WARN（无 AVD / NDK 非 27.1） | 可以继续；NDK 会被 scaffold 自动对齐 |
| FAIL 有 JDK | 装 JDK 17，设 `JAVA_HOME`，重开终端 |
| FAIL 有 platforms/build-tools | `sdkmanager "platforms;android-36" "build-tools;36.0.0"` |
| FAIL 有 NDK | `sdkmanager "ndk;27.1.12297006"`（约 1GB；或改 `ndkVersion` 用已有的 27.0） |
| FAIL 有网络 | 配代理/镜像；公司网要放行 `registry.npmjs.org`、`dl.google.com`、`services.gradle.org` |

## 1. 装环境（只装缺的，不要整包重装）

```bash
# 通用
sdkmanager --licenses           # 首次必须接受
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
sdkmanager "ndk;27.0.12077973"  # 与模板 27.1 等价可用

# 模拟器（可选）
sdkmanager "system-images;android-34;default;x86_64" "emulator"
avdmanager create avd -n dev34 -k "system-images;android-34;default;x86_64" -d pixel_5
```

**必须人做的**：Android Studio / SDK 许可、签名材料、公司代理账号。脚本只能给命令并停下。

## 2. 生成工程

```bash
node scripts/scaffold.mjs --dir ../my-app --name MyApp --pkg com.example.myapp
```

失败处置：

| 失败点 | 原因 | 处置 |
|---|---|---|
| CLI 拉模板超时 | npm 网络/代理 | `npm config get registry` 看是否镜像；重试 |
| `--no-install` 后没有 node_modules | 正常 | `cd ../my-app && npm install` |
| AsyncStorage 装不上 | 权限/磁盘 | 看 npm 日志；空间 < 2GB 会失败 |
| token 生成失败 | `design/tokens.json` 写错 | 按报错行修；`--check` 会指出漂移 |

## 3. 跑起来

```bash
cd ../my-app
npx react-native start            # 终端 A，保持不关
cd android && ./gradlew assembleDebug -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081     # 每次模拟器重启都要重做
adb shell am start -n com.example.myapp/.MainActivity
```

白屏按 `references/platform-android.md` §5 的顺序排，不要乱试。

## 4. 出交付包

```bash
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

判据三条（缺一不可）：

```bash
unzip -l app/build/outputs/apk/release/app-release.apk | grep -c 'assets/index.android.bundle'   # >=1
unzip -l app/build/outputs/apk/release/app-release.apk | grep -c 'lib/arm64-v8a/libreactnative.so' # >=1
# 然后杀掉 Metro，装 release 包启动
```

## 5. 收尾

```bash
node scripts/gates/check_all.mjs --project ../my-app --device \
  --pkg com.example.myapp --component com.example.myapp/.MainActivity \
  --expect "首页文案1|首页文案2" --shot ../shots/home.png
```

全绿后把签名类型、ABI 范围、安装方式写进工程 README。

## 6. 本机不可能做到的事（诚实边界）

| 目标 | 为什么不行 | 替代 |
|---|---|---|
| 编 iOS 产物 | 需要 macOS + Xcode | 在 Mac 上另跑一份 |
| 上架 Google Play | 需要正式签名 + 商店账号 | 你自己准备 keystore 与账号 |
| 离线首次构建 | Gradle 发行版与依赖要下载 | 预热一次缓存，之后可 `--offline` |

## 7. 失败处置通用三条

1. **先看最上面的失败**：Gradle 的根因几乎总在第一条 `* What went wrong` 里。
2. **不要删除 `android/` 重来**：那会丢掉补丁，且 90% 的情况问题不在这些文件。
3. **不要跳过 doctor**：环境类问题占失败的一半以上，跳过它等于盲修。
