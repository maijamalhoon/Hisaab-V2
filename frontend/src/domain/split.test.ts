import { describe, expect, it } from 'vitest';
import {
  accountBalance,
  emptySnapshot,
  personBalance,
  spendingTotal,
  type Snapshot,
} from './model';
import { cut, ME, shares, splitBill } from './split';
import { whereIsIt } from './where';

const book = (): Snapshot => ({
  ...emptySnapshot(),
  la: 'cash',
  accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 1000000 }],
  people: [
    { id: 'ali', name: 'Ali', seed: 1 },
    { id: 'sara', name: 'Sara', seed: 2 },
  ],
});
describe('kharcha baantna', () => {
  it('cuts in whole rupees and keeps the odd ones with me', () => {
    expect(cut(100000, [ME, 'ali', 'sara'])).toEqual({ main: 33400, ali: 33300, sara: 33300 });
    expect(cut(200, [ME, 'ali', 'sara'])).toEqual({ main: 68, ali: 66, sara: 66 });
  });
  it('always adds up to the bill', () => {
    for (const total of [100, 12345, 99900, 700001])
      for (let n = 2; n < 12; n++) {
        const parts = cut(
          total,
          Array.from({ length: n }, (_, i) => String(i)),
        );
        expect(Object.values(parts).reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.min(...Object.values(parts))).toBeGreaterThanOrEqual(0);
      }
  });
  it('takes the whole bill from my pocket once, and friends owe their part', () => {
    const { next, mine } = splitBill(
      book(),
      { total: 300000, payer: ME, heads: [ME, 'ali', 'sara'], why: 'Khana', d: '2027-01-02' },
      's',
    );
    expect(mine).toBe(100000);
    expect(accountBalance(next, 'cash')).toBe(700000);
    expect(personBalance(next, 'ali')).toBe(100000);
    expect(spendingTotal(next, '2027-01')).toBe(100000);
    expect(next.sp[0].c).toBe('food');
    expect(whereIsIt(next).mine).toBe(900000);
  });
  it('owes the friend who paid, and leaves my pocket alone', () => {
    const { next } = splitBill(
      book(),
      { total: 300000, payer: 'ali', heads: [ME, 'ali', 'sara'], why: 'Petrol', d: '2027-01-02' },
      's',
    );
    expect(accountBalance(next, 'cash')).toBe(1000000);
    expect(personBalance(next, 'ali')).toBe(-100000);
    expect(personBalance(next, 'sara')).toBe(0);
    expect(whereIsIt(next).mine).toBe(900000);
  });
  it('accepts a treat I had no part in, and shares that were not equal', () => {
    expect(
      splitBill(book(), { total: 200000, payer: ME, heads: ['ali', 'sara'] }, 's').next.sp,
    ).toHaveLength(0);
    expect(
      shares({
        total: 300000,
        payer: ME,
        heads: ['ali', ME, 'sara'],
        own: { ali: 50000, sara: 100000 },
      }),
    ).toEqual({ main: 150000, ali: 50000, sara: 100000 });
    expect(() =>
      shares({ total: 1000, payer: ME, heads: [ME, 'ali'], own: { ali: 2000 } }),
    ).toThrow('zyada');
    expect(() => shares({ total: 3000, payer: ME, heads: ['ali'], own: { ali: 2000 } })).toThrow(
      'kisi ke naam nahi',
    );
  });
  it('writes a new friend only when they end up with something', () => {
    const fresh = [{ id: 'naya', name: 'Bilal ', seed: 9 }];
    const a = splitBill(book(), { total: 2000, payer: ME, heads: [ME, 'naya'], fresh }, 's').next;
    expect(a.people.at(-1)).toEqual({ id: 'naya', name: 'Bilal', seed: 9 });
    const b = splitBill(
      book(),
      { total: 3000, payer: 'ali', heads: [ME, 'ali', 'naya'], fresh },
      's',
    ).next;
    expect(b.people).toHaveLength(2);
  });
  it('needs a bill and somebody to share it with', () => {
    expect(() => splitBill(book(), { total: 0, payer: ME, heads: [ME, 'ali'] })).toThrow();
    expect(() => splitBill(book(), { total: 100, payer: ME, heads: [ME] })).toThrow('Saath kaun');
  });
});
