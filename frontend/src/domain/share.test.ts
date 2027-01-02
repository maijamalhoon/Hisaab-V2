// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { sample } from '../data/sample';
import { emptySnapshot, personBalance, today } from './model';
import {
  kiteLine,
  kites,
  openShare,
  openYes,
  packShare,
  packYes,
  reminder,
  whatsapp,
  whoseYes,
} from './share';

const data = sample(),
  person = (id: string) => data.people.find((p) => p.id === id)!;

it('carries one friend’s sums and dates to them and back unchanged', () => {
  const got = openShare(packShare(data, person('imran'), 'Jamal'))!;
  expect(got).toMatchObject({ name: 'Imran', from: 'Jamal', seed: 47, on: today() });
  expect(got.balance).toBe(personBalance(data, 'imran'));
  expect(got.rows.map((r) => [r.k, r.a])).toEqual([
    ['received', 400000],
    ['lent', 1250000],
  ]);
  expect(got.due).toBe(data.tx.find((t) => t.id === 't3')!.due);
});
it('leaves the reasons and everyone else out of the link', () => {
  const code = packShare(data, person('ali'), 'Jamal'),
    text = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  expect(text).not.toMatch(/Phone theek|Imran|Sara|Cash|HBL/);
});
it('keeps names in any script', () => {
  const name = 'علی 🪁',
    code = packShare({ ...data, people: [{ id: 'ali', name }] }, { id: 'ali', name }, 'جمال');
  expect(code).toMatch(/^[\w-]+$/);
  expect(openShare(code)).toMatchObject({ name, from: 'جمال' });
});
it('refuses a link that is broken or made up', () => {
  const good = packShare(data, person('ali'), '');
  for (const bad of ['', 'x', good.slice(0, -6), btoa('[1,"A","",7,"5",1,"",""]'), btoa('{}')])
    expect(openShare(bad)).toBeNull();
});
it('says the same reminder in three tones, each with the name and the sum', () => {
  const all = (['pyar', 'mazaq', 'seedhi'] as const).map((t) => reminder('Ali Raza', 500000, t));
  for (const text of all) expect(text).toMatch(/^Ali, .*Rs 5,000/);
  expect(new Set(all).size).toBe(3);
  expect(reminder('Ali', 500000, 'seedhi', '2020-01-05')).toContain('5 Jan thi');
  expect(whatsapp('Ali & Rs 5')).toBe('https://wa.me/?text=Ali%20%26%20Rs%205');
});
it('flies a kite only for someone who is even', () => {
  expect(kites(data).map((k) => k.id)).toEqual(['zoya']);
  expect(kiteLine(kites(data)[0])).toBe('Zoya ka hisaab 26 din mein barabar hua');
});
it('counts from the last clean slate, not from the first loan ever', () => {
  const tx = [
    ['lent', '2026-01-01'],
    ['received', '2026-02-01'],
    ['lent', '2026-03-01'],
    ['received', '2026-03-04'],
  ].map(([k, d], i) => ({ id: `${i}`, pid: 'ali', k, a: 100, d, ac: '' }));
  expect(kites({ ...data, tx: tx as typeof data.tx })[0]).toMatchObject({
    on: '2026-03-04',
    took: 3,
  });
});

it('carries a friend’s yes home and finds whose it is', () => {
  const shared = {
      name: 'Ali',
      from: 'Jamal',
      seed: 11,
      balance: 500000,
      on: '2027-01-02',
      due: '',
      rows: [],
    },
    yes = openYes(packYes(shared, '2027-01-03'))!;
  expect(yes).toEqual({ name: 'Ali', seed: 11, balance: 500000, on: '2027-01-03' });
  const people = [
    { id: 'a', name: 'Ali', seed: 5 },
    { id: 'b', name: 'ali ', seed: 11 },
  ];
  expect(whoseYes({ ...emptySnapshot(), people }, yes)?.id).toBe('b');
  expect(whoseYes({ ...emptySnapshot(), people: [people[0]] }, yes)?.id).toBe('a');
  expect(whoseYes(emptySnapshot(), yes)).toBeUndefined();
  for (const bad of ['', 'abc', btoa('[1]'), btoa('[1,"Ali",1,"x","y"]')])
    expect(openYes(bad)).toBeNull();
});
