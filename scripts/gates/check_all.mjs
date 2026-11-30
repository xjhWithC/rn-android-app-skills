#!/usr/bin/env node
/**
 * 收尾门禁（顺序不能倒：最硬的信号先响）
 *
 *   类型检查 → 单元测试 → 规则对账（token 漂移） → [可选] 设备自证
 *
 *   node scripts/gates/check_all.mjs --project ../my-app
 *   node scripts/gates/check_all.mjs --project ../my-app --device --pkg com.x.y --component com.x.y/.MainActivity --expect "今日完成|最佳连续"
 *
 * 为什么顺序不能倒：规则门禁"全绿"而 tsc/test 长期红，是团队里最常见的事故形态。
 *
 * 【不做假跳过】两条硬约定：
 *   1. 「该跑但条件不具备」一律 FAIL，不用字符串表示跳过 —— 以前 `return '跳过：…'` 被
 *      `out !== false` 判成通过，汇总照样打"全部门禁通过"。
 *   2. 设备层未启用时**不计入层数**，汇总打 "N/N 层"并注明未启用，绝不打印"全部"。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IS_WIN, run } from '../lib/env.mjs';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, fallback = null) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const flag = name => process.argv.includes(`--${name}`);

const project = resolve(arg('project', '.'));
if (!existsSync(join(project, 'package.json'))) {
  console.error(`[gates] ${project} 不是 RN 工程（没有 package.json）`);
  process.exit(2);
}

const results = [];
function step(name, fn) {
  process.stdout.write(`\n▶ ${name}\n`);
  const started = Date.now();
  let ok = false;
  let detail = '';
  try {
    const out = fn();
    ok = true;
    detail = typeof out === 'string' ? out : '';
  } catch (e) {
    detail = `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() || String(e.message ?? e);
  }
  const ms = Date.now() - started;
  console.log(ok ? `  ✓ 通过（${ms}ms）` : `  ✗ 失败（${ms}ms）`);
  if (!ok && detail) console.log(detail.split('\n').slice(-25).map(l => `    ${l}`).join('\n'));
  results.push({ name, ok, ms });
  return ok;
}

const npx = IS_WIN ? 'npx.cmd' : 'npx';

/* 前置 · UI 字面量扫描 -----------------------------------------------------
   硬规则 1「颜色/间距/字号/圆角一律走 token」原来只有 workflow 里一句 grep，
   而且模板自己就违反（fontSize: 18 / elevation: 2 / shadowOpacity: 0.06 …）。
   这里做成硬门禁：src/ui 下这些样式属性的数值必须是 0 / 1，或者来自 token 表达式。 */
const LITERAL_KEYS =
  /^\s*(?:fontSize|lineHeight|borderRadius|borderWidth|elevation|shadowRadius|shadowOpacity|shadowOffsetY|margin(?:Top|Bottom|Left|Right|Vertical|Horizontal)?|padding(?:Top|Bottom|Left|Right|Vertical|Horizontal)?|gap|top|bottom|left|right|width|height)\s*:\s*(-?\d+(?:\.\d+)?)\s*,?\s*$/;

step('前置 · UI 字面量扫描（src/ui 的样式数值必须来自 token）', () => {
  const uiDir = join(project, 'src', 'ui');
  if (!existsSync(uiDir)) {
    throw new Error('找不到 src/ui：目录结构被改了，这条判据无法判定');
  }
  const hit = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.name.endsWith('.tsx')) continue;
      readFileSync(full, 'utf8').split('\n').forEach((line, index) => {
        const match = LITERAL_KEYS.exec(line);
        if (!match) return;
        if (match[1] === '0' || match[1] === '1') return; // 0/1 是结构性数值，不算"样式决定"
        hit.push(`${relative(project, full)}:${index + 1}  ${line.trim()}`);
      });
    }
  };
  walk(uiDir);
  if (hit.length) {
    throw new Error(
      'src/ui 出现裸数值（硬规则 1：颜色/间距/字号/圆角必须来自 token）：\n  '
      + hit.join('\n  ')
      + '\n  处置：值挪进 design/tokens.json → 重跑 node scripts/tokens.mjs → 引用 cardTokens / borderTokens / componentTokens。',
    );
  }
  return 'src/ui 无裸数值';
});

/* 1. 类型 ---------------------------------------------------------------- */
step('1/4 TypeScript 类型检查（tsc --noEmit）', () => {
  const r = run(npx, ['tsc', '--noEmit'], { cwd: project, timeout: 300_000 });
  if (!r.ok) throw new Error(r.out + r.err);
  return 'no type error';
});

/* 2. 测试 ---------------------------------------------------------------- */
step('2/4 单元测试（jest）', () => {
  const r = run(npx, ['jest', '--silent'], { cwd: project, timeout: 300_000 });
  const summary = (r.err + r.out)
    .split('\n')
    .filter(l => /Tests:|Test Suites:|FAIL/.test(l))
    .join(' / ');
  if (!r.ok) throw new Error(summary || r.err);
  return summary;
});

/* 3. 规则对账 ------------------------------------------------------------ */
step('3/4 设计 token 对账（产物 vs 单一真源）', () => {
  if (!existsSync(join(project, 'design', 'tokens.json'))) {
    throw new Error(
      '没有 design/tokens.json：token 是单一真源，缺它这条门禁无法判定。'
      + '\n  先补 design/tokens.json 再跑；确实不需要 token 的工程，请删掉这一步并把理由写进 README。',
    );
  }
  const r = run(process.execPath, [join(SKILL, 'scripts', 'tokens.mjs'), '--project', project, '--check'], { timeout: 60_000 });
  if (!r.ok) throw new Error(r.out + r.err);
  return r.out.trim();
});

/* 4. 设备自证（可选） ---------------------------------------------------- */
const deviceRequested = flag('device');
if (deviceRequested) {
  step('4/4 设备自证（启动 + 文案 + 截图）', () => {
    const args = [
      join(SKILL, 'scripts', 'gates', 'device.mjs'),
      '--pkg',
      arg('pkg', ''),
      '--component',
      arg('component', ''),
    ];
    if (arg('expect')) args.push('--expect', arg('expect'));
    if (arg('shot')) args.push('--shot', arg('shot'));
    const r = run(process.execPath, args, { timeout: 180_000 });
    if (!r.ok) throw new Error(r.out + r.err);
    return r.out.trim();
  });
}

/* 收尾 ------------------------------------------------------------------- */
const failed = results.filter(r => !r.ok);
const total = results.length;

console.log('\n──────── 门禁汇总 ────────');
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`);
console.log(`  合计：通过 ${total - failed.length} / 失败 ${failed.length}（共 ${total} 层）`);
if (!deviceRequested) console.log('  注意：设备层未启用（未加 --device），本次结果为 3 层口径，不代表"全部通过"。');

if (failed.length) {
  console.error(`\n${failed.length} 项失败：先修最上面那条（顺序即优先级）`);
  process.exit(1);
}
if (!deviceRequested) {
  console.log(`\n${total}/${total} 层通过 ✅（设备层未启用；要覆盖它请加 --device --pkg … --component …）`);
  process.exit(0);
}
console.log('\n全部门禁通过 ✅');
