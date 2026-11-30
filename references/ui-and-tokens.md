# UI 与设计 token

## 一、三层 token

```
L1 原始色板    #2F6BFF  #12B76A ...      ← 只允许 L2 引用
L2 语义        accent / bg / textPrimary ← 组件只认这一层
L3 组件        spacing / radius / type / card / dayCell
```

**为什么必须分层**：换主题（暗色、红金）只改 L2；如果组件直接写 `#2F6BFF`，换主题等于全局搜索替换，必漏。

## 二、token → RN 样式映射表

| token | RN 写法 | 备注 |
|---|---|---|
| 颜色 | `colors.accent` | 16 进制字符串；**不要**用 `rgba()` 拼半透明，直接给不透明等价色 |
| 间距 | `spacing.lg` | 数值（dp = RN 的 density-independent pixel） |
| 圆角 | `radius.lg` | `borderRadius` |
| 字号/行高 | `typography.title` → `{ fontSize, lineHeight, fontWeight }` | 直接 spread 进 style |
| 字重 | `fontWeight: '600'` | RN 只接受字符串字面量；`'600'` ≠ `600` |
| 字距 | `letterSpacing: 2` | 单位与 fontSize 同为 dp |
| 卡片阴影 | `elevation: 2` + `shadow*` | Android 只认 `elevation`；iOS 才用 shadow*，两边都写才一致 |
| 尺寸 | `componentTokens.dayCell.size` | 别在组件里算 `18 * 1.2` |

生成物长这样（`src/theme/tokens.generated.ts`）：

```ts
export const typography = {
  title: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
} as const;
```

## 三、八维对齐检查点（逐条核，不要"看着差不多"）

| 维度 | 具体核什么 |
|---|---|
| 结构 | 每个 View 是否有对应；有没有多套一层 `View` 导致阴影/裁剪不同 |
| 样式 | 颜色、字号、行高、字重、间距、圆角、边框、阴影逐值核 |
| 状态 | 初始值、何时变、何时重置；空态/加载态/错误态是否都有 |
| 行为 | 点击、长按、输入、键盘回车、滚动、防抖 |
| 生命周期 | 挂载/卸载是否成对；切后台回来是否重算日期 |
| 导航 | 跳转目标、参数、返回后是否刷新 |
| 数据 | 字段名、空值语义、错误文案 |
| 体验 | 骨架/占位、图片占位色、点击反馈（ripple/press 态） |

## 四、这个技能里最容易错的三处

### 1. FlatList 的 header 与 item 之间没有 separator

`ItemSeparatorComponent` **只作用于 item 之间**，不含 header 与首个 item。所以：

```tsx
// 错：卡片与第一行贴在一起（12dp 的间距凭空消失）
ListHeaderComponent={<SummaryCard />}

// 对：自己给 header 补 margin
ListHeaderComponent={<View style={{ marginBottom: spacing.md }}><SummaryCard /></View>}
```

判据：截图里 header 底边到第一张卡顶边的距离 == `spacing.md`。

### 2. 日期字符串不要过 `new Date(str)`

`new Date('2026-11-21')` 按 UTC 解析，东八区会变成 11-21 08:00 → 某些机器上算成前一天。

```ts
// 对：手动拆，构造本地正午，绕开夏令时缺口
const [y, m, d] = iso.split('-').map(Number);
const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
```

### 3. 数字与单位混用导致"差 1dp"

RN 里 `18` 就是 18dp；但 `borderRadius: 999` 与 `9999` 视觉相同、语义不同。半径/间距**只用 token**，不要在组件里写 `18 / 2`、`44 - 12` 这类算式（改 token 时这些算式不会跟着变）。

## 五、加暗色主题的最小路径

1. `design/tokens.json` 里再加一层 `L2Dark`（只改语义，不动 L1/L3）
2. `tokens.mjs` 生成 `colorsDark`
3. `App.tsx` 用 `useColorScheme()` 选择 `colors` / `colorsDark`
4. **所有组件只接收颜色来自 theme 的 props 或 hook**，不要各自 `useColorScheme()`

判据：切换系统暗色，截图里没有任何元素保持亮色（除图片）。

## 六、禁用清单

- `StyleSheet` 里出现 `#` 开头的颜色字面量
- `fontSize: 15` 这类裸数值（必须 `typography.body.fontSize`）
- `marginTop: 12` 这类裸数值（必须 `spacing.md`）
- 组件里 `Dimensions.get('window')` 直接算布局（用 flex / 百分比；确实要的话封装成 hook）
- 为了"看起来更松"随手把 `padding` 从 16 改 20 —— 那是设计决策，要走 token 变更
