import { accountBalance, totals, type Entry, type Snapshot } from './model';
import type { Income, Spending, Transfer } from './model';

/** Where all of it is: in the pockets, put aside, with people. What is owed is not yours. */
export function whereIsIt(data: Snapshot) {
  const { get, owe } = totals(data),
    of = (gullak: boolean) =>
      data.accts.filter((a) => !!a.gullak === gullak).map((a) => accountBalance(data, a.id)),
    add = (values: number[]) => values.reduce((total, value) => total + value, 0),
    pockets = add(of(false)),
    saved = add(of(true).filter((value) => value > 0)),
    // A committee taken early still has to be paid, so that gullak stands below zero.
    ahead = Math.abs(add(of(true).filter((value) => value < 0)));
  return { pockets, saved, get, owe, ahead, mine: pockets + saved + get - owe - ahead };
}

export type Move = Entry | Spending | Transfer | Income;
export type Way = 'out' | 'in' | 'between';
export const isEntry = (row: Move): row is Entry => 'pid' in row;
export const isSpending = (row: Move): row is Spending => 'c' in row;
export const isTransfer = (row: Move): row is Transfer => 'f' in row;
export const wayOf = (row: Move): Way =>
  isTransfer(row)
    ? 'between'
    : isSpending(row) || (isEntry(row) && ['lent', 'paid'].includes(row.k))
      ? 'out'
      : 'in';

/** Every move in one list, newest first. Within a day the one written last comes first. */
export function moves(data: Snapshot): Move[] {
  return [data.tx, data.sp, data.xf, data.inc || []]
    .flatMap((rows) => rows.map((row, i) => ({ row: row as Move, i })))
    .sort((a, b) => b.row.d.localeCompare(a.row.d) || b.i - a.i)
    .map(({ row }) => row);
}
export const firstName = (data: Snapshot, pid: string) =>
  data.people
    .find((p) => p.id === pid)
    ?.name.trim()
    .split(/\s+/)[0] || '';

/** What happened, as the title of a row. Inside one person’s page the name is not repeated. */
export function moveTitle(data: Snapshot, row: Move, named = false): string {
  const account = (id: string) => data.accts.find((a) => a.id === id)?.name || 'Hata hua account';
  if (isTransfer(row)) return `${account(row.f)} se ${account(row.t)}`;
  if (isEntry(row)) {
    const name = named ? firstName(data, row.pid) : '';
    return {
      lent: name ? `${name} ko diya` : 'Maine diya',
      borrowed: name ? `${name} se liya` : 'Maine liya',
      received: name ? `${name} se wapas mila` : 'Wapas mila',
      paid: name ? `${name} ko wapas diya` : 'Wapas diya',
    }[row.k];
  }
  return row.n || (isSpending(row) ? '' : 'Kamai');
}

export interface Day {
  d: string;
  rows: Move[];
}
export function byDay(rows: Move[]): Day[] {
  const days: Day[] = [];
  for (const row of rows) {
    const last = days[days.length - 1];
    if (last?.d === row.d) last.rows.push(row);
    else days.push({ d: row.d, rows: [row] });
  }
  return days;
}
