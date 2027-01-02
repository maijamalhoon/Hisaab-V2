import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFinance } from '../data/context';
import { money, type Snapshot } from '../domain/model';
import { bankPocket, readBank, shopKind } from '../domain/bank';
import { hear } from '../domain/line';
import type { OpenRecord } from '../domain/records';
import { toss, tossLine, type Toss } from '../domain/toss';
import type { SplitStart } from './SplitSheet';
import { daysFrom } from './TossSheets';
import { Thing } from './Things';
import { Avatar, Button, Dialog, Icon } from './ui';

const examples = (data: Snapshot) => [
  'Petrol 500',
  `Khana 3000 ${data.people[0]?.name.split(' ')[0] || 'Ali'} ke saath`,
  'Salary 45000 aayi',
];
const forms = [
  [{ type: 'entry', k: 'lent' }, 'Maine diya', 'up', 'get'],
  [{ type: 'entry', k: 'borrowed' }, 'Maine liya', 'down', 'pink'],
  [{ type: 'spending' }, 'Kharcha', 'bag', 'mango'],
  [{ type: 'transfer' }, 'Jeb badli', 'swap', 'sky'],
] as const;

/** One plain line, typed or spoken through the phone’s own keyboard. The full form stays one tap away. */
export function WriteSheet({
  initial = '',
  onSplit,
  onToss,
  onHold,
  open,
  onClose,
}: {
  /** A bank message that was shared to the app. */
  initial?: string;
  onSplit: (start: SplitStart) => void;
  onToss: (t: Toss) => void;
  /** Takes an amount with no place yet. Without it, the line has to say where the money went. */
  onHold?: (rupees: number) => void;
  open: OpenRecord;
  onClose: () => void;
}) {
  const { data } = useFinance(),
    navigate = useNavigate(),
    [text, setText] = useState(initial),
    [picked, setPicked] = useState(''),
    [who, setWho] = useState<boolean | null>(null),
    [error, setError] = useState('');
  const [seed] = useState(() => Math.floor(Math.random() * 1e8) + 1);
  const bank = readBank(text, data.people),
    // Someone I know is a loan until told otherwise; a name from the bank alone may be a shop.
    asPerson = !!bank && !bank.cash && (who ?? !!bank.to),
    pocket = bank ? bankPocket(text, data.accts) : undefined,
    heard = bank
      ? {
          a: bank.a,
          way: bank.way,
          to: asPerson ? bank.to : 'kharcha',
          name: bank.name,
          why: asPerson ? undefined : bank.name,
          ago: undefined,
          choices: undefined,
          split: undefined,
        }
      : hear(text, data.people),
    to = heard.to || (heard.choices?.includes(picked) ? picked : undefined),
    person = data.people.find((p) => p.id === to),
    ask = !!heard.choices && !to,
    ready = heard.a > 0 && !!heard.way && !ask && !heard.split && !bank?.cash;
  const args: Toss | null =
    ready && heard.way
      ? {
          way: heard.way,
          a: heard.a,
          to,
          name: to ? undefined : heard.name,
          seed: to ? undefined : seed,
          why: heard.why,
          c: bank && !asPerson ? shopKind(bank.name) : undefined,
          ac: pocket?.id,
          d: heard.ago ? daysFrom(-heard.ago) : undefined,
        }
      : null;
  let says = '',
    problem = '';
  if (heard.split && heard.a > 0)
    says = `${heard.why || 'Khana'} ${money(heard.a)}, ${
      heard.split.length
        ? `${heard.split.map((id) => data.people.find((p) => p.id === id)!.name.split(' ')[0]).join(' aur ')} ke saath`
        : 'doston mein baantna hai'
    }`;
  if (bank?.cash) says = `${money(bank.a)} bank se nikal kar jeb mein aaye`;
  if (args)
    try {
      says = tossLine(
        toss(data, args, 'preview'),
        (person?.name || heard.name || '').split(' ')[0],
      );
      if (heard.ago) says += heard.ago === 1 ? ', kal' : ', parson';
    } catch (e) {
      problem = e instanceof Error ? e.message : '';
    }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (heard.split && heard.a) onSplit({ a: heard.a, heads: heard.split, why: heard.why });
    else if (bank?.cash)
      open({
        type: 'transfer',
        amount: String(bank.a / 100),
        f: pocket?.id,
        t: data.accts.find((a) => a.type === 'cash' && !a.gullak)?.id,
      });
    else if (args && !problem) onToss(args);
    else if (heard.a && !heard.way && onHold) onHold(heard.a / 100);
    else if (!heard.a) setError('Raqam bhi likho, jaise “Ali ko 500 diye”');
  };
  const paste = async () => {
    try {
      const copied = (await navigator.clipboard.readText()).trim();
      if (!copied) return setError('Pehle bank ka message copy karo');
      setText(copied.slice(0, 600));
      setWho(null);
      setError(readBank(copied) ? '' : 'Is mein bank wali raqam nahi mili');
    } catch {
      setError('Bank ka message copy karo, phir upar wali line mein paste karo');
    }
  };
  const go = heard.split && heard.a > 0 ? 'Baanto' : bank?.cash ? 'Aage' : '',
    empty = !(args && !problem) && !(heard.a && !heard.way && onHold) && !go;
  return (
    <Dialog title="Bas ek line likho" onClose={onClose}>
      <form className="record-form write-form" onSubmit={submit}>
        <input
          className="write-line"
          aria-label="Kya hua?"
          placeholder="Ali ko 500 diye"
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          maxLength={600}
          value={text}
          data-autofocus
          onChange={(e) => {
            setText(e.target.value);
            setWho(null);
            setError('');
          }}
        />
        <div className="write-heard" aria-live="polite">
          {problem || error ? (
            <b>{problem || error}</b>
          ) : ask ? (
            <b>Kaunsa?</b>
          ) : says ? (
            <>
              {go ? (
                <Thing name={bank ? 'kamai' : 'baanto'} size={44} />
              ) : heard.to === 'kharcha' || heard.to === 'gullak' ? (
                <Thing
                  name={heard.to === 'gullak' ? 'gullak' : heard.way === 'in' ? 'kamai' : 'kharcha'}
                  size={44}
                />
              ) : (
                <Avatar seed={person ? person.seed : seed} size={44} mood="happy" />
              )}
              <b>{says}</b>
            </>
          ) : heard.a > 0 ? (
            <b>
              {money(heard.a)}, {onHold ? 'phir jahan gaya wahan phenko' : 'kis ko ya kis liye?'}
            </b>
          ) : (
            <span>Keyboard ke mic se bol bhi sakte ho</span>
          )}
        </div>
        {heard.choices ? (
          <div className="due-row">
            {heard.choices.map((id) => (
              <button
                key={id}
                type="button"
                className="pick-chip"
                aria-pressed={to === id}
                onClick={() => setPicked(id)}
              >
                {data.people.find((p) => p.id === id)?.name}
              </button>
            ))}
          </div>
        ) : bank ? (
          bank.name && (
            <div className="due-row" role="group" aria-label="Yeh kya tha">
              {[false, true].map((person) => (
                <button
                  key={String(person)}
                  type="button"
                  className="pick-chip"
                  aria-pressed={asPerson === person}
                  onClick={() => setWho(person)}
                >
                  {person
                    ? `${(data.people.find((p) => p.id === bank.to)?.name || bank.name!).split(' ')[0]} ${bank.way === 'in' ? 'se' : 'ko'} udhaar ya wapsi`
                    : bank.way === 'in'
                      ? 'Kamai'
                      : 'Kharcha'}
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="due-row">
            <button type="button" className="pick-chip" onClick={paste}>
              <Icon name="copy" size={18} />
              Bank ka message
            </button>
            {examples(data).map((t) => (
              <button key={t} type="button" className="pick-chip" onClick={() => setText(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        <Button type="submit" icon={go === 'Baanto' ? 'slice' : 'check'} disabled={empty}>
          {go || (heard.a && !heard.way && onHold ? 'Note banao' : 'Likh do')}
        </Button>
        <div className="write-forms" role="group" aria-label="Poora form">
          {forms.map(([draft, label, icon, color]) => (
            <button key={label} type="button" onClick={() => open(draft)}>
              <i style={{ background: `var(--${color})` }}>
                <Icon name={icon} size={20} />
              </i>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => onSplit({ a: heard.a || undefined })}>
            <i style={{ background: 'var(--go)', color: 'var(--onGo)' }}>
              <Icon name="slice" size={20} />
            </i>
            Baanto
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              // The sheet gives its own step in the history back first.
              setTimeout(() => navigate('/app/mahina'), 60);
            }}
          >
            <i style={{ background: 'var(--orange)' }}>
              <Icon name="ticket" size={20} />
            </i>
            Har mahine
          </button>
        </div>
      </form>
    </Dialog>
  );
}
