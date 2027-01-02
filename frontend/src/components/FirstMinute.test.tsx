// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { DATA_KEY } from '../data/device';
import { accountBalance, emptySnapshot, personBalance, type Snapshot } from '../domain/model';
import { Overview } from '../screens/Overview';

const stored = () => JSON.parse(localStorage.getItem(DATA_KEY)!) as Snapshot;
const begin = (data: Partial<Snapshot> = {}) => {
  localStorage.setItem(DATA_KEY, JSON.stringify({ ...emptySnapshot(), ...data }));
  render(
    <MemoryRouter>
      <FinanceProvider>
        <Overview open={() => {}} />
      </FinanceProvider>
    </MemoryRouter>,
  );
};
const fill = (name: string, rupees: string) => {
  fireEvent.change(screen.getByLabelText('Naam'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Rupay'), { target: { value: rupees } });
};
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('asks a new user one question and seats the friend without emptying the cash', () => {
  begin();
  const go = screen.getByRole('button', { name: 'Jhoole par bithao' }) as HTMLButtonElement;
  expect(go.disabled).toBe(true);
  expect(screen.queryByRole('button', { name: '500 ka note' })).toBeNull();
  fill('Bilal', '3,000');
  expect(screen.getByRole('button', { name: /Bilal se Rs 3,000 lena hai/ })).toBeTruthy();
  fireEvent.click(go);
  const data = stored();
  expect(data.people.map((p) => p.name)).toEqual(['Bilal']);
  expect(personBalance(data, data.people[0].id)).toBe(300000);
  expect(accountBalance(data, data.accts[0].id)).toBe(0);
  expect(screen.getByRole('button', { name: '500 ka note' })).toBeTruthy();
});
it('puts money that is owed on the other side', () => {
  begin();
  fireEvent.click(screen.getByRole('button', { name: 'Dena hai' }));
  fill('Sara', '1200');
  fireEvent.click(screen.getByRole('button', { name: 'Jhoole par bithao' }));
  const data = stored();
  expect(personBalance(data, data.people[0].id)).toBe(-120000);
});
it('can be skipped, and never comes back for someone with records', () => {
  begin();
  fireEvent.click(screen.getByRole('button', { name: 'Abhi sirf kharcha likhna hai' }));
  expect(screen.getByRole('button', { name: '500 ka note' })).toBeTruthy();
  cleanup();
  begin({ people: [{ id: 'ali', name: 'Ali' }] });
  expect(screen.queryByText('Kis se paisa lena hai?')).toBeNull();
});
