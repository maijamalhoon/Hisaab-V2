// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it } from 'vitest';
import '../design';
import { FinanceProvider } from '../data/context';
import { emptySnapshot, type Snapshot } from '../domain/model';
import { MonthlyPage } from './Monthly';

const saved = () => JSON.parse(localStorage.getItem('hisaab-final.v1')!) as Snapshot;
afterEach(cleanup);
const show = () =>
  render(
    <MemoryRouter>
      <FinanceProvider>
        <MonthlyPage />
      </FinanceProvider>
    </MemoryRouter>,
  );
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
      accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 10000000 }],
    }),
  );
});
it('sets up a bill, pays it with one tap and keeps the torn ticket', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Internet' }));
  fireEvent.change(screen.getByLabelText('Kitna, agar fix hai'), { target: { value: '3500' } });
  fireEvent.change(screen.getByLabelText('Kab tak'), { target: { value: '31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Laga do' }));
  expect(saved().har).toMatchObject([{ name: 'Internet', a: 350000, day: 31, c: 'bills' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Internet: Diya' }));
  expect(saved().sp).toMatchObject([{ a: 350000, n: 'Internet', c: 'bills' }]);
  expect(screen.queryByRole('button', { name: 'Internet: Diya' })).toBeNull();
  expect(screen.getByText('Is mahine ka sab ho gaya')).toBeTruthy();
});
it('sets up a committee and moves the wheel on', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Committee' }));
  for (const [label, value] of [
    ['Har mahine kitna', '10000'],
    ['Kitne log hain', '10'],
    ['Meri bari, agar pata hai', '4'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Laga do' }));
  expect(screen.getByRole('img', { name: '0 / 10 mahine' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /ki daal di$/ }));
  expect(screen.getByRole('img', { name: '1 / 10 mahine' })).toBeTruthy();
  expect(saved().xf).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Committee badlo' }));
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Naam'), {
    target: { value: 'Office' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(saved().accts.at(-1)).toMatchObject({ name: 'Office', open: 0, gullak: true });
});
