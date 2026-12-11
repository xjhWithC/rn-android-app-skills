# React Native 安卓 · rn-android-app

> 把 **React Native 安卓应用**从空目录做到「别人也能装上的 APK」，并把这件事变成可复跑的命令，而不是口口相传的经验。

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Skill" src="https://img.shields.io/badge/format-AI%20Skill-6f42c1">
  <img alt="Version" src="https://img.shields.io/badge/version-1.0-informational">
  <img alt="RN" src="https://img.shields.io/badge/React%20Native-0.81.6-61DAFB">
  <img alt="Android" src="https://img.shields.io/badge/Android-targetSdk%2036-3DDC84">
</p>

## 这是什么

一个可直接被 AI 编程助手加载的 **Skill**：与业务无关的规则集 + 可执行工具链。

给一个包名，生成一个**能编译、能装、能跑、带门禁**的 RN 安卓工程；给一个报错（白屏、`INSTALL_FAILED_NO_MATCHING_ABIS`、NDK 版本不符、release 仍连 Metro），按分册定位。

核心区分：**`assembleDebug` 能跑 ≠ 交付**。debug 包依赖 Metro 供 JS、只编了你指定的 ABI；交付一律走 release。

## 技术栈（钉版基线，2026-11 实测可用）

| 项 | 版本 | 说明 |
|---|---|---|
| React Native | **0.81.6** | 新架构（Fabric）默认开，Hermes 默认开 |
| React | 19.1.4 | 由模板带出，不要自己升 |
| JDK | **17** | AGP 8.x 基线 |
| compileSdk / targetSdk | **36** | 模板写死，`platforms;android-36` 必须装 |
| minSdk | 24 | 模板默认 |
| build-tools | 36.0.0 | 模板写死 |
| NDK | **27.x** | 本机没有就把 `ndkVersion` 对齐到已装版本（scaffold 自动做） |
| Gradle | 8.14.3 | wrapper 自动下载 |
| AsyncStorage | 2.2.0 | 新架构可用，不要用 1.x |
| safe-area-context | 5.x | 模板自带 |
| 语言 | TypeScript strict | `tsc --noEmit` 是门禁第一层 |
| 测试 | Jest | 与类型、设备共同构成三层门禁 |
| 工具脚本 | Node 标准库 | 技能包自身零依赖 |

## 架构

### 工程分层

```
app/
├─ App.tsx                  装配：主题 / 水合 / 导航入口
├─ src/domain/              纯规则（无 RN 依赖，可 jest 直测）
├─ src/storage/             持久化（AsyncStorage 封装，失败必须可见）
├─ src/theme/               tokens.generated.ts（由 design/tokens.json 生成，禁止手改）
└─ src/ui/                  展示组件（只消费 token，不写字面量）
design/tokens.json          设计 token 单一真源
```

依赖方向单向：`ui → theme / domain / storage`，`domain` 不依赖 `ui`，`storage` 不依赖 `ui`。

### 八步流水线

| 步 | 动作 | 完成判据 |
|---|---|---|
| S1 | `doctor.mjs` 体检 | FAIL=0 |
| S2 | `scaffold.mjs` 生成 | `package.json` + `App.tsx` + `src/` 就位 |
| S3 | 覆写业务层（domain / storage / ui） | `tsc --noEmit` 0 error |
| S4 | token 生成 | `tokens.mjs --check` 一致 |
| S5 | 单测 | `jest` 全绿 |
| S6 | 门禁 | `check_all.mjs` 全绿 |
| S7 | 构建 | `assembleRelease` 出包 |
| S8 | 交付 | 真机安装 + 冷启动无白屏 |

### 三层门禁

**类型**（`tsc --noEmit`）→ **测试**（`jest`）→ **设备**（真机/模拟器上的 adb 断言与截图）。前两层无设备也能跑，第三层只在有设备时补。

## 特点

- **钉版可复现**：不是"用最新版"，而是把一组已验证能一起工作的版本钉死，并写清每个版本为什么是它。
- **覆写式脚手架**：官方 CLI 拉壳 + 覆写 + 6 个补丁，既拿到官方模板的更新，又保证目录与 token 结构符合规范。
- **token 单一真源**：`design/tokens.json` → `src/theme/tokens.generated.ts`，`--check` 防止有人手改生成物。
- **10 个实测坑**：白屏（release 仍依赖 Metro）、ABI 不匹配、包目录层级错乱（`java/com/com.a.b/`）、`ndkVersion` 写死导致配置阶段就失败、`toISOString()` 当"今天"、edge-to-edge 黑条等。
- **12 条硬规则**：颜色/间距/字号/圆角禁字面量、列表必须虚拟化、异步落盘不阻塞 UI、`await` 之后碰 state 要守卫、时间走本地时区、ID 一律 string、交付必须 release……
- **八维对齐**：结构 / 样式 / 状态 / 行为 / 生命周期 / 导航 / 数据契约 / 体验，逐维对照设计稿核。
- **可移植**：不写死盘符 / 用户名 / SDK 路径，Windows、macOS、Linux 都能跑。

## 快速开始

需要 Node ≥ 18、JDK 17、Android SDK（platforms;android-36、build-tools 36.0.0）、NDK 27.x。

```bash
# 1. 体检（FAIL=0 再往下）
node scripts/doctor.mjs

# 2. 生成工程
node scripts/scaffold.mjs --dir ../my-app --name MyApp --pkg com.example.myapp

# 3. 三层门禁（类型 → 测试 → token → 设备）
node scripts/gates/check_all.mjs --project ../my-app

# 4. 出真机包（arm64-v8a）
cd ../my-app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a

# 5. 装到真机
adb install -r app/build/outputs/apk/release/app-release.apk
```

生成物是**已验证可跑的基线**：单屏习惯打卡示例（打卡、连续天数、7 日格、本地持久化、删除确认）。业务替换点只有两个：`src/domain/`（规则）与 `src/ui/`（界面）。

> 脚本用 debug 证书签 release，**能装不能上架**——这是特性不是 bug；商店流程与 keystore 要你自己做。

## 仓库结构

| 路径 | 作用 |
|---|---|
| `SKILL.md` | 总纲：铁律、钉版、版本敏感清单、硬规则 12 条、流水线、门禁顺序 |
| `references/` | 7 个分册：工作流 / 钉版 / 工程解剖 / UI 与 token / 平台与出包 / 测试门禁 / 踩坑 |
| `templates/` | 工程模板（App.tsx、domain、storage、theme、ui、token 真源、测试） |
| `scripts/scaffold.mjs` | 一键生成（CLI 拉壳 + 覆写 + 补丁 + 可选构建） |
| `scripts/tokens.mjs` | token → TS 产物，`--check` 防漂移 |
| `scripts/gates/check_all.mjs` | 收尾门禁（类型 → 测试 → token → 设备） |
| `scripts/gates/device.mjs` | 设备自证（adb 断言，支持 `--expect-exact`） |
| `verify.mjs` | 技能包自检 |
| `CHANGELOG.md` / `CHECKLIST.md` / `CONDENSED.md` / `PROMPT.md` / `RUNBOOK.md` | 演进记录 / 清单 / 速查 / 指令卡 / 动作顺序 |

## 作为 AI Skill 安装

```bash
git clone https://github.com/xjhWithC/rn-android-app-skills.git \
  ~/.agents/skills/rn-android-app

# 或放进具体工程：<项目>/.claude/skills/ 、<项目>/.agents/skills/
node ~/.agents/skills/rn-android-app/verify.mjs   # 装完先自检
```

技能没出现，先跑 `node verify.mjs`。没有技能机制时贴 `PROMPT.md` 或 `CONDENSED.md`。

## 适用与边界

**适用**：新建 RN 安卓工程、把已有 RN 工程工程化（补 token / 补门禁 / 补交付流程）、排查构建与安装问题、做 release 交付。

**不适用**：iOS / 鸿蒙（只覆盖 Android）；原生 Android（Kotlin/Compose 走 `kotlin-kmp-android`，两套钉版与门禁不通用）；需要正式签名与上架（脚本只生成 demo 证书）。

## 相关技能（同系列）

| Skill | 技术栈 | 解决什么 |
|---|---|---|
| [java-backend-architecture-skills](https://github.com/xjhWithC/java-backend-architecture-skills) | Spring Boot 3 · MyBatis · MySQL · Redis | 服务端分层、事务边界、鉴权与多模块骨架 |
| [kotlin-kmp-android-skills](https://github.com/xjhWithC/kotlin-kmp-android-skills) | Kotlin · Compose · KMP | 原生安卓 0→1、共享层与设备门禁 |
| [pc-react-architecture-skills](https://github.com/xjhWithC/pc-react-architecture-skills) | React 18 · TS · Vite · AntD 5 | PC 后台/门户的 React 架构与状态分工 |
| [pc-vue-architecture-skills](https://github.com/xjhWithC/pc-vue-architecture-skills) | Vue 3 · Pinia · Vite · Element Plus | PC 后台/门户的 Vue3 架构与门禁 |
| [vue-flutter-translate-skills](https://github.com/xjhWithC/vue-flutter-translate-skills) | Vue3 → Flutter · 四端 | 逐页翻译成 Flutter（H5/Android/iOS/鸿蒙） |

## 许可证

[MIT](LICENSE) —— 可商用、可修改、可再分发，保留版权声明即可。
