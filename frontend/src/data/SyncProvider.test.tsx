// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import fixture from '../../../test/fixtures/representative.json';
import { FinanceProvider, useFinance } from './context';
import { DATA_KEY, RECOVERY_KEY } from './device';
import { AUTH_KEY } from './auth';
import { SYNC_KEY } from './sync';
import { CloudPanel, SyncProvider } from './SyncProvider';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(DATA_KEY, JSON.stringify(fixture));
  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify({
      access_token: 'test',
      refresh_token: 'refresh',
      expires_at: 9999999999,
      user: { id: 'u1', email: 'local@example.test' },
    }),
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function State() {
  const finance = useFinance();
  return (
    <>
      <button onClick={finance.startDemo}>Demo</button>
      <button onClick={() => finance.replace(JSON.stringify({ ...fixture, theme: 'light' }))}>
        Restore
      </button>
      <span data-testid="theme">{finance.data.theme}</span>
    </>
  );
}
const app = () =>
  render(
    <MemoryRouter>
      <FinanceProvider>
        <SyncProvider>
          <State />
          <CloudPanel />
        </SyncProvider>
      </FinanceProvider>
    </MemoryRouter>,
  );
it('never sends demo records to the cloud', async () => {
  const request = vi.fn(async (_url: string) => Response.json({ configured: true }));
  vi.stubGlobal('fetch', request);
  app();
  fireEvent.click(screen.getByRole('button', { name: 'Demo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  expect(request.mock.calls.every(([url]) => url === '/api/config')).toBe(true);
  expect(screen.getByRole('alert').textContent).toContain('Leave the demo');
});
it('reviews differing copies, preserves the device bytes, and links after using cloud', async () => {
  const cloud = { payload: { ...fixture, theme: 'dark' }, revision: 2, legacy: false };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(cloud)),
  );
  app();
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await screen.findByRole('dialog');
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
  fireEvent.click(screen.getByRole('button', { name: 'Use cloud copy' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByTestId('theme').textContent).toBe('dark');
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY)!)[0].raw).toBe(JSON.stringify(fixture));
  expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).linked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
  await waitFor(() => expect(screen.getByText('Paused')).toBeTruthy());
  expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).linked).toBe(false);
});
it('retains a review and the device copy when the cloud save is rejected', async () => {
  const cloud = { payload: { ...fixture, theme: 'dark' }, revision: 2, legacy: false };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, options) =>
      options.method === 'PUT'
        ? Response.json({ error: 'Cloud copy changed' }, { status: 409 })
        : Response.json(cloud),
    ),
  );
  app();
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Keep this device' }));
  await waitFor(() =>
    expect(screen.getByRole('dialog').textContent).toContain('Cloud copy changed'),
  );
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY)!)[0].raw).toContain('"theme":"dark"');
});
