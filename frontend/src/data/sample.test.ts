import { afterEach, describe, expect, it, vi } from 'vitest';
import { monthSpending, spendingTotal } from '../domain/model';
import { sample } from './sample';

afterEach(() => vi.useRealTimers());

describe('sample data', () => {
  it.each([
    ['the first day of a year', new Date(2027, 0, 1, 12)],
    ['the third day of a month', new Date(2027, 2, 3, 12)],
    ['the middle of a month', new Date(2027, 2, 18, 12)],
  ])('shows all sample spending in the current month on %s', (_, now) => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const data = sample(),
      month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    expect(monthSpending(data, month)).toHaveLength(5);
    expect(spendingTotal(data, month)).toBe(2380000);
  });
});
