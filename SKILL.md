---
name: rn-android-app
description: React Native 0.81 安卓应用从 0 到 1 并交付的规则与工具链，含钉版基线、官方 CLI 加覆写式脚手架、设计 token 单一真源生成、类型测试设备三层门禁，以及 10 个实测坑（装不上、白屏、ABI 不匹配、release 仍依赖 Metro、包目录层级错乱等）。用于新建 RN 安卓工程、把已有工程工程化、或排查构建与安装问题。
whenToUse: 用户要用 React Native 做安卓应用；要把 RN 工程从"能跑"做到"能装真机/能交付"；RN 安卓构建、安装、白屏、ABI、Metro、签名、NDK 报错时。
version: 1.0
---

# React Native 安卓应用：0→1 与交付

**是什么**：与业务无关的规则集 + 可执行工具。给一个包名，生成一个**能编译、能装、能跑、带门禁**的 RN 安卓工程；给一个报错，按分册定位。
**怎么用**：本文件每次加载；细节在 `references/`；命令在 `scripts/`。**不要一次读完所有分册**。

## 什么时候不要用

- **iOS / 鸿蒙**：只覆盖 Android，跨 OS 编不出这些产物。
- **原生 Android（Kotlin / Compose）**：用 `kotlin-kmp-android`，两套钉版基线与门禁不通用。
- **需要正式签名与上架**：脚本只生成 demo 证书，商店流程与 keystore 要你做。

## 三条铁律（违反必返工）

1. **版本先查再写**：任何依赖版本先查 npm registry / Maven 元数据确认存在，禁止凭记忆写。版本猜错的代价是 20 分钟构建失败。
2. **debug ≠ 交付**：debug 包依赖 Metro 提供 JS、且只编了你指定的 ABI。**"我这儿能跑"和"别人能装"是两件事**，交付一律 release。
3. **判据外置**：结论不能是"我看着对"。每条判断都要落到一条可复跑命令（tsc / jest / token 对账 / 设备断言）。

## 分册索引（按需读取）

| 分册 | 何时读 | 一句话 |
|------|--------|--------|
| `references/workflow.md` | 每个任务开头 | 8 步流水线（体检→生成→覆写→补丁→依赖→门禁→构建→交付）+ 已有工程改造顺序 |
| `references/versions.md` | 动版本 / 升级 / 报错查版本 | 钉版基线表、怎么用命令查真实版本、升级三步 |
| `references/project-anatomy.md` | 刚生成完 / 新人接手 | 每个文件谁生成、谁覆写、改哪里不会被打回 |
| `references/ui-and-tokens.md` | 动颜色/间距/字号 | token 三层 → RN 样式映射、八维对齐检查点、FlatList 间距坑 |
| `references/platform-android.md` | 出包 / 装不上 / 白屏 | SDK·NDK·ABI·签名·edge-to-edge·Metro·adb 命令表 |
| `references/testing-gates.md` | 收尾 / 加测试 | 三层门禁（类型/测试/设备）怎么写、阳性对照怎么留 |
| `references/pitfalls.md` | 出 bug / 返工 | 10 个实测坑：症状→根因→改法→判据 |

## 钉版基线（2026-11 实测可用）

| 项 | 版本 | 说明 |
|---|---|---|
| React Native | **0.81.6** | 新架构（Fabric）默认开；Hermes 默认开 |
| React | 19.1.4 | 由模板带出，别自己升 |
| JDK | **17** | AGP 8.x 基线；18–21 可用但非基线 |
| compileSdk / targetSdk | 36 | 模板写死；`platforms;android-36` 必须装 |
| minSdk | 24 | 模板默认 |
| build-tools | 36.0.0 | 模板写死 |
| NDK | **27.x**（27.1.12297006 或 27.0.12077973） | 模板要 27.1；本机没有就把 `ndkVersion` 对齐到已装的 27.0 |
| Gradle | 8.14.3 | 由 wrapper 自动下载 |
| AsyncStorage | 2.2.0 | 新架构可用；不要用 1.x |
| safe-area-context | 5.x | 模板自带 |

## 版本敏感清单（照抄会出事）

| 写法 / 配置 | 事实 |
|---|---|
| `ndkVersion` 写模板默认值 | 机器上没这个 NDK 时，构建在配置阶段就失败 ⇒ 必须对齐本机已装版本（scaffold 自动做） |
| `--package-name com.a.b` | CLI 会生成 `java/com/com.a.b/` 这种怪目录（**能编过**，但误导人）⇒ scaffold 自动摊平 |
| `rootProject.name` = 包名 | 产物名与 IDE 显示都会很怪 ⇒ 改成应用名 |
| `edgeToEdgeEnabled=false`（默认） | 状态栏/导航栏是系统黑条，和设计稿永远差一截；打开后必须自己处理 insets |
| `assembleDebug` 的产物当交付 | 依赖 Metro；换台机器就是白屏 |
| `-PreactNativeArchitectures=x86_64` 出的包 | 只能装模拟器；真机 `INSTALL_FAILED_NO_MATCHING_ABIS` |
| release 默认签名 | 模板用 debug 证书签 release，**能装不能上架**——是特性不是 bug |
| `toISOString()` 当"今天" | 那是 UTC，东八区会差一天 ⇒ 用本地年月日拼 |
| jest 里 `console.log` | 会写 stderr；门禁脚本解析输出时两路都要收 |

## 硬规则 12 条

| # | 规则 |
|---|------|
| 1 | 颜色/间距/字号/圆角**禁止字面量**，一律来自 `tokens.generated.ts`（已由 `check_all` 的**前置步**扫 `src/ui`，`0`/`1` 放行；命中即红并指出 `文件:行`） |
| 2 | 列表用 `FlatList`（或等价虚拟化）；小集合豁免要写理由 |
| 3 | 异步落盘不阻塞 UI；失败必须可见（红字），禁空 catch |
| 4 | `await` 之后碰 state/context 前要守卫（`alive` 标志） |
| 5 | 首屏水合三律：恰好一次、无静默异常、失败有回落 |
| 6 | 所有时间/日期走本地时区，`YYYY-MM-DD` 字符串存储 |
| 7 | ID 一律 `string`，禁 `parseInt` 硬转 |
| 8 | 出包按 ABI 分机制：真机 `arm64-v8a`，模拟器 `x86_64` |
| 9 | 交付物必须是 release（JS 打进包内） |
| 10 | 每个文件顶部写清"这个文件解决什么问题" |
| 11 | 改既有视觉前先确认；token 改动只改 `design/tokens.json` 再重新生成 |
| 12 | **禁止为过门禁改门禁**；豁免要登记理由与到期条件 |

## 八维对齐（对照设计稿/旧实现逐维核）

结构（View 树一一对应）· 样式（色/字/距/角/影逐值）· 状态（初始/更新/重置）· 行为（事件/手势/校验/防抖）· 生命周期（挂载-卸载、前后台）· 导航（可达/参数/返回刷新）· 数据契约（字段/错误）· 体验（空态/加载/错误/骨架/图片缓存）。

## 八步流水线（细节见 `references/workflow.md`）

| 步 | 动作 | 完成判据 |
|----|------|---------|
| S1 | `doctor.mjs` 体检 | FAIL=0 |
| S2 | `scaffold.mjs` 生成 | `package.json` + `App.tsx` + `src/` 就位 |
| S3 | 覆写业务层（domain/storage/ui） | `tsc --noEmit` 0 error |
| S4 | token 生成 | `tokens.mjs --check` 一致 |
| S5 | 单测 | `jest` 全绿 |
| S6 | 设备自证 | 窗口聚焦 + 文案断言 + 截图 |
| S7 | release 出包 | APK 内含 `assets/index.android.bundle` 与 `lib/arm64-v8a`；**并且** 16 KB 页对齐检查通过（`zipalign -c -p -v 4 app-release.apk`，新工具链用 `-P 16`）——Play 自 2025-11-01 起对 targetSdk 35+ 在上传时强制，不过直接拒包 |
| S8 | 交付说明 | 签名/ABI/安装方式写进 README |

## 门禁顺序（不能倒）

```
tsc --noEmit → jest → token 对账 → 设备断言
```

理由：规则"全绿"而类型/测试长期红，是最常见的事故形态；最硬的信号必须最先响。

## 可执行工具

| 命令 | 作用 | 判据 |
|------|------|------|
| `node scripts/doctor.mjs [--strict] [--json]` | 跨平台体检（Node/JDK/SDK/NDK/ABI/AVD/网络） | FAIL=0 |
| `node scripts/scaffold.mjs --dir ../app --name X --pkg com.x.y [--build]` | 生成可运行工程 | 出 `App.tsx`/`src/`/补丁报告；`--build` 出 APK |
| `node scripts/tokens.mjs --project ../app [--check]` | token 单一真源 → TS | `--check` 无漂移 |
| `node scripts/gates/check_all.mjs --project ../app [--device …]` | 三层门禁 | 全 PASS。**设备层未加 `--device` 时不计入层数**，汇总会写"N/N 层"并注明未启用，不会打"全部"；缺 `design/tokens.json` 直接 FAIL（不再"跳过即通过"） |
| `node verify.mjs` | 技能包自检 | 无问题 |

## 诚实边界

- **不能替你申请签名/上架**：正式分发要你自己 `keytool` 生成 keystore，脚本只生成 demo 证书。
- **不能跨 OS**：Windows/Linux 编不出 iOS 产物；本技能只覆盖 Android。
- **不能离线首次构建**：首次要下载 Gradle 发行版 + Google Maven 依赖，`doctor` 会先探网。
- **模板是基线，不是你的业务**：生成的 HabitLab 是**已验证可跑**的示例，业务要你自己换 `src/domain` 与 `src/ui`。

## 安装

把整个目录复制成"目录名 = 技能名"（多数宿主按目录名识别）：

```bash
cp -r rn-android-app <你的工程>/.agents/skills/rn-android-app
```

若技能没出现，99% 是 `SKILL.md` 的 frontmatter 解析失败：`node verify.mjs` 会直接告诉你。

## 与其他技能的关系

- 不确定该用哪个包：先走 `arch-router`，跨栈任务按它给的顺序加载，**不要并行读两本**。
- 从零生成骨架并跑到第一道门禁：`arch-scaffold`。
- 评审现有工程：`arch-review`——它把本包的分册并行分给子代理，比顺序读便宜。
