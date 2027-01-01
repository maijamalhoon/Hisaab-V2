import { useState, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { accountBalance, iso, money, parseAmount, today } from '../domain/model';
import { applyDraft } from '../domain/records';
import {
  gullaks,
  incomeReasons,
  pocketAccount,
  savingPlaces,
  spendReasons,
  tossLine,
  type Toss,
  type Way,
} from '../domain/toss';
import type { Last } from './Toss';
import { Avatar, Button, Dialog } from './ui';

export const daysFrom = (by: number) => {
  const date = new Date(today() + 'T00:00');
  date.setDate(date.getDate() + by);
  return iso(date);
};
function Chips({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly (readonly [string, string])[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div className="due-row">
        {options.map(([text, v]) => (
          <button
            key={text}
            type="button"
            className="pick-chip"
            aria-pressed={value === v}
            onClick={() => onPick(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
/** Everything the long form asks for, as taps on a note that is already written. */
export function WhySheet({
  last,
  onChange,
  onClose,
}: {
  last: Last;
  onChange: (patch: Partial<Toss>) => void;
  onClose: () => void;
}) {
  const { data } = useFinance(),
    { landed, args } = last,
    gullak = landed.to === 'gullak',
    income = landed.draft.type === 'income',
    loan = ['lent', 'borrowed'].includes(landed.draft.k || ''),
    pockets = data.accts.filter((a) => !a.gullak);
  const reasons = gullak
    ? [...new Set([...gullaks(data).map((g) => g.name), ...savingPlaces])]
    : income
      ? incomeReasons
      : Object.keys(spendReasons);
  const own = landed.why && !reasons.includes(landed.why) ? landed.why : '';
  return (
    <Dialog title={tossLine(landed, last.name)} onClose={onClose}>
      {/* The form takes the focus, so the keyboard stays away until the text field is wanted. */}
      <form
        className="record-form"
        tabIndex={-1}
        data-autofocus
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        {(!gullak || args.way === 'out') && (
          <Chips
            label={gullak ? 'Kahan lagaya' : income ? 'Kahan se aaya' : 'Kis liye'}
            options={reasons.map((r) => [r, r] as const)}
            value={landed.why}
            onPick={(why) => onChange({ why: why === landed.why ? '' : why })}
          />
        )}
        {(!gullak || args.way === 'out') && (
          <label className="review-field">
            Ya khud likho
            <input
              defaultValue={own}
              maxLength={40}
              autoComplete="off"
              onBlur={(e) => {
                const why = e.target.value.trim();
                if (why && why !== landed.why) onChange({ why });
              }}
            />
          </label>
        )}
        {loan && (
          <Chips
            label="Wapas kab tak"
            options={[
              ['Koi tareekh nahi', ''],
              ['1 hafta', daysFrom(7)],
              ['1 mahina', daysFrom(30)],
            ]}
            value={args.due || ''}
            onPick={(due) => onChange({ due })}
          />
        )}
        <Chips
          label="Kab"
          options={[
            ['Aaj', today()],
            ['Kal', daysFrom(-1)],
            ['Parson', daysFrom(-2)],
          ]}
          value={args.d || today()}
          onPick={(d) => onChange({ d })}
        />
        {pockets.length > 1 && (
          <Chips
            label={args.way === 'out' ? 'Kis jeb se' : 'Kis jeb mein'}
            options={pockets.map((a) => [a.name, a.id] as const)}
            value={args.ac || pocketAccount(last.base)?.id || ''}
            onPick={(ac) => onChange({ ac })}
          />
        )}
        <div className="review-dialog-footer">
          <Button type="submit" icon="check">
            Ho gaya
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
export function Newcomer({
  amount,
  way,
  onDone,
  onClose,
}: {
  amount: number;
  way: Way;
  onDone: (who: { to?: string; name?: string; seed?: number }) => void;
  onClose: () => void;
}) {
  const { data } = useFinance(),
    roll = () => Math.floor(Math.random() * 1e8) + 1,
    [seed, setSeed] = useState(roll),
    [name, setName] = useState('');
  const known = data.people.find(
    (p) => p.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onDone(known ? { to: known.id } : { name: name.trim(), seed });
  };
  return (
    <Dialog title="Yeh kaun hai?" onClose={onClose}>
      <form className="record-form" onSubmit={submit}>
        <div className="avatar-choice">
          <Avatar seed={known ? known.seed : seed} size={88} mood="happy" />
          {known ? (
            <span>Yeh pehle se aap ke paas hai</span>
          ) : (
            <Button type="button" tone="quiet" icon="dice" onClick={() => setSeed(roll())}>
              Naya chehra
            </Button>
          )}
        </div>
        <label className="review-field">
          Naam
          <input
            required
            autoComplete="off"
            maxLength={40}
            value={name}
            data-autofocus
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="review-dialog-footer">
          <Button type="submit" icon="check">
            {money(amount)} {way === 'out' ? 'diye' : 'mile'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
/** Which pocket the notes come from, and what is really in it right now. */
export function PocketSheet({ onClose }: { onClose: () => void }) {
  const { data, save } = useFinance(),
    current = pocketAccount(data),
    [id, setId] = useState(current?.id || ''),
    [amount, setAmount] = useState(''),
    [error, setError] = useState('');
  const account = data.accts.find((a) => a.id === id),
    balance = account ? accountBalance(data, account.id) : 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    try {
      let next = { ...data, la: id };
      if (amount && account) {
        // The records stay as they are; only the amount the account started with moves.
        const open = account.open + parseAmount(amount, true) - balance;
        if (open < 0)
          throw new Error(
            `Likhe hue hisaab se is mein kam az kam ${money(balance - account.open)} hone chahiye. Pehle jo kharcha reh gaya woh likhein.`,
          );
        next = applyDraft(next, {
          ...account,
          type: 'account',
          accountType: account.type,
          amount: String(open / 100),
        });
        next.la = id;
      }
      save(next, amount ? `${account?.name}: ${money(parseAmount(amount, true))}` : '');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save nahi hua. Dobara koshish karein.');
    }
  };
  return (
    <Dialog title="Kaunsi jeb?" onClose={onClose}>
      <form
        className="record-form"
        tabIndex={-1}
        data-autofocus={balance > 0 || undefined}
        onSubmit={submit}
      >
        <Chips
          label="Note yahan se niklenge"
          options={data.accts.filter((a) => !a.gullak).map((a) => [a.name, a.id] as const)}
          value={id}
          onPick={(next) => {
            setId(next);
            setError('');
          }}
        />
        {account && (
          <label className="review-field">
            {account.name} mein abhi kitne hain?
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder={String(Math.max(0, balance) / 100)}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
            />
          </label>
        )}
        {error && (
          <p className="review-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="review-dialog-footer">
          <Button type="submit" icon="check">
            Theek hai
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
