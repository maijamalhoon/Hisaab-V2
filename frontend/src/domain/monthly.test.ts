import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountBalance, emptySnapshot, spendingTotal, type Snapshot } from './model';
import {
  billState,
  circleState,
  dayIn,
  dropCircle,
  dues,
  monthLeft,
  payBill,
  payCircle,
  saveBill,
  saveCircle,
  takeCircle,
} from './monthly';
import { deleteRecord } from './records';
import { whereIsIt } from './where';

const book = (): Snapshot => ({
  ...emptySnapshot(),
  la: 'cash',
  accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 50000000 }],
});
const on = (date: string) => vi.setSystemTime(new Date(`${date}T12:00:00`));
beforeEach(() => {
  vi.useFakeTimers();
  on('2027-01-02');
});
afterEach(() => vi.useRealTimers());

describe('bijli, internet, qist', () => {
  const net = { name: 'Internet', amount: '3500', day: 10, c: 'bills' as const };
  it('is open until it is paid, and comes back the next month', () => {
    let data = saveBill(book(), net, 'net');
    expect(billState(data, data.har![0])).toMatchObject({
      paid: false,
      due: '2027-01-10',
      late: false,
    });
    data = payBill(data, 'net', undefined, 'p1');
    expect(data.sp[0]).toMatchObject({
      a: 350000,
      n: 'Internet',
      h: 'net',
      hm: '2027-01',
      ac: 'cash',
    });
    expect(accountBalance(data, 'cash')).toBe(49650000);
    expect(billState(data, data.har![0])).toMatchObject({ paid: true, on: '2027-01-02' });
    expect(() => payBill(data, 'net')).toThrow('pehle hi');
    on('2027-02-11');
    expect(billState(data, data.har![0])).toMatchObject({
      paid: false,
      late: true,
      due: '2027-02-10',
    });
  });
  it('does not start out late when its day has already passed', () => {
    const data = saveBill(book(), { ...net, day: 1 }, 'net');
    expect(billState(data, data.har![0])).toMatchObject({ due: '2027-02-01', late: false });
    expect(monthLeft(data)).toEqual({ left: 0, waiting: 0, done: 0 });
  });
  it('keeps last month’s on the list until this month’s day comes', () => {
    const data = saveBill(book(), net, 'net');
    on('2027-02-03');
    expect(billState(data, data.har![0])).toMatchObject({ month: '2027-01', late: true });
    on('2027-02-10');
    expect(billState(data, data.har![0])).toMatchObject({ month: '2027-02', late: false });
  });
  it('asks for the amount when it is different each time', () => {
    const data = saveBill(book(), { ...net, name: 'Bijli', amount: '' }, 'b');
    expect(() => payBill(data, 'b')).toThrow('kitna');
    expect(spendingTotal(payBill(data, 'b', 980000), '2027-01')).toBe(980000);
  });
  it('ends an instalment after the last one', () => {
    let data = saveBill(book(), { ...net, name: 'Bike', of: '12', done: '11' }, 'q');
    data = payBill(data, 'q');
    expect(billState(data, data.har![0])).toMatchObject({ given: 12, over: true, paid: true });
    expect(dues(data)).toEqual([]);
    expect(() => saveBill(book(), { ...net, of: '12', done: '13' })).toThrow('De chuke');
  });
  it('comes back when its payment is deleted, and fits a short month', () => {
    const data = payBill(saveBill(book(), net, 'net'), 'net', undefined, 'p1');
    expect(billState(deleteRecord(data, 'spending', 'p1'), data.har![0]).paid).toBe(false);
    expect(dayIn('2027-02', 31)).toBe('2027-02-28');
    expect(dayIn('2028-02', 30)).toBe('2028-02-29');
  });
});
describe('committee', () => {
  const draft = {
    name: 'Office',
    amount: '10000',
    people: '10',
    day: 5,
    from: '2026-11',
    turn: '4',
    paid: '2',
  };
  it('keeps what is paid in as my own money', () => {
    let data = saveCircle(book(), draft, 'o');
    const before = whereIsIt(data).mine;
    expect(circleState(data, data.com![0])).toMatchObject({
      paid: 2,
      now: 3,
      clear: false,
      due: '2027-01-05',
    });
    data = payCircle(data, 'o');
    expect(circleState(data, data.com![0])).toMatchObject({
      paid: 3,
      clear: true,
      inside: 3000000,
    });
    expect(whereIsIt(data).mine).toBe(before);
    expect(spendingTotal(data, '2027-01')).toBe(0);
  });
  it('gives me the lot on my turn, and the rest is still to be paid', () => {
    let data = payCircle(saveCircle(book(), draft, 'o'), 'o');
    on('2027-02-05');
    data = payCircle(data, 'o');
    expect(circleState(data, data.com![0]).mine).toBe(true);
    const before = whereIsIt(data).mine;
    data = takeCircle(data, 'o');
    expect(circleState(data, data.com![0])).toMatchObject({
      taken: true,
      mine: false,
      inside: -6000000,
    });
    expect(whereIsIt(data)).toMatchObject({ ahead: 6000000, saved: 0, mine: before });
    expect(() => takeCircle(data, 'o')).toThrow('pehle hi');
    for (let i = 0; i < 6; i++) data = payCircle(data, 'o');
    expect(circleState(data, data.com![0])).toMatchObject({ paid: 10, over: true, inside: 0 });
    expect(() => payCircle(data, 'o')).toThrow('ho chuki');
  });
  it('takes over a gullak that already carries the name', () => {
    const data = book();
    data.accts.push({ id: 'g', name: 'Committee', type: 'other', open: 0, gullak: true });
    data.xf.push({ id: 'x', f: 'cash', t: 'g', a: 1000000, d: '2026-12-05' });
    const next = saveCircle(data, { ...draft, name: 'committee' }, 'o');
    expect(next.accts).toHaveLength(2);
    expect(circleState(next, next.com![0]).paid).toBe(2);
    expect(() => deleteRecord(next, 'account', 'g')).toThrow('Pehle committee');
    expect(dropCircle(next, 'o').accts).toHaveLength(2);
  });
  it('leaves nothing behind when it was added by mistake', () => {
    const next = saveCircle(book(), { ...draft, paid: '0', from: '2027-01' }, 'o');
    expect(dropCircle(next, 'o').accts).toHaveLength(1);
    expect(() => saveCircle(book(), { ...draft, turn: '11' })).toThrow('Meri bari');
  });
});
it('puts everything with a day on it in one list, without an amount', () => {
  const data = saveCircle(
    saveBill(book(), { name: 'Internet', amount: '3500', day: 10, c: 'bills' }, 'net'),
    {
      name: 'Office',
      amount: '10000',
      people: '10',
      day: 5,
      from: '2026-11',
      turn: '4',
      paid: '2',
    },
    'o',
  );
  data.people.push({ id: 'ali', name: 'Ali Raza' });
  data.tx.push({ id: 't', pid: 'ali', k: 'lent', a: 500000, d: '2026-12-20', due: '2026-12-31' });
  expect(dues(data).map((x) => [x.name, x.d, x.kind])).toEqual([
    ['Ali', '2026-12-31', 'get'],
    ['Office', '2027-01-05', 'circle'],
    ['Internet', '2027-01-10', 'bill'],
    ['Office', '2027-02-05', 'turn'],
  ]);
  expect(JSON.stringify(dues(data))).not.toMatch(/5000|3500|10000/);
});
