import { describe, expect, it } from 'vitest';
import { hear } from './line';

const people = ['Imran', 'Ali', 'Hira', 'Sara', 'Zoya'].map((name) => ({
  id: name.toLowerCase(),
  name,
}));
describe('one plain line', () => {
  it.each([
    ['Ali ko 500 diye', 500, 'out', 'ali', undefined],
    ['ali ko do hazar paanch sau diye', 2500, 'out', 'ali', undefined],
    ['Hira ne 1,500 wapas diye', 1500, 'in', 'hira', undefined],
    ['Sara se 3k liye', 3000, 'in', 'sara', undefined],
    ['saray teen hazar sara ko wapas kiye', 3500, 'out', 'sara', undefined],
    ['Ali ko 500 petrol ke liye diye', 500, 'out', 'ali', 'Petrol'],
    ['ali ko 500 de do', 500, 'out', 'ali', undefined],
    ['petrol 500', 500, 'out', 'kharcha', 'Petrol'],
    ['Chai 150', 150, 'out', 'kharcha', 'Khana'],
    ['dhai hazar bijli ka bill', 2500, 'out', 'kharcha', 'Bill'],
    ['Committee 5 hazar', 5000, 'out', 'gullak', 'Committee'],
    ['Rs. 1,20,000 karobar mein lagaye', 120000, 'out', 'gullak', 'Karobar'],
    ['committee nikli 60 hazar mili', 60000, 'in', 'gullak', 'Committee'],
    ['Salary 45000 aayi', 45000, 'in', 'kharcha', 'Salary'],
    ['dukan se 5000 aaye', 5000, 'in', 'kharcha', 'Dukan'],
    ['chai 62.50', 62.5, 'out', 'kharcha', 'Khana'],
  ])('reads “%s”', (text, rupees, way, to, why) => {
    expect(hear(text, people)).toMatchObject({ a: Math.round(rupees * 100), way, to, why });
  });
  it('takes an unknown name as someone new, without the small words around it', () => {
    expect(hear('Usman ko 700 diye', people)).toMatchObject({ name: 'Usman', a: 70000 });
    expect(hear('aaj maine Kashif bhai ko 700 diye', people).name).toBe('Kashif Bhai');
    expect(hear('علی کو پانچ سو دیے', people)).toMatchObject({ name: 'علی', a: 50000, way: 'out' });
  });
  it('asks which one when two people share a name, unless the full name is there', () => {
    const two = [
      { id: 'raza', name: 'Ali Raza' },
      { id: 'khan', name: 'Ali Khan' },
    ];
    expect(hear('ali ko 500 diye', two)).toMatchObject({
      choices: ['raza', 'khan'],
      to: undefined,
    });
    expect(hear('ali khan ko 500 diye', two).to).toBe('khan');
  });
  it('keeps the day, and keeps moves between my own accounts out of income', () => {
    expect(hear('kal ali ko 500 diye', people).ago).toBe(1);
    expect(hear('bank se 5000 nikale', people)).toEqual({ a: 500000, way: '' });
    expect(hear('2350', people)).toEqual({ a: 235000, way: '' });
    expect(hear('', people)).toEqual({ a: 0, way: '' });
  });
});

it('hears a bill that was shared', () => {
  const friends = [
    { id: 'ali', name: 'Ali Raza' },
    { id: 'khan', name: 'Ali Khan' },
    { id: 'sara', name: 'Sara' },
  ];
  expect(hear('Khana 3000 Ali Raza aur Sara ke saath', friends)).toMatchObject({
    a: 300000,
    way: 'out',
    why: 'Khana',
    split: ['ali', 'sara'],
  });
  expect(hear('petrol 2000 baanto', friends)).toMatchObject({
    a: 200000,
    split: [],
    why: 'Petrol',
  });
});
