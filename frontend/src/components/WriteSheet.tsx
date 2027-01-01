import { useState, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { money } from '../domain/model';
import { hear } from '../domain/line';
import type { OpenRecord } from '../domain/records';
import { toss, tossLine, type Toss } from '../domain/toss';
import { daysFrom } from './TossSheets';
import { Thing } from './Things';
import { Avatar, Button, Dialog, Icon } from './ui';

const examples = ['Petrol 500', 'Chai 150', 'Committee 5 hazar', 'Salary 45000 aayi'];
const forms = [
  [{ type: 'entry', k: 'lent' }, 'I lent', 'up', 'get'],
  [{ type: 'entry', k: 'borrowed' }, 'I borrowed', 'down', 'pink'],
  [{ type: 'spending' }, 'I spent', 'bag', 'mango'],
  [{ type: 'transfer' }, 'I moved money', 'swap', 'sky'],
] as const;

/** One plain line, typed or spoken through the phone’s own keyboard. The full form stays one tap away. */
export function WriteSheet({
  onToss,
  onHold,
  open,
  onClose,
}: {
  onToss: (t: Toss) => void;
  /** Takes an amount with no place yet. Without it, the line has to say where the money went. */
  onHold?: (rupees: number) => void;
  open: OpenRecord;
  onClose: () => void;
}) {
  const { data } = useFinance(),
    [text, setText] = useState(''),
    [picked, setPicked] = useState(''),
    [error, setError] = useState('');
  const [seed] = useState(() => Math.floor(Math.random() * 1e8) + 1);
  const heard = hear(text, data.people),
    to = heard.to || (heard.choices?.includes(picked) ? picked : undefined),
    person = data.people.find((p) => p.id === to),
    ask = !!heard.choices && !to,
    ready = heard.a > 0 && !!heard.way && !ask;
  const args: Toss | null =
    ready && heard.way
      ? {
          way: heard.way,
          a: heard.a,
          to,
          name: to ? undefined : heard.name,
          seed: to ? undefined : seed,
          why: heard.why,
          d: heard.ago ? daysFrom(-heard.ago) : undefined,
        }
      : null;
  let says = '',
    problem = '';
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
    if (args && !problem) onToss(args);
    else if (heard.a && !heard.way && onHold) onHold(heard.a / 100);
    else if (!heard.a) setError('Raqam bhi likho, jaise “Ali ko 500 diye”');
  };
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
          maxLength={90}
          value={text}
          data-autofocus
          onChange={(e) => {
            setText(e.target.value);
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
              {heard.to === 'kharcha' || heard.to === 'gullak' ? (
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
        ) : (
          <div className="due-row">
            {examples.map((t) => (
              <button key={t} type="button" className="pick-chip" onClick={() => setText(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        <Button
          type="submit"
          icon="check"
          disabled={!(args && !problem) && !(heard.a && !heard.way && onHold)}
        >
          {heard.a && !heard.way && onHold ? 'Note banao' : 'Likh do'}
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
        </div>
      </form>
    </Dialog>
  );
}
