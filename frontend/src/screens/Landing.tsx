import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFinance } from '../data/context';
import { defaultAccount, money } from '../domain/model';
import { Party } from '../components/Party';
import { Playground, type Rider } from '../components/Playground';
import { Avatar, Button, Icon, Wordmark } from '../components/ui';
import { SoundToggle } from '../components/Character';
import { defaultFeedback, playFeedback } from '../data/feedback';

const friends: Rider[] = [
  { id: 'imran', name: 'Imran', seed: 47, balance: 850000 },
  { id: 'ali', name: 'Ali', seed: 11, balance: 500000, late: true },
  { id: 'hira', name: 'Hira', seed: 63, balance: 150000 },
  { id: 'bilal', name: 'Bilal', seed: 85, balance: -600000 },
  { id: 'sara', name: 'Sara', seed: 29, balance: -300000 },
];

export function Landing() {
  const finance = useFinance(),
    navigate = useNavigate(),
    [settled, setSettled] = useState<string[]>([]),
    [party, setParty] = useState<Rider | null>(null),
    [selected, setSelected] = useState('cash');
  const page = useRef<HTMLDivElement>(null);
  const riders = friends.filter((f) => !settled.includes(f.id)),
    sum = (sign: number) =>
      riders.reduce((total, r) => (r.balance * sign > 0 ? total + r.balance * sign : total), 0);
  const settle = (friend: Rider) => {
    const done = settled.includes(friend.id),
      next = done ? settled.filter((id) => id !== friend.id) : [...settled, friend.id];
    setSettled(next);
    playFeedback(done ? 'undo' : 'settled', finance.data.feedback || defaultFeedback, friend.seed);
    if (next.length === friends.length) setParty(friend);
  };
  useEffect(() => {
    if (!party) return;
    const timer = setTimeout(() => setParty(null), 2900);
    return () => clearTimeout(timer);
  }, [party]);
  useEffect(() => {
    if (
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    )
      return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    page.current?.querySelectorAll('section:not(.landing-opening)').forEach((section) => {
      section.classList.add('reveal-on-scroll');
      observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  const start = () => {
    if (!finance.data.onboarded && !finance.recovery) {
      try {
        finance.save({ ...defaultAccount(finance.data), onboarded: true }, '');
      } catch (e) {
        finance.announce((e as Error).message);
        return;
      }
    }
    navigate('/app');
  };
  return (
    <div className="landing" ref={page}>
      {party && <Party seed={party.seed} line="Everyone is settled" />}
      <header className="public-header">
        <Wordmark />
        <nav aria-label="Menu">
          <a
            href="#features"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('features')?.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'instant'
                  : 'smooth',
              });
            }}
          >
            Dekh lo
          </a>
          <Link to="/auth/signin">Sign in</Link>
        </nav>
      </header>
      <main>
        <section className="landing-opening">
          <div className="landing-intro">
            <h1>Hisaab barabar.</h1>
            <p className="landing-lead">
              Kis se lena hai, kis ko dena hai, aur paisa kahan gaya. Hisaab sab yaad rakhta hai.
            </p>
            <div className="landing-actions">
              <Button icon="plus" onClick={start}>
                Hisaab kholo
              </Button>
              <button
                className="text-action"
                onClick={() => {
                  finance.startDemo();
                  navigate('/app');
                }}
              >
                Demo dekho
                <Icon name="arrow" size={18} />
              </button>
            </div>
            <p className="landing-note">Account ki zaroorat nahi.</p>
          </div>
          <div className="toy">
            <SoundToggle compact />
            <Playground
              riders={riders}
              get={sum(1)}
              owe={sum(-1)}
              note={
                <span>
                  {riders.length
                    ? 'Yeh misal hai. Dost par tap karo, hisaab barabar.'
                    : 'Kisi ka kisi par kuch nahi.'}
                </span>
              }
              onRider={settle}
            />
            <div className="toy-friends" role="group" aria-label="Misal ke dost">
              {friends.map((f) => {
                const done = settled.includes(f.id);
                return (
                  <button key={f.id} aria-pressed={done} onClick={() => settle(f)}>
                    <Avatar
                      seed={f.seed}
                      size={46}
                      mood={done ? 'happy' : f.late ? 'worried' : 'ok'}
                    />
                    <b>{f.name}</b>
                    <small>{done ? 'Barabar' : money(Math.abs(f.balance))}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
        <section className="landing-people" id="features">
          <div>
            <h2>
              Ek chehra. <br />
              Ek naam.
              <br />
              <span>Saaf hisaab.</span>
            </h2>
            <p>Diya ya liya, sab yaad.</p>
          </div>
          <div className="landing-person-stack">
            {[
              { name: 'Ali Raza', seed: 11, amount: settled.includes('ali') ? 0 : 500000 },
              { name: 'Sara Khan', seed: 29, amount: -300000 },
              { name: 'Zoya', seed: 101, amount: 0 },
            ].map((p, i) => (
              <div key={p.name} className={`landing-person person-${i}`}>
                <Avatar seed={p.seed} size={68} happy={!p.amount} />
                <b>{p.name}</b>
                <span className={p.amount < 0 ? 'review-owe' : p.amount > 0 ? 'review-get' : ''}>
                  {p.amount ? money(Math.abs(p.amount)) : 'Barabar'}
                  <small>
                    {p.amount < 0 ? 'dena hai' : p.amount > 0 ? 'lena hai' : 'Hisaab saaf'}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="landing-accounts">
          <div className="landing-wallets" aria-label="Misal ki jebein">
            {[
              { id: 'cash', label: 'Cash', icon: 'cash', amount: 2850000 },
              { id: 'bank', label: 'Bank', icon: 'bank', amount: 12000000 },
              { id: 'wallet', label: 'Wallet', icon: 'wallet', amount: 750000 },
            ].map((a) => (
              <button
                key={a.id}
                className={`landing-wallet wallet-${a.id}`}
                aria-pressed={selected === a.id}
                onClick={() => setSelected(a.id)}
              >
                <Icon name={a.icon} size={32} />
                <span>{a.label}</span>
                <b>{money(a.amount)}</b>
              </button>
            ))}
          </div>
          <div>
            <h2>
              Har jeb.
              <br />
              <span>Ek nazar.</span>
            </h2>
            <p>Cash, bank, wallet. Sab ek jagah.</p>
            <small className="sample-label">Yeh misal hai, asli bank nahi</small>
          </div>
        </section>
        <section className="landing-spending">
          <div>
            <h2>
              Chhote kharche.
              <br />
              <span>Ab nazar aayenge.</span>
            </h2>
            <p>Dekho mahina kahan gaya.</p>
          </div>
          <div className="landing-spending-visual">
            <header>
              <span>Is mahine</span>
              <b>Rs 12,800</b>
            </header>
            {[
              { title: 'Khana', value: 60, color: 'orange', money: '7,680' },
              { title: 'Safar', value: 25, color: 'mango', money: '3,200' },
              { title: 'Baqi', value: 15, color: 'orchid', money: '1,920' },
            ].map((c) => (
              <div className="landing-spend-row" key={c.title}>
                <span>{c.title}</span>
                <b>Rs {c.money}</b>
                <i style={{ width: `${c.value}%`, background: `var(--${c.color})` }} />
              </div>
            ))}
            <small className="sample-label">Misal ka kharcha</small>
          </div>
        </section>
        <section className="landing-close">
          <div className="closing-friends" aria-hidden="true">
            <Avatar seed={63} size={100} happy />
            <Avatar seed={47} size={120} happy />
            <Avatar seed={29} size={100} happy />
          </div>
          <h2>Dimagh halka.</h2>
          <p>Apne phone par shuru karo. Backup apne paas rakho.</p>
          <Button onClick={start} icon="plus">
            Hisaab kholo
          </Button>
        </section>
      </main>
      <footer className="public-footer">
        <Wordmark />
        <span>Roz ke paise ka saathi.</span>
        <Link to="/app/settings">Aap ka data</Link>
      </footer>
    </div>
  );
}
