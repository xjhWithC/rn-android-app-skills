# 一页速查（RN 安卓）

## 三条铁律
1. 版本先查（npm view / HTTP 200）再写，禁止凭记忆
2. debug ≠ 交付（依赖 Metro + 单 ABI）；交付一律 release
3. 判据外置：结论必须能落到一条命令

## 四条命令搞定 0→1
```bash
node scripts/doctor.mjs                                  # FAIL=0 才开工
node scripts/scaffold.mjs --dir ../app --name X --pkg com.x.y
node scripts/gates/check_all.mjs --project ../app
cd ../app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

## 钉版
RN 0.81.6 · React 19.1.4 · JDK 17 · compileSdk 36 · build-tools 36.0.0 · NDK 27.x · Gradle 8.14.3 · AsyncStorage 2.2.0

## 门禁顺序（不能倒）
`tsc --noEmit` → `jest` → `tokens --check` → 设备断言

## 六条最容易犯
| 错 | 对 |
|---|---|
| 只编 x86_64 | 真机要 `arm64-v8a` |
| 用 debug 包交付 | `assembleRelease`，且 APK 内有 `index.android.bundle` |
| `new Date('2026-11-21')` | 手动拆年月日，构造本地正午 |
| 颜色写在 StyleSheet | 只来自 `tokens.generated.ts` |
| header 与首项没间距 | `ListHeaderComponent` 外套 `marginBottom` |
| 换签名后直接装 | 先 `adb uninstall` |

## 排错顺序（白屏）
logcat ReactNativeJS → `adb reverse --list` → Metro `/status` → `app.json name` vs `MainActivity` → APK 里有没有 bundle

## 出包后必验三条
```bash
unzip -l app-release.apk | grep -E 'index.android.bundle|lib/arm64-v8a/libreactnative.so'
# 然后：杀掉 Metro，启动应用，界面还在
```

## 诚实边界
- 不代你申请签名/上架
- 只覆盖 Android（iOS 需要 macOS）
- 首次构建必须联网
- 模板是基线，业务要自己换 `src/domain` + `src/ui`
