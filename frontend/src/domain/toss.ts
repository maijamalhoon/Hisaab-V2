import { personBalance, today, type Account, type Category, type Snapshot } from './model';
import { applyDraft, type Draft } from './records';

/** Which way the money moved: out of my pocket, or into it. */
export type Way = 'out' | 'in';
export type Place = 'kharcha' | 'gullak';
export interface Toss {
  way: Way;
  /** Paisa. */
  a: number;
  /** A person’s id, or one of the two places. Leave empty together with a name for someone new. */
  to?: string;
  name?: string;
  seed?: number;
  why?: string;
  /** What it was spent on, when the reason itself does not say. */
  c?: Category;
  due?: string;
  d?: string;
  ac?: string;
}
export interface Landed {
  next: Snapshot;
  /** The person or place it landed on, and the record that was written. */
  to: string;
  draft: Draft;
  /** What was counted. Paying back never goes past zero, so this can be less than what was thrown. */
  a: number;
  /** A loan coming back, not a new one. */
  back: boolean;
  whole: boolean;
  why: string;
}
export const isPlace = (to?: string): to is Place => to === 'kharcha' || to === 'gullak';
export const spendReasons: Record<string, Category> = {
  Khana: 'food',
  Petrol: 'transport',
  Bill: 'bills',
  Ghar: 'home',
  Recharge: 'bills',
  Shopping: 'shopping',
  Dawa: 'health',
  Safar: 'transport',
};
export const savingPlaces = ['Committee', 'Bachat', 'Karobar', 'Sona', 'Plot'];
export const incomeReasons = ['Salary', 'Dukan', 'Freelance', 'Tohfa'];

export const gullaks = (data: Snapshot) => data.accts.filter((a) => a.gullak);
/** The account notes come out of: the last one used, never the savings. */
export const pocketAccount = (data: Snapshot): Account | undefined =>
  data.accts.find((a) => a.id === data.la && !a.gullak) || data.accts.find((a) => !a.gullak);

/** Writes one thrown note as an ordinary record. The same id twice replaces the first. */
export function toss(data: Snapshot, t: Toss, id: string = crypto.randomUUID()): Landed {
  const out = t.way === 'out',
    d = t.d || today(),
    why = t.why?.trim() || '',
    amount = (a: number) => String(a / 100);
  let base = data,
    ac = t.ac || pocketAccount(data)?.id;
  if (!ac) {
    ac = `${id}-cash`;
    base = {
      ...data,
      accts: [...data.accts, { id: ac, name: 'Cash', type: 'cash', open: 0 }],
      la: ac,
    };
  }
  const land = (to: string, draft: Draft, a = t.a, back = false, whole = false): Landed => ({
    next: applyDraft(base, { ...draft, amount: amount(a), d }, id),
    to,
    draft: { ...draft, amount: amount(a), d },
    a,
    back,
    whole,
    why,
  });
  if (t.to === 'kharcha')
    return land(
      'kharcha',
      out
        ? { type: 'spending', c: spendReasons[why] || t.c || 'other', n: why, ac }
        : { type: 'income', n: why, ac },
    );
  if (t.to === 'gullak') {
    const all = gullaks(base),
      latest = [...base.xf].reverse().find((x) => all.some((g) => g.id === (out ? x.t : x.f)));
    let box = why
      ? all.find((g) => g.name.toLocaleLowerCase() === why.toLocaleLowerCase())
      : all.find((g) => g.id === (out ? latest?.t : latest?.f)) || all[0];
    if (!box) {
      if (!out) throw new Error('Gullak abhi khaali hai');
      box = { id: `${id}-gullak`, name: why || 'Gullak', type: 'other', open: 0, gullak: true };
      base = { ...base, accts: [...base.accts, box] };
    }
    const landed = land('gullak', {
      type: 'transfer',
      f: out ? ac : box.id,
      t: out ? box.id : ac,
      n: '',
    });
    return { ...landed, why: why || (box.name === 'Gullak' ? '' : box.name) };
  }
  const person = base.people.find((p) => p.id === t.to);
  if (t.to && !person) throw new Error('Yeh banda ab list mein nahi. Dobara koshish karo.');
  const balance = person ? personBalance(base, person.id) : 0,
    back = out ? balance < 0 : balance > 0,
    a = back ? Math.min(t.a, Math.abs(balance)) : t.a;
  return land(
    person?.id || `${id}-person`,
    {
      type: 'entry',
      k: out ? (back ? 'paid' : 'lent') : back ? 'received' : 'borrowed',
      pid: person?.id || 'new',
      name: t.name,
      seed: t.seed,
      n: why,
      due: back ? '' : t.due || '',
      ac,
    },
    a,
    back,
    back && a === Math.abs(balance),
  );
}
const figure = (a: number) => (a / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
/** What happened, in one plain line. */
export function tossLine(landed: Landed, name = ''): string {
  const { draft, a, back, whole, why, to } = landed,
    x = figure(a),
    note = why ? `, ${why}` : '';
  if (to === 'kharcha')
    return draft.type === 'income' ? `${x} kamai aayi${note}` : `${x} kharch${note}`;
  if (to === 'gullak') {
    const place = why || 'gullak';
    return draft.t && landed.next.accts.find((g) => g.id === draft.t)?.gullak
      ? `${x} ${place} mein daala`
      : `${x} ${place} se nikala`;
  }
  const full = whole ? 'pura ' : '';
  return ['lent', 'paid'].includes(draft.k!)
    ? `${name} ko ${back ? `${full}${x} wapas diya` : `${x} udhaar diya`}${note}`
    : `${name} se ${back ? `${full}${x} wapas mila` : `${x} udhaar liya`}${note}`;
}
