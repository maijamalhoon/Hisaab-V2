// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { Playground, type Rider } from './Playground';

const show = (riders: Rider[], onSeat?: (side: string) => void) =>
  render(
    <MemoryRouter>
      <FinanceProvider>
        <Playground riders={riders} get={0} owe={0} onSeat={onSeat} />
      </FinanceProvider>
    </MemoryRouter>,
  );
const rider = (id: string, balance: number, late = false): Rider => ({
  id,
  name: id,
  seed: 11,
  balance,
  late,
});
afterEach(cleanup);
describe('playground seesaw', () => {
  it('names each rider’s side, amount and overdue state, then links to the tapped person', () => {
    show([rider('Ali', 500000, true), rider('Sara', -300000)]);
    fireEvent.click(screen.getByRole('button', { name: 'Ali se Rs 5,000 lena hai, late' }));
    expect(
      screen.getByRole('link', { name: /Ali se Rs 5,000 lena hai/ }).getAttribute('href'),
    ).toBe('/app/people/Ali');
    fireEvent.click(screen.getByRole('button', { name: 'Sara ko Rs 3,000 dena hai' }));
    expect(screen.queryByRole('link', { name: /Ali/ })).toBeNull();
  });
  it('seats the three heaviest and says how many more there are', () => {
    show([10, 20, 30, 40, 50].map((n) => rider(`P${n}`, n * 100)));
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /P10 / })).toBeNull();
    expect(screen.getByRole('link', { name: '2 aur, lena hai' }).getAttribute('href')).toBe(
      '/app/people?filter=get',
    );
  });
  it('offers a seat on each empty side', () => {
    const onSeat = vi.fn();
    show([rider('Ali', 100)], onSeat);
    expect(screen.queryByRole('button', { name: 'Jis se lena hai usay likho' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Jisay dena hai usay likho' }));
    expect(onSeat).toHaveBeenCalledWith('right');
  });
});
