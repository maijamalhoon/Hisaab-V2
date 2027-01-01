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
it('shows reconciled money summaries without repeating the people list', () => {
  localStorage.setItem(DATA_KEY, JSON.stringify(fixture));
  render(
    <MemoryRouter>
      <FinanceProvider>
        <Overview open={() => {}} />
      </FinanceProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Overview' })).toBeTruthy();
  expect(screen.getByText('612.84')).toBeTruthy();
  expect(screen.getByText('400')).toBeTruthy();
  expect(screen.getByText('Rs 29,676.05')).toBeTruthy();
  expect(screen.queryByText(fixture.people[0].name)).toBeNull();
  expect(screen.getByRole('link', { name: 'Accounts' }).getAttribute('href')).toBe('/app/accounts');
});
