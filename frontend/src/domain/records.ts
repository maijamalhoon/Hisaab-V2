import {
  decode,
  parseAmount,
  type Snapshot,
  type Kind,
  type Category,
  type AccountType,
} from './model';

export type RecordType = 'entry' | 'spending' | 'income' | 'transfer' | 'account' | 'person';
export type OpenRecord = (draft: Draft) => void;
export interface Draft {
  type: RecordType;
  id?: string;
  pid?: string;
  name?: string;
  rel?: string;
  seed?: number;
  k?: Kind;
  c?: Category;
  accountType?: AccountType;
  gullak?: boolean;
  amount?: string;
  d?: string;
  due?: string;
  ac?: string;
  f?: string;
  t?: string;
  n?: string;
  repayment?: boolean;
}
export function applyDraft(
  data: Snapshot,
  draft: Draft,
  id: string = crypto.randomUUID(),
): Snapshot {
  const next = structuredClone(data);
  const text = (value = '') => value.trim();
  const put = (
    key: 'people' | 'accts' | 'tx' | 'sp' | 'xf' | 'inc',
    row: Record<string, unknown>,
  ) => {
    if (key === 'inc') next.inc ??= [];
    const rows = next[key] as unknown as Record<string, unknown>[];
    if (draft.id && !rows.some((r) => r.id === draft.id))
      throw new Error('Yeh entry badal chuki hai. Page dobara kholo, phir badlo.');
    const index = rows.findIndex((r) => r.id === row.id);
    if (index < 0) rows.push(row);
    else rows[index] = { ...rows[index], ...row };
  };
  if (draft.type === 'person') {
    if (!text(draft.name)) throw new Error('Naam likho.');
    put('people', {
      id: draft.id || id,
      name: text(draft.name),
      rel: text(draft.rel),
      seed: draft.seed || 7,
    });
  } else if (draft.type === 'account') {
    if (!text(draft.name)) throw new Error('Jeb ka naam likho.');
    put('accts', {
      id: draft.id || id,
      name: text(draft.name),
      type: draft.accountType || 'cash',
      open: parseAmount(draft.amount || '0', true),
      ...(draft.gullak ? { gullak: true } : {}),
    });
  } else {
    const a = parseAmount(draft.amount || ''),
      d = draft.d || '';
    if (draft.type === 'entry') {
      let pid = draft.pid;
      if (!pid || pid === 'new') {
        if (!text(draft.name)) throw new Error('Naam likho.');
        pid = `${id}-person`;
        next.people.push({ id: pid, name: text(draft.name), seed: draft.seed || 7 });
      }
      put('tx', {
        id: draft.id || id,
        pid,
        k: draft.k || 'lent',
        a,
        d,
        due: draft.due || '',
        n: text(draft.n),
        ac: draft.ac || '',
      });
    } else if (draft.type === 'spending')
      put('sp', {
        id: draft.id || id,
        c: draft.c || 'other',
        a,
        d,
        n: text(draft.n),
        ac: draft.ac || '',
      });
    else if (draft.type === 'income')
      put('inc', { id: draft.id || id, a, d, n: text(draft.n), ac: draft.ac || '' });
    else
      put('xf', { id: draft.id || id, f: draft.f || '', t: draft.t || '', a, d, n: text(draft.n) });
  }
  if (draft.ac) next.la = draft.ac;
  return decode(JSON.stringify(next));
}
export function deleteRecord(data: Snapshot, type: RecordType, id: string): Snapshot {
  const next = structuredClone(data);
  if (type === 'person') {
    if (next.tx.some((t) => t.pid === id))
      throw new Error('Pehle is bande ki entries mitao, warna jeb ka hisaab samajh nahi aayega.');
    next.people = next.people.filter((p) => p.id !== id);
  } else if (type === 'account') {
    const circle = next.com?.find((c) => c.gid === id);
    if (circle) throw new Error(`Yeh ${circle.name} ka gullak hai. Pehle committee hatao.`);
    if (
      next.tx.some((t) => t.ac === id) ||
      next.sp.some((t) => t.ac === id) ||
      next.inc?.some((t) => t.ac === id) ||
      next.xf.some((t) => t.f === id || t.t === id)
    )
      throw new Error('Is jeb mein entries hain. Hisaab sahi rakhne ke liye ise rehne do.');
    next.accts = next.accts.filter((a) => a.id !== id);
    if (next.la === id) next.la = next.accts[0]?.id || '';
  } else if (type === 'entry') next.tx = next.tx.filter((t) => t.id !== id);
  else if (type === 'spending') next.sp = next.sp.filter((t) => t.id !== id);
  else if (type === 'income') next.inc = next.inc?.filter((t) => t.id !== id);
  else next.xf = next.xf.filter((t) => t.id !== id);
  return decode(JSON.stringify(next));
}
