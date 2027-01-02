import { expect, it } from 'vitest';
import { emptySnapshot, type Snapshot } from './model';
import { byDay, moves, moveTitle, wayOf, whereIsIt } from './where';

const data: Snapshot = {
  ...emptySnapshot(),
  people: [
    { id: 'ali', name: 'Ali Raza' },
    { id: 'sara', name: 'Sara' },
  ],
  accts: [
    { id: 'cash', name: 'Cash', type: 'cash', open: 1000000 },
    { id: 'pot', name: 'Committee', type: 'other', open: 0, gullak: true },
  ],
  tx: [
    { id: 't1', pid: 'ali', k: 'lent', a: 200000, d: '2026-12-30', ac: 'cash' },
    { id: 't2', pid: 'sara', k: 'borrowed', a: 50000, d: '2026-12-31', ac: 'cash' },
  ],
  sp: [{ id: 's1', c: 'food', a: 10000, d: '2026-12-31', ac: 'cash', n: 'Chai' }],
  xf: [{ id: 'x1', f: 'cash', t: 'pot', a: 300000, d: '2027-01-01' }],
  inc: [{ id: 'i1', a: 4500000, d: '2027-01-01', ac: 'cash', n: 'Salary' }],
};
it('adds up where the money is, and takes off what is owed', () => {
  expect(whereIsIt(data)).toEqual({
    pockets: 1000000 - 200000 + 50000 - 10000 - 300000 + 4500000,
    saved: 300000,
    ahead: 0,
    get: 200000,
    owe: 50000,
    mine: 5490000,
  });
  expect(whereIsIt(emptySnapshot()).mine).toBe(0);
});
it('puts every kind of move in one list, newest day first', () => {
  const days = byDay(moves(data));
  expect(days.map((day) => day.d)).toEqual(['2027-01-01', '2026-12-31', '2026-12-30']);
  expect(days.flatMap((day) => day.rows)).toHaveLength(5);
});
it('says what happened and which way it went', () => {
  const say = (id: string) => {
    const row = moves(data).find((r) => r.id === id)!;
    return [moveTitle(data, row, true), wayOf(row)];
  };
  expect(say('t1')).toEqual(['Ali ko diya', 'out']);
  expect(say('t2')).toEqual(['Sara se liya', 'in']);
  expect(say('s1')).toEqual(['Chai', 'out']);
  expect(say('x1')).toEqual(['Cash se Committee', 'between']);
  expect(say('i1')).toEqual(['Salary', 'in']);
});
