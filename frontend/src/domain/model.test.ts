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
