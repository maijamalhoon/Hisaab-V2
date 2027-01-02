import type { Person } from './model';
import type { Way } from './toss';

/** What one plain line says. An empty way means only an amount was understood. */
export interface Heard {
  /** Paisa. */
  a: number;
  way: Way | '';
  to?: string;
  /** More than one person carries this name, so the reader has to choose. */
  choices?: string[];
  /** Friends this bill was shared with. */
  split?: string[];
  name?: string;
  why?: string;
  /** Days back, from “kal” or “parson”. */
  ago?: number;
}
const list = (text: string) => text.split(' ');
const units: Record<string, number> = {
  sau: 100, so: 100, hundred: 100, hazar: 1000, hazaar: 1000, hzar: 1000, hazr: 1000, k: 1000, thousand: 1000,
  lakh: 100000, lac: 100000, lacs: 100000, سو: 100, ہزار: 1000, لاکھ: 100000,
}; // prettier-ignore
const words: Record<string, number> = {
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, che: 6, chhe: 6, saat: 7, sat: 7, aath: 8,
  ath: 8, nau: 9, das: 10, dus: 10, bara: 12, pandra: 15, pandrah: 15, bees: 20, pachees: 25, tees: 30, pachas: 50,
  derh: 1.5, dhai: 2.5, ایک: 1, دو: 2, تین: 3, چار: 4, پانچ: 5, چھ: 6, سات: 7, آٹھ: 8, نو: 9, دس: 10, بیس: 20,
  پچاس: 50, ڈیڑھ: 1.5, ڈھائی: 2.5,
}; // prettier-ignore
const given = list(
    'diye diya dia diay diyay di de dedia dediye bheje bheja lent gave paid sent kharch kharcha lagaye lagaya daale dale daala dala دیے دیا دئیے دیئے خرچ',
  ),
  got = list(
    'mile mila mili milay liye liya lia liay li aaye aya aaya aayi ayi aye borrowed got received nikle nikale nikala nikla nikali ملے ملا ملی لیے لیا لی آئے آیا آئی',
  );
const spend: Record<string, string> = {
  Petrol: 'petrol fuel diesel cng پیٹرول',
  Khana: 'khana khane chai burger pizza lunch dinner nashta biryani chaye کھانا چائے',
  Bill: 'bill bijli gas internet wifi بل بجلی',
  Ghar: 'rent kiraya ghar sabzi rashan doodh grocery کرایہ راشن',
  Recharge: 'recharge load easyload balance package ریچارج',
  Shopping: 'shopping kapre kapray joote jootay شاپنگ کپڑے',
  Dawa: 'dawa dawai doctor medicine hospital دوا دوائی',
  Safar: 'rickshaw careem uber yango bus taxi safar indrive رکشہ',
};
const save: Record<string, string> = {
  Committee: 'committee comittee commitee committe kameti kamati کمیٹی',
  Bachat: 'bachat saving savings gullak بچت گلک',
  Karobar: 'karobar business maal stock invest dukan dukaan کاروبار دکان',
  Sona: 'gold sona سونا',
  Plot: 'plot zameen پلاٹ',
};
const earn: Record<string, string> = {
  Salary: 'salary tankhwa tankha tankhua تنخواہ',
  Dukan: 'dukan dukaan sale دکان',
  Freelance: 'freelance client fiverr upwork',
  Tohfa: 'eidi tohfa gift عیدی',
};
const together = list(
  'saath sath sth baanto banto baanta banta baanti banti baant bant split share milkar milke ساتھ بانٹو',
);
const filler = list(
  'aaj aj kal parson maine mainy mene main mein mai aur phir yaar آج کل پرسوں میں اور',
);
const banks = list(
  'bank atm cash account hbl ubl mcb meezan alfalah easypaisa jazzcash sadapay nayapay بینک',
);
const find = (group: Record<string, string>, said: string[]) =>
  Object.keys(group).find((key) => list(group[key]).some((w) => said.includes(w)));
const split = (name: string) => name.toLocaleLowerCase().split(/\s+/);

/** “Ali ko do hazar diye petrol ke liye”, in Roman Urdu, Urdu or English. It runs here; the line goes nowhere. */
export function hear(text: string, people: Person[]): Heard {
  const t = text
    .toLocaleLowerCase()
    .replace(/\b(ke|kay) (liye|liay|lye)\b|کے لیے/g, ' ')
    .replace(/(\d)[,،](?=\d)/g, '$1')
    .replace(/(\d)(k|sau|hazar|hazaar|lakh)\b/g, '$1 $2')
    .replace(/\b(rs|pkr|rupay|rupaye|rupees|rupee)\b\.?|روپے/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}.\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let sum = 0,
    half = 0;
  const used = new Set<number>();
  for (let i = 0; i < t.length; i++) {
    if (/^(saray|sarhe|sadhe|saadhe)$/.test(t[i])) {
      half = 0.5;
      used.add(i);
      continue;
    }
    const digits = /^\d+(\.\d+)?$/.test(t[i]),
      n = digits ? +t[i] : words[t[i]],
      unit = units[t[i + 1]];
    if (n === undefined) {
      // “sau” or “hazar” alone is one of them, but “so” and “k” alone are only words.
      if (units[t[i]] && !sum && t[i] !== 'so' && t[i] !== 'k') {
        sum += units[t[i]];
        used.add(i);
      }
      continue;
    }
    if (!digits && !unit) continue; // “do” alone is a word, not two.
    sum += (n + half) * (unit || 1);
    half = 0;
    used.add(i);
    if (unit) used.add(++i);
  }
  const a = Math.round(sum * 100),
    has = (group: string[]) => t.some((w) => group.includes(w)),
    at = (group: string[]) => t.findIndex((w) => group.includes(w)),
    ko = at(['ko', 'کو', 'to']),
    se = at(['se', 'sy', 'سے', 'from']),
    ne = at(['ne', 'ny', 'نے']);
  const way: Way | '' =
    ne >= 0 && has(given)
      ? 'in'
      : has(got)
        ? 'in'
        : has(given) || ko >= 0
          ? 'out'
          : se >= 0
            ? 'in'
            : '';
  const ago = has(['kal', 'کل']) ? 1 : has(['parson', 'پرسوں']) ? 2 : undefined;
  const why = find(spend, t),
    put = find(save, t),
    came = find(earn, t);
  if (has(together)) {
    // “Khana 3000 Ali aur Sara ke saath”: each friend is found by the longest part of the name that was said.
    const said = (p: Person) => split(p.name).filter((w) => w.length > 1 && t.includes(w)).length,
      with_ = people.filter((p) => {
        const mine = said(p);
        return (
          mine &&
          !people.some((o) => o !== p && split(o.name)[0] === split(p.name)[0] && said(o) > mine)
        );
      });
    return { a, way: 'out', split: with_.map((p) => p.id), why, ago };
  }
  // The whole name wins over a shared first name, so “Ali Raza” is not “Ali Khan”.
  const whole = people.filter((p) => split(p.name).every((w) => t.includes(w))),
    part = people.filter((p) => split(p.name).some((w) => w.length > 1 && t.includes(w))),
    longest = Math.max(0, ...whole.map((p) => split(p.name).length)),
    who = longest > 1 ? whole.filter((p) => split(p.name).length === longest) : part;
  if (who.length)
    return {
      a,
      way: way || 'out',
      to: who.length === 1 ? who[0].id : undefined,
      choices: who.length > 1 ? who.map((p) => p.id) : undefined,
      why,
      ago,
    };
  const mark = ne >= 0 ? ne : ko >= 0 ? ko : se,
    before: string[] = [];
  for (
    let i = mark - 1;
    i >= 0 && before.length < 2 && !used.has(i) && !words[t[i]] && !filler.includes(t[i]);
    i--
  )
    before.unshift(t[i]);
  if (
    before.length &&
    !before.some((w) => banks.includes(w)) &&
    !find(spend, before) &&
    !find(save, before) &&
    !find(earn, before)
  ) {
    const name = before.map((w) => w[0].toLocaleUpperCase() + w.slice(1)).join(' ');
    if (name.length > 1) return { a, way: way || 'out', name, why, ago };
  }
  // Moving money between my own accounts is not income; leave the note in the hand.
  if (has(banks) && !why && !put && !came) return { a, way: '' };
  if (way === 'in')
    return put && !came
      ? { a, way, to: 'gullak', why: put, ago }
      : { a, way, to: 'kharcha', why: came, ago };
  if (came && !put) return { a, way: 'in', to: 'kharcha', why: came, ago };
  if (put) return { a, way: 'out', to: 'gullak', why: put, ago };
  return why || way ? { a, way: 'out', to: 'kharcha', why, ago } : { a, way: '' };
}
