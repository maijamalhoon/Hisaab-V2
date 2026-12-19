import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { localStatus } from './local-env.mjs';

const status = localStatus(),
  origin = status.API_URL || status.api?.url;
const anon = status.ANON_KEY || status.auth?.anon_key,
  admin = status.SERVICE_ROLE_KEY || status.auth?.service_role_key;
assert.equal(
  origin,
  'http://127.0.0.1:55431',
  'Database tests are limited to the isolated Hisaab stack.',
);
const created = [],
  fixture = JSON.parse(readFileSync('test/fixtures/representative.json', 'utf8'));
fixture.futureSetting = { preserved: true };
fixture.people[0].futureNote = 'A long name and unknown fields stay intact.';
let checks = 0;
const pass = (label) => {
  checks++;
  console.log(`PASS ${label}`);
};
async function request(path, { method = 'GET', token, key = anon, body } = {}) {
  const response = await fetch(`${origin}/${path}`, {
    method,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.status === 204 ? null : await response.json();
  return { status: response.status, data };
}
const rpc = (name, token, body = {}) =>
  request(`rest/v1/rpc/${name}`, { method: 'POST', token, body });
async function user() {
  const email = `hisaab-db-${randomUUID()}@example.test`,
    password = `Test-${randomUUID()}!`;
  const createdUser = await request('auth/v1/admin/users', {
    method: 'POST',
    key: admin,
    token: admin,
    body: { email, password, email_confirm: true },
  });
  assert.ok(createdUser.data.id, 'Disposable database user creation failed.');
  created.push(createdUser.data.id);
  const login = await request('auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(login.status, 200);
  return { id: createdUser.data.id, token: login.data.access_token };
}
try {
  const first = await user(),
    second = await user();
  const legacy = await rpc('save_hisaab_data', first.token, {
    p_payload: fixture,
    p_expected_revision: 0,
  });
  assert.equal(legacy.status, 200);
  const imported = await rpc('import_hisaab_legacy', first.token);
  assert.equal(imported.status, 200, imported.data?.message);
  assert.equal(imported.data, 1);
  const roundtrip = await rpc('read_hisaab_records', first.token);
  assert.equal(roundtrip.status, 200, roundtrip.data?.message);
  assert.deepEqual(roundtrip.data.payload, fixture);
  const twice = await rpc('import_hisaab_legacy', first.token);
  assert.equal(twice.data, 1);
  pass('lossless, ordered, idempotent legacy import');
  for (const [table, count] of [
    ['hisaab_people', 2],
    ['hisaab_accounts', 2],
    ['hisaab_entries', 5],
    ['hisaab_transfers', 1],
    ['hisaab_spending', 1],
  ]) {
    const rows = await request(`rest/v1/${table}?select=id`, { token: first.token });
    assert.equal(rows.status, 200);
    assert.equal(rows.data.length, count);
  }
  const entries = await request(
    'rest/v1/hisaab_entries?select=person_id,account_id,kind,amount_paisa',
    { token: first.token },
  );
  assert.equal(
    entries.data
      .filter((t) => t.person_id === 'p1')
      .reduce(
        (sum, t) => sum + (['lent', 'paid'].includes(t.kind) ? t.amount_paisa : -t.amount_paisa),
        0,
      ),
    61284,
  );
  assert.ok(entries.data.some((t) => t.account_id === null));
  pass('normalized counts, integer amounts and legacy unlinked entries reconcile');
  for (const table of [
    'hisaab_ledger_state',
    'hisaab_people',
    'hisaab_accounts',
    'hisaab_entries',
    'hisaab_transfers',
    'hisaab_spending',
  ]) {
    const cross = await request(`rest/v1/${table}?select=user_id&user_id=eq.${first.id}`, {
      token: second.token,
    });
    assert.equal(cross.status, 200);
    assert.deepEqual(cross.data, []);
    const anonymous = await request(`rest/v1/${table}?select=user_id`);
    assert.equal(anonymous.status, 401);
  }
  const spoof = await request('rest/v1/hisaab_people', {
    method: 'POST',
    token: second.token,
    body: { user_id: first.id, record: { id: 'spoof', name: 'Spoof' }, position: 1 },
  });
  assert.equal(spoof.status, 403);
  const foreign = await request('rest/v1/hisaab_entries', {
    method: 'POST',
    token: second.token,
    body: {
      user_id: second.id,
      record: { id: 'foreign', pid: 'p1', k: 'lent', a: 1, d: '2026-01-01' },
      position: 1,
    },
  });
  assert.equal(foreign.status, 409);
  pass('all normalized tables deny anonymous, cross-user and cross-owner references');
  for (const invalid of [
    { ...fixture, tx: fixture.tx.map((t, i) => (i ? t : { ...t, a: -1 })) },
    { ...fixture, tx: fixture.tx.map((t, i) => (i ? t : { ...t, d: '2026-02-30' })) },
    { ...fixture, tx: fixture.tx.map((t, i) => (i ? t : { ...t, pid: 'missing' })) },
    { ...fixture, people: [...fixture.people, fixture.people[0]] },
  ]) {
    const rejected = await rpc('save_hisaab_records', first.token, {
      p_payload: invalid,
      p_expected_revision: 1,
    });
    assert.ok(rejected.status >= 400);
    const after = await rpc('read_hisaab_records', first.token);
    assert.equal(after.data.revision, 1);
    assert.deepEqual(after.data.payload, fixture);
  }
  pass('failed amounts, dates, references and duplicate IDs roll back the whole write');
  const candidates = ['a', 'b'].map((label) =>
    rpc('save_hisaab_records', first.token, {
      p_payload: { ...fixture, marker: label },
      p_expected_revision: 1,
    }),
  );
  const race = await Promise.all(candidates);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  const current = await rpc('read_hisaab_records', first.token);
  assert.equal(current.data.revision, 2);
  assert.ok(['a', 'b'].includes(current.data.payload.marker));
  pass('concurrent writes serialize and reject the stale revision');
  const again = await rpc('import_hisaab_legacy', first.token);
  assert.equal(again.data, 2);
  const latest = await rpc('read_hisaab_records', first.token);
  assert.deepEqual(latest.data.payload, current.data.payload);
  pass('re-import cannot overwrite newer normalized records');
  const old = await request('rest/v1/hisaab_data?select=payload,revision', { token: first.token });
  assert.deepEqual(old.data[0].payload, fixture);
  assert.equal(old.data[0].revision, 1);
  const rollback = await rpc('save_hisaab_data', first.token, {
    p_payload: latest.data.payload,
    p_expected_revision: 1,
  });
  assert.equal(rollback.status, 200);
  const restored = await request('rest/v1/hisaab_data?select=payload', { token: first.token });
  assert.deepEqual(restored.data[0].payload, latest.data.payload);
  pass('latest normalized export restores through the preserved legacy path');
  const legacyShape = {
    people: [{ id: 'old', name: 'Older copy', seed: 7 }],
    tx: [{ id: 'entry', pid: 'old', k: 'lent', a: 123, d: '2024-02-29' }],
    extra: 'kept',
  };
  const older = await rpc('save_hisaab_records', second.token, {
    p_payload: legacyShape,
    p_expected_revision: 0,
  });
  assert.equal(older.status, 200);
  const olderRoundtrip = await rpc('read_hisaab_records', second.token);
  assert.deepEqual(olderRoundtrip.data.payload, legacyShape);
  pass('absent optional collections stay absent in legacy exports');
  console.log(`Verified ${checks} real normalized-database checks. No hosted database used.`);
} finally {
  for (const id of created) {
    const removed = await request(`auth/v1/admin/users/${id}`, {
      method: 'DELETE',
      token: admin,
      key: admin,
    });
    assert.equal(removed.status, 200, 'Disposable database user cleanup failed.');
  }
}
