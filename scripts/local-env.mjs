import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';

export function localStatus() {
  const result = execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' },
    },
  );
  return JSON.parse(result);
}

if (process.argv.includes('--enable-deletion')) {
  const env = readFileSync('.env.local', 'utf8');
  if (!/^SUPABASE_URL=http:\/\/127\.0\.0\.1:55431\r?$/m.test(env))
    throw new Error('Deletion tests require the isolated local Hisaab environment.');
  if (!/^SUPABASE_SERVICE_ROLE_KEY=/m.test(env)) {
    const status = localStatus(),
      key = status.SERVICE_ROLE_KEY || status.auth?.service_role_key;
    if (!key) throw new Error('Local server key unavailable.');
    appendFileSync('.env.local', `\nSUPABASE_SERVICE_ROLE_KEY=${key}\n`);
  }
  console.log(
    'Enabled server-only account deletion for the isolated local stack. No keys printed.',
  );
}
if (process.argv.includes('--write')) {
  if (existsSync('.env.local'))
    throw new Error('.env.local already exists. It has not been overwritten.');
  const status = localStatus();
  // CLI releases have used both flat env names and nested JSON status output.
  const url = status.API_URL || status.api?.url;
  const key = status.ANON_KEY || status.auth?.anon_key;
  if (url !== 'http://127.0.0.1:55431' || !key)
    throw new Error(
      `Unexpected local project configuration. Available fields: ${Object.keys(status).join(', ')}`,
    );
  writeFileSync(
    '.env.local',
    `SUPABASE_URL=${url}\nSUPABASE_ANON_KEY=${key}\nAPP_URL=http://127.0.0.1:5173\n`,
  );
  console.log('Configured the isolated local Hisaab API. No keys printed.');
}
