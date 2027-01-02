import { emptySnapshot, shiftMonth, today, type Snapshot } from '../domain/model';

export function sample(): Snapshot {
  const date = today(),
    day = (offset: number) => {
      const d = new Date(date + 'T00:00');
      d.setDate(d.getDate() + offset);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    },
    month = date.slice(0, 7),
    // A day a little ahead, so the tickets in the demo are always waiting and never late.
    ahead = (by: number) => Math.min(31, Number(date.slice(8)) + by),
    // Early in a month, recent sample spending would fall into last month and leave Spending empty.
    spent = (offset: number) => (day(offset).slice(0, 7) === date.slice(0, 7) ? day(offset) : date);
  return {
    ...emptySnapshot(),
    onboarded: true,
    la: 'cash',
    people: [
      { id: 'ali', name: 'Ali Raza', rel: 'Dost', seed: 11 },
      { id: 'sara', name: 'Sara Khan', rel: 'Parosi', seed: 29 },
      {
        id: 'imran',
        name: 'Imran',
        rel: 'Office',
        seed: 47,
        ok: { a: 850000, d: day(-5) },
      },
      { id: 'hira', name: 'Hira', rel: 'Cousin', seed: 63 },
      { id: 'zoya', name: 'Zoya', rel: 'Dost', seed: 101 },
    ],
    accts: [
      { id: 'cash', name: 'Cash', type: 'cash', open: 3000000 },
      { id: 'bank', name: 'HBL', type: 'bank', open: 12000000 },
      { id: 'com', name: 'Office committee', type: 'other', open: 3000000, gullak: true },
    ],
    com: [
      {
        id: 'c1',
        name: 'Office committee',
        a: 1000000,
        n: 10,
        day: ahead(3),
        from: shiftMonth(month, -3),
        turn: 6,
        gid: 'com',
      },
    ],
    har: [
      {
        id: 'h1',
        name: 'Internet',
        a: 350000,
        day: ahead(5),
        c: 'bills',
        since: month,
      },
      {
        id: 'h2',
        name: 'Bike ki qist',
        a: 850000,
        day: ahead(8),
        c: 'other',
        since: month,
        of: 12,
        done: 7,
      },
      { id: 'h3', name: 'Bijli', a: 0, day: ahead(0), c: 'bills', since: month },
    ],
    tx: [
      {
        id: 't1',
        pid: 'ali',
        k: 'lent',
        a: 500000,
        d: day(-12),
        due: day(-2),
        ac: 'cash',
        n: 'Phone theek karwaya',
      },
      { id: 't2', pid: 'sara', k: 'borrowed', a: 300000, d: day(-6), ac: 'bank', n: 'Rashan' },
      {
        id: 't3',
        pid: 'imran',
        k: 'lent',
        a: 1250000,
        d: day(-20),
        due: day(6),
        ac: 'bank',
        n: 'Bike theek karwayi',
      },
      {
        id: 't4',
        pid: 'imran',
        k: 'received',
        a: 400000,
        d: day(-8),
        ac: 'cash',
        n: 'Thora wapas',
      },
      { id: 't5', pid: 'hira', k: 'lent', a: 150000, d: day(-3), ac: 'bank' },
      { id: 't6', pid: 'zoya', k: 'lent', a: 200000, d: day(-30), ac: 'cash' },
      { id: 't7', pid: 'zoya', k: 'received', a: 200000, d: day(-4), ac: 'bank' },
    ],
    sp: [
      { id: 's1', c: 'food', a: 180000, d: spent(-1), ac: 'cash', n: 'Raat ka khana' },
      { id: 's2', c: 'shopping', a: 650000, d: spent(-3), ac: 'bank', n: 'Jootay' },
      { id: 's3', c: 'home', a: 420000, d: spent(-5), ac: 'cash', n: 'Gas cylinder' },
      { id: 's4', c: 'transport', a: 150000, d: spent(-2), ac: 'cash', n: 'Petrol' },
      {
        id: 's5',
        c: 'bills',
        a: 980000,
        d: spent(-8),
        ac: 'bank',
        n: 'Bijli ka bill',
        h: 'h3',
        hm: month,
      },
    ],
  };
}
