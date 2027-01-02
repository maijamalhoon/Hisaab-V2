// @vitest-environment jsdom
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../design';
import { AuthPage } from './Auth';
import { AUTH_KEY } from '../data/auth';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function app(mode: string) {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[`/auth/${mode}`]}>
        <Routes>
          <Route path="/auth/:mode" element={<AuthPage />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  );
}
it('shows sign-in failures while retaining the email and allowing another attempt', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, options) =>
      options
        ? Response.json({ error: 'Incorrect email or password.' }, { status: 400 })
        : Response.json({ configured: true }),
    ),
  );
  app('signin');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Sign in' }).hasAttribute('disabled')).toBe(false),
  );
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.test' } });
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'test-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect((await screen.findByRole('alert')).textContent).toContain('ghalat hai');
  expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('person@example.test');
});
it('verifies a recovery callback under Strict Mode and returns to sign-in after updating', async () => {
  sessionStorage.setItem(
    'hisaab-auth-callback',
    'access_token=recovery-test&refresh_token=test&type=recovery',
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, options) => {
      if (!options) return Response.json({ configured: true });
      const body = JSON.parse(options.body);
      return body.action === 'user' ? Response.json({ id: 'u1' }) : Response.json({});
    }),
  );
  app('callback');
  await screen.findByRole('heading', { name: 'Naya password' });
  fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
    target: { value: 'new-test-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Password save karo' }));
  await screen.findByRole('heading', { name: 'Password badal gaya' });
  expect(screen.getByRole('link', { name: 'Sign in par wapas' }).getAttribute('href')).toBe(
    '/auth/signin',
  );
  expect(localStorage.getItem(AUTH_KEY)).toBeNull();
});
it('rejects an expired callback instead of creating a session', async () => {
  sessionStorage.setItem(
    'hisaab-auth-callback',
    'error=access_denied&error_description=Link+expired',
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ configured: true })),
  );
  app('callback');
  expect((await screen.findByRole('alert')).textContent).toBe('Link expired');
  expect(localStorage.getItem(AUTH_KEY)).toBeNull();
});
