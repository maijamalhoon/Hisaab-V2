import { expect, it, vi } from 'vitest';
import fixture from '../../../test/fixtures/representative.json';
import { decode } from '../domain/model';
import { SYNC_KEY, SyncClient, fingerprint } from './sync';
function disk() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) || null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    map,
  };
}
const data = () => decode(JSON.stringify(fixture));
it('asks before replacing a differing cloud copy, including accounts-only devices', async () => {
  const request = vi.fn().mockResolvedValue({ payload: data(), revision: 2 }),
    store = disk();
  const device = data();
  device.people = [];
  device.tx = [];
  expect((await new SyncClient(store, request).connect('u1', device)).kind).toBe('review');
  expect(request).toHaveBeenCalledTimes(1);
});
it('queues local changes against the linked revision and stops if the cloud changed', async () => {
  const store = disk(),
    original = data();
  store.setItem(
    SYNC_KEY,
    JSON.stringify({
      userId: 'u1',
      linked: true,
      revision: 2,
      fingerprint: await fingerprint(original),
    }),
  );
  const next = { ...original, theme: 'dark' as const },
    request = vi
      .fn()
      .mockResolvedValueOnce({ payload: original, revision: 2 })
      .mockResolvedValueOnce({ revision: 3 });
  expect(await new SyncClient(store, request).connect('u1', next)).toEqual({
    kind: 'synced',
    revision: 3,
  });
  expect(request).toHaveBeenLastCalledWith('PUT', { payload: next, expectedRevision: 2 });
  const conflict = vi.fn().mockResolvedValue({ payload: original, revision: 4 });
  // Everything here is already saved at revision 3, so the newer copy can be taken safely.
  expect((await new SyncClient(store, conflict).connect('u1', next)).kind).toBe('newer');
  // An edit that is not saved yet needs a visible choice.
  expect(
    (await new SyncClient(store, conflict).connect('u1', { ...next, theme: 'light' })).kind,
  ).toBe('review');
  expect(conflict).toHaveBeenCalledTimes(2);
});
it('does not upload automatically when the signed-in account changes', async () => {
  const store = disk();
  store.setItem(
    SYNC_KEY,
    JSON.stringify({ userId: 'u1', linked: true, revision: 2, fingerprint: 'old' }),
  );
  const original = data(),
    request = vi.fn().mockResolvedValue({ payload: original, revision: 2 });
  expect(
    (await new SyncClient(store, request).connect('u2', { ...original, theme: 'dark' })).kind,
  ).toBe('review');
  expect(request).toHaveBeenCalledTimes(1);
});
it('rechecks the reviewed copy and links only after the local write succeeds', async () => {
  const original = data(),
    cloud = { payload: original, revision: 2, legacy: false },
    store = disk();
  const request = vi.fn().mockResolvedValue(cloud),
    apply = vi.fn(() => {
      throw new Error('Device quota');
    });
  await expect(new SyncClient(store, request).useCloud('u1', cloud, apply)).rejects.toThrow(
    'Device quota',
  );
  expect(store.map.has(SYNC_KEY)).toBe(false);
  const changed = vi.fn().mockResolvedValue({ ...cloud, revision: 3 });
  await expect(new SyncClient(store, changed).useCloud('u1', cloud, apply)).rejects.toThrow(
    /changed during review/,
  );
  expect(apply).toHaveBeenCalledTimes(1);
});

it('cannot re-enable sync after a restore or pause during an in-flight request', async () => {
  const store = disk(),
    original = data();
  const request = vi
    .fn()
    .mockResolvedValueOnce({ payload: null, revision: 0 })
    .mockImplementationOnce(async () => {
      store.setItem(
        SYNC_KEY,
        JSON.stringify({ userId: '', revision: 0, fingerprint: '', linked: false }),
      );
      return { revision: 1 };
    });
  await expect(new SyncClient(store, request).connect('u1', original)).rejects.toThrow(
    /paused while/,
  );
  expect(JSON.parse(store.getItem(SYNC_KEY)!).linked).toBe(false);
});

it('preserves a reviewed cloud copy before replacing it with the device', async () => {
  const store = disk(),
    cloud = { payload: data(), revision: 2, legacy: false },
    preserve = vi.fn(() => {
      throw new Error('Recovery storage full');
    });
  const request = vi.fn().mockResolvedValue(cloud),
    device = { ...data(), theme: 'dark' as const };
  await expect(
    new SyncClient(store, request).useDevice('u1', cloud, device, preserve),
  ).rejects.toThrow('Recovery storage full');
  expect(request).toHaveBeenCalledTimes(1);
  expect(store.map.size).toBe(0);
});

it('will not apply an unreviewed copy changed during a legacy import', async () => {
  const reviewed = { payload: data(), revision: 0, legacy: true },
    apply = vi.fn();
  const request = vi
    .fn()
    .mockResolvedValueOnce(reviewed)
    .mockResolvedValueOnce({ revision: 1 })
    .mockResolvedValueOnce({ payload: { ...data(), theme: 'dark' }, revision: 2, legacy: false });
  await expect(new SyncClient(disk(), request).useCloud('u1', reviewed, apply)).rejects.toThrow(
    /changed during import/,
  );
  expect(apply).not.toHaveBeenCalled();
});
