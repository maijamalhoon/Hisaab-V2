// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../design';
import { FinanceProvider } from '../data/context';
import { DATA_KEY } from '../data/device';
import { sample } from '../data/sample';
import { personBalance, type Snapshot } from '../domain/model';
import { openShare, packShare } from '../domain/share';
import { FriendPage } from './Friend';
import { PersonPage } from './Person';

const stored = () => JSON.parse(localStorage.getItem(DATA_KEY)!) as Snapshot,
  data = sample(),
  ali = data.people[0];
const visit = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <FinanceProvider>
        <Routes>
          <Route path="/dost/:code" element={<FriendPage />} />
          <Route path="/app/people/:id" element={<PersonPage open={() => {}} />} />
        </Routes>
      </FinanceProvider>
    </MemoryRouter>,
  );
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

it('turns the hisaab round for the friend, and writes it into their own book once', () => {
  const code = packShare(data, ali, 'Jamal');
  visit(`/dost/${code}`);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Rs 5,000');
  expect(screen.getByText('Jamal ko dene hain')).toBeTruthy();
  expect(screen.getByText('Aap ne liye')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Mere Hisaab mein bhi likho' }));
  const book = stored(),
    jamal = book.people.find((p) => p.name === 'Jamal')!;
  expect(personBalance(book, jamal.id)).toBe(-500000);
  // No pocket changes: that money moved long ago.
  expect(book.tx[0].ac).toBe('');
  cleanup();
  visit(`/dost/${code}`);
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Aap ke Hisaab mein likha hai' })
      .disabled,
  ).toBe(true);
});
it('says so plainly when a link is broken', () => {
  visit('/dost/abc');
  expect(screen.getByText('Yeh link poora nahi hai')).toBeTruthy();
});
it('opens WhatsApp with the chosen words and a link that holds only this friend', () => {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  visit('/app/people/ali');
  fireEvent.click(screen.getByRole('button', { name: 'Yaad dilao' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mazaq mein' }));
  fireEvent.change(screen.getByLabelText(/Aap ka naam/), { target: { value: 'Jamal' } });
  const send = screen.getByRole<HTMLAnchorElement>('link', { name: 'WhatsApp par bhejo' }),
    text = new URL(send.href).searchParams.get('text')!;
  expect(text).toMatch(/^Ali, mere Rs 5,000 aap ke paas chhutti/);
  expect(openShare(text.split('/dost/')[1])).toMatchObject({ name: 'Ali Raza', from: 'Jamal' });
  fireEvent.click(screen.getByRole('checkbox'));
  expect(new URL(send.href).searchParams.get('text')).not.toContain('/dost/');
  fireEvent.click(screen.getByRole('checkbox'));
  send.removeAttribute('href');
  fireEvent.click(send);
  expect(stored().me).toBe('Jamal');
});
