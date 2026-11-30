#!/usr/bin/env node
/**
 * 设计 token 生成器：design/tokens.json（单一真源）→ src/theme/tokens.generated.ts
 *
 *   node scripts/tokens.mjs --project ../my-app          # 生成
 *   node scripts/tokens.mjs --project ../my-app --check  # 只校验（漂移 exit 1）
 *
 * 为什么要有它：颜色/间距/字号一旦能在两个地方各写一份，就一定会漂。
 * 让"写错"变成"生成物被覆盖"，比靠人 review 便宜。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--project');
const project = resolve(i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : '.');
const CHECK = process.argv.includes('--check');

const TOKENS = join(project, 'design', 'tokens.json');
const OUT = join(project, 'src', 'theme', 'tokens.generated.ts');

if (!existsSync(TOKENS)) {
  console.error(`[tokens] 找不到 ${TOKENS}（从 ${join(SKILL, 'templates', 'design', 'tokens.json')} 复制一份）`);
  process.exit(2);
}

const raw = JSON.parse(readFileSync(TOKENS, 'utf8'));
const L1 = raw.L1 ?? {};
const L2 = raw.L2 ?? {};
const L3 = raw.L3 ?? {};

const resolveColor = (v, where) => {
  if (typeof v !== 'string') throw new Error(`${where}: 期望字符串，实际 ${typeof v}`);
  if (v.startsWith('#')) return v.toUpperCase();
  if (!(v in L1) || v.startsWith('$')) throw new Error(`${where}: 未知色板别名 "${v}"`);
  return String(L1[v]).toUpperCase();
};
const entries = obj => Object.entries(obj).filter(([k]) => !k.startsWith('$'));

const palette = entries(L1).map(([k, v]) => [k, resolveColor(v, `L1.${k}`)]);
const colors = entries(L2).map(([k, v]) => [k, resolveColor(v, `L2.${k}`)]);
const habitColors = entries(raw.habitColors ?? {}).map(([k, v]) => [k, resolveColor(v, `habitColors.${k}`)]);
const spacing = entries(L3.spacing ?? {}).map(([k, v]) => [k, Number(v)]);
const radius = entries(L3.radius ?? {}).map(([k, v]) => [k, Number(v)]);
const type = L3.type ?? {};
const card = L3.card ?? {};
const border = L3.border ?? { width: 1.5 };
const checkMark = L3.checkMark ?? { size: 18 };
const dot = L3.dot ?? { size: 10 };
const dayCell = L3.dayCell ?? { size: 18, gap: 4, radius: 5 };

const HEADER = 'AUTO-GENERATED FILE - DO NOT EDIT.';
const ts = `/**
 * ${HEADER}
 * Source: design/tokens.json (v${raw.version})
 * Regenerate: node scripts/tokens.mjs
 */

export const palette = {
${palette.map(([k, v]) => `  ${k}: '${v}',`).join('\n')}
} as const;

export const colors = {
${colors.map(([k, v]) => `  ${k}: '${v}',`).join('\n')}
} as const;

export const habitColors = {
${habitColors.map(([k, v]) => `  ${k}: '${v}',`).join('\n')}
} as const;

export const spacing = {
${spacing.map(([k, v]) => `  ${k}: ${v},`).join('\n')}
} as const;

export const radius = {
${radius.map(([k, v]) => `  ${k}: ${v},`).join('\n')}
} as const;

export const typography = {
${entries(type)
  .map(([k, v]) => `  ${k}: { fontSize: ${v.size}, lineHeight: ${v.lineHeight}, fontWeight: '${v.weight}' as const },`)
  .join('\n')}
} as const;

export const cardTokens = {
  padding: ${card.padding ?? 16},
  shadowOffsetY: ${card.shadowOffsetY ?? 2},
  shadowBlur: ${card.shadowBlur ?? 10},
  shadowOpacity: ${card.shadowOpacity ?? 0.06},
  elevation: ${card.elevation ?? 2},
} as const;

export const borderTokens = {
  width: ${border.width ?? 1.5},
} as const;

export const componentTokens = {
  dot: { size: ${dot.size} },
  checkMark: { size: ${checkMark.size} },
  dayCell: { size: ${dayCell.size}, gap: ${dayCell.gap}, radius: ${dayCell.radius} },
} as const;
`;

if (CHECK) {
  if (!existsSync(OUT)) {
    console.error(`[tokens] 缺少产物 ${OUT}`);
    process.exit(1);
  }
  if (readFileSync(OUT, 'utf8') !== ts) {
    console.error(`[tokens] 漂移：${OUT} 与 design/tokens.json 不一致，重跑 node scripts/tokens.mjs`);
    process.exit(1);
  }
  console.log(`[tokens] ok：${OUT}`);
} else {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, ts, 'utf8');
  console.log(`[tokens] wrote ${OUT}（${palette.length + colors.length + habitColors.length} 色 / ${spacing.length} 间距 / ${Object.keys(type).length} 字号）`);
}
