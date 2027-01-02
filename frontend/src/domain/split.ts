import { money, today, type Category, type Snapshot } from './model';
import { decode } from './model';
import { pocketAccount, spendReasons } from './toss';

/** The one holding the phone, as a seat at the table. */
export const ME = 'main';
export interface Split {
  /** Paisa, the whole bill. */
  total: number;
  /** Who paid it: me, or a friend’s id. */
  payer: string;
  /** Everyone who shared it, me included when I did. */
  heads: string[];
  /** Friends who are not in the book yet. */
  fresh?: { id: string; name: string; seed: number }[];
  /** What friends owe when it was not equal. The rest is mine. */
  own?: Record<string, number>;
  why?: string;
  ac?: string;
  d?: string;
}
/** Whole rupees for the friends. What does not divide stays with the first head, which is me when I am in. */
export function cut(total: number, heads: string[]): Record<string, number> {
  if (!heads.length) return {};
  const step = total % 100 || total / heads.length < 100 ? 1 : 100,
    each = Math.floor(total / heads.length / step) * step;
  return Object.fromEntries(
    heads.map((id, i) => [id, i ? each : total - each * (heads.length - 1)]),
  );
}
export function shares(s: Split): Record<string, number> {
  const heads = [...s.heads].sort((a, b) => Number(b === ME) - Number(a === ME));
  if (!s.own) return cut(s.total, heads);
  const friends = heads.filter((id) => id !== ME),
    taken = friends.reduce((sum, id) => sum + (s.own![id] || 0), 0),
    left = s.total - taken;
  if (left < 0) throw new Error(`Hisse ${money(-left)} zyada ho gaye`);
  if (left && !heads.includes(ME)) throw new Error(`${money(left)} abhi kisi ke naam nahi`);
  return Object.fromEntries(heads.map((id) => [id, id === ME ? left : s.own![id] || 0]));
}
/**
 * My share is spending; each friend’s share is theirs to give back. When a friend paid, only my own
 * share matters here: it is spent, it left none of my pockets, and I owe it to that friend.
 */
export function splitBill(
  data: Snapshot,
  s: Split,
  id: string = crypto.randomUUID(),
): { next: Snapshot; mine: number; friends: { id: string; a: number }[] } {
  if (s.total <= 0) throw new Error('Kul raqam likho.');
  if (!s.heads.some((h) => h !== ME)) throw new Error('Saath kaun tha? Chehre par tap karo.');
  const part = shares(s),
    d = s.d || today(),
    why = s.why?.trim() || '',
    next = structuredClone(data),
    mine = part[ME] || 0;
  let ac = s.ac || pocketAccount(next)?.id || '';
  if (!ac) {
    ac = `${id}-cash`;
    next.accts.push({ id: ac, name: 'Cash', type: 'cash', open: 0 });
  }
  next.la = ac;
  const needed = s.payer === ME ? s.heads : [s.payer];
  for (const p of s.fresh || [])
    if (needed.includes(p.id)) next.people.push({ id: p.id, name: p.name.trim(), seed: p.seed });
  const c: Category = spendReasons[why] || (why ? 'other' : 'food'),
    spent = (from: string) =>
      mine > 0 && next.sp.push({ id: `${id}-mera`, c, a: mine, d, n: why || 'Baanta', ac: from });
  const friends = s.heads
    .filter((h) => h !== ME && part[h] > 0)
    .map((h) => ({ id: h, a: part[h] }));
  if (s.payer === ME) {
    friends.forEach((f, i) =>
      next.tx.push({
        id: `${id}-${i}`,
        pid: f.id,
        k: 'lent',
        a: f.a,
        d,
        due: '',
        n: why || 'Baanta',
        ac,
      }),
    );
    spent(ac);
  } else {
    if (!mine) throw new Error('Is mein aap ka hissa nahi, to likhne ko kuch nahi.');
    next.tx.push({
      id: `${id}-0`,
      pid: s.payer,
      k: 'borrowed',
      a: mine,
      d,
      due: '',
      n: why || 'Baanta',
      ac: '',
    });
    spent('');
  }
  return { next: decode(JSON.stringify(next)), mine, friends };
}
