import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { parseBackup } from '../shared/backup.js';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const designSystemScript = await readFile(new URL('../design-system/tokens.js', import.meta.url), 'utf8');
const avatarScript = await readFile(new URL('../design-system/avatars.js', import.meta.url), 'utf8');
const moduleStart = html.indexOf('<script type="module">') + '<script type="module">'.length;
const appScript = html.slice(moduleStart, html.lastIndexOf('</script>')).replace(/^import .*;$/gm, '');

function element() {
  const classes = new Set();
  return {
    style: {}, dataset: {}, attributes: {}, innerHTML: '', textContent: '', inert: false,
    classList: {
      add(...names) { names.forEach(name => classes.add(name)); },
      remove(...names) { names.forEach(name => classes.delete(name)); },
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      contains(name) { return classes.has(name); }
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    append() {},
    appendChild() {},
    remove() {},
    focus() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  };
}

function launch({ saved = null, fetch = async () => { throw new Error('Unexpected request'); } } = {}) {
  const nodes = { '#app': element(), '.fab': element(), '#layer': element() };
  const values = new Map(saved === null ? [] : [['hisaab-final.v1', saved]]);
  const faults = { writes: false };
  const storage = {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { if (faults.writes) throw new Error('Storage full'); values.set(key, value); },
    removeItem(key) { values.delete(key); }
  };
  const document = {
    body: element(), head: element(), documentElement: element(),
    querySelector(selector) { return nodes[selector] || null; },
    querySelectorAll() { return []; },
    getElementById() { return element(); },
    createElement() { return element(); },
    addEventListener() {}
  };
  const window = {};
  window.top = window;
  const context = {
    document, localStorage: storage, navigator: { onLine: true }, location: { hash: '', protocol: 'https:', pathname: '/', search: '' },
    matchMedia() { return { matches: false }; }, addEventListener() {}, setTimeout() { return 1; }, clearTimeout() {},
    requestAnimationFrame() {}, crypto: webcrypto, fetch, window, history: { state: null, replaceState() {} },
    URLSearchParams, console, parseBackup
  };
  vm.runInNewContext(designSystemScript, context);
  vm.runInNewContext(avatarScript, context);
  vm.runInNewContext(`${appScript}\nglobalThis.testApp={S,A,load,save,replaceDeviceCopy,hasLocalData,applyCloudPayload,balOf,abal,tots,openDebts,setTransfer:id=>{XF={id}},setSpending:id=>{SP={id}},cacheCloudSession,syncCloud,setConflict:value=>{CLOUD_CONFLICT=value},cloudState:()=>({revision:CLOUD_REV,linked:CLOUD_LINKED})};`, context);
  return { app: context.testApp, nodes, storage, faults };
}

test('frontend loads the extracted design system assets', async () => {
  assert.match(html, /href="design-system\/components\.css"/);
  assert.match(html, /src="design-system\/tokens\.js"/);
  const design = { window: {} };
  vm.runInNewContext(designSystemScript, design);
  assert.equal(design.window.HisaabDesign.TOK.color.light.bg, '#ffffff');
  assert.match(design.window.HisaabDesign.ic('plus'), /<svg/);
  const css = await readFile(new URL('../design-system/components.css', import.meta.url), 'utf8');
  assert.match(css, /prefers-reduced-motion/);
});

test('fresh install offers optional sample data and keeps the new choice after reload', () => {
  const first = launch();
  assert.match(first.nodes['#app'].innerHTML, /Explore sample data/);
  assert.equal(first.nodes['.fab'].style.display, 'none');
  assert.equal(JSON.parse(first.storage.getItem('hisaab-final.v1')).onboarded, false);

  const reloaded = launch({ saved: first.storage.getItem('hisaab-final.v1') });
  assert.match(reloaded.nodes['#app'].innerHTML, /Explore sample data/);
});

test('existing saved Hisaab data skips onboarding', () => {
  const existing = JSON.stringify({ people: [{ id: 'p1', name: 'Existing friend' }], tx: [], accts: [] });
  const { app, nodes } = launch({ saved: existing });
  assert.equal(app.S.onboarded, true);
  assert.match(nodes['#app'].innerHTML, /Existing friend/);
  assert.doesNotMatch(nodes['#app'].innerHTML, /Explore sample data/);
});

test('malformed or partially invalid saved data is kept intact behind recovery', () => {
  const invalidEntry = JSON.stringify({ people: [{ id: 'p', name: 'Kept' }], tx: [{ id: 't', pid: 'missing', k: 'lent', a: 100, d: '2026-01-01' }] });
  for (const saved of ['{broken', invalidEntry, '{"people":[]}']) {
    const { app, nodes, storage } = launch({ saved });
    assert.equal(storage.getItem('hisaab-final.v1'), saved);
    assert.match(nodes['#app'].innerHTML, /Your records need a check/);
    assert.throws(() => app.save(), /needs recovery/);
    assert.equal(storage.getItem('hisaab-final.v1'), saved);
  }
});

test('a failed local save rolls back records and stops the success path', () => {
  const { app, storage, faults } = launch();
  const original = storage.getItem('hisaab-final.v1');
  faults.writes = true;
  assert.throws(() => app.A.freshStart(), /not saved/);
  assert.equal(storage.getItem('hisaab-final.v1'), original);
  assert.equal(app.S.onboarded, false);
  faults.writes = false;
  app.A.freshStart();
  assert.equal(JSON.parse(storage.getItem('hisaab-final.v1')).onboarded, true);
});

test('welcome choices create either a clean start or optional sample data', () => {
  const fresh = launch();
  fresh.app.A.freshStart();
  assert.equal(fresh.app.S.people.length, 0);
  assert.match(fresh.nodes['#app'].innerHTML, /Add a person/);

  const sample = launch();
  sample.app.A.demoFirst();
  assert.equal(sample.app.S.people.length, 6);
  assert.equal(sample.app.S.onboarded, true);
});

test('demo edits never persist and leaving demo restores the real device state', async () => {
  const saved = await readFile(new URL('./fixtures/representative.json', import.meta.url), 'utf8');
  const { app, storage } = launch({ saved });
  app.A.demo();
  assert.equal(app.S.people.length, 6);
  app.S.people[0].name = 'Changed sample';
  app.save();
  assert.equal(storage.getItem('hisaab-final.v1'), saved);
  app.A.leaveDemo();
  assert.deepEqual(JSON.parse(JSON.stringify(app.S)), JSON.parse(saved));
});

test('restore validates first, preserves the previous bytes, and pauses cloud sync', async () => {
  const saved = await readFile(new URL('./fixtures/representative.json', import.meta.url), 'utf8');
  const { app, storage, faults } = launch({ saved });
  assert.throws(() => app.replaceDeviceCopy('{broken', 'test'));
  assert.equal(storage.getItem('hisaab-final.v1'), saved);
  assert.equal(storage.getItem('hisaab-recovery.v1'), null);
  const replacement = JSON.stringify({ people: [], tx: [], accts: [], xf: [], sp: [] });
  faults.writes = true;
  assert.throws(() => app.replaceDeviceCopy(replacement, 'test'));
  assert.equal(storage.getItem('hisaab-final.v1'), saved);
  faults.writes = false;
  app.replaceDeviceCopy(replacement, 'Before test restore');
  assert.equal(JSON.parse(storage.getItem('hisaab-recovery.v1'))[0].raw, saved);
  assert.equal(JSON.parse(storage.getItem('hisaab-cloud.v1')).linked, false);
  assert.equal(app.S.tx.length, 0);
});

test('forgotten PIN help never erases financial records', async () => {
  const saved = await readFile(new URL('./fixtures/representative.json', import.meta.url), 'utf8');
  const { app, storage } = launch({ saved });
  app.A.lkf({ dataset: { armed: '1' } });
  assert.equal(storage.getItem('hisaab-final.v1'), saved);
  assert.equal(app.S.tx.length, 5);
});

test('finance totals reconcile after restore and delete/undo across each record kind', async () => {
  const saved = await readFile(new URL('./fixtures/representative.json', import.meta.url), 'utf8');
  const { app, storage } = launch({ saved });
  const plain = value => JSON.parse(JSON.stringify(value));
  const original = () => {
    assert.deepEqual(plain(app.balOf()), { p1: 61284, p2: -40000 });
    assert.deepEqual(plain(app.abal()), { cash: 952605, bank: 2015000 });
    assert.deepEqual(plain(app.tots(app.balOf())), { g: 61284, o: 40000 });
    assert.equal(app.openDebts(app.S.people[0], 61284)[0].left, 61284);
  };
  original();
  app.A.delt({ dataset: { id: 't1', armed: '1' } });
  assert.equal(app.balOf().p1, -38766);
  app.A.undo();
  original();
  app.setTransfer('x1'); app.A.delx();
  assert.deepEqual(plain(app.abal()), { cash: 927605, bank: 2040000 });
  app.A.undo(); original();
  app.setSpending('s1'); app.A.delsp();
  assert.equal(app.abal().cash, 964950);
  app.A.undo(); original();
  const restored = launch({ saved: storage.getItem('hisaab-final.v1') });
  assert.deepEqual(plain(restored.app.balOf()), plain(app.balOf()));
  assert.deepEqual(plain(restored.app.abal()), plain(app.abal()));
});

test('first cloud sync uploads local data with revision zero and enables sync', async () => {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    if (options.method === 'PUT') return { ok: true, status: 200, json: async () => ({ revision: 1 }) };
    return { ok: true, status: 200, json: async () => ({ payload: null, revision: 0 }) };
  };
  const { app } = launch({ fetch });
  app.cacheCloudSession({
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_in: 3600,
    user: { id: 'user-1', email: 'person@example.com' }
  });
  await app.syncCloud();
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, '/api/data');
  assert.deepEqual(JSON.parse(calls[1].options.body).expectedRevision, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(app.cloudState())), { revision: 1, linked: true });
});

test('sync restores an existing cloud copy when the device has no user data', async () => {
  const payload = {
    people: [{ id: 'p1', name: 'Cloud friend', seed: 2 }],
    tx: [], accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 0 }],
    xf: [], sp: [], theme: 'dark', onboarded: true, la: 'cash'
  };
  const { app, nodes } = launch({ fetch: async () => ({
    ok: true, status: 200, json: async () => ({ payload, revision: 7, updated_at: '2026-12-01T00:00:00Z' })
  }) });
  app.cacheCloudSession({
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_in: 3600,
    user: { id: 'user-1', email: 'person@example.com' }
  });
  await app.syncCloud();
  assert.equal(app.S.people[0].name, 'Cloud friend');
  assert.deepEqual(JSON.parse(JSON.stringify(app.cloudState())), { revision: 7, linked: true });
  assert.match(nodes['#app'].innerHTML, /Cloud friend/);
});

test('cloud sync asks before replacing an accounts-only device', async () => {
  const saved = JSON.stringify({ people: [], tx: [], accts: [{ id: 'bank', name: 'Savings', type: 'bank', open: 1234500 }] });
  const payload = { people: [], tx: [], accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 0 }], xf: [], sp: [] };
  const { app, storage } = launch({ saved, fetch: async () => ({
    ok: true, status: 200, json: async () => ({ payload, revision: 2 })
  }) });
  app.cacheCloudSession({ access_token: 'test', refresh_token: 'test', expires_in: 3600, user: { id: 'user-1' } });
  await app.syncCloud();
  assert.equal(app.S.accts[0].name, 'Savings');
  assert.equal(app.S.accts[0].open, 1234500);
  assert.equal(JSON.parse(storage.getItem('hisaab-final.v1')).accts[0].open, 1234500);
  assert.equal(app.cloudState().linked, false);
});

test('conflict choices keep the selected copy and advance its revision', async () => {
  const calls = [];
  const payload = {
    people: [{ id: 'cloud', name: 'Cloud friend', seed: 3 }],
    tx: [], accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 0 }],
    xf: [], sp: [], theme: 'auto', onboarded: true
  };
  const { app, nodes } = launch({ fetch: async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => ({ revision: 9 }) };
  } });
  app.cacheCloudSession({
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_in: 3600,
    user: { id: 'user-1', email: 'person@example.com' }
  });
  app.setConflict({ payload, revision: 8 });
  await app.A.cloudKeepLocal();
  assert.equal(JSON.parse(calls[0].options.body).expectedRevision, 8);
  assert.deepEqual(JSON.parse(JSON.stringify(app.cloudState())), { revision: 9, linked: true });

  app.setConflict({ payload, revision: 9 });
  app.A.cloudUseRemote();
  assert.equal(app.S.people[0].name, 'Cloud friend');
  assert.match(nodes['#app'].innerHTML, /Cloud friend/);
});
