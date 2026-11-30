# 测试与门禁

## 一、三层，缺一层就等于没测

```
⓪ 前置      UI 字面量扫描         → 样式数值必须来自 token
① 类型      tsc --noEmit           → 结构/契约错误
② 测试      jest                   → 规则/边界错误
③ 设备      启动 + 文案 + 截图      → "真的装得上、真的显示对"
```

> ⓪ 是前置：硬规则 1「颜色/间距/字号/圆角禁止字面量」以前只有一句 grep，
> 而模板自己就有 `fontSize: 18` / `shadowOpacity: 0.06` 这类裸值 —— 规则写着、没人执行。
> 现在它扫 `src/ui` 的样式属性，`0`/`1` 放行，命中即红并指出 `文件:行`。

只做 ①② 会得到"门禁全绿但装上白屏"；只做 ③ 会得到"看着对但边界算错"。三层顺序不能倒：**最硬的信号先响**。

## 二、领域测试怎么写

固定日期做 fixture，永远不要依赖 `new Date()`：

```ts
const TODAY = '2026-11-21';           // 固定
const habits = seed(TODAY);
expect(streak(byId('h_run'), TODAY)).toBe(3);
```

必须覆盖的边界（这个技能的基线里都有）：

| 用例 | 为什么 |
|---|---|
| 跨月（3-01 → 2-28） | `setDate(-1)` 与字符串减法都会错 |
| 跨年（1-01 → 12-31） | 同上 |
| 闰年（2028-03-01 → 02-29） | 手写 `28 天` 的实现在这里翻车 |
| 空集合 | `reduce` 无初值会抛 |
| **"昨天有、今天没有"** | 不清零规则最容易写反 |
| 集合幂等（重复打卡不出重复日期） | UI 连点两次就出 bug |

## 三、跨实现对账（可选但很值）

如果你有第二份实现（另一语言/另一端），让两边**打印同一行向量**再逐字符比：

```ts
// __tests__/parity.test.ts
const parts = [...habits.map(h => `${h.id}=${streak(h, TODAY)}`), `done=${s.doneToday}`, ...];
console.log(`PARITY::${parts.join(';')}`);
```

门禁侧抓 `PARITY::` 那一行比较。比"我觉得两边一样"强得多。

## 四、设备断言：为什么不能只截图

截图要人看，人看会漏。`uiautomator dump` 出来的是**文本树**，可以断言：

```bash
node scripts/gates/device.mjs \
  --pkg com.example.myapp \
  --component com.example.myapp/.MainActivity \
  --expect "今日完成|2/4|连续 6 天" \
  --shot ./shots/home.png
```

三个判据：
1. `mCurrentFocus` 里是该包（没崩、没被盖）
2. 树里含全部期望文案（`text` 与 `content-desc` 都算）。**默认按子串匹配**：
   Compose 会把子节点文案合并进父节点，RN 的 `content-desc` 也可能拼接，用完全相等会把
   "看得见、读不到"误判成缺失；确实要严格相等时加 `--expect-exact`
3. 截图落盘（给人看，但**不是判据**）

### 坑：不同框架暴露位置不同

| 框架 | 占位符/标签出现在 |
|---|---|
| RN | `text`（EditText 的 placeholder 也是 text） |
| Compose | 常在 `content-desc`，`decorationBox` 里的占位符**完全不可见** |

所以断言要同时采两种属性；如果某个框架压根不暴露，**先修代码补语义，再考虑放宽判据**（顺序不能反）。

## 五、门禁脚本的写法要求

1. **能一条命令跑完**：`node scripts/gates/check_all.mjs --project .`
2. **失败要指到文件与行**：只打印"失败"等于没写
3. **有阳性对照**：故意改坏一个数，门禁必须红（见下）
4. **不做"假跳过"**：缺环境要 FAIL 或明确 WARN，不能静默 pass

## 六、阳性对照怎么做（判据自证）

> 没有阳性对照的判据，等于没有这个能力。

```bash
# 1. 先跑一遍，确认全绿
node scripts/gates/check_all.mjs --project .

# 2. 故意破坏：把 tokens.json 里 accent 改一个字符
node -e "const f='design/tokens.json';const j=require('./'+f);j.L2.accent='blue500x';require('fs').writeFileSync(f,JSON.stringify(j,null,2))"

# 3. 再跑：必须红，且报的正是 token 对账这一条
# 4. 复原
```

同样的办法验证：改坏一个领域函数 → jest 必须红；改坏一个文案 → 设备断言必须红。

## 七、CI 里放什么

```yaml
# 只要最小可用，不要一上来就上 matrix
- node scripts/doctor.mjs --strict
- node scripts/gates/check_all.mjs --project .
```

设备断言放 CI 需要模拟器（成本高）。**务实做法**：CI 跑 ①②③ 里的 ①②，出包流水线跑 release 构建 + 断 Metro 启动冒烟。

## 八、豁免怎么登记

借来的规矩：任何绕过门禁的地方（`--no-verify`、关 lint、跳测试）都要登记三件事：

1. 理由
2. 到期触发条件（例如"下个版本修完必删"）
3. 谁批准

**禁止为过检查改检查**：把 `expect(x).toBe(6)` 改成 `toBe(1)` 让测试变绿，比没有测试更糟——它会让后来的人相信这里是安全的。
