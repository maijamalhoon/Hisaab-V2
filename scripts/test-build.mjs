import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
assert.equal(manifest.name, 'Hisaab');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.start_url, '/#/app');
for (const size of ['192x192', '512x512']) {
  const icon = manifest.icons.find((icon) => icon.sizes === size);
  assert.ok(icon);
  assert.ok(existsSync(join('dist', icon.src)));
}
const calls = { precache: [], routes: [], claimed: false, cleanup: false };
const worker = {
  clientsClaim() {
    calls.claimed = true;
  },
  precacheAndRoute(entries) {
    calls.precache.push(...entries);
  },
  cleanupOutdatedCaches() {
    calls.cleanup = true;
  },
  createHandlerBoundToURL(url) {
    return { url };
  },
  NavigationRoute: class {
    constructor(handler, options) {
      this.handler = handler;
      this.options = options;
    }
  },
  registerRoute(route) {
    calls.routes.push(route);
  },
};
const define = (_dependencies, factory) => factory(worker);
const self = { define, addEventListener() {}, skipWaiting() {} };
vm.runInNewContext(readFileSync('dist/sw.js', 'utf8'), {
  self,
  define,
  URL,
  location: { href: 'http://127.0.0.1:4173/sw.js' },
});
assert.ok(calls.cleanup);
assert.ok(calls.precache.some((entry) => entry.url === 'index.html'));
assert.ok(calls.precache.some((entry) => entry.url.endsWith('.woff2')));
for (const entry of calls.precache) {
  assert.ok(existsSync(join('dist', entry.url)), `Missing cached asset: ${entry.url}`);
  assert.ok(!entry.url.startsWith('api/'));
}
assert.ok(
  calls.routes.some(
    (route) =>
      route.handler.url === '/index.html' &&
      route.options.denylist.some((pattern) => pattern.test('/api/records')),
  ),
);
const clientFiles = readdirSync('dist/assets').filter((name) => name.endsWith('.js'));
const localSecrets = existsSync('.env.local')
  ? readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .filter((line) => /^SUPABASE_(?:ANON_KEY|SERVICE_ROLE_KEY)=/.test(line))
      .map((line) => line.slice(line.indexOf('=') + 1))
      .filter(Boolean)
  : [];
for (const file of clientFiles) {
  const text = readFileSync(join('dist/assets', file), 'utf8');
  assert.ok(
    !text.includes('SUPABASE_SERVICE_ROLE_KEY'),
    'Server configuration must stay out of client bundles',
  );
  assert.ok(
    !text.includes('127.0.0.1:55431'),
    'The local database URL must not be compiled into the client',
  );
  for (const value of localSecrets)
    assert.ok(!text.includes(value), 'A local environment key appeared in a client bundle');
}
console.log(
  `PASS manifest, icons, ${calls.precache.length} existing precache assets, offline navigation policy and API exclusion`,
);
console.log(
  'This is a generated-worker contract check, not browser installation or offline end-to-end evidence.',
);
