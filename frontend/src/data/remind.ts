import { dues, type Due } from '../domain/monthly';
import { today, type Snapshot } from '../domain/model';

/** Which phone this is matters here, not whose book: so this is kept beside the book and not in it. */
const STORE = 'hisaab-yaad',
  SWITCH = 'hisaab-yaad.v1';
type Periodic = {
  periodicSync?: {
    register: (tag: string, options: { minInterval: number }) => Promise<void>;
    unregister: (tag: string) => Promise<void>;
  };
};
export const remindersOn = () => localStorage.getItem(SWITCH) === 'on';
/** Only a phone that can wake the app by itself can keep this promise. */
export async function canRemind(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return false;
  const worker = (await navigator.serviceWorker.getRegistration()) as Periodic | undefined;
  return !!worker?.periodicSync;
}
export async function setReminders(on: boolean, data: Snapshot): Promise<'on' | 'off' | 'refused'> {
  const worker = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & Periodic;
  if (!on) {
    localStorage.setItem(SWITCH, 'off');
    await worker.periodicSync?.unregister(STORE).catch(() => undefined);
    keepReminders(data);
    return 'off';
  }
  if ((await Notification.requestPermission()) !== 'granted') return 'refused';
  try {
    await worker.periodicSync!.register(STORE, { minInterval: 12 * 3600000 });
  } catch {
    return 'refused';
  }
  localStorage.setItem(SWITCH, 'on');
  keepReminders(data);
  return 'on';
}
/** Leaves the worker a list of names and days, and puts today’s count on the app’s icon. */
export function keepReminders(data: Snapshot) {
  const list = dues(data),
    waiting = list.filter((row) => row.d <= today()).length,
    badge = navigator as Navigator & {
      setAppBadge?: (count: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
  void (waiting ? badge.setAppBadge?.(waiting) : badge.clearAppBadge?.())?.catch(() => undefined);
  if (!('caches' in window) || localStorage.getItem(SWITCH) === null) return;
  void caches
    .open(STORE)
    .then(async (store) => {
      const old = await store.match('/yaad.json'),
        told = old ? (await old.json()).told : '';
      await store.put(
        '/yaad.json',
        new Response(
          JSON.stringify({
            on: remindersOn(),
            quiet: !!data.pin,
            list: list.slice(0, 200).map((row) => ({ d: row.d, n: row.name })),
            told,
          }),
        ),
      );
    })
    .catch(() => undefined);
}
/** The bank message the worker put aside, once. */
export async function takeShared(): Promise<string> {
  try {
    const store = await caches.open(STORE),
      kept = await store.match('/bank.txt');
    if (!kept) return '';
    await store.delete('/bank.txt');
    return await kept.text();
  } catch {
    return '';
  }
}

/* ---------- The phone’s own calendar, which works on every phone ---------- */
export const dueTitle = (due: Due) =>
  ({
    get: `${due.name} se paisa wapas lena hai`,
    owe: `${due.name} ko paisa wapas dena hai`,
    bill: `${due.name} ke paise dene hain`,
    circle: `${due.name} ki qist dalni hai`,
    turn: `${due.name}: meri bari`,
  })[due.kind];
const monthly = (due: Due) => due.kind === 'bill' || due.kind === 'circle',
  stamp = (due: Due, time: string) => `${due.d.replaceAll('-', '')}T${time}`;
/** A page that is filled in and not yet saved: the calendar asks before it keeps anything. */
export function googleLink(due: Due): string {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: dueTitle(due),
    details: `Hisaab: ${location.origin}/#/app`,
    dates: `${stamp(due, '100000')}/${stamp(due, '101500')}`,
    ...(monthly(due) ? { recur: 'RRULE:FREQ=MONTHLY' } : {}),
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
export function calendarFile(list: Due[]): string {
  const safe = (text: string) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\s+/g, ' ');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hisaab//Yaad//UR',
    ...list.flatMap((due) => [
      'BEGIN:VEVENT',
      `UID:${due.id}@hisaab`,
      `DTSTAMP:${today().replaceAll('-', '')}T000000Z`,
      `DTSTART:${stamp(due, '100000')}`,
      `DTEND:${stamp(due, '101500')}`,
      `SUMMARY:${safe(dueTitle(due))}`,
      ...(monthly(due) ? ['RRULE:FREQ=MONTHLY'] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${safe(dueTitle(due))}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
export const appleDevice = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
