import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { localStatus } from './local-env.mjs';

const status = localStatus();
const origin = status.API_URL || status.api?.url;
const anon = status.ANON_KEY || status.auth?.anon_key;
const admin = status.SERVICE_ROLE_KEY || status.auth?.service_role_key;
const mail = status.INBUCKET_URL || status.MAILPIT_URL || status.mailpit?.url;
assert.equal(
  origin,
  'http://127.0.0.1:55431',
  'This test runs only against the isolated Hisaab stack.',
);
assert.ok(admin && anon && mail, 'The local Auth and mail services must be available.');
const app = 'http://127.0.0.1:5173',
  created = [];
const password = `Test-${randomUUID()}-9!`,
  email = `hisaab-${randomUUID()}@example.test`;
const fixture = JSON.parse(readFileSync('test/fixtures/representative.json', 'utf8'));
let checks = 0;
function pass(label) {
  checks++;
  console.log(`PASS ${label}`);
}
async function request(url, { method = 'GET', body, token, key = anon, redirect } = {}) {
  const response = await fetch(url, {
    method,
    redirect,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.headers.get('content-type')?.includes('json')
    ? await response.json()
    : null;
  return { response, data };
}
const auth = (action, fields = {}) =>
  request(`${app}/api/auth`, { method: 'POST', body: { action, ...fields } });
const db = (path, options) => request(`${origin}/rest/v1/${path}`, options);
async function emailLink() {
  // Mailpit is local-only. Select only the disposable test recipient.
  for (let attempt = 0; attempt < 20; attempt++) {
    const listing = await fetch(`${mail}/api/v1/messages`).then((r) => r.json());
    const item = listing.messages?.find((m) => m.To?.some((to) => to.Address === email));
    if (item) {
      const message = await fetch(`${mail}/api/v1/message/${item.ID}`).then((r) => r.json());
      const link = message.HTML?.match(/href="([^"]+)"/)?.[1]?.replaceAll('&amp;', '&');
      if (link) {
        assert.equal(new URL(link).origin, origin);
        return link;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The disposable user’s confirmation email did not arrive.');
}
async function verifyLink(link, type) {
  const response = await fetch(link, { redirect: 'manual' });
  const redirect = response.headers.get('location');
  assert.ok(redirect, 'Auth must return an email callback.');
  assert.equal(new URL(redirect).origin, app);
  const params = new URL(redirect).hash.slice(1),
    session = Object.fromEntries(new URLSearchParams(params));
  assert.ok(session.access_token, 'The verified callback must contain a session.');
  if (type) assert.equal(session.type, type);
  return session;
}
try {
  const config = await request(`${app}/api/config`);
  assert.equal(config.data.configured, true);
  const signup = await auth('signup', { email, password });
  assert.equal(signup.response.status, 200);
  assert.ok(signup.data.id);
  created.push(signup.data.id);
  assert.equal(signup.data.access_token, undefined);
  pass('signup requires email confirmation');
  const blocked = await auth('signin', { email, password });
  assert.equal(blocked.response.status, 400);
  pass('unconfirmed sign-in is rejected');
  const firstSession = await verifyLink(await emailLink(), 'signup');
  const verified = await auth('user', { accessToken: firstSession.access_token });
  assert.equal(verified.data.id, created[0]);
  pass('real local email confirmation and verified session');
  const signin = await auth('signin', { email, password });
  assert.equal(signin.response.status, 200);
  let session = signin.data;
  pass('password sign-in');
  const refresh = await auth('refresh', { refreshToken: session.refresh_token });
  assert.equal(refresh.response.status, 200);
  assert.ok(refresh.data.access_token);
  session = refresh.data;
  pass('session refresh');
  const second = await request(`${origin}/auth/v1/admin/users`, {
    method: 'POST',
    key: admin,
    token: admin,
    body: { email: `hisaab-${randomUUID()}@example.test`, password, email_confirm: true },
  });
  assert.ok(second.data.id);
  created.push(second.data.id);
  const other = await auth('signin', { email: second.data.email, password });
  assert.equal(other.response.status, 200);
  const write = await request(`${app}/api/data`, {
    method: 'PUT',
    token: session.access_token,
    body: { payload: fixture, expectedRevision: 0 },
  });
  assert.equal(write.response.status, 200);
  assert.equal(write.data.revision, 1);
  pass('owner writes through the real API');
  const read = await request(`${app}/api/data`, { token: session.access_token });
  assert.deepEqual(read.data.payload, fixture);
  pass('lossless database round trip');
  const cross = await db(`hisaab_data?select=payload&user_id=eq.${created[0]}`, {
    token: other.data.access_token,
  });
  assert.equal(cross.response.status, 200);
  assert.deepEqual(cross.data, []);
  const spoof = await db('hisaab_data', {
    method: 'POST',
    token: other.data.access_token,
    body: { user_id: created[0], payload: fixture },
  });
  assert.equal(spoof.response.status, 403);
  pass('RLS denies cross-user reads and ownership spoofing');
  const anonymous = await db('hisaab_data?select=payload');
  assert.ok(
    anonymous.response.status === 401 ||
      (anonymous.response.status === 200 && anonymous.data.length === 0),
  );
  pass('anonymous records remain private');
  const stale = await request(`${app}/api/data`, {
    method: 'PUT',
    token: session.access_token,
    body: { payload: { ...fixture, people: [] }, expectedRevision: 0 },
  });
  assert.equal(stale.response.status, 400); // Invalid references are rejected before SQL.
  const conflict = await request(`${app}/api/data`, {
    method: 'PUT',
    token: session.access_token,
    body: { payload: fixture, expectedRevision: 0 },
  });
  assert.equal(conflict.response.status, 409);
  pass('stale revisions cannot overwrite saved data');
  const beforeImport = await request(`${app}/api/records`, { token: session.access_token });
  assert.equal(beforeImport.response.status, 200);
  assert.equal(beforeImport.data.legacy, true);
  assert.equal(beforeImport.data.revision, 0);
  assert.deepEqual(beforeImport.data.payload, fixture);
  const imported = await request(`${app}/api/records`, {
    method: 'POST',
    token: session.access_token,
    body: { action: 'importLegacy' },
  });
  assert.equal(imported.response.status, 200);
  assert.equal(imported.data.revision, 1);
  const normalized = await request(`${app}/api/records`, { token: session.access_token });
  assert.equal(normalized.data.legacy, false);
  assert.deepEqual(normalized.data.payload, fixture);
  pass('normalized API imports a reviewed legacy copy without changing its records');
  const savedNormalized = await request(`${app}/api/records`, {
    method: 'PUT',
    token: session.access_token,
    body: { payload: { ...fixture, theme: 'dark' }, expectedRevision: 1, user_id: second.data.id },
  });
  assert.equal(savedNormalized.response.status, 200);
  assert.equal(savedNormalized.data.revision, 2);
  const otherRecords = await request(`${app}/api/records`, { token: other.data.access_token });
  assert.equal(otherRecords.data.payload, null);
  const normalizedConflict = await request(`${app}/api/records`, {
    method: 'PUT',
    token: session.access_token,
    body: { payload: fixture, expectedRevision: 1 },
  });
  assert.equal(normalizedConflict.response.status, 409);
  const deniedRecords = await request(`${app}/api/records`);
  assert.equal(deniedRecords.response.status, 401);
  pass('normalized API enforces ownership, authentication and revision conflicts');
  const reset = await auth('resetPassword', { email });
  assert.equal(reset.response.status, 200);
  const recovery = await verifyLink(await emailLink(), 'recovery');
  const newPassword = `New-${randomUUID()}-9!`;
  const changed = await auth('updatePassword', {
    accessToken: recovery.access_token,
    password: newPassword,
  });
  assert.equal(changed.response.status, 200);
  const old = await auth('signin', { email, password });
  assert.equal(old.response.status, 400);
  const updated = await auth('signin', { email, password: newPassword });
  assert.equal(updated.response.status, 200);
  pass('real email password recovery and password replacement');
  const logout = await auth('signout', { accessToken: updated.data.access_token });
  assert.equal(logout.response.status, 200);
  const revoked = await auth('refresh', { refreshToken: updated.data.refresh_token });
  assert.equal(revoked.response.status, 400);
  pass('sign-out revokes the refresh session');
  const deletionSession = await auth('signin', { email, password: newPassword });
  const wrongDeletion = await request(`${app}/api/account`, {
    method: 'DELETE',
    token: deletionSession.data.access_token,
    body: { password: 'wrong-password', confirmation: 'DELETE' },
  });
  assert.equal(wrongDeletion.response.status, 403);
  const deletion = await request(`${app}/api/account`, {
    method: 'DELETE',
    token: deletionSession.data.access_token,
    body: { password: newPassword, confirmation: 'DELETE', user_id: second.data.id },
  });
  assert.equal(deletion.response.status, 200);
  assert.equal(deletion.data.deleted, true);
  created.splice(created.indexOf(signup.data.id), 1);
  const gone = await auth('user', { accessToken: deletionSession.data.access_token });
  assert.equal(gone.response.status, 403);
  const remainingUser = await request(`${origin}/auth/v1/admin/users/${second.data.id}`, {
    key: admin,
    token: admin,
  });
  assert.equal(remainingUser.response.status, 200);
  pass('reauthenticated deletion removes only its owner and rejects the former session');
  console.log(`Verified ${checks} real local Auth/API/RLS checks. No hosted project used.`);
} finally {
  for (const id of created) {
    const removed = await request(`${origin}/auth/v1/admin/users/${id}`, {
      method: 'DELETE',
      key: admin,
      token: admin,
    });
    if (!removed.response.ok)
      throw new Error('A disposable local test user could not be cleaned up.');
  }
}
