// 校验 04_rubric/rubric.json 结构：18 条、三面 6/8/4、编号唯一、字段完整、
// 且每条自动用例的 test 标题在 tests/dashboard.spec.ts 里真实存在。
// 用法：npm run check:rubric
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rubricPath = resolve(here, '../../04_rubric/rubric.json');
const specPath = resolve(here, '../tests/dashboard.spec.ts');
const data = JSON.parse(readFileSync(rubricPath, 'utf8'));
const spec = readFileSync(specPath, 'utf8');
const items: any[] = data.items ?? [];
const errors: string[] = [];

if (items.length !== 18) errors.push(`条目数应为 18，实际 ${items.length}`);
const counts: Record<string, number> = {};
for (const it of items) {
  counts[it.dimension] = (counts[it.dimension] ?? 0) + 1;
  for (const k of ['id', 'dimension', 'check', 'method', 'expected', 'pass', 'auto']) {
    if (it[k] === undefined || it[k] === '') errors.push(`${it.id ?? '?'} 缺字段 ${k}`);
  }
  if (!['visual', 'functional', 'quantitative'].includes(it.dimension)) errors.push(`${it.id} 维度非法：${it.dimension}`);
  if (it.auto !== true) errors.push(`${it.id} 应可自动化（本轮 18 条全部有自动用例）`);
  if (it.auto === true && !spec.includes(`test('${it.test}'`)) errors.push(`${it.id} 用例标题未在 spec 中找到：${it.test}`);
}
const expectCounts: Record<string, number> = { visual: 6, functional: 8, quantitative: 4 };
for (const [dim, want] of Object.entries(expectCounts)) {
  if ((counts[dim] ?? 0) !== want) errors.push(`维度 ${dim} 应 ${want} 条，实际 ${counts[dim] ?? 0}`);
}
const ids = items.map((it) => it.id);
if (new Set(ids).size !== ids.length) errors.push('编号有重复');
if (errors.length) {
  console.error('FAIL');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log(`PASS rubric: ${items.length} 条`, JSON.stringify(counts), `auto=${items.filter((i) => i.auto).length}`);
