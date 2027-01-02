import { describe, expect, it } from 'vitest';
import fixture from '../../../test/fixtures/representative.json';
import { decode, personBalance, accountBalance } from './model';
import { applyDraft, deleteRecord } from './records';

describe('record changes', () => {
  const data = () => decode(JSON.stringify(fixture));
  it('records an exact partial repayment and reverses its account effect on deletion', () => {
    const before = data(),
      next = applyDraft(
        before,
        { type: 'entry', pid: 'p1', k: 'received', amount: '112.84', ac: 'cash', d: '2026-01-10' },
        'repayment',
      );
    expect(personBalance(next, 'p1')).toBe(50000);
    expect(accountBalance(next, 'cash')).toBe(accountBalance(before, 'cash') + 11284);
    expect(deleteRecord(next, 'entry', 'repayment')).toEqual(before);
  });
  it('keeps extra legacy fields when editing and leaves the source untouched', () => {
    const before = data();
    before.tx[0] = { ...before.tx[0], legacy: 'keep' } as (typeof before.tx)[0];
    const next = applyDraft(before, {
      type: 'entry',
      id: 't1',
      pid: 'p1',
      k: 'lent',
      amount: '1000.50',
      d: before.tx[0].d,
      ac: 'cash',
    });
    expect(next.tx[0]).toHaveProperty('legacy', 'keep');
    expect(before.tx[0].due).toBe('2026-01-10');
  });
  it('rejects linked entity deletion and invalid transfers', () => {
    expect(() => deleteRecord(data(), 'person', 'p1')).toThrow(/Pehle is bande ki entries/);
    expect(() => deleteRecord(data(), 'account', 'cash')).toThrow(/entries hain/);
    expect(() =>
      applyDraft(data(), { type: 'transfer', f: 'cash', t: 'cash', amount: '10', d: '2026-01-01' }),
    ).toThrow(/alag jebein/);
  });
});
