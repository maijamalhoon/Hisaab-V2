import { categories, kinds, type Snapshot } from '../domain/model';

function text(value: string | undefined) {
  let safe = value || '';
  // Keep names/notes from becoming spreadsheet formulas. JSON backups remain lossless.
  if (/^\s*[=+\-@\t\r]/.test(safe)) safe = `'${safe}`;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function ledgerCsv(data: Snapshot): string {
  const person = (id: string) => data.people.find((p) => p.id === id)?.name || '';
  const account = (id = '') => data.accts.find((a) => a.id === id)?.name || 'Unlinked';
  const entries = data.tx.map((t) => [
    t.d,
    text(person(t.pid)),
    text(kinds[t.k].label),
    (t.a / 100).toFixed(2),
    ((kinds[t.k].sign * t.a) / 100).toFixed(2),
    t.due || '',
    text(t.n),
    text(account(t.ac)),
  ]);
  const transfers = data.xf.map((t) => [
    t.d,
    text(`${account(t.f)} → ${account(t.t)}`),
    'Transfer',
    (t.a / 100).toFixed(2),
    '0.00',
    '',
    text(t.n),
    '',
  ]);
  const spending = data.sp.map((s) => [
    s.d,
    text(categories[s.c].label),
    'Spent',
    (s.a / 100).toFixed(2),
    '0.00',
    '',
    text(s.n),
    text(account(s.ac)),
  ]);
  const income = (data.inc || []).map((i) => [
    i.d,
    text(i.n || 'Income'),
    'Income',
    (i.a / 100).toFixed(2),
    '0.00',
    '',
    '',
    text(account(i.ac)),
  ]);
  return (
    '\uFEFFDate,Person or category,Type,Amount (Rs),People balance effect (Rs),Due,Note,Account\r\n' +
    [...entries, ...transfers, ...spending, ...income]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map((row) => row.join(','))
      .join('\r\n')
  );
}
