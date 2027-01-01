import { describe, expect, it } from 'vitest';
import fixture from '../../../test/fixtures/representative.json';
import {
  decode,
  personBalance,
  accountBalance,
  totals,
  outstanding,
  parseAmount,
  hasRecords,
  emptySnapshot,
  paybackPath,
  previousSpending,
  type Kind,
} from './model';

describe('finance compatibility', () => {
  it('reconciles the existing fixture without dropping or transforming records', () => {
    const data = decode(JSON.stringify(fixture));
    expect(data).toEqual(fixture);
    expect(personBalance(data, 'p1')).toBe(61284);
    expect(personBalance(data, 'p2')).toBe(-40000);
    expect(accountBalance(data, 'cash')).toBe(952605);
    expect(accountBalance(data, 'bank')).toBe(2015000);
    expect(totals(data)).toEqual({ get: 61284, owe: 40000 });
    expect(outstanding(data, 'p1')[0].left).toBe(61284);
  });
  it('keeps a transfer out of spending and the combined account balance', () => {
    const data = decode(JSON.stringify(fixture)),
      before = data.accts.reduce((sum, a) => sum + accountBalance(data, a.id), 0);
    data.xf.push({ id: 'x2', f: 'cash', t: 'bank', a: 12345, d: '2026-01-10' });
    expect(data.accts.reduce((sum, a) => sum + accountBalance(data, a.id), 0)).toBe(before);
    expect(data.sp).toEqual(fixture.sp);
  });
  it('parses decimal amounts exactly and rejects silent rounding', () => {
    expect(parseAmount('0.29')).toBe(29);
    expect(parseAmount('123.45')).toBe(12345);
    expect(parseAmount('0', true)).toBe(0);
    for (const value of ['1.005', '-1', '1e4', '', '0']) expect(() => parseAmount(value)).toThrow();
  });
  it('does not treat a device with opening balances as empty', () => {
    const data = decode(JSON.stringify({ people: [], tx: [], accts: fixture.accts }));
    expect(hasRecords(data)).toBe(true);
  });
});

describe('payback path', () => {
  const path = (...rows: [Kind, number, string][]) =>
    paybackPath(
      {
        ...emptySnapshot(),
        people: [{ id: 'p', name: 'P' }],
        tx: rows.map(([k, a, d], i) => ({ id: String(i), pid: 'p', k, a, d })),
      },
      'p',
    );
  it('counts what is back from everything lent since the last clean slate', () => {
    expect(path(['lent', 10000, '2026-01-01'], ['received', 4000, '2026-01-05'])).toEqual({
      total: 10000,
      left: 6000,
      back: 4000,
    });
    expect(
      path(
        ['lent', 9000, '2026-01-01'],
        ['received', 9000, '2026-01-02'],
        ['lent', 5000, '2026-02-01'],
        ['received', 1000, '2026-02-02'],
        ['lent', 2000, '2026-02-03'],
      ),
    ).toEqual({ total: 7000, left: 6000, back: 1000 });
  });
  it('starts a new path when an overpayment turns the balance around', () => {
    expect(path(['borrowed', 3000, '2026-01-01'], ['paid', 5000, '2026-01-02'])).toEqual({
      total: 2000,
      left: 2000,
      back: 0,
    });
  });
  it('orders by date, not by when a record was typed in', () => {
    expect(path(['received', 2500, '2026-01-09'], ['lent', 10000, '2026-01-01']).back).toBe(2500);
  });
});
describe('spending comparison', () => {
  it('compares a month in progress with the same days of the month before', () => {
    const data = {
      ...emptySnapshot(),
      sp: [
        { id: '1', c: 'food' as const, a: 100, d: '2026-11-04' },
        { id: '2', c: 'food' as const, a: 900, d: '2026-11-28' },
      ],
    };
    expect(previousSpending(data, '2026-12', '2026-12-10')).toBe(100);
    expect(previousSpending(data, '2026-12', '2027-01-10')).toBe(1000);
  });
});
