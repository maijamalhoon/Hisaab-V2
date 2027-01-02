// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { DATA_KEY } from '../data/device';
import { emptySnapshot, personBalance, type Snapshot } from '../domain/model';
import { Overview } from '../screens/Overview';
import { aim } from './Toss';
import { WriteSheet } from './WriteSheet';

const stored = () => JSON.parse(localStorage.getItem(DATA_KEY)!) as Snapshot;
const begin = (data: Partial<Snapshot> = {}) => {
  localStorage.setItem(
    DATA_KEY,
    JSON.stringify({
      ...emptySnapshot(),
      people: [
        { id: 'ali', name: 'Ali Raza' },
        { id: 'sara', name: 'Sara' },
      ],
      accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 1000000 }],
      la: 'cash',
      tx: [{ id: 't1', pid: 'ali', k: 'lent', a: 100000, d: '2026-12-01', ac: 'cash' }],
      ...data,
    }),
  );
  render(
    <MemoryRouter>
      <FinanceProvider>
        <Overview open={() => {}} />
      </FinanceProvider>
    </MemoryRouter>,
  );
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});
describe('throwing a note', () => {
  it('records a loan in two taps, adds up a second note, and takes both back together', () => {
    begin();
    tap('500 ka note');
    tap(/Ali Raza se/);
    expect(personBalance(stored(), 'ali')).toBe(150000);
    expect(screen.getByText('Ali ko 500 udhaar diya')).toBeTruthy();
    tap('500 ka note');
    tap(/Ali Raza se/);
    expect(stored().tx).toHaveLength(2);
    expect(screen.getByText('Ali ko 1,000 udhaar diya')).toBeTruthy();
    tap('Undo');
    expect(personBalance(stored(), 'ali')).toBe(100000);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
  it('takes money back from someone who owes, and spends on Kharcha', () => {
    begin();
    tap('Mujhe mile');
    tap('1,000 ka note');
    tap(/Ali Raza se/);
    expect(personBalance(stored(), 'ali')).toBe(0);
    expect(screen.getByText('Ali se pura 1,000 wapas mila')).toBeTruthy();
    tap('Maine diye');
    tap('100 ka note');
    tap(/^Kharcha/);
    expect(stored().sp[0]).toMatchObject({ a: 10000, c: 'other' });
    tap('Kis liye?');
    tap('Petrol');
    expect(stored().sp).toHaveLength(1);
    expect(stored().sp[0]).toMatchObject({ a: 10000, c: 'transport', n: 'Petrol' });
  });
  it('asks a name for someone new and keeps the note until it has one', () => {
    begin();
    tap('500 ka note');
    tap(/^Naya/);
    expect(stored().tx).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Naam'), { target: { value: 'Usman' } });
    tap('Rs 500 diye');
    expect(stored().people.map((p) => p.name)).toContain('Usman');
    expect(stored().tx).toHaveLength(2);
  });
  it('corrects what is in the pocket without touching the records', () => {
    begin();
    tap(/^Cash/);
    fireEvent.change(screen.getByLabelText('Cash mein abhi kitne hain?'), {
      target: { value: '2500' },
    });
    tap('Theek hai');
    expect(stored().accts[0].open).toBe(350000);
    expect(screen.getByRole('button', { name: /^Cash/ }).textContent).toContain('Rs 2,500');
  });
});
describe('aiming', () => {
  const row = [
    { id: 'ali', x: 50, y: 100 },
    { id: 'sara', x: 250, y: 100 },
  ];
  it('takes whoever is under the finger before anyone along the throw', () => {
    expect(aim({ x: 60, y: 110 }, { x: 2, y: -2 }, row)).toBe('ali');
    expect(aim({ x: 200, y: 300 }, { x: 0.3, y: -1.4 }, row)).toBe('sara');
    expect(aim({ x: 200, y: 500 }, { x: 0, y: 0 }, row)).toBeUndefined();
  });
});
describe('one plain line', () => {
  const write = (onHold?: (n: number) => void) => {
    const onToss = vi.fn();
    localStorage.setItem(
      DATA_KEY,
      JSON.stringify({
        ...emptySnapshot(),
        people: [
          { id: 'raza', name: 'Ali Raza' },
          { id: 'khan', name: 'Ali Khan' },
        ],
      }),
    );
    render(
      <MemoryRouter>
        <FinanceProvider>
          <WriteSheet
            onSplit={() => {}}
            onToss={onToss}
            onHold={onHold}
            open={() => {}}
            onClose={() => {}}
          />
        </FinanceProvider>
      </MemoryRouter>,
    );
    return {
      onToss,
      type: (value: string) =>
        fireEvent.change(screen.getByLabelText('Kya hua?'), { target: { value } }),
    };
  };
  it('shows what it understood before saving, and asks which Ali', () => {
    const { onToss, type } = write();
    type('ali ko 500 diye petrol');
    expect(screen.getByText('Kaunsa?')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Likh do' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    tap('Ali Khan');
    expect(screen.getByText('Ali ko 500 udhaar diya, Petrol')).toBeTruthy();
    tap('Likh do');
    expect(onToss).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'khan', a: 50000, way: 'out', why: 'Petrol' }),
    );
  });
  it('turns a bare amount into a note to throw', () => {
    const onHold = vi.fn(),
      { type } = write(onHold);
    type('2350');
    tap('Note banao');
    expect(onHold).toHaveBeenCalledWith(2350);
  });
});
