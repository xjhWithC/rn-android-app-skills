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
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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
    ok = out !== false;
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
  if (!existsSync(join(project, 'design', 'tokens.json'))) return '跳过：没有 design/tokens.json';
  const r = run(process.execPath, [join(SKILL, 'scripts', 'tokens.mjs'), '--project', project, '--check'], { timeout: 60_000 });
  if (!r.ok) throw new Error(r.out + r.err);
  return r.out.trim();
});

/* 4. 设备自证（可选） ---------------------------------------------------- */
if (flag('device')) {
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
} else {
  console.log('\n▶ 4/4 设备自证：跳过（加 --device --pkg … --component … 打开）');
}

/* 收尾 ------------------------------------------------------------------- */
const failed = results.filter(r => !r.ok);
console.log('\n──────── 门禁汇总 ────────');
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`);
if (failed.length) {
  console.error(`\n${failed.length} 项失败：先修最上面那条（顺序即优先级）`);
  process.exit(1);
}
console.log('\n全部门禁通过 ✅');
