import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import {
  dateLabel,
  defaultAccount,
  dueLabel,
  money,
  personBalance,
  today,
  type Kind,
} from '../domain/model';
import { applyDraft } from '../domain/records';
import { openShare, openYes, packYes, whatsapp, whoseYes, yesLink } from '../domain/share';
import { Avatar, Button, Empty, Icon, Wordmark } from '../components/ui';

/** The sender’s words, turned round for the friend who is reading. */
const mine: Record<Kind, string> = {
  lent: 'Aap ne liye',
  borrowed: 'Aap ne diye',
  received: 'Aap ne wapas diye',
  paid: 'Aap ko wapas mile',
};
/** What a friend sees from a link. Everything comes from the link itself, so it needs no account and no server. */
export function FriendPage() {
  const { code = '' } = useParams(),
    { data, save, announce, recovery } = useFinance(),
    navigate = useNavigate(),
    shared = openShare(code);
  if (!shared)
    return (
      <div className="dost">
        <header className="public-header">
          <Wordmark />
        </header>
        <Empty
          title="Yeh link poora nahi hai"
          action={
            <Link className="review-btn" to="/">
              Hisaab kholo
            </Link>
          }
        >
          Dost se kaho link dobara bhej de.
        </Empty>
      </div>
    );
  const { from, balance, due, on, rows } = shared,
    first = shared.name.trim().split(/\s+/)[0],
    sender = from.trim().split(/\s+/)[0],
    sum = money(Math.abs(balance)),
    id = `dost-${from}-${on}-${balance}`,
    written = data.tx.find((t) => t.id === id);
  const write = () => {
    try {
      const base = defaultAccount(data),
        known = base.people.find((p) => p.name.toLowerCase() === from.trim().toLowerCase()),
        next = applyDraft(
          { ...base, onboarded: true },
          {
            type: 'entry',
            k: balance > 0 ? 'borrowed' : 'lent',
            pid: known?.id || 'new',
            name: from,
            seed: 29,
            amount: String(Math.abs(balance) / 100),
            d: on,
            due,
          },
          id,
        );
      save(next, 'Aap ke Hisaab mein likh diya');
      navigate(`/app/people/${next.tx.find((t) => t.id === id)!.pid}`);
    } catch (e) {
      announce((e as Error).message);
    }
  };
  return (
    <div className="dost">
      <header className="public-header">
        <Wordmark />
      </header>
      <main>
        <section className="dost-scene">
          <p>
            {first}, {sender ? `${sender} ke Hisaab mein` : 'is Hisaab mein'}
          </p>
          <h1>{balance ? sum : 'Hisaab barabar'}</h1>
          {balance !== 0 && (
            <p>
              {sender || 'aap ko'} {sender && (balance > 0 ? 'ko ' : 'se ')}
              {balance > 0 ? 'dene hain' : 'milne hain'}
            </p>
          )}
          {due && balance !== 0 && (
            <span className={`due-chip ${due < today() ? 'is-late' : ''}`}>{dueLabel(due)}</span>
          )}
          <span className="dost-me">
            <Avatar seed={shared.seed} size={96} happy={balance <= 0} />
          </span>
        </section>
        {balance !== 0 && (
          <div className="dost-acts">
            <a
              className="review-btn mint"
              href={whatsapp(
                balance > 0
                  ? `${sender ? `${sender}, m` : 'M'}aine ${sum} bhej diye. Hisaab mein likh do.`
                  : `${sender ? `${sender}, ` : ''}hisaab dekh liya, ${sum} mujhe milne hain.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              {balance > 0 ? 'Bhej diye, WhatsApp par batao' : 'WhatsApp par jawab do'}
            </a>
            <a
              className="review-btn secondary"
              href={whatsapp(
                `Haan${sender && ` ${sender}`}, ${sum} ka hisaab theek hai.\n\nApne Hisaab mein likh lo: ${yesLink(packYes(shared))}`,
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Haan, hisaab theek hai
            </a>
            {sender && !recovery && (
              <Button
                tone="quiet"
                icon={written ? 'check' : 'plus'}
                disabled={!!written}
                onClick={write}
              >
                {written ? 'Aap ke Hisaab mein likha hai' : 'Mere Hisaab mein bhi likho'}
              </Button>
            )}
          </div>
        )}
        <section className="dost-rows">
          <h2>Kab kya hua</h2>
          {rows.map((row, i) => (
            <div key={i}>
              <span className="category-tile">
                <Icon name={row.k === 'lent' || row.k === 'paid' ? 'down' : 'up'} size={20} />
              </span>
              <span>
                <b>{mine[row.k]}</b>
                <small>{dateLabel(row.d)}</small>
              </span>
              <b>{money(row.a)}</b>
            </div>
          ))}
          <p>
            Yeh {dateLabel(on)} tak ka hisaab hai. Kuch ghalat lage to{' '}
            {sender ? `${sender} ko` : 'bhejne wale ko'} batao.
          </p>
        </section>
        <Link className="dost-own" to="/">
          <span>
            <b>Apna Hisaab bhi rakho</b>
            <small>Muft, aur account ki zaroorat nahi</small>
          </span>
          <Icon name="chevron" />
        </Link>
      </main>
    </div>
  );
}

/** The friend’s yes, back on the phone that keeps the book. Nothing is written until it is pressed. */
export function YesPage() {
  const { code = '' } = useParams(),
    { data, save, announce } = useFinance(),
    navigate = useNavigate(),
    yes = openYes(code),
    person = yes && whoseYes(data, yes);
  if (!yes || !person)
    return (
      <div className="dost">
        <header className="public-header">
          <Wordmark />
        </header>
        <Empty
          title={yes ? `${yes.name} is Hisaab mein nahi` : 'Yeh link poora nahi hai'}
          action={
            <Link className="review-btn" to="/app">
              Hisaab kholo
            </Link>
          }
        >
          {yes
            ? 'Yeh link wahan kholo jahan aap apna hisaab likhte ho.'
            : 'Dost se kaho link dobara bhej de.'}
        </Empty>
      </div>
    );
  const name = person.name.trim().split(/\s+/)[0],
    now = personBalance(data, person.id),
    there = person.ok?.a === yes.balance && person.ok.d === yes.on;
  const write = () => {
    try {
      if (!there)
        save(
          {
            ...data,
            people: data.people.map((p) =>
              p.id === person.id ? { ...p, ok: { a: yes.balance, d: yes.on } } : p,
            ),
          },
          `${name} ki haan likh li`,
        );
      navigate(`/app/people/${person.id}`);
    } catch (e) {
      announce((e as Error).message);
    }
  };
  return (
    <div className="dost">
      <header className="public-header">
        <Wordmark />
      </header>
      <main>
        <section className="dost-scene">
          <p>{name} ne haan ki</p>
          <h1>{money(Math.abs(yes.balance))}</h1>
          <p>{dateLabel(yes.on)} ko kaha, hisaab theek hai</p>
          <span className="dost-me">
            <Avatar seed={person.seed} size={96} happy />
          </span>
        </section>
        <div className="dost-acts">
          <Button tone="mint" icon="check" onClick={write}>
            {there ? `${name} ka hisaab kholo` : 'Likh lo'}
          </Button>
        </div>
        {now !== yes.balance && (
          <p className="dost-note">
            Us ke baad hisaab badla hai. Ab{' '}
            {now
              ? `${money(Math.abs(now))} ${now > 0 ? 'lena' : 'dena'} hai`
              : 'hisaab barabar hai'}
            .
          </p>
        )}
      </main>
    </div>
  );
}
