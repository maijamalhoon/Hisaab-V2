// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { calendarFile, googleLink } from './remind';

const due = { id: 'h-1', name: 'Internet, PTCL', d: '2027-01-10', kind: 'bill' as const, to: '/' };
it('fills in the calendar without an amount', () => {
  const link = new URL(googleLink(due));
  expect(link.searchParams.get('dates')).toBe('20270110T100000/20270110T101500');
  expect(link.searchParams.get('recur')).toBe('RRULE:FREQ=MONTHLY');
  const file = calendarFile([due, { ...due, id: 'p-1', name: 'Ali', kind: 'get' }]);
  expect(file).toContain('SUMMARY:Internet\\, PTCL ke paise dene hain\r\n');
  expect(file.match(/RRULE/g)).toHaveLength(1);
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(2);
});

/** The worker’s own file, run against a small stand-in for the phone. */
const worker = (kept: Record<string, string>) => {
  const on: Record<string, (event: unknown) => void> = {},
    showNotification = vi.fn(),
    store = {
      match: async (key: string) => (key in kept ? new Response(kept[key]) : undefined),
      put: async (key: string, response: Response) => void (kept[key] = await response.text()),
    },
    self = {
      addEventListener: (name: string, run: (event: unknown) => void) => (on[name] = run),
      registration: { showNotification },
      location: { origin: 'https://hisaab.test' },
    };
  new Function('self', 'caches', 'Response', readFileSync('public/yaad-sw.js', 'utf8'))(
    self,
    { open: async () => store },
    Object.assign(
      function (body: string) {
        return new Response(body);
      },
      { redirect: (to: string, status: number) => ({ to, status }) },
    ),
  );
  const fire = async (name: string, event: Record<string, unknown>) => {
    let result: unknown;
    const wait = (work: unknown) => (result = work);
    on[name]({ ...event, waitUntil: wait, respondWith: wait });
    return await result;
  };
  return { fire, showNotification };
};
it('says what is due once a day, and nothing on a quiet day', async () => {
  const kept = {
      '/yaad.json': JSON.stringify({
        on: true,
        quiet: false,
        list: [
          { d: '2020-01-01', n: 'Ali' },
          { d: '2020-01-02', n: 'Internet' },
          { d: '2999-01-01', n: 'Sara' },
        ],
      }),
    },
    phone = worker(kept);
  await phone.fire('periodicsync', { tag: 'hisaab-yaad' });
  await phone.fire('periodicsync', { tag: 'hisaab-yaad' });
  expect(phone.showNotification).toHaveBeenCalledTimes(1);
  expect(phone.showNotification.mock.calls[0][1].body).toBe('Aaj yaad rakho: Ali, Internet');
  const quiet = worker({
    '/yaad.json': JSON.stringify({ on: true, quiet: true, list: [{ d: '2020-01-01', n: 'Ali' }] }),
  });
  await quiet.fire('periodicsync', { tag: 'hisaab-yaad' });
  expect(quiet.showNotification.mock.calls[0][1].body).toBe('Aaj 1 cheez dekhni hai');
  const off = worker({ '/yaad.json': JSON.stringify({ on: false, list: [] }) });
  await off.fire('periodicsync', { tag: 'hisaab-yaad' });
  expect(off.showNotification).not.toHaveBeenCalled();
});
it('keeps a shared bank message on the phone, and leaves every other request alone', async () => {
  const kept: Record<string, string> = {},
    phone = worker(kept),
    form = new Map([['text', 'Rs 500 debited']]);
  expect(
    await phone.fire('fetch', {
      request: { method: 'POST', url: 'https://hisaab.test/bank', formData: async () => form },
    }),
  ).toEqual({ to: '/#/app?bank', status: 303 });
  expect(kept['/bank.txt']).toBe('Rs 500 debited');
  for (const request of [
    { method: 'GET', url: 'https://hisaab.test/bank' },
    { method: 'POST', url: 'https://hisaab.test/api/records' },
    { method: 'POST', url: 'https://other.test/bank' },
  ])
    expect(await phone.fire('fetch', { request })).toBeUndefined();
});
