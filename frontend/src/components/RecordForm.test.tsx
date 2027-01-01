// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import '../design';
import { FinanceProvider, useFinance } from '../data/context';
import { DATA_KEY } from '../data/device';
import { RecordForm } from './RecordForm';
import fixture from '../../../test/fixtures/representative.json';

function Harness() {
  const [open, setOpen] = useState(false),
    finance = useFinance();
  return (
    <>
      <button onClick={() => setOpen(true)}>Record repayment</button>
      <span data-testid="count">{finance.data.tx.length}</span>
      {finance.undo && <button onClick={finance.undo}>Undo</button>}
      {open && (
        <RecordForm
          initial={{
            type: 'entry',
            repayment: true,
            pid: 'p1',
            k: 'received',
            amount: '112.84',
            d: '2026-01-10',
            ac: 'cash',
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(DATA_KEY, JSON.stringify(fixture));
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('repayment form durability', () => {
  it('keeps the draft open after a storage failure and saves exactly once after retry', () => {
    render(
      <FinanceProvider>
        <Harness />
      </FinanceProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Record repayment' }));
    const setter = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toContain('draft is still here');
    expect((screen.getByRole('textbox', { name: 'Amount' }) as HTMLInputElement).value).toBe(
      '112.84',
    );
    expect(screen.getByTestId('count').textContent).toBe('5');
    setter.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('count').textContent).toBe('6');
    expect(JSON.parse(localStorage.getItem(DATA_KEY)!).tx.at(-1).a).toBe(11284);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(JSON.parse(localStorage.getItem(DATA_KEY)!)).toEqual(fixture);
  });
  it('keeps demo changes out of the real device copy', () => {
    function Demo() {
      const f = useFinance();
      return (
        <>
          <button onClick={f.startDemo}>Demo</button>
          <button onClick={() => f.save({ ...f.data, theme: 'dark' })}>Edit demo</button>
          <button onClick={f.leaveDemo}>Leave</button>
          <span data-testid="theme">{f.data.theme}</span>
        </>
      );
    }
    render(
      <FinanceProvider>
        <Demo />
      </FinanceProvider>,
    );
    const before = localStorage.getItem(DATA_KEY);
    fireEvent.click(screen.getByRole('button', { name: 'Demo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit demo' }));
    expect(localStorage.getItem(DATA_KEY)).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(screen.getByTestId('theme').textContent).toBe(fixture.theme);
  });
  it('asks who before saving a new entry, then saves the tapped face and quick amount', () => {
    function Lend() {
      const f = useFinance();
      return (
        <>
          <span data-testid="last">{JSON.stringify(f.data.tx.at(-1))}</span>
          <RecordForm initial={{ type: 'entry', k: 'lent' }} onClose={() => {}} />
        </>
      );
    }
    render(
      <FinanceProvider>
        <Lend />
      </FinanceProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '+1,000' }));
    fireEvent.click(screen.getByRole('button', { name: '+500' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe('Choose who this is with.');
    fireEvent.click(screen.getByRole('radio', { name: fixture.people[1].name }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(JSON.parse(screen.getByTestId('last').textContent!)).toMatchObject({
      pid: fixture.people[1].id,
      k: 'lent',
      a: 150000,
    });
  });
});
