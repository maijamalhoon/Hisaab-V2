import { describe, expect, it } from 'vitest';
import { accountBalance, decode, emptySnapshot, incomeTotal, personBalance } from './model';
import { deleteRecord } from './records';
import { gullaks, pocketAccount, toss, tossLine } from './toss';

const start = () =>
  decode(
    JSON.stringify({
      ...emptySnapshot(),
      people: [
        { id: 'ali', name: 'Ali' },
        { id: 'sara', name: 'Sara' },
      ],
      accts: [
        { id: 'cash', name: 'Cash', type: 'cash', open: 1000000 },
        { id: 'bank', name: 'HBL', type: 'bank', open: 0 },
      ],
      la: 'cash',
      tx: [{ id: 't1', pid: 'sara', k: 'borrowed', a: 70000, d: '2026-12-01', ac: 'cash' }],
    }),
  );
describe('a thrown note', () => {
  it('becomes a loan, and a second throw with the same id replaces the first', () => {
    const data = start(),
      one = toss(data, { way: 'out', a: 50000, to: 'ali' }, 'n1'),
      two = toss(data, { way: 'out', a: 100000, to: 'ali', why: 'Petrol' }, 'n1');
    expect(tossLine(one, 'Ali')).toBe('Ali ko 500 udhaar diya');
    expect(personBalance(two.next, 'ali')).toBe(100000);
    expect(accountBalance(two.next, 'cash')).toBe(1070000 - 100000);
    expect(tossLine(two, 'Ali')).toBe('Ali ko 1,000 udhaar diya, Petrol');
  });
  it('pays back no more than is owed, in both directions', () => {
    const data = start(),
      paid = toss(data, { way: 'out', a: 100000, to: 'sara' });
    expect(paid).toMatchObject({ a: 70000, back: true, whole: true });
    expect(personBalance(paid.next, 'sara')).toBe(0);
    expect(tossLine(paid, 'Sara')).toBe('Sara ko pura 700 wapas diya');
    const lent = toss(data, { way: 'out', a: 50000, to: 'ali' }).next,
      some = toss(lent, { way: 'in', a: 20000, to: 'ali' });
    expect(some).toMatchObject({ back: true, whole: false });
    expect(tossLine(some, 'Ali')).toBe('Ali se 200 wapas mila');
  });
  it('adds someone new by name', () => {
    const landed = toss(start(), { way: 'in', a: 30000, name: 'Usman', seed: 5 }, 'n2');
    expect(landed.next.people.at(-1)).toMatchObject({ id: landed.to, name: 'Usman', seed: 5 });
    expect(personBalance(landed.next, landed.to)).toBe(-30000);
  });
  it('records spending and income without touching people', () => {
    const spent = toss(start(), { way: 'out', a: 15000, to: 'kharcha', why: 'Khana' });
    expect(spent.next.sp.at(-1)).toMatchObject({ c: 'food', n: 'Khana', ac: 'cash' });
    const came = toss(start(), {
      way: 'in',
      a: 4500000,
      to: 'kharcha',
      why: 'Salary',
      d: '2027-01-01',
    });
    expect(accountBalance(came.next, 'cash')).toBe(5570000);
    expect(incomeTotal(came.next, '2027-01')).toBe(4500000);
    expect(tossLine(came)).toBe('45,000 kamai aayi, Salary');
    expect(() => deleteRecord(came.next, 'account', 'bank')).not.toThrow();
    const gone = deleteRecord(came.next, 'income', came.next.inc![0].id);
    expect(accountBalance(gone, 'cash')).toBe(1070000);
  });
  it('keeps savings in a place of their own and never pays from them', () => {
    expect(() => toss(start(), { way: 'in', a: 1, to: 'gullak' })).toThrow('khaali');
    const put = toss(start(), { way: 'out', a: 500000, to: 'gullak', why: 'Committee' });
    expect(gullaks(put.next).map((g) => g.name)).toEqual(['Committee']);
    expect(tossLine(put)).toBe('5,000 Committee mein daala');
    expect(pocketAccount(put.next)?.id).toBe('cash');
    const more = toss(put.next, { way: 'out', a: 100000, to: 'gullak' });
    expect(gullaks(more.next)).toHaveLength(1);
    expect(accountBalance(more.next, gullaks(more.next)[0].id)).toBe(600000);
    expect(tossLine(toss(more.next, { way: 'in', a: 100000, to: 'gullak' }))).toBe(
      '1,000 Committee se nikala',
    );
  });
  it('makes a Cash pocket when there is no account yet', () => {
    const landed = toss(emptySnapshot(), { way: 'out', a: 50000, name: 'Ali' });
    expect(landed.next.accts).toHaveLength(1);
    expect(accountBalance(landed.next, landed.next.la)).toBe(-50000);
  });
  it('leaves a copy without income exactly as it was, and survives an account an older app removed', () => {
    const data = start();
    expect('inc' in decode(JSON.stringify(data))).toBe(false);
    const came = toss(data, { way: 'in', a: 100, to: 'kharcha', ac: 'bank' }).next;
    came.accts = came.accts.filter((a) => a.id !== 'bank');
    came.la = 'cash';
    expect(decode(JSON.stringify(came)).inc).toHaveLength(1);
  });
});
