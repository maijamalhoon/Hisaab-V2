// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { DATA_KEY } from '../data/device';
import { emptySnapshot, today } from '../domain/model';
import { When } from './When';

afterEach(() => {
  cleanup();
  localStorage.clear();
});
const show = (data: object) => {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  render(
    <MemoryRouter>
      <FinanceProvider>
        <When open={() => {}} />
      </FinanceProvider>
    </MemoryRouter>,
  );
};
it('lists every move by day and narrows by side and by word', () => {
  show({
    ...emptySnapshot(),
    people: [{ id: 'ali', name: 'Ali Raza' }],
    accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 0 }],
    tx: [{ id: 't', pid: 'ali', k: 'lent', a: 50000, d: today(), ac: 'cash', n: 'Petrol' }],
    sp: [{ id: 's', c: 'food', a: 15000, d: '2026-01-05', ac: 'cash', n: 'Chai' }],
    inc: [{ id: 'i', a: 4500000, d: today(), ac: 'cash', n: 'Salary' }],
  });
  expect(screen.getByRole('heading', { name: 'Aaj' })).toBeTruthy();
  expect(screen.getByText('Ali ko diya')).toBeTruthy();
  expect(screen.getByText('Is mahine Rs 45,000 aaya, Rs 500 gaya')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Aaya' }));
  expect(screen.queryByText('Ali ko diya')).toBeNull();
  expect(screen.getByText('Salary')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Sab' }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'petrol' } });
  expect(screen.getByText('Ali ko diya')).toBeTruthy();
  expect(screen.queryByText('Chai')).toBeNull();
});
it('says plainly when nothing is written yet', () => {
  show(emptySnapshot());
  expect(screen.getByText('Abhi kuch nahi likha')).toBeTruthy();
});
