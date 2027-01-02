import { useState } from 'react';
import { useFinance } from '../data/context';
import type { Person } from '../domain/model';
import { packShare, reminder, shareLink, tones, whatsapp, type Tone } from '../domain/share';
import { Avatar, Button, Dialog } from './ui';

/** Asking is the hard part, so the words are ready and only the tone is theirs to choose. */
export function RemindSheet({
  person,
  balance,
  due,
  onClose,
}: {
  person: Person;
  balance: number;
  due: string;
  onClose: () => void;
}) {
  const { data, save, announce } = useFinance(),
    [tone, setTone] = useState<Tone>('pyar'),
    [own, setOwn] = useState<string | null>(null),
    [link, setLink] = useState(true),
    [me, setMe] = useState(data.me || ''),
    first = person.name.trim().split(/\s+/)[0],
    words = own ?? reminder(person.name, balance, tone, due),
    message = link ? `${words}\n\nPoora hisaab: ${shareLink(packShare(data, person, me))}` : words;
  const remember = () => {
    if (!link || me.trim() === (data.me || '')) return;
    try {
      save({ ...data, me: me.trim() }, '');
    } catch {
      // The message is what matters here. The name is simply asked for again next time.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      remember();
      announce('Message copy ho gaya. Jahan chaho wahan bhejo.');
      onClose();
    } catch {
      announce('Copy nahi hua. Browser mein copy ki ijazat dekho.');
    }
  };
  return (
    <Dialog title={`${first} ko yaad dilao`} dirty={own !== null} onClose={onClose}>
      <div className="remind">
        <div className="due-row" role="group" aria-label="Kaise kehna hai">
          {tones.map(([label, t], i) => (
            <button
              key={t}
              className="pick-chip"
              data-autofocus={i ? undefined : 'true'}
              aria-pressed={own === null && tone === t}
              onClick={() => {
                setTone(t);
                setOwn(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="remind-words">
          <Avatar seed={person.seed} size={44} mood={tone === 'mazaq' ? 'happy' : 'ok'} />
          <textarea
            aria-label="Message"
            rows={4}
            value={words}
            onChange={(e) => setOwn(e.target.value)}
          />
        </label>
        <label className="remind-link">
          <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />
          <span>
            <b>Poore hisaab ka link bhi bhejo</b>
            <small>
              {first} ko sirf apni raqam aur tareekhein dikhengi, wajah ya baqi log nahi
            </small>
          </span>
        </label>
        {link && (
          <label className="remind-me">
            <span>Aap ka naam, jo {first} ko dikhega</span>
            <input
              value={me}
              maxLength={40}
              autoComplete="name"
              placeholder="Bilal"
              onChange={(e) => setMe(e.target.value)}
            />
          </label>
        )}
        <a
          className="review-btn mint remind-send"
          href={whatsapp(message)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            remember();
            onClose();
          }}
        >
          WhatsApp par bhejo
        </a>
        <Button tone="quiet" onClick={copy}>
          Message copy karo
        </Button>
      </div>
    </Dialog>
  );
}
