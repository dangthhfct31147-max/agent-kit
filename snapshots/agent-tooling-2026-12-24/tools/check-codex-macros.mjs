// Run from PowerShell with: codex debug prompt-input "test" | node tools/check-codex-macros.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare } from '../../.codex/skills/compare-skill-runs/scripts/compare.mjs';

const rows = [
  { id: 'r', a: { pass: true, ms: 11, tokens: 7 }, b: { pass: false, ms: 4, tokens: 2 } },
  { id: 'w', a: { pass: false, ms: 4 }, b: { pass: true, ms: 5 } },
  { id: 't', a: { pass: true, ms: 0 }, b: { pass: true, ms: 0 } }
];
assert.deepEqual(compare(rows), {
  pairs: 3, passA: 2, passB: 2, improvements: ['w'], regressions: ['r'],
  totals: { ms: { a: 15, b: 9 } }
});
for (const invalid of [[], [null], [rows[0], rows[0]], [{ id: 'x', a: { pass: true } }],
  ...[{pass: 'false'}, {pass: false, tokens: -1}, {pass: true, interventions: 0.5}]
    .map(a => [{ id: 'x', a, b: {pass: true} }])]) {
  assert.throws(() => compare(invalid));
}
const input = readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
assert.ok(input.trim(), 'Pipe codex debug prompt-input as UTF-8 JSON');
const prompt = JSON.stringify(JSON.parse(input));
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8').trimEnd();
const macros = read('../codex-macros.md');
const policy = read('../../.codex/AGENTS.md');
assert.ok(policy.endsWith(macros), 'Generated policy has drifted');
assert.ok(prompt.includes(JSON.stringify(macros).slice(1,-1)), 'Codex did not load the macro rules');
const names = [...prompt.matchAll(/- ([^\s]+): \(file: r\d+\//g)].map(m => m[1]);
const routes = [...macros.matchAll(/\x60(![a-z]+)\x60\) → \x60([a-z-]+)\x60/g)];
assert.equal(routes.length, 5);
assert.equal(new Set(routes.map(r => r[1])).size, 5);
for (const [,alias,skill] of routes) {
  assert.equal(names.filter(n => n === skill).length, 1, alias + ' target missing or ambiguous');
}
for (const skill of ['verify-app-flow', 'compare-skill-runs', 'optimize-with-baseline']) {
  assert.ok(read('../../.codex/skills/' + skill + '/SKILL.md').includes('name: ' + skill + '\n'));
}
console.log(JSON.stringify({ macros: routes.length, visible: names.length, comparisonChecks: 8 }));
