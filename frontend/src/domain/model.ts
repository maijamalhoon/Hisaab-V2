import { parseBackup } from '../../../shared/backup.js';
import { sayIt } from '../data/say';

export type Kind = 'lent' | 'borrowed' | 'received' | 'paid';
export type AccountType = 'cash' | 'bank' | 'wallet' | 'other';
export type Category = 'food' | 'shopping' | 'home' | 'health' | 'transport' | 'bills' | 'other';
export interface Person {
  id: string;
  name: string;
  rel?: string;
  seed?: number;
  /** The balance this person last agreed to, and the day they did. */
  ok?: { a: number; d: string };
}
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  open: number;
  /** Money put aside: savings, a committee, a business. Still yours, but not for spending. */
  gullak?: boolean;
}
export interface Entry {
  id: string;
  pid: string;
  k: Kind;
  a: number;
  d: string;
  due?: string;
  n?: string;
  ac?: string;
}
export interface Transfer {
  id: string;
  f: string;
  t: string;
  a: number;
  d: string;
  n?: string;
}
export interface Spending {
  id: string;
  c: Category;
  a: number;
  d: string;
  n?: string;
  ac?: string;
  /** The monthly bill this paid, and the month it was for. */
  h?: string;
  hm?: string;
}
/** Money that came in and is nobody’s loan: a salary, a sale, a gift. */
export interface Income {
  id: string;
  a: number;
  d: string;
  n?: string;
  ac?: string;
}
/** Something that comes round every month: electricity, rent, an instalment. */
export interface Bill {
  id: string;
  name: string;
  /** Paisa. Zero when it is different each time. */
  a: number;
  day: number;
  c: Category;
  /** The first month it counts for, as YYYY-MM. */
  since: string;
  /** Instalments end. How many there are, and how many were paid before it was written here. */
  of?: number;
  done?: number;
}
/** A savings circle: everyone pays each month and one person takes the lot. */
export interface Committee {
  id: string;
  name: string;
  a: number;
  /** How many people, which is also how many months. */
  n: number;
  day: number;
  from: string;
  /** Which month is mine. */
  turn?: number;
  /** The gullak account that holds what was paid in. */
  gid: string;
}
export interface Snapshot extends Record<string, unknown> {
  people: Person[];
  tx: Entry[];
  accts: Account[];
  xf: Transfer[];
  sp: Spending[];
  /** Absent until the first income, so copies made before it existed stay byte-for-byte the same. */
  inc?: Income[];
  har?: Bill[];
  com?: Committee[];
  la: string;
  theme: 'auto' | 'light' | 'dark';
  v: number;
  bk: string;
  pin: string;
  ps: string;
  onboarded: boolean;
  feedback?: { sound: boolean; haptics: boolean };
  /** The name a friend sees on a link. Asked for only when one is sent. */
  me?: string;
}
export const kinds: Record<Kind, { sign: number; label: string; icon: string }> = {
  lent: { sign: 1, label: 'Maine diya', icon: 'up' },
  borrowed: { sign: -1, label: 'Maine liya', icon: 'down' },
  received: { sign: -1, label: 'Wapas mila', icon: 'down' },
  paid: { sign: 1, label: 'Wapas diya', icon: 'up' },
};
export const categories: Record<Category, { label: string; color: string; icon: string }> = {
  food: { label: 'Khana', color: 'orange', icon: 'food' },
  shopping: { label: 'Shopping', color: 'orchid', icon: 'bag' },
  home: { label: 'Ghar', color: 'sky', icon: 'home' },
  health: { label: 'Sehat', color: 'owe', icon: 'heart' },
  transport: { label: 'Safar', color: 'mango', icon: 'bus' },
  bills: { label: 'Bill', color: 'get', icon: 'bolt' },
  other: { label: 'Baqi', color: 'mute', icon: 'other' },
};
export const emptySnapshot = (): Snapshot => ({
  people: [],
  tx: [],
  accts: [],
  xf: [],
  sp: [],
  la: '',
  theme: 'auto',
  v: 2,
  bk: '',
  pin: '',
  ps: '',
  onboarded: false,
});
export function decode(raw: string): Snapshot {
  let data: Snapshot;
  try {
    data = parseBackup(raw, emptySnapshot()) as Snapshot;
  } catch (e) {
    throw new Error(sayIt((e as Error).message));
  }
  // Also reject arithmetic that cannot be represented exactly, without changing the source.
  for (const person of data.people) personBalance(data, person.id);
  for (const account of data.accts) accountBalance(data, account.id);
  totals(data);
  return data;
}
function exact(value: number): number {
  if (!Number.isSafeInteger(value))
    throw new Error('Kul raqam had se bari ho gayi hai. Is copy ka backup rakh lo.');
  return value;
}
export const personBalance = (data: Snapshot, id: string): number =>
  data.tx.filter((t) => t.pid === id).reduce((sum, t) => exact(sum + kinds[t.k].sign * t.a), 0);
export function accountBalance(data: Snapshot, id: string): number {
  let balance = data.accts.find((a) => a.id === id)?.open || 0;
  for (const t of data.tx) if (t.ac === id) balance = exact(balance - kinds[t.k].sign * t.a);
  for (const t of data.xf) {
    if (t.f === id) balance = exact(balance - t.a);
    if (t.t === id) balance = exact(balance + t.a);
  }
  for (const s of data.sp) if (s.ac === id) balance = exact(balance - s.a);
  for (const i of data.inc || []) if (i.ac === id) balance = exact(balance + i.a);
  return balance;
}
export function totals(data: Snapshot) {
  return data.people.reduce(
    (result, p) => {
      const b = personBalance(data, p.id);
      if (b > 0) result.get = exact(result.get + b);
      else result.owe = exact(result.owe - b);
      return result;
    },
    { get: 0, owe: 0 },
  );
}
export function outstanding(data: Snapshot, id: string) {
  const b = personBalance(data, id);
  if (!b) return [];
  const sign = Math.sign(b),
    rows = data.tx.filter((t) => t.pid === id);
  let credit = rows.filter((t) => kinds[t.k].sign !== sign).reduce((sum, t) => sum + t.a, 0);
  return rows
    .filter((t) => kinds[t.k].sign === sign)
    .sort((a, b) => a.d.localeCompare(b.d))
    .map((t) => {
      const used = Math.min(credit, t.a);
      credit -= used;
      return { entry: t, left: t.a - used };
    })
    .filter((row) => row.left > 0 && row.entry.due && ['lent', 'borrowed'].includes(row.entry.k));
}
export const dueDate = (data: Snapshot, id: string) =>
  outstanding(data, id)
    .map((row) => row.entry.due!)
    .sort()[0] || '';
/** How far the current balance has come: what was lent or borrowed since the last clean slate, and what is back. */
export function paybackPath(data: Snapshot, id: string) {
  let balance = 0,
    total = 0;
  for (const t of data.tx.filter((t) => t.pid === id).sort((a, b) => a.d.localeCompare(b.d))) {
    const next = exact(balance + kinds[t.k].sign * t.a);
    if (!next) total = 0;
    else if (Math.sign(next) !== Math.sign(balance)) total = Math.abs(next);
    else if (Math.abs(next) > Math.abs(balance)) total = exact(total + t.a);
    balance = next;
  }
  const left = Math.abs(balance);
  return { total, left, back: total - left };
}
export const monthSpending = (data: Snapshot, month: string) =>
  data.sp.filter((s) => s.d.slice(0, 7) === month);
export const spendingTotal = (data: Snapshot, month: string) =>
  monthSpending(data, month).reduce((sum, s) => exact(sum + s.a), 0);
export const incomeTotal = (data: Snapshot, month: string) =>
  (data.inc || []).filter((i) => i.d.slice(0, 7) === month).reduce((sum, i) => exact(sum + i.a), 0);
/** The previous month up to the same day, so a month in progress is not compared with a full one. */
export function previousSpending(data: Snapshot, month: string, now: string) {
  const previous = shiftMonth(month, -1),
    day = month === now.slice(0, 7) ? now.slice(8) : '31';
  return monthSpending(data, previous)
    .filter((s) => s.d.slice(8) <= day)
    .reduce((sum, s) => exact(sum + s.a), 0);
}
export const money = (value: number) =>
  `${value < 0 ? '−' : ''}Rs ${(Math.abs(value) / 100).toLocaleString('en-IN', { minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
export function parseAmount(text: string, allowZero = false): number {
  if (!/^(\d{1,9})(\.\d{1,2})?$/.test(text.trim()))
    throw new Error('Raqam sirf number mein likho.');
  const [whole, fraction = ''] = text.trim().split('.');
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!allowZero && value === 0) throw new Error('Raqam zero se zyada likho.');
  return exact(value);
}
export const iso = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const today = () => iso(new Date());
export function shiftMonth(month: string, by: number) {
  const d = new Date(month + '-01T00:00');
  d.setMonth(d.getMonth() + by);
  return iso(d).slice(0, 7);
}
export const dateLabel = (date: string) =>
  new Date(date + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export function dueLabel(date: string) {
  if (!date) return '';
  const days = Math.round(
    (new Date(date + 'T00:00').getTime() - new Date(today() + 'T00:00').getTime()) / 86400000,
  );
  return days < 0 ? `${-days} din late` : days === 0 ? 'Aaj wapsi hai' : `${dateLabel(date)} tak`;
}
export const hasRecords = (data: Snapshot) =>
  !!(
    data.people.length ||
    data.tx.length ||
    data.sp.length ||
    data.xf.length ||
    data.inc?.length ||
    data.har?.length ||
    data.com?.length ||
    data.accts.length > 1 ||
    data.accts.some((a) => a.open || a.name !== 'Cash' || a.type !== 'cash')
  );
export function defaultAccount(data: Snapshot): Snapshot {
  if (data.accts.length) return data;
  const id = crypto.randomUUID();
  return { ...data, accts: [{ id, name: 'Cash', type: 'cash', open: 0 }], la: id };
}
