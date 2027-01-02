// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../design';
import fixture from '../../../test/fixtures/representative.json';
import { FinanceProvider, useFinance } from './context';
import { DATA_KEY, RECOVERY_KEY } from './device';
import { AUTH_KEY } from './auth';
import { decode } from '../domain/model';
import { SYNC_KEY, fingerprint } from './sync';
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
const paused = () =>
  localStorage.setItem(
    SYNC_KEY,
    JSON.stringify({ userId: 'u1', linked: false, revision: 1, fingerprint: 'old' }),
  );
/** A small in-memory stand-in for the records API. */
function server(payload: unknown, revision: number) {
  const state = { payload, revision };
  const fetcher = vi.fn(async (url: string, options?: { method?: string; body?: string }) => {
    if (url !== '/api/records') return Response.json({ configured: true });
    if (options?.method !== 'PUT') return Response.json({ ...state, legacy: false });
    const body = JSON.parse(options.body!);
    if (body.expectedRevision !== state.revision)
      return Response.json({ error: 'changed' }, { status: 409 });
    Object.assign(state, { payload: body.payload, revision: state.revision + 1 });
    return Response.json({ revision: state.revision });
  });
  vi.stubGlobal('fetch', fetcher);
  return {
    state,
    puts: () => fetcher.mock.calls.filter(([, options]) => options?.method === 'PUT'),
  };
}
const blank = {
  ...fixture,
  people: [],
  tx: [],
  xf: [],
  sp: [],
  accts: [{ id: 'new', name: 'Cash', type: 'cash', open: 0 }],
  la: 'new',
};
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
  paused();
  const request = vi.fn(async (_url: string) => Response.json({ configured: true }));
  vi.stubGlobal('fetch', request);
  app();
  fireEvent.click(screen.getByRole('button', { name: 'Demo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cloud se jorho' }));
  expect(request.mock.calls.every(([url]) => url === '/api/config')).toBe(true);
  expect(screen.getByRole('alert').textContent).toContain('Pehle demo band karo');
});
it('reviews differing copies, preserves the device bytes, and links after using cloud', async () => {
  paused();
  const cloud = { payload: { ...fixture, theme: 'dark' }, revision: 2, legacy: false };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(cloud)),
  );
  app();
  fireEvent.click(screen.getByRole('button', { name: 'Cloud se jorho' }));
  await screen.findByRole('dialog');
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
  fireEvent.click(screen.getByRole('button', { name: 'Cloud wala rakho' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByTestId('theme').textContent).toBe('dark');
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY)!)[0].raw).toBe(JSON.stringify(fixture));
  expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).linked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
  await waitFor(() => expect(screen.getByText('Ruka hua hai')).toBeTruthy());
  expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).linked).toBe(false);
});
it('retains a review and the device copy when the cloud save is rejected', async () => {
  paused();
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
  fireEvent.click(screen.getByRole('button', { name: 'Cloud se jorho' }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Phone wala rakho' }));
  await waitFor(() =>
    expect(screen.getByRole('dialog').textContent).toContain('Cloud copy changed'),
  );
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY)!)[0].raw).toContain('"theme":"dark"');
});

it('starts saving by itself after the first sign-in', async () => {
  const cloud = server(null, 0);
  app();
  await screen.findByText('Cloud se jura hai');
  expect(cloud.state.payload).toEqual(fixture);
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
});
it('opens the account’s records on a new, blank device without asking', async () => {
  localStorage.setItem(DATA_KEY, JSON.stringify(blank));
  const cloud = server({ ...fixture, theme: 'dark' }, 3);
  app();
  await waitFor(() => expect(screen.getByTestId('theme').textContent).toBe('dark'));
  await screen.findByText('Cloud se jura hai');
  expect(JSON.parse(localStorage.getItem(DATA_KEY)!).people).toEqual(fixture.people);
  expect(cloud.puts()).toHaveLength(0);
});
it('fills a blank cloud copy from a device that has records', async () => {
  const cloud = server(blank, 2);
  app();
  await screen.findByText('Cloud se jura hai');
  expect(cloud.state).toEqual({ payload: fixture, revision: 3 });
});
it('asks when both sides have different records, and changes neither', async () => {
  const other = { ...fixture, theme: 'dark' },
    cloud = server(other, 2);
  app();
  await screen.findByRole('button', { name: 'Dono hisaab dekho' });
  expect(cloud.state).toEqual({ payload: other, revision: 2 });
  expect(localStorage.getItem(DATA_KEY)).toBe(JSON.stringify(fixture));
});
it('never sends one account’s device records to a second account by itself', async () => {
  localStorage.setItem(
    SYNC_KEY,
    JSON.stringify({ userId: 'someone-else', linked: false, revision: 4, fingerprint: 'x' }),
  );
  const cloud = server(null, 0);
  app();
  await new Promise((resolve) => setTimeout(resolve, 60));
  expect(cloud.state.payload).toBeNull();
  expect(screen.getByRole('button', { name: 'Cloud se jorho' })).toBeTruthy();
});
it('catches up with another device on opening, but asks if this one has unsynced changes', async () => {
  const link = async (data: unknown) =>
    localStorage.setItem(
      SYNC_KEY,
      JSON.stringify({
        userId: 'u1',
        linked: true,
        revision: 2,
        fingerprint: await fingerprint(decode(JSON.stringify(data))),
      }),
    );
  await link(fixture);
  server({ ...fixture, theme: 'dark' }, 5);
  app();
  await waitFor(() => expect(screen.getByTestId('theme').textContent).toBe('dark'));
  expect(localStorage.getItem(RECOVERY_KEY)).toBeNull();
  expect(JSON.parse(localStorage.getItem(SYNC_KEY)!).revision).toBe(5);
  cleanup();
  localStorage.setItem(DATA_KEY, JSON.stringify({ ...fixture, theme: 'light' }));
  await link(fixture);
  const cloud = server({ ...fixture, theme: 'dark' }, 5);
  app();
  await screen.findByRole('button', { name: 'Dono hisaab dekho' });
  expect(screen.getByTestId('theme').textContent).toBe('light');
  expect(cloud.puts()).toHaveLength(0);
});
