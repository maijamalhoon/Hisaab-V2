import { expect, it } from 'vitest';
import { bankPocket, readBank, shopKind } from './bank';

const people = [
  { id: 'ali', name: 'Ali Raza' },
  { id: 'imran', name: 'Imran' },
];
it.each([
  [
    'Dear Customer, your A/C 0123***89 has been debited by PKR 1,500.00 at SHELL CLIFTON on 02-Jan-27. Avl Bal: PKR 20,450.10',
    { a: 150000, way: 'out', name: 'Shell Clifton' },
  ],
  [
    'Rs.5,000 has been sent to ALI RAZA 03001234567 from your Easypaisa account. Fee Rs.0. Trx ID 123456789. Your new balance is Rs.12,300.',
    { a: 500000, way: 'out', to: 'ali', name: 'Ali Raza' },
  ],
  [
    'You have received Rs 2,000.00 from IMRAN KHAN in your JazzCash account on 2-1-27. Balance Rs 9,100',
    { a: 200000, way: 'in', to: 'imran', name: 'Imran Khan' },
  ],
  [
    'Your account no. **4455 is credited with PKR 85,000.00 on 01/01/2027. Salary Jan. Available Balance PKR 91,200',
    { a: 8500000, way: 'in' },
  ],
  [
    'Payment of Rs. 750 received from Sara Khan via Raast in your bank account.',
    { a: 75000, way: 'in', name: 'Sara Khan' },
  ],
  [
    'Your bill payment of Rs.9,800 to K-Electric was successful. TID 99887766',
    { a: 980000, way: 'out', name: 'K-Electric' },
  ],
  [
    'PKR 10,000 withdrawn from ATM 0012 MEEZAN BANK on 02-Jan-2027. Bal PKR 4,000',
    { a: 1000000, way: 'out', cash: true },
  ],
  [
    'Balance Rs 4,000. 1,200 PKR spent using your debit card at Imtiaz Super Market on 2 Jan',
    { a: 120000, way: 'out', name: 'Imtiaz Super Market' },
  ],
])('reads %s', (text, expected) => {
  expect(readBank(text as string, people)).toEqual(expected);
});
it('leaves an ordinary line, a code and an advert alone', () => {
  expect(readBank('Ali ko 500 diye', people)).toBeNull();
  expect(
    readBank('OTP 445566 for your card payment of Rs 5,000 at Daraz. Do not share it.'),
  ).toBeNull();
  expect(
    readBank('Main ne Ali ko do hazar rupay diye thay pichle hafte petrol ke liye'),
  ).toBeNull();
});

it('knows the pocket and the kind of shop', () => {
  const accounts = [
    { id: 'c', name: 'Cash', type: 'cash' as const, open: 0 },
    { id: 'h', name: 'HBL', type: 'bank' as const, open: 0 },
    { id: 'm', name: 'Meezan', type: 'bank' as const, open: 0 },
    { id: 'e', name: 'JazzCash', type: 'wallet' as const, open: 0 },
  ];
  expect(bankPocket('debited from your MEEZAN account', accounts)?.id).toBe('m');
  expect(bankPocket('sent from your Easypaisa wallet', accounts)?.id).toBe('e');
  expect(bankPocket('your account is debited', accounts)?.id).toBe('h');
  expect(bankPocket('your account is debited', accounts.slice(0, 1))).toBeUndefined();
  expect([shopKind('Shell Clifton'), shopKind('K-Electric'), shopKind('Ali Raza')]).toEqual([
    'transport',
    'bills',
    'other',
  ]);
});
