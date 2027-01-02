import type { Account, Category, Person } from './model';

/** A message from a bank, Easypaisa or JazzCash, read on the phone. Nothing in it is sent anywhere. */
export interface BankWord {
  /** Paisa. */
  a: number;
  way: 'out' | 'in';
  /** The person on the other side, when it names one and only one friend carries that name. */
  to?: string;
  /** Who or what it names, as written: a person, a shop or a company. */
  name?: string;
  /** Cash taken out of a machine: it is still mine, only in another pocket. */
  cash?: boolean;
}
const shops: [RegExp, Category][] = [
  [/shell|\bpso\b|attock|caltex|petrol|fuel|filling|\bcng\b|careem|uber|indrive|yango|bykea|daewoo|airline/i, 'transport'],
  [/electric|lesco|iesco|fesco|gepco|hesco|mepco|ssgc|sngpl|\bsui\b|ptcl|wasa|kwsc|jazz|zong|telenor|ufone|nayatel|stormfiber/i, 'bills'],
  [/kfc|mcdonald|pizza|burger|restaurant|cafe|food|bakery|sweets|biryani|tikka|grill|kitchen/i, 'food'],
  [/imtiaz|carrefour|metro|al-?fatah|\bmart\b|super ?market|super ?store|grocer/i, 'home'],
  [/daraz|khaadi|outfitters|gul ahmed|sapphire|\bmall\b|fashion|shoes|bata/i, 'shopping'],
  [/pharma|medic|hospital|clinic|\blab\b|dvago|servaid|doctor/i, 'health'],
]; // prettier-ignore
export const shopKind = (name = ''): Category =>
  shops.find(([word]) => word.test(name))?.[1] || 'other';
/** The pocket the message is about: the one it names, or else the first of its kind. */
export function bankPocket(text: string, accounts: Account[]): Account | undefined {
  const own = accounts.filter((a) => !a.gullak && a.type !== 'cash'),
    wallet = /easypaisa|jazzcash|sadapay|nayapay/i.test(text);
  return (
    own.find((a) => text.toLocaleLowerCase().includes(a.name.trim().toLocaleLowerCase())) ||
    own.find((a) => a.type === (wallet ? 'wallet' : 'bank')) ||
    (own.length === 1 ? own[0] : undefined)
  );
}
const sign =
    /\b(a\/c|acc?t?|account|trx|txn|tid|trans(?:action)?|easypaisa|jazzcash|debited|credited|raast|iban|bank|wallet|card|atm|sadapay|nayapay)\b/i,
  sums =
    /(?:\b(?:rs|pkr)\b\.?|₨)\s*:?\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:\b(?:rs|pkr|rupees)\b|₨)/gi,
  aside = /(bal(?:ance)?|limit|fee|charges?|tax|fed|cashback|available|avl)\W*(?:\w+\W*){0,2}$/i,
  came =
    /received|credited (?:to|in|into|with|by)|(?:is|been|was) credited|\bcredit\b(?! card)|deposited|incoming|refund/i,
  went =
    /debited|\bdebit\b(?! card)|you(?:'ve| have)? (?:sent|paid|transferred)|sent to|transferred to|paid (?:to|at)|withdr[ae]w|purchase|spent|charged|deducted|cash ?out|payment|\bpaid\b|\bsent\b|transfer/i;
/** A message that carries a secret code has moved no money yet, and is not ours to read. */
const code = /\b(?:otp|one.?time|passcode|password|pin|verification code|do not share)\b/i;
const stop =
  /\s*(?:[(,;:*]|\.(?:\s|$)|\s-\s|\b(?:on|at|via|from|to|a\/c|ac|acc|acct|account|iban|bank|with|using|through|dated|date|trx|txn|tid|ref|has|was|is|for|in|into|and|mobile|msisdn|successful(?:ly)?)\b|\d{3,}|$)/i;
const notName = /^(?:your|my|the|a|an|any|bank|account|acc|acct|a\/c|ac|card|wallet|rs|pkr|you)\b/i;
const title = (text: string) =>
  text === text.toLocaleUpperCase() && text.length > 4
    ? text.toLocaleLowerCase().replace(/(^|[\s-])\p{L}/gu, (first) => first.toLocaleUpperCase())
    : text;
function named(text: string, before: RegExp): string {
  for (const hit of text.matchAll(before)) {
    const rest = text.slice(hit.index + hit[0].length),
      name = rest.slice(0, rest.search(stop)).trim();
    if (name.length > 1 && name.length <= 40 && /\p{L}{2}/u.test(name) && !notName.test(name))
      return title(name);
  }
  return '';
}
export function readBank(text: string, people: Person[] = []): BankWord | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length < 24 || !sign.test(t) || code.test(t)) return null;
  let a = 0;
  for (const hit of t.matchAll(sums)) {
    // “Bal Rs 20,000” and “Fee Rs 10” stand beside the amount and are not it.
    if (aside.test(t.slice(Math.max(0, hit.index - 30), hit.index))) continue;
    a = Math.round(Number((hit[1] || hit[2]).replaceAll(',', '')) * 100);
    if (a > 0 && Number.isSafeInteger(a)) break;
    a = 0;
  }
  if (!a) return null;
  const inAt = t.search(came),
    outAt = t.search(went);
  if (inAt < 0 && outAt < 0) return null;
  // “Payment received” is money coming in, although “payment” stands first.
  const softOut = /^(?:payment|transfer)/i.test(t.slice(outAt)),
    way = inAt >= 0 && (outAt < 0 || inAt < outAt || softOut) ? 'in' : 'out',
    name = way === 'in' ? named(t, /\bfrom\b:?\s*/gi) : named(t, /\b(?:to|at)\b:?\s*/gi);
  const words = name.toLocaleLowerCase().split(/\s+/),
    full = people.filter((p) => p.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()),
    close = people.filter((p) => {
      const own = p.name.trim().toLocaleLowerCase().split(/\s+/);
      return (
        own.every((w) => words.includes(w)) || (words.length > 1 && own[0] === words[0] && !own[1])
      );
    }),
    who = full.length ? full : close;
  if (way === 'out' && /withdr[ae]w|cash ?out|\batm\b/i.test(t)) return { a, way, cash: true };
  return { a, way, ...(who.length === 1 ? { to: who[0].id } : {}), ...(name ? { name } : {}) };
}
