# 工作流：从空目录到能装真机的 APK

> 每个任务开头读这一篇。命令里的相对路径以**技能根目录**为基准；`--project/--dir` 指向你的工程。

## 0. 先体检，不要先动手

```bash
node scripts/doctor.mjs
```

判据：**FAIL=0**。WARN 可以带着走，但要知道自己在带着什么（例如"没有 AVD"意味着能出包但跑不起来）。
体检覆盖：Node ≥20、npm、JDK 17、Android SDK、platforms≥35、build-tools≥35、NDK 27.x、adb、AVD/真机、三处网络。

**为什么先体检**：RN 构建失败里超过一半是环境（JDK 版本、缺 platform、NDK 版本不匹配、网络）。先花 20 秒排除，比构建 5 分钟后看日志便宜。

## 1. 生成工程（不要手搓 android/）

```bash
node scripts/scaffold.mjs --dir ../my-app --name MyApp --pkg com.example.myapp
```

它按顺序做 6 件事，每步都有判据：

| 步 | 动作 | 判据 | 失败典型 |
|---|---|---|---|
| 1 | 官方 CLI 拉 RN 0.81.6 原生壳 | 出现 `package.json` | 网络/npm 代理 |
| 2 | 覆写 `App.tsx`、`src/`、`__tests__/` | 文件存在且非空 | 目标目录非空没加 `--force` |
| 3 | 打 6 个补丁 | 打印补丁清单 | NDK 没装（doctor 已拦） |
| 4 | 装 AsyncStorage 2.2.0 | `node_modules/@react-native-async-storage` 存在 | npm 权限/代理 |
| 5 | 生成 token TS 产物 | `src/theme/tokens.generated.ts` 存在 | `design/tokens.json` 缺失或写错 |
| 6 | `--build` 时编 debug APK | 产出 `app-debug.apk` | Gradle 首次下载超时 |

**不要自己手写 `android/`**：那份目录有 20+ 个版本敏感点，CLI 负责生成、脚本负责补丁，是唯一可维护的方式。

## 2. 覆写业务层（这是唯一该大改的地方）

```
src/
├─ theme/tokens.generated.ts   ← 生成物，禁手改
├─ domain/                     ← 纯函数：业务规则，禁 import React / 禁 IO
├─ storage/                    ← 唯一 IO 层：AsyncStorage key + 版本化 payload
└─ ui/                         ← 纯展示：只接收 props，不读存储
App.tsx                        ← 组装：水合 → 渲染 → 变更落盘
```

判据：
- `npx tsc --noEmit` 0 error
- `domain/` 里**没有任何** `import ... from 'react-native'`
- 每个组件文件不出现颜色/间距/字面量 —— **已由 `check_all` 前置步固化**，不用手工 grep（它扫 `src/ui` 的 fontSize/lineHeight/borderRadius/borderWidth/elevation/shadow*/margin/padding/width/height/gap，`0`/`1` 放行）

## 3. 先写 domain 单测，再写 UI

```bash
npx jest --silent
```

领域规则用**固定日期**做 fixture（例如 `2026-11-21`），永远不要用 `new Date()` 当断言输入——否则测试会在跨零点/跨时区时随机红。

边界情况至少覆盖：跨月、跨年、闰年、空集合、"昨天有今天没有"（最容易写错的一条）。

## 4. 跑起来（开发态）

```bash
npx react-native start                 # 终端 A
cd android && ./gradlew assembleDebug -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
adb shell am start -n com.example.myapp/.MainActivity
```

模拟器 ABI 多半是 `x86_64`；真机是 `arm64-v8a`。**别混**。

## 5. 设备自证（不要靠肉眼）

```bash
node scripts/gates/device.mjs \
  --pkg com.example.myapp \
  --component com.example.myapp/.MainActivity \
  --expect "今日完成|最佳连续|添加" \
  --shot ./shots/home.png
```

判据三条：窗口焦点在该包、无障碍树含全部期望文案、截图落盘。
`--expect` 用 `|` 分隔；文案里含 `|` 时用两次调用分开验。

## 6. 出交付包

```bash
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

判据（缺一不可）：
- APK 里有 `assets/index.android.bundle`（JS 已内置，不依赖 Metro）
- APK 里有 `lib/arm64-v8a/libreactnative.so`（真机能装）
- 断网/关 Metro 后启动仍有界面

验证方法（最硬）：

```bash
# 关掉 Metro 进程，再装 release 包启动
node scripts/gates/device.mjs --pkg com.example.myapp --component ... --expect "今日完成"
```

## 7. 已有工程的改造顺序

不要推倒重来，按这个顺序逐块替换，每块都能独立回退：

1. `doctor` 对齐 NDK / ABI / SDK 版本
2. 引入 `design/tokens.json` + `tokens.mjs`，把现有硬编码颜色替换成 token
3. 把业务规则从组件里抽到 `domain/`，补单测
4. 把 IO 收敛到 `storage/`
5. 补 `gates/check_all.mjs` 进 CI
6. 最后才动 UI 结构

## 8. 收尾清单

- [ ] `doctor` FAIL=0
- [ ] `tsc --noEmit` 0 error
- [ ] `jest` 全绿且含边界用例
- [ ] `tokens --check` 无漂移
- [ ] release APK 含 bundle + arm64，断 Metro 能启动
- [ ] README 写清签名类型、ABI 范围、安装方式

## 阈值登记（哪个数字有出处、改它要凭什么）

> 用途：评审时有人问"为什么是 400 行"，答案不该是"作者觉得"。
> - **外部标准**：跟着标准走，不自行下调。
> - **经验值**：可以改，但必须在 ADR 里写清"为什么现在要改、改完哪个场景会变差"。
> - **禁止**：为了过门禁把经验值调松——那是把判据变成装饰（见硬规则里"禁为过检查改检查"）。

| 阈值 | 值 | 出处 | 类型 |
|---|---|---|---|
| 16 KB 页对齐 | 必须通过 | Google Play 2025-11-01 起对 targetSdk 35+ 强制，上传即检 | 外部标准 |
| targetSdk / compileSdk | 36 | 同上（Play 的 targetSdk 要求） | 外部标准 |
| NDK 版本 | 27.x 起步，28+ 才默认 16 KB 对齐 | Android 官方 16 KB 页向导 | 外部标准 |
| SKILL.md 常驻预算 | 5200 tokens | 本包自定义（官方建议 1500–5000） | 经验值 |

经验值只有最后一行；改它要先写 ADR，并说明"哪部分内容会被挤出常驻窗口"。