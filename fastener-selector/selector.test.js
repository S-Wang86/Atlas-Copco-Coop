'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./selector.js');
const { standard, alternative, override, missing } = S.samples;
const select = changes => S.select({ ...standard, ...changes });
const selected = select({});
const picks = Object.fromEntries(selected.bom.map(row => [row.id, 'A']));
const stage = revisions => S.stage(selected, selected.name, revisions);

test('default selection builds an identifiable assembly and five lines', () => {
  assert.equal(selected.name, 'DEMO-IN-M-4-8-30');
  assert.equal(selected.bom.length, 5);
  assert.equal(selected.bom[2].quantity, 2);
  assert.deepEqual(selected.warnings, []);
});
test('all mock records are unique within their family and size', () => {
  const ids = new Set();
  for (const family of Object.keys(S.families)) {
    for (const size of ['S', 'M', 'L']) {
      if (family === 'offset' && size === 'S') continue;
      const result = select({ ...alternative, family, size });
      for (const part of result.bom) {
        assert.match(part.id, /^DEMO-/);
        assert.ok(!ids.has(part.id));
        ids.add(part.id);
      }
    }
  }
  assert.equal(ids.size, 40);
});
test('inclusive size boundary and independent constraints', () => {
  const edge = { shank: 3, head: 7, length: 22 };
  assert.equal(select(edge).chosen.code, 'S');
  for (const key of Object.keys(edge)) {
    assert.equal(select({ ...edge, [key]: edge[key] + 0.01 }).chosen.code, 'M');
  }
  assert.equal(select({ shank: 9, head: 19, length: 72 }).chosen.code, 'L');
});
test('a gap proposes an available size with a warning', () => {
  const result = select(alternative);
  assert.equal(result.chosen.code, 'M');
  assert.match(result.warnings[0], /unavailable/);
});
test('explicit overrides are preserved or rejected, never silently changed', () => {
  const result = select(override);
  assert.equal(result.chosen.code, 'L');
  assert.match(result.warnings[0], /Manual/);
  assert.throws(() => select({ ...alternative, size: 'S' }), /unavailable/);
  assert.throws(() => select({ size: 'S' }), /too small/);
});
test('malformed geometry and unknown families fail closed', () => {
  for (const shank of [0, -1, null, NaN, Infinity, '4']) assert.throws(() => select({ shank }), /positive/);
  assert.throws(() => select({ head: 2 }), /Head diameter/);
  assert.throws(() => select({ family: 'constructor' }), /family/);
});
test('out-of-range inputs produce no BOM', () => {
  assert.throws(() => select(missing), /No catalog match/);
});
test('catalog search is case insensitive, ordered and literal except for *', () => {
  const search = term => S.records(selected).filter(row => S.matches(row, term));
  assert.equal(search('demo*02').length, 2);
  assert.equal(search('guide*sleeve*b').length, 1);
  assert.equal(search('sleeve*guide').length, 0);
  assert.equal(search('.*').length, 0);
});
test('missing and nonexistent revisions cannot enter a workspace', () => {
  assert.throws(() => stage({}), /revision/);
  assert.throws(() => stage({ ...picks, [selected.bom[0].id]: 'B' }), /revision/);
});
test('assembly names exclude markup, formulas and control characters', () => {
  for (const name of ['', '=A1', '<tag>', 'A,B', 'X\nY', 'A'.repeat(61)]) {
    assert.throws(() => S.stage(selected, name, picks));
  }
  assert.equal(S.stage(selected, 'Trial 2.0', picks).assembly, 'Trial 2.0');
});
test('exported CSV and CAD plan agree on revision and quantities', () => {
  const workspace = stage({ ...picks, [selected.bom[1].id]: 'B' });
  const rows = S.csv(workspace).trim().split('\r\n');
  assert.equal(rows.length, 6);
  assert.equal(rows[2], 'DEMO-IN-M-4-8-30,DEMO-IN-M-02,Guide sleeve,B,1');
  const plan = JSON.parse(JSON.stringify(S.handoff(workspace, 'SIM-0001')));
  assert.equal(plan.simulation, true);
  assert.equal(plan.replacements[1].revision, 'B');
  assert.equal(plan.replacements.reduce((n, item) => n + item.instances, 0), 6);
});
test('handoff requires a simulated number', () => {
  assert.throws(() => S.handoff(stage(picks), ''), /number/);
});
