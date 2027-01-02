// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '../design';
import { FinanceProvider } from '../data/context';
import { emptySnapshot, personBalance, type Snapshot } from '../domain/model';
import { SplitSheet } from './SplitSheet';
import { WriteSheet } from './WriteSheet';

const saved = () => JSON.parse(localStorage.getItem('hisaab-final.v1')!) as Snapshot;
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  localStorage.setItem(
    'hisaab-final.v1',
    JSON.stringify({
      ...emptySnapshot(),
      onboarded: true,
      la: 'cash',
      accts: [
        { id: 'cash', name: 'Cash', type: 'cash', open: 10000000 },
        { id: 'hbl', name: 'HBL', type: 'bank', open: 10000000 },
      ],
      people: [
        { id: 'ali', name: 'Ali Raza', seed: 1 },
        { id: 'sara', name: 'Sara', seed: 2 },
      ],
      tx: [{ id: 't', pid: 'sara', k: 'borrowed', a: 300000, d: '2027-01-01' }],
    }),
  );
});
afterEach(cleanup);
const inside = (node: React.ReactNode) =>
  render(
    <MemoryRouter>
      <FinanceProvider>{node}</FinanceProvider>
    </MemoryRouter>,
  );
it('shares a bill, adds a new friend, and does not ask the one who is owed', () => {
  inside(<SplitSheet start={{ a: 400000, heads: ['ali', 'sara'] }} onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Naya' }));
  fireEvent.change(screen.getByLabelText('Naye dost ka naam'), { target: { value: 'Bilal' } });
  fireEvent.click(screen.getByRole('button', { name: 'Jorho' }));
  expect(screen.getByText('Har dost se Rs 1,000 lena hai')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Baant do' }));
  const data = saved();
  expect(data.people.map((p) => p.name)).toEqual(['Ali Raza', 'Sara', 'Bilal']);
  expect([personBalance(data, 'ali'), personBalance(data, 'sara')]).toEqual([100000, -200000]);
  expect(screen.getByText(/Sara ke .* kat gaye/)).toBeTruthy();
  const told = decodeURIComponent(
    screen.getByRole('link', { name: /doston ko batao/ }).getAttribute('href')!,
  );
  expect(told).toContain('Sara: Rs 1,000, purane hisaab se kat gaye');
});
it('takes shares that were not equal', () => {
  inside(<SplitSheet start={{ a: 300000, heads: ['ali'] }} onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Sab ka barabar nahi tha?' }));
  fireEvent.change(screen.getByLabelText('Ali ka hissa'), { target: { value: '5000' } });
  expect(screen.getByText('Hisse Rs 2,000 zyada ho gaye')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Ali ka hissa'), { target: { value: '500' } });
  fireEvent.click(screen.getByRole('button', { name: 'Baant do' }));
  expect(personBalance(saved(), 'ali')).toBe(50000);
  expect(saved().sp[0].a).toBe(250000);
});
it('reads a bank message as spending, and as a loan when told', () => {
  const onToss = vi.fn();
  inside(
    <WriteSheet
      initial="Your HBL account is debited by PKR 1,500.00 at SHELL CLIFTON on 2 Jan. Bal PKR 9,000"
      onToss={onToss}
      onSplit={() => {}}
      open={() => {}}
      onClose={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Likh do' }));
  expect(onToss.mock.lastCall![0]).toMatchObject({
    a: 150000,
    way: 'out',
    to: 'kharcha',
    why: 'Shell Clifton',
    c: 'transport',
    ac: 'hbl',
  });
  fireEvent.click(screen.getByRole('button', { name: /^Shell ko/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Likh do' }));
  expect(onToss.mock.lastCall![0]).toMatchObject({ to: undefined, name: 'Shell Clifton' });
});
it('hands a shared bill over to be split, and cash from a machine to the pockets', () => {
  const onSplit = vi.fn(),
    open = vi.fn();
  inside(<WriteSheet onToss={() => {}} onSplit={onSplit} open={open} onClose={() => {}} />);
  const line = screen.getByLabelText('Kya hua?');
  fireEvent.change(line, { target: { value: 'Khana 3000 Ali aur Sara ke saath' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Baanto' })[0]);
  expect(onSplit).toHaveBeenCalledWith({ a: 300000, heads: ['ali', 'sara'], why: 'Khana' });
  fireEvent.change(line, {
    target: { value: 'PKR 10,000 withdrawn from ATM on 02-Jan-2027 HBL account. Bal PKR 4,000' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Aage' }));
  expect(open).toHaveBeenCalledWith({ type: 'transfer', amount: '10000', f: 'hbl', t: 'cash' });
});
