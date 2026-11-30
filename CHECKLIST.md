> **本文件是勾选视图。** 判据的定义以 `SKILL.md` 的硬规则表与 `references/` 为准；
> 两者不一致时以 `SKILL.md` 为准并回来修正本文件，不要为了过勾选而改判据。

# 检查清单（每个任务复制一份，父级条目必须在所有子级完成后才勾）

## A. 环境

- [ ] `node scripts/doctor.mjs` → FAIL=0
- [ ] JDK = 17（`echo $JAVA_HOME`）
- [ ] `ANDROID_HOME` 指向真实 SDK，`platforms/android-36` 存在
- [ ] NDK 27.x 存在，且 `android/build.gradle` 的 `ndkVersion` 与之一致
- [ ] 有真机或 AVD（否则只能出包不能验）

## B. 生成

- [ ] `scaffold.mjs` 跑完，打印的补丁数 ≥ 5
- [ ] `App.tsx`、`src/theme/tokens.generated.ts`、`__tests__/domain.test.ts` 都在
- [ ] `android/app/src/main/java/<pkg 分段>/MainActivity.kt`（**无含点号目录**）
- [ ] `design/tokens.json` 存在且是唯一颜色来源

## C. 业务层

- [ ] `domain/` 里 `grep -r "react-native" src/domain` 命中 0
- [ ] `storage/` 是唯一 `AsyncStorage` 使用处
- [ ] `ui/` 里 `grep -rE "#[0-9A-Fa-f]{6}" src/ui` 命中 0
- [ ] 首屏水合有 `alive` 守卫、有错误可见路径
- [ ] 落盘不阻塞 UI，失败显示红字

## D. 门禁

- [ ] `npx tsc --noEmit` → 0 error
- [ ] `npx jest --silent` → 全绿，且含跨月/跨年/闰年/空集合/"昨天有今天没有"五类
- [ ] `tokens.mjs --check` → 无漂移
- [ ] 设备断言（`--expect`）→ 0 缺项 + 截图落盘
- [ ] 阳性对照做过一次：故意改坏 token/规则，门禁必须红

## E. 交付

- [ ] release APK 内含 `assets/index.android.bundle`
- [ ] release APK 内含 `lib/arm64-v8a/libreactnative.so`
- [ ] **杀掉 Metro** 后启动仍有界面（这条最硬）
- [ ] 签名类型写进 README（demo 证书 / 正式证书）
- [ ] ABI 范围写进 README（arm64 / 是否含 armeabi-v7a）
- [ ] 安装方式（adb / 侧载）与已知限制写清

## F. 收尾

- [ ] 没有为过门禁而改门禁（改过就登记理由与到期条件）
- [ ] 新增文案已进设备断言
- [ ] 截图与体积数据更新到交付文档
