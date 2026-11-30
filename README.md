# rn-android-app（技能包 v1.0）

把 **React Native 0.81 安卓应用**从空目录做到"能装真机的 APK"，并把这件事变成**可复跑的命令**而不是口口相传的经验。

- **自包含**：规则、钉版、坑、模板、脚本都在这个目录里，不引用任何项目文件。
- **可执行**：`doctor` 体检、`scaffold` 生成、`tokens` 生成、`gates` 门禁、`verify` 自检，全部只用 Node 标准库（**不需要 npm install**）。
- **可移植**：不写死盘符/用户名/SDK 路径，换一台电脑（Windows / macOS / Linux）直接能跑。

## 30 秒上手

```bash
node scripts/doctor.mjs                                     # 体检，FAIL=0 再往下
node scripts/scaffold.mjs --dir ../my-app --name MyApp --pkg com.example.myapp
node scripts/gates/check_all.mjs --project ../my-app        # 三层门禁
cd ../my-app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

生成出来的是**一份已验证可跑的基线**（单屏习惯打卡示例：打卡、连续天数、7 日格、本地持久化、删除确认）。
业务替换点只有两个：`src/domain/`（规则）与 `src/ui/`（界面）。

## 目录

| 文件 | 作用 |
|---|---|
| `SKILL.md` | 总纲：铁律、钉版、版本敏感清单、硬规则 12 条、流水线、门禁顺序 |
| `references/workflow.md` | 8 步流水线 + 已有工程改造顺序 |
| `references/versions.md` | 钉版表 + 怎么用命令查真实版本 + 升级三步 |
| `references/project-anatomy.md` | 哪个文件谁生成、改哪里不会被打回、水合三律 |
| `references/ui-and-tokens.md` | token 三层 → RN 样式映射、八维对齐、FlatList 间距坑 |
| `references/platform-android.md` | SDK/NDK/ABI/签名/edge-to-edge/Metro/白屏排查 |
| `references/testing-gates.md` | 三层门禁怎么写、阳性对照怎么做 |
| `references/pitfalls.md` | 10 个实测坑：症状→根因→改法→判据 |
| `CHECKLIST.md` | 可复制勾选清单（父级等子级） |
| `CONDENSED.md` | 一页速查，可整页粘进上下文 |
| `PROMPT.md` | 给"没有技能机制"的模型的指令卡 |
| `RUNBOOK.md` | 真跑起来时的动作顺序与失败处置 |
| `scripts/doctor.mjs` | 跨平台体检（Node/JDK/SDK/NDK/ABI/AVD/网络） |
| `scripts/scaffold.mjs` | 一键生成可运行工程（CLI 拉壳 + 覆写 + 6 个补丁 + 可选构建） |
| `scripts/tokens.mjs` | 设计 token 单一真源 → TS 产物，`--check` 防漂移 |
| `scripts/gates/check_all.mjs` | 收尾门禁（类型→测试→token→设备） |
| `scripts/gates/device.mjs` | 设备自证（启动 + 文案断言 + 截图） |
| `scripts/lib/env.mjs` | 环境探测（无硬编码路径） |
| `templates/` | 业务层基线（App.tsx / src / tests / design） |
| `verify.mjs` | 技能包自检（结构 / frontmatter / 链接 / 本机痕迹 / 语法） |

## 安装成技能

```bash
cp -r rn-android-app <你的工程>/.agents/skills/rn-android-app
```

技能没出现 → 99% 是 frontmatter 解析失败，`node verify.mjs` 会直接指出。

## 它能做什么 / 不能做什么

**能**：生成可编译可运行工程、对齐 NDK/ABI、生成 token 产物、跑三层门禁、出 release 包并验证"不依赖 Metro"。

**不能**：替你申请签名与上架、编 iOS 产物、离线首次构建（首次一定要下载 Gradle 与依赖）。

冲突时的优先级：**用户明确指令 > 工程既有规范 > 本技能 > 通用教程**。
