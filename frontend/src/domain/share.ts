import {
  dateLabel,
  dueDate,
  kinds,
  money,
  personBalance,
  today,
  type Entry,
  type Kind,
  type Person,
  type Snapshot,
} from './model';

/* ---------- Yaad dilao: the words, so nobody has to find them ---------- */
export type Tone = 'pyar' | 'mazaq' | 'seedhi';
export const tones: [string, Tone][] = [
  ['Pyar se', 'pyar'],
  ['Mazaq mein', 'mazaq'],
  ['Seedhi baat', 'seedhi'],
];
export function reminder(name: string, paisa: number, tone: Tone, due = '') {
  const first = name.trim().split(/\s+/)[0],
    sum = money(paisa);
  if (tone === 'mazaq')
    return `${first}, mere ${sum} aap ke paas chhutti manane gaye thay. Un se kaho ab ghar wapas aa jayein!`;
  if (tone === 'seedhi')
    return `${first}, ${sum} baqi hain.${
      due ? ` Wapsi ki tareekh ${dateLabel(due)} ${due < today() ? 'thi' : 'hai'}.` : ''
    } Kab tak mil jayenge?`;
  return `${first}, umeed hai sab khairiyat hai! ${sum} ka chhota sa hisaab baqi hai. Jab aasani ho, bhej dena.`;
}
/** No number is stored: WhatsApp itself asks who the message is for. */
export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/* ---------- Dost ka link: one friend’s part of the book, written into the link itself ---------- */
export interface Shared {
  /** The friend who opens the link. */
  name: string;
  /** Who sent it. Empty when they left it out. */
  from: string;
  seed: number;
  /** Paisa, seen from the sender: positive is still to come back to them. */
  balance: number;
  on: string;
  due: string;
  rows: { k: Kind; a: number; d: string }[];
}
const encode = (value: unknown) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, ''),
  read = (code: string) =>
    JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
          c.codePointAt(0)!,
        ),
      ),
    );
const ROWS = 12,
  order: Kind[] = ['lent', 'borrowed', 'received', 'paid'],
  DAY = 86400000,
  days = (date: string) => Math.round(Date.parse(date + 'T00:00Z') / DAY).toString(36),
  date = (text: string) => {
    const at = new Date(parseInt(text, 36) * DAY);
    return Number.isNaN(at.getTime()) ? '' : at.toISOString().slice(0, 10);
  };

/** Names, sums and dates only. The reasons stay in the sender’s own book. */
export function packShare(data: Snapshot, person: Person, from: string): string {
  const due = dueDate(data, person.id),
    rows = data.tx
      .filter((t) => t.pid === person.id)
      .sort((a, b) => b.d.localeCompare(a.d))
      .slice(0, ROWS)
      .map((t) => `${order.indexOf(t.k)}${t.a.toString(36)}.${days(t.d)}`);
  return encode([
    1,
    person.name.slice(0, 40),
    from.trim().slice(0, 40),
    person.seed || 7,
    personBalance(data, person.id),
    days(today()),
    due && days(due),
    rows.join(' '),
  ]);
}
/** Anyone can write a link, so everything in it is checked before it is shown. */
export function openShare(code: string): Shared | null {
  try {
    const [version, name, from, seed, balance, on, due, packed] = read(code);
    const rows = String(packed)
      .split(' ')
      .filter(Boolean)
      .slice(0, ROWS)
      .map((row) => {
        const [sum, day] = row.slice(1).split('.');
        return { k: order[Number(row[0])], a: parseInt(sum, 36), d: date(day) };
      });
    if (
      version !== 1 ||
      typeof name !== 'string' ||
      typeof from !== 'string' ||
      !name.trim() ||
      !Number.isSafeInteger(seed) ||
      !Number.isSafeInteger(balance) ||
      !date(on) ||
      rows.some((row) => !row.k || !Number.isSafeInteger(row.a) || row.a <= 0 || !row.d)
    )
      return null;
    return {
      name: name.slice(0, 40),
      from: from.slice(0, 40),
      seed,
      balance,
      on: date(on),
      due: due ? date(String(due)) : '',
      rows,
    };
  } catch {
    return null;
  }
}
export const shareLink = (code: string) => `${location.origin}/#/dost/${code}`;

/* ---------- Dost ki haan: the friend’s answer, carried home by a second link ---------- */
export interface Yes {
  name: string;
  seed: number;
  /** What they agreed to, seen from the book’s owner, and the day. */
  balance: number;
  on: string;
}
export const packYes = (shared: Shared, on = today()) =>
  encode([1, shared.name, shared.seed, shared.balance, days(on)]);
export function openYes(code: string): Yes | null {
  try {
    const [version, name, seed, balance, on] = read(code);
    if (
      version !== 1 ||
      typeof name !== 'string' ||
      !name.trim() ||
      !Number.isSafeInteger(seed) ||
      !Number.isSafeInteger(balance) ||
      typeof on !== 'string' ||
      !date(on)
    )
      return null;
    return { name: name.slice(0, 40), seed, balance, on: date(on) };
  } catch {
    return null;
  }
}
export const yesLink = (code: string) => `${location.origin}/#/haan/${code}`;
/** Whose yes it is. The face settles it when two friends share a name. */
export function whoseYes(data: Snapshot, yes: Yes): Person | undefined {
  const same = data.people.filter(
    (p) => p.name.trim().slice(0, 40).toLowerCase() === yes.name.trim().toLowerCase(),
  );
  return same.find((p) => (p.seed || 7) === yes.seed) || (same.length === 1 ? same[0] : undefined);
}

/* ---------- Patang: everyone who is even flies over the seesaw ---------- */
export interface KiteOf {
  id: string;
  name: string;
  seed?: number;
  /** The day the balance reached zero, and how many days it had been open. */
  on: string;
  took: number;
}
export function kites(data: Snapshot, most = 5): KiteOf[] {
  return data.people
    .flatMap((p) => {
      const rows = data.tx
        .filter((t: Entry) => t.pid === p.id)
        .sort((a, b) => a.d.localeCompare(b.d));
      if (rows.length < 2 || personBalance(data, p.id)) return [];
      let balance = 0,
        opened = '';
      for (const t of rows) {
        if (!balance) opened = t.d;
        balance += kinds[t.k].sign * t.a;
      }
      const on = rows[rows.length - 1].d;
      return [
        {
          id: p.id,
          name: p.name,
          seed: p.seed,
          on,
          took: Math.round((Date.parse(on) - Date.parse(opened)) / DAY),
        },
      ];
    })
    .sort((a, b) => b.on.localeCompare(a.on))
    .slice(0, most);
}
export const kiteLine = (k: KiteOf) =>
  `${k.name.trim().split(/\s+/)[0]} ka hisaab ${k.took ? `${k.took} din mein` : 'usi din'} barabar hua`;
