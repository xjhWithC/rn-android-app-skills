# 工程解剖：哪个文件谁负责

> 目的：让你知道"改哪里不会被打回"，以及"哪个文件其实不该手改"。

## 一、目录总览

```
my-app/
├─ App.tsx                     ← 覆写（组装层：水合 / 渲染 / 落盘）
├─ index.js                    ← CLI 生成（注册根组件，别改）
├─ app.json                    ← CLI 生成（name 必须与 registerComponent 一致）
├─ package.json                ← CLI 生成 + scaffold 补 scripts
├─ babel.config.js             ← CLI 生成
├─ jest.config.js              ← CLI 生成（preset: react-native）
├─ tsconfig.json               ← CLI 生成（extends @react-native/typescript-config）
├─ design/
│  └─ tokens.json              ← 单一真源，手改这里
├─ src/
│  ├─ theme/tokens.generated.ts  ← 生成物（禁手改）
│  ├─ domain/*.ts                ← 纯函数，写这里
│  ├─ storage/*.ts               ← 唯一 IO
│  └─ ui/*.tsx                   ← 纯展示
├─ __tests__/
│  ├─ domain.test.ts           ← 领域规则（固定日期 fixture）
│  └─ parity.test.ts           ← 打印 PARITY 向量（跨实现对账用）
└─ android/                    ← CLI 生成 + scaffold 补丁（不要手搓）
   ├─ build.gradle             ← 补丁：ndkVersion
   ├─ settings.gradle          ← 补丁：rootProject.name
   ├─ gradle.properties        ← 补丁：edgeToEdgeEnabled=true
   └─ app/src/main/
      ├─ AndroidManifest.xml   ← 通常不动
      └─ java/<pkg>/MainActivity.kt ← 通常不动（getMainComponentName 要与 app.json 一致）
```

## 二、各层职责与禁令

| 层 | 可以做 | 禁止 |
|---|---|---|
| `domain/` | 纯计算、日期、聚合、校验 | `import` React / React Native；碰存储；`new Date()` 当隐式输入 |
| `storage/` | 读写、序列化、版本号、校验 | 直接改 UI state；吞异常 |
| `ui/` | 布局、样式（只用 token）、交互回调 | 自己读写存储；自己算业务规则 |
| `App.tsx` | 组装、水合、状态机、错误展示 | 变胖成"第二个 domain"；写死样式数值 |
| `android/` | 只有 6 个补丁点 | 手改别的配置（升级时会全部丢掉） |

## 三、数据流（唯一允许的方向）

```
AsyncStorage ──load──> App.tsx(state) ──props──> ui/
     ▲                                             │
     └────────── save(全量) ◄── 用户操作 ◄──────────┘
```

规则：
- **单向上行**：UI 只发事件（`onToggle(id)`），不自己改数据
- **落盘全量**：不做增量 patch（省下的复杂度远大于省下的字节）
- **先渲染后落盘**：点击立即出视觉反馈，写入异步，失败显示红字

## 四、水合（hydration）三律

首屏最容易写错，按这三条写：

```tsx
const hydrated = useRef(false);

useEffect(() => {
  let alive = true;
  (async () => {
    try {
      const stored = await load();
      if (!alive) return;            // ① await 之后必须守卫
      setHabits(stored ?? seed());   // ② 无数据 → 种子；坏数据 → 报错+种子
    } catch (e) {
      if (!alive) return;
      setLoadError(String(e));       // ③ 异常必须可见，不许静默吞
      setHabits(seed());
    } finally {
      hydrated.current = true;       // 恰好一次：落盘 effect 靠它跳过首次
    }
  })();
  return () => { alive = false; };
}, [today]);

useEffect(() => {
  if (!hydrated.current || habits == null) return;
  save(habits).catch(e => setSaveError(String(e)));
}, [habits]);
```

**为什么 `finally` 里置位**：`setHabits` 触发的重渲染与 effect 执行发生在同一批之后，`finally` 一定先跑完 ⇒ 不会把种子里刚读出来的数据又写一遍（幂等但不必要）。

## 五、哪些文件"看起来能改其实别改"

| 文件 | 为什么别改 |
|---|---|
| `android/app/src/main/java/**/MainApplication.kt` | 新架构入口，改错就是白屏，且无编译错误 |
| `settings.gradle` 的 `pluginManagement` 块 | RN gradle 插件从 `node_modules` 里 includeBuild，路径错就整包不编 |
| `jest.config.js` 的 preset | 换掉会失去 RN 的 transform，报 JSX 语法错 |
| `app.json` 的 `name` | 必须与 `MainActivity.getMainComponentName()` 一致，否则白屏（"Application X has not been registered"） |

## 六、加一个新页面的最小改动面

1. `src/ui/` 加组件（纯展示）
2. 若要状态：状态留在 `App.tsx`（或引入 `useReducer`），**不要**新建一个"全局 store"只为两个页面
3. 若要导航：先确认是否真需要（单屏能解决就别加 navigator，加一次就是一次原生依赖）
4. 补一条设备断言文案到 `gates`，否则新页面永远没人测
