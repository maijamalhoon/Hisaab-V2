import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const context = { window: {} };
vm.runInNewContext(await readFile(new URL('../data/backup.js', import.meta.url), 'utf8'), context);
const { parse } = context.window.HisaabBackup;
const raw = await readFile(new URL('./fixtures/representative.json', import.meta.url), 'utf8');
const fixture = JSON.parse(raw);
const plain = value => JSON.parse(JSON.stringify(value));

test('backup round trip preserves every record, ID, date, amount, seed and legacy account', () => {
  const restored = parse(JSON.stringify(parse(raw)));
  assert.deepEqual(plain(restored), fixture);
  assert.equal(restored.tx[4].ac, '');
});

test('legacy backups without optional collections remain readable', () => {
  const restored = parse(JSON.stringify({ people: [{ id: 'p', name: 'Legacy' }], tx: [] }), { theme: 'auto', v: 2 });
  assert.equal(restored.onboarded, true);
  assert.deepEqual(plain(restored.accts), []);
});

test('invalid records are rejected without discarding valid siblings or modifying input', () => {
  for (const change of [
    data => { data.tx[0].a = 1.5; },
    data => { data.tx[0].pid = 'missing'; },
    data => { data.tx[0].ac = 'missing'; },
    data => { data.tx[0].d = '2026-02-30'; },
    data => { data.tx.push({ ...data.tx[0] }); },
    data => { data.xf[0].t = data.xf[0].f; },
    data => { data.v = 99; }
  ]) {
    const data = structuredClone(fixture);
    change(data);
    const original = JSON.stringify(data);
    assert.throws(() => parse(original));
    assert.equal(JSON.stringify(data), original);
  }
});

test('long text and unknown fields survive instead of being silently truncated', () => {
  const data = { ...fixture, extra: { preserved: true } };
  data.people = [{ ...fixture.people[0], name: 'A'.repeat(75) }, fixture.people[1]];
  assert.deepEqual(plain(parse(JSON.stringify(data))), data);
  assert.throws(() => parse('{broken'), /original contents have been kept/);
});
