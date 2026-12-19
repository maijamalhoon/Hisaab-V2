import { describe, expect, it } from 'vitest';
import fixture from '../../../test/fixtures/representative.json';
import { DATA_KEY, RECOVERY_KEY, DeviceStore } from './device';
import { decode } from '../domain/model';

function storage(raw: string | null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(DATA_KEY, raw);
  let rejected = '';
  return {
    values,
    reject: (key: string) => {
      rejected = key;
    },
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key === rejected) throw new Error('QuotaExceeded');
      values.set(key, value);
    },
  };
}
describe('device durability', () => {
  it('reads existing bytes without writing or normalizing them', () => {
    const raw = JSON.stringify(fixture, null, 2),
      disk = storage(raw),
      store = new DeviceStore(disk);
    expect(store.read().data).toEqual(fixture);
    expect(disk.values.get(DATA_KEY)).toBe(raw);
    expect(disk.values.size).toBe(1);
  });
  it('blocks malformed data and keeps the original available for export', () => {
    const disk = storage('{broken'),
      store = new DeviceStore(disk);
    expect(store.read()).toMatchObject({ raw: '{broken', error: expect.any(String) });
    expect(() => store.save(decode(JSON.stringify(fixture)))).toThrow(/Export or restore/);
    expect(disk.getItem(DATA_KEY)).toBe('{broken');
  });
  it('does not report a rejected write as saved', () => {
    const raw = JSON.stringify(fixture),
      disk = storage(raw),
      store = new DeviceStore(disk);
    store.read();
    disk.reject(DATA_KEY);
    expect(() => store.save({ ...decode(raw), people: [] })).toThrow();
    expect(disk.getItem(DATA_KEY)).toBe(raw);
    expect(() => store.save({ ...decode(raw), theme: 'dark' })).toThrow(/draft is still here/);
  });
  it('refuses to overwrite another tab’s changes', () => {
    const disk = storage(null),
      store = new DeviceStore(disk);
    const { data } = store.read();
    disk.setItem(DATA_KEY, JSON.stringify(fixture));
    expect(() => store.save(data)).toThrow(/Another tab/);
    expect(disk.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
  });
  it('preserves the exact previous copy and pauses sync before restore', () => {
    const disk = storage('{broken'),
      store = new DeviceStore(disk);
    store.read();
    store.replace(JSON.stringify(fixture), 'Before restore');
    expect(JSON.parse(disk.getItem(RECOVERY_KEY)!)[0].raw).toBe('{broken');
    expect(JSON.parse(disk.getItem('hisaab-cloud.v1')!).linked).toBe(false);
    expect(store.read().data).toEqual(fixture);
  });
  it('blocks replacement if preserving the previous copy fails', () => {
    const disk = storage('{broken'),
      store = new DeviceStore(disk);
    store.read();
    disk.reject(RECOVERY_KEY);
    expect(() => store.replace(JSON.stringify(fixture), 'Before restore')).toThrow(
      /could not be preserved/,
    );
    expect(disk.getItem(DATA_KEY)).toBe('{broken');
  });
});
