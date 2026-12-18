import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import authHandler from '../api/auth.js';
import configHandler from '../api/config.js';
import dataHandler from '../api/data.js';

const originalFetch = globalThis.fetch;
const originalEnv = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY
};

function response() {
  return {
    code: 200,
    headers: {},
    body: null,
    status(code) { this.code = code; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    json(value) { this.body = value; return this; }
  };
}

function request(method, { body, token } = {}) {
  return { method, body, headers: token ? { authorization: `Bearer ${token}` } : {} };
}

function useSupabaseEnv() {
  process.env.SUPABASE_URL = 'https://project.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('config endpoint reports missing setup without exposing secrets', async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  const res = response();
  configHandler(request('GET'), res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { configured: false });
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('authentication rejects weak credentials before contacting Supabase', async () => {
  useSupabaseEnv();
  globalThis.fetch = () => { throw new Error('Should not make a request'); };
  const res = response();
  await authHandler(request('POST', { body: { action: 'signup', email: 'person@example.com', password: 'short' } }), res);
  assert.equal(res.code, 400);
  assert.match(res.body.error, /8 characters/);
});

test('authentication reports malformed JSON as a client error', async () => {
  const res = response();
  await authHandler(request('POST', { body: '{"action":' }), res);
  assert.equal(res.code, 400);
  assert.equal(res.body.error, 'Invalid JSON request body.');
});

test('password update uses the authenticated Supabase user endpoint', async () => {
  useSupabaseEnv();
  let upstream;
  globalThis.fetch = async (url, options) => {
    upstream = { url: String(url), options };
    return Response.json({ id: 'user-1' });
  };
  const res = response();
  await authHandler(request('POST', { body: { action: 'updatePassword', accessToken: 'user-jwt', password: 'a-strong-password' } }), res);
  assert.equal(res.code, 200);
  assert.match(upstream.url, /auth\/v1\/user$/);
  assert.equal(upstream.options.method, 'PUT');
  assert.equal(upstream.options.headers.Authorization, 'Bearer user-jwt');
  assert.deepEqual(JSON.parse(upstream.options.body), { password: 'a-strong-password' });
});

test('email confirmation verifies the callback token with Supabase', async () => {
  useSupabaseEnv();
  let upstream;
  globalThis.fetch = async (url, options) => {
    upstream = { url: String(url), options };
    return Response.json({ id: 'user-1', email: 'person@example.com' });
  };
  const res = response();
  await authHandler(request('POST', { body: { action: 'user', accessToken: 'callback-token' } }), res);
  assert.equal(res.code, 200);
  assert.match(upstream.url, /auth\/v1\/user$/);
  assert.equal(upstream.options.method, 'GET');
  assert.equal(upstream.options.headers.Authorization, 'Bearer callback-token');
});

test('data endpoint requires a bearer token', async () => {
  useSupabaseEnv();
  const res = response();
  await dataHandler(request('GET'), res);
  assert.equal(res.code, 401);
});

test('data reads are authenticated and scoped to the Supabase user', async () => {
  useSupabaseEnv();
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('/auth/v1/user')) return Response.json({ id: 'user-1' });
    return Response.json([{ payload: { people: [], tx: [], accts: [], xf: [], sp: [] }, revision: 3, updated_at: '2026-01-01T00:00:00Z' }]);
  };
  const res = response();
  await dataHandler(request('GET', { token: 'user-jwt' }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.revision, 3);
  assert.match(calls[1].url, /user_id=eq\.user-1/);
  assert.equal(calls[1].options.headers.Authorization, 'Bearer user-jwt');
  assert.equal(calls[1].options.headers.apikey, 'test-anon-key');
});

test('data writes validate payload and use revision-checked RPC', async () => {
  useSupabaseEnv();
  let write;
  globalThis.fetch = async (url, options) => {
    if (String(url).includes('/auth/v1/user')) return Response.json({ id: 'user-1' });
    write = { url: String(url), options };
    return Response.json(4);
  };
  const payload = { people: [], tx: [], accts: [], xf: [], sp: [] };
  const res = response();
  await dataHandler(request('PUT', { token: 'user-jwt', body: { payload, expectedRevision: 3 } }), res);
  assert.equal(res.code, 200);
  assert.equal(res.body.revision, 4);
  assert.match(write.url, /rpc\/save_hisaab_data$/);
  assert.deepEqual(JSON.parse(write.options.body), { p_payload: payload, p_expected_revision: 3 });
});

test('data writes reject malformed or oversized payloads before database writes', async () => {
  useSupabaseEnv();
  let databaseWrites = 0;
  globalThis.fetch = async url => {
    if (String(url).includes('/auth/v1/user')) return Response.json({ id: 'user-1' });
    databaseWrites++;
    return Response.json(1);
  };
  const malformed = response();
  await dataHandler(request('PUT', { token: 'user-jwt', body: { payload: { people: [] }, expectedRevision: 0 } }), malformed);
  assert.equal(malformed.code, 400);
  const oversized = response();
  await dataHandler(request('PUT', { token: 'user-jwt', body: { payload: { people: [], tx: [], accts: [], xf: [], sp: [], note: 'x'.repeat(1_000_001) }, expectedRevision: 0 } }), oversized);
  assert.equal(oversized.code, 413);
  assert.equal(databaseWrites, 0);
});

test('stale cloud writes return a conflict instead of overwriting newer data', async () => {
  useSupabaseEnv();
  globalThis.fetch = async url => String(url).includes('/auth/v1/user')
    ? Response.json({ id: 'user-1' })
    : Response.json({ code: '40001', message: 'revision_conflict' }, { status: 400 });
  const res = response();
  await dataHandler(request('PUT', { token: 'user-jwt', body: { payload: { people: [], tx: [], accts: [], xf: [], sp: [] }, expectedRevision: 1 } }), res);
  assert.equal(res.code, 409);
  assert.match(res.body.error, /changed on another device/);
});
