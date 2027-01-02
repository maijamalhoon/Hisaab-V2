// Transitional browser adapter. Keep this format compatible during the typed UI migration.
const backup = (() => {
  const kinds = new Set(['lent', 'borrowed', 'received', 'paid']);
  const accounts = new Set(['cash', 'bank', 'wallet', 'other']);
  const categories = new Set(['food', 'shopping', 'home', 'health', 'transport', 'bills', 'other']);
  const fail = message => { throw new Error(message); };
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = (value, name) => typeof value === 'string' || fail(`${name} must be text.`);
  const amount = (value, name, zero = false) => {
    if (!Number.isSafeInteger(value) || value < (zero ? 0 : 1)) fail(`${name} must be whole paisa.`);
  };
  const date = (value, name, optional = false) => {
    if (optional && (value === undefined || value === '')) return;
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) ||
        Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
      fail(`${name} is not a valid date.`);
    }
  };
  function rows(value, name, optional = false) {
    if (value === undefined && optional) return [];
    if (!Array.isArray(value)) fail(`${name} must be a list.`);
    const ids = new Set();
    for (const row of value) {
      if (!object(row) || typeof row.id !== 'string' || !/^[\w-]{1,128}$/.test(row.id)) fail(`${name} contains an invalid record ID.`);
      if (ids.has(row.id)) fail(`${name} contains a duplicate record ID.`);
      ids.add(row.id);
    }
    return value;
  }
  function parse(raw, defaults = {}) {
    let value;
    try { value = JSON.parse(raw); } catch { fail('This copy is not valid JSON. Its original contents have been kept.'); }
    if (!object(value)) fail('This copy is not a Hisaab backup.');
    if (value.v !== undefined && (!Number.isInteger(value.v) || value.v < 1 || value.v > 2)) fail('This copy uses an unsupported backup version.');
    const people = rows(value.people, 'People');
    const tx = rows(value.tx, 'Entries');
    const accts = rows(value.accts, 'Accounts', true);
    const xf = rows(value.xf, 'Transfers', true);
    const sp = rows(value.sp, 'Spending', true);
    const inc = rows(value.inc, 'Income', true);
    const har = rows(value.har, 'Monthly bills', true);
    const com = rows(value.com, 'Committees', true);
    const peopleIds = new Set(people.map(row => row.id));
    const accountIds = new Set(accts.map(row => row.id));
    const accountRef = (id, name) => {
      if (id !== undefined && id !== '' && !accountIds.has(id)) fail(`${name} refers to a missing account.`);
    };
    for (const row of people) {
      text(row.name, 'Person name');
      if (!row.name.trim()) fail('A person has an empty name.');
      if (row.rel !== undefined) text(row.rel, 'Relationship');
      if (row.seed !== undefined && !Number.isFinite(row.seed)) fail('A person has an invalid avatar seed.');
    }
    for (const row of accts) {
      text(row.name, 'Account name');
      if (!row.name.trim() || !accounts.has(row.type)) fail('An account has an invalid name or type.');
      amount(row.open, 'Opening balance', true);
      if (row.gullak !== undefined && typeof row.gullak !== 'boolean') fail('An account has an invalid savings setting.');
    }
    for (const row of tx) {
      if (!peopleIds.has(row.pid)) fail('An entry refers to a missing person.');
      if (!kinds.has(row.k)) fail('An entry has an unknown kind.');
      amount(row.a, 'Entry amount');
      date(row.d, 'Entry date');
      date(row.due, 'Due date', true);
      accountRef(row.ac, 'An entry');
      if (row.n !== undefined) text(row.n, 'Entry note');
    }
    for (const row of xf) {
      if (!accountIds.has(row.f) || !accountIds.has(row.t) || row.f === row.t) fail('A transfer needs two different existing accounts.');
      amount(row.a, 'Transfer amount');
      date(row.d, 'Transfer date');
      if (row.n !== undefined) text(row.n, 'Transfer note');
    }
    for (const row of sp) {
      if (!categories.has(row.c)) fail('A spending record has an unknown category.');
      amount(row.a, 'Spending amount');
      date(row.d, 'Spending date');
      accountRef(row.ac, 'Spending');
      if (row.n !== undefined) text(row.n, 'Spending note');
    }
    for (const row of inc) {
      amount(row.a, 'Income amount');
      date(row.d, 'Income date');
      if (row.n !== undefined) text(row.n, 'Income note');
      // An older copy of the app keeps income but cannot see that it uses an account, so a missing one is not an error.
      if (row.ac !== undefined) text(row.ac, 'Income account');
    }
    const month = value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
    const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
    for (const row of har) {
      text(row.name, 'Bill name');
      if (!row.name.trim() || !categories.has(row.c)) fail('A monthly bill has an invalid name or category.');
      amount(row.a, 'Bill amount', true);
      if (!whole(row.day, 1, 31) || !month(row.since)) fail('A monthly bill has an invalid date.');
      if (row.of !== undefined && !whole(row.of, 1, 600)) fail('A monthly bill has an invalid number of instalments.');
      if (row.done !== undefined && !whole(row.done, 0, 600)) fail('A monthly bill has an invalid number of instalments.');
    }
    for (const row of com) {
      text(row.name, 'Committee name');
      amount(row.a, 'Committee amount');
      // A missing account is not an error: an older copy of the app cannot see that a committee uses it.
      text(row.gid, 'Committee account');
      if (!row.name.trim() || !whole(row.n, 2, 60) || !whole(row.day, 1, 31) || !month(row.from)) fail('A committee has invalid details.');
      if (row.turn !== undefined && !whole(row.turn, 1, row.n)) fail('A committee has an invalid turn.');
    }
    if (value.la !== undefined) accountRef(value.la, 'Last-used account');
    if (value.theme !== undefined && !['auto', 'light', 'dark'].includes(value.theme)) fail('The theme setting is invalid.');
    if (value.onboarded !== undefined && typeof value.onboarded !== 'boolean') fail('The welcome setting is invalid.');
    date(value.bk, 'Backup date', true);
    if (value.pin !== undefined && value.pin !== '' && !/^[0-9a-f]{64}$/.test(value.pin)) fail('The PIN privacy setting is invalid.');
    if (value.ps !== undefined) text(value.ps, 'PIN salt');
    // Preserve unknown fields and full text. Never silently filter, truncate, or repair records.
    return { ...defaults, ...value, people, tx, accts, xf, sp, onboarded: value.onboarded ?? true };
  }
  return { parse };
})();

export const parseBackup = backup.parse;
