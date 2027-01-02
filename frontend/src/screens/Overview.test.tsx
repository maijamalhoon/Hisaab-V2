// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { DATA_KEY } from '../data/device';
import { Overview } from './Overview';
import fixture from '../../../test/fixtures/representative.json';
afterEach(cleanup);
it('shows reconciled money summaries and who stands behind them', () => {
  localStorage.setItem(DATA_KEY, JSON.stringify(fixture));
  render(
    <MemoryRouter>
      <FinanceProvider>
        <Overview open={() => {}} onWrite={() => {}} />
      </FinanceProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Home' })).toBeTruthy();
  expect(screen.getAllByText('612.84').length).toBeGreaterThan(0);
  expect(screen.getAllByText('400').length).toBeGreaterThan(0);
  // 29,676.05 in the pockets, 612.84 with people, 400 to give back.
  expect(screen.getByText('Rs 29,888.89')).toBeTruthy();
  expect(screen.getByRole('button', { name: /lena hai/ })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Paisa kahan hai' }).getAttribute('href')).toBe(
    '/app/accounts',
  );
});
