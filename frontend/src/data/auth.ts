export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  user: { id: string; email?: string };
}
export const AUTH_KEY = 'hisaab-auth.v1';
export async function authRequest(action: string, fields: Record<string, string> = {}) {
  let response: Response;
  try {
    response = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }),
    });
  } catch {
    throw new Error('Couldn’t connect. Check your connection and try again.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Couldn’t complete that request. Try again.');
  return data;
}
export function readSession(): Session | null {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  const value = JSON.parse(raw);
  if (!value?.access_token || !value?.user?.id)
    throw new Error('The saved session could not be read. Sign in again.');
  return value;
}
export function saveSession(value: Session) {
  if (!value.access_token || !value.user?.id)
    throw new Error('The session could not be verified. Sign in again.');
  localStorage.setItem(
    AUTH_KEY,
    JSON.stringify({
      ...value,
      expires_at: value.expires_at || Math.floor(Date.now() / 1000) + (value.expires_in || 3600),
    }),
  );
  dispatchEvent(new Event('hisaab-auth-changed'));
}
