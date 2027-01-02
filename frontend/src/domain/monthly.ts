import {
  accountBalance,
  decode,
  dueDate,
  parseAmount,
  personBalance,
  shiftMonth,
  today,
  type Bill,
  type Category,
  type Committee,
  type Snapshot,
} from './model';
import { pocketAccount } from './toss';

/* ---------- What comes round every month: bills, instalments, committees ---------- */
export const monthsApart = (from: string, to: string) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
  Number(to.slice(5, 7)) -
  Number(from.slice(5, 7));
/** The 31st becomes the last day of a shorter month. */
export function dayIn(month: string, day: number) {
  const last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
export interface BillState {
  bill: Bill;
  /** The month still to be paid, or the one that was just paid. */
  month: string;
  due: string;
  paid: boolean;
  /** When it was paid, and how much that was. */
  on?: string;
  a: number;
  late: boolean;
  /** Instalments only. */
  given: number;
  over: boolean;
}
export function billState(data: Snapshot, bill: Bill, now = today()): BillState {
  const month = now.slice(0, 7),
    mine = data.sp.filter((s) => s.h === bill.id),
    paidFor = (m: string) => mine.find((s) => s.hm === m),
    given = (bill.done || 0) + mine.length,
    over = !!bill.of && given >= bill.of,
    last = shiftMonth(month, -1),
    // Last month’s stays on the list until this month’s own day comes.
    open =
      bill.since <= last && !paidFor(last) && !paidFor(month) && now < dayIn(month, bill.day)
        ? last
        : bill.since > month
          ? bill.since
          : month,
    record = paidFor(open),
    due = dayIn(open, bill.day);
  return {
    bill,
    month: open,
    due,
    paid: !!record || over,
    on: record?.d,
    a: record?.a || bill.a,
    late: !record && !over && due < now,
    given,
    over,
  };
}
/** Still to pay first, the nearest day on top; then what is done; finished instalments last. */
export const billStates = (data: Snapshot, now = today()) =>
  (data.har || [])
    .map((bill) => billState(data, bill, now))
    .sort(
      (a, b) =>
        Number(a.over) - Number(b.over) ||
        Number(a.paid) - Number(b.paid) ||
        a.due.localeCompare(b.due),
    );

export interface CircleState {
  circle: Committee;
  /** Months paid so far, and the month running now, both counted from 1. */
  paid: number;
  now: number;
  due: string;
  late: boolean;
  /** Everything that is to be paid by now is paid. */
  clear: boolean;
  /** All the money of one round, and whether I already had it. */
  pot: number;
  taken: boolean;
  mine: boolean;
  over: boolean;
  /** What I have put in and not had back. Below zero: I had it early and still pay. */
  inside: number;
}
export function circleState(data: Snapshot, circle: Committee, now = today()): CircleState {
  const account = data.accts.find((a) => a.id === circle.gid),
    sum = (rows: { a: number }[]) => rows.reduce((total, row) => total + row.a, 0),
    put = (account?.open || 0) + sum(data.xf.filter((t) => t.t === circle.gid)),
    paid = Math.min(circle.n, Math.floor(put / circle.a)),
    running = Math.max(0, Math.min(circle.n, monthsApart(circle.from, now.slice(0, 7)) + 1)),
    due = dayIn(shiftMonth(circle.from, Math.min(paid, circle.n - 1)), circle.day),
    taken = data.xf.some((t) => t.f === circle.gid && t.a > circle.a),
    clear = paid >= running;
  return {
    circle,
    paid,
    now: running,
    due,
    late: !clear && due < now,
    clear,
    pot: circle.a * circle.n,
    taken,
    mine: !!circle.turn && running >= circle.turn && !taken,
    over: paid >= circle.n && (taken || !circle.turn),
    inside: account ? accountBalance(data, account.id) : 0,
  };
}
export const circleStates = (data: Snapshot, now = today()) =>
  (data.com || [])
    .map((circle) => circleState(data, circle, now))
    .sort((a, b) => Number(a.over) - Number(b.over) || Number(a.clear) - Number(b.clear));

const pocketOf = (data: Snapshot, id: string) => {
  const ac = pocketAccount(data)?.id;
  if (ac) return ac;
  data.accts.push({ id: `${id}-cash`, name: 'Cash', type: 'cash', open: 0 });
  data.la = `${id}-cash`;
  return data.la;
};
const copy = (data: Snapshot) => structuredClone(data),
  checked = (data: Snapshot) => decode(JSON.stringify(data));

export function payBill(
  data: Snapshot,
  billId: string,
  a?: number,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = copy(data),
    bill = next.har?.find((b) => b.id === billId);
  if (!bill) throw new Error('Yeh bill ab list mein nahi.');
  const state = billState(data, bill),
    amount = a || bill.a;
  if (state.paid) throw new Error('Is mahine ka pehle hi likha hai.');
  if (!amount) throw new Error('Is dafa kitna aaya?');
  next.sp.push({
    id,
    c: bill.c,
    a: amount,
    d: today(),
    n: bill.name,
    ac: pocketOf(next, id),
    h: bill.id,
    hm: state.month,
  });
  return checked(next);
}
/** Paying in is not spending: the money is still mine, in the committee’s gullak. */
export function payCircle(
  data: Snapshot,
  circleId: string,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = copy(data),
    circle = next.com?.find((c) => c.id === circleId);
  if (!circle) throw new Error('Yeh committee ab list mein nahi.');
  if (circleState(data, circle).paid >= circle.n)
    throw new Error('Is ki sari qistein ho chuki hain.');
  next.xf.push({ id, f: pocketOf(next, id), t: circle.gid, a: circle.a, d: today(), n: '' });
  return checked(next);
}
export function takeCircle(
  data: Snapshot,
  circleId: string,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = copy(data),
    circle = next.com?.find((c) => c.id === circleId);
  if (!circle) throw new Error('Yeh committee ab list mein nahi.');
  const state = circleState(data, circle);
  if (state.taken) throw new Error('Yeh pehle hi likhi hui hai.');
  next.xf.push({ id, f: circle.gid, t: pocketOf(next, id), a: state.pot, d: today(), n: '' });
  return checked(next);
}

export interface BillDraft {
  id?: string;
  name: string;
  amount: string;
  day: number;
  c: Category;
  of?: string;
  done?: string;
}
const count = (text: string | undefined, label: string, low: number, high: number) => {
  const value = Number(text || 0);
  if (!Number.isInteger(value) || value < low || value > high)
    throw new Error(`${label} ${low} se ${high} tak likho.`);
  return value;
};
export function saveBill(
  data: Snapshot,
  draft: BillDraft,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = copy(data),
    old = next.har?.find((b) => b.id === draft.id);
  if (!draft.name.trim()) throw new Error('Naam likho.');
  const of = draft.of ? count(draft.of, 'Kul qistein', 1, 600) : 0,
    done = of ? count(draft.done, 'De chuke qistein', 0, of) : 0,
    now = today(),
    bill: Bill = {
      id: old?.id || id,
      name: draft.name.trim(),
      a: parseAmount(draft.amount || '0', true),
      day: draft.day,
      c: draft.c,
      // A day that has already passed this month is taken as paid, so nothing starts out late.
      since:
        old?.since ||
        (dayIn(now.slice(0, 7), draft.day) < now
          ? shiftMonth(now.slice(0, 7), 1)
          : now.slice(0, 7)),
      ...(of ? { of, done } : {}),
    };
  next.har = old ? next.har!.map((b) => (b === old ? bill : b)) : [...(next.har || []), bill];
  return checked(next);
}
export function dropBill(data: Snapshot, id: string): Snapshot {
  const next = copy(data);
  next.har = next.har?.filter((b) => b.id !== id);
  return checked(next);
}
export interface CircleDraft {
  id?: string;
  name: string;
  amount: string;
  people: string;
  day: number;
  from: string;
  turn?: string;
  paid?: string;
}
export function saveCircle(
  data: Snapshot,
  draft: CircleDraft,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = copy(data),
    old = next.com?.find((c) => c.id === draft.id),
    name = draft.name.trim();
  if (!name) throw new Error('Naam likho.');
  const a = parseAmount(draft.amount || ''),
    n = count(draft.people, 'Kitne log', 2, 60),
    turn = draft.turn ? count(draft.turn, 'Meri bari', 1, n) : undefined,
    paid = count(draft.paid, 'De chuke mahine', 0, n);
  if (!/^\d{4}-\d\d$/.test(draft.from)) throw new Error('Shuru ka mahina chuno.');
  const held = (gid: string) => next.com?.some((c) => c.gid === gid && c.id !== old?.id);
  // A gullak they already keep under this name becomes the committee’s own, with everything in it.
  let gullak = next.accts.find((g) =>
    old
      ? g.id === old.gid
      : g.gullak && !held(g.id) && g.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
  );
  if (!gullak) {
    gullak = { id: `${id}-gullak`, name, type: 'other', open: 0, gullak: true };
    next.accts.push(gullak);
  }
  gullak.name = name;
  // What was paid before the app knew about it is the amount the gullak opens with.
  if (draft.paid !== undefined) {
    const written = next.xf.filter((t) => t.t === gullak!.id).reduce((sum, t) => sum + t.a, 0);
    gullak.open = Math.max(0, paid * a - written);
  }
  const circle: Committee = {
    id: old?.id || id,
    name,
    a,
    n,
    day: draft.day,
    from: draft.from,
    ...(turn ? { turn } : {}),
    gid: gullak.id,
  };
  next.com = old ? next.com!.map((c) => (c === old ? circle : c)) : [...(next.com || []), circle];
  return checked(next);
}
/** The gullak stays, with its money and its history, unless nothing was ever in it. */
export function dropCircle(data: Snapshot, id: string): Snapshot {
  const next = copy(data),
    circle = next.com?.find((c) => c.id === id);
  next.com = next.com?.filter((c) => c.id !== id);
  if (
    circle &&
    !next.xf.some((t) => t.f === circle.gid || t.t === circle.gid) &&
    !next.accts.find((a) => a.id === circle.gid)?.open
  )
    next.accts = next.accts.filter((a) => a.id !== circle.gid);
  return checked(next);
}
/** What this month still asks for, and how much of it is done. */
export function monthLeft(data: Snapshot, now = today()) {
  const bills = billStates(data, now).filter((b) => !b.over && b.month <= now.slice(0, 7)),
    circles = circleStates(data, now).filter((c) => !c.over && c.now > 0),
    open = bills.filter((b) => !b.paid),
    unpaid = circles.filter((c) => !c.clear);
  return {
    left: open.reduce((sum, b) => sum + b.a, 0) + unpaid.reduce((sum, c) => sum + c.circle.a, 0),
    waiting: open.length + unpaid.length,
    done: bills.length + circles.length - open.length - unpaid.length,
  };
}

/* ---------- Everything with a day on it, in one list ---------- */
export interface Due {
  id: string;
  name: string;
  d: string;
  kind: 'get' | 'owe' | 'bill' | 'circle' | 'turn';
  to: string;
}
/** Names and days only, never an amount, because this is what a locked phone shows. */
export function dues(data: Snapshot, now = today()): Due[] {
  const list: Due[] = [];
  for (const p of data.people) {
    const balance = personBalance(data, p.id),
      d = balance ? dueDate(data, p.id) : '';
    if (d)
      list.push({
        id: `p-${p.id}`,
        name: p.name.trim().split(/\s+/)[0],
        d,
        kind: balance > 0 ? 'get' : 'owe',
        to: `/app/people/${p.id}`,
      });
  }
  for (const b of billStates(data, now))
    if (!b.over) {
      const next = b.paid ? shiftMonth(b.month, 1) : b.month;
      if (!(b.paid && b.bill.of && b.given >= b.bill.of))
        list.push({
          id: `h-${b.bill.id}`,
          name: b.bill.name,
          d: dayIn(next, b.bill.day),
          kind: 'bill',
          to: '/app/mahina',
        });
    }
  for (const c of circleStates(data, now)) {
    if (c.paid < c.circle.n)
      list.push({
        id: `c-${c.circle.id}`,
        name: c.circle.name,
        d: c.due,
        kind: 'circle',
        to: '/app/mahina',
      });
    if (c.circle.turn && !c.taken)
      list.push({
        id: `t-${c.circle.id}`,
        name: c.circle.name,
        d: dayIn(shiftMonth(c.circle.from, c.circle.turn - 1), c.circle.day),
        kind: 'turn',
        to: '/app/mahina',
      });
  }
  return list.sort((a, b) => a.d.localeCompare(b.d));
}
