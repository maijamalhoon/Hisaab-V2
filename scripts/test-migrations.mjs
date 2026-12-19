import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { localStatus } from './local-env.mjs';

const status = localStatus();
assert.equal(status.API_URL || status.api?.url, 'http://127.0.0.1:55431');
const container = 'supabase_db_hisaab_local';
const baseline = readFileSync('supabase/migrations/20261218000000_hisaab_data.sql', 'utf8');
const normalized = readFileSync(
  'supabase/migrations/20261219061417_normalized_personal_records.sql',
  'utf8',
);
const fixture = JSON.parse(readFileSync('test/fixtures/representative.json', 'utf8'));
const owner = randomUUID();
for (const withData of [false, true]) {
  const database = `hisaab_migration_check_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  let created = false;
  const run = (sql) =>
    execFileSync(
      'docker',
      [
        'exec',
        '-i',
        container,
        'psql',
        '-U',
        'postgres',
        '-d',
        database,
        '--single-transaction',
        '-v',
        'ON_ERROR_STOP=1',
        '-At',
        '--file=-',
      ],
      { encoding: 'utf8', input: sql, stdio: ['pipe', 'pipe', 'pipe'] },
    );
  try {
    execFileSync('docker', ['exec', container, 'createdb', '-U', 'postgres', database]);
    created = true;
    // Minimal Auth schema contract for migration compilation. Real Auth/RLS is
    // verified separately against the running Supabase services, not this shim.
    run(
      `create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`,
    );
    run(baseline);
    if (withData)
      run(
        `insert into auth.users values ('${owner}'); insert into public.hisaab_data(user_id,payload) values ('${owner}','${JSON.stringify(fixture).replaceAll("'", "''")}'::jsonb);`,
      );
    run(normalized);
    const count = run(
      "select count(*) from pg_class where relnamespace='public'::regnamespace and relname like 'hisaab_%' and relkind='r' and relrowsecurity;",
    ).trim();
    assert.equal(count, '7');
    if (withData) {
      const old = run(
        `select payload::text from public.hisaab_data where user_id='${owner}';`,
      ).trim();
      assert.deepEqual(JSON.parse(old), fixture);
      const imported = run(
        `set role authenticated; set request.jwt.claim.sub='${owner}'; select public.import_hisaab_legacy(); select public.read_hisaab_records()->'payload';`,
      )
        .trim()
        .split('\n')
        .at(-1);
      assert.deepEqual(JSON.parse(imported), fixture);
    }
    console.log(
      `PASS ${withData ? 'existing legacy records remain intact and import losslessly' : 'fresh schema migration applies with all seven tables protected by RLS'}`,
    );
  } catch (error) {
    if (error.stderr) console.error(error.stderr);
    throw error;
  } finally {
    if (created) execFileSync('docker', ['exec', container, 'dropdb', '-U', 'postgres', database]);
  }
}
console.log(
  'Migration compilation used disposable local databases. Real Auth/RLS checks are separate.',
);
