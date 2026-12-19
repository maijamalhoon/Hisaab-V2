import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFinance } from '../data/context';
import { defaultAccount, money } from '../domain/model';
import { Avatar, Balance, Button, Icon, Wordmark } from '../components/ui';
import { SoundToggle } from '../components/Character';
import { defaultFeedback, playFeedback } from '../data/feedback';

export function Landing() {
  const finance = useFinance(),
    navigate = useNavigate(),
    [paid, setPaid] = useState(false),
    [selected, setSelected] = useState('cash');
  const page = useRef<HTMLDivElement>(null);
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
      <header className="public-header">
        <Wordmark />
        <nav aria-label="Main navigation">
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
            Take a look
          </a>
          <Link to="/auth/signin">Sign in</Link>
        </nav>
      </header>
      <main>
        <section className="landing-opening">
          <div className="landing-intro">
            <h1>
              Your money.
              <br />
              <span>All together.</span>
            </h1>
            <div className="landing-actions">
              <Button icon="plus" onClick={start}>
                Open Hisaab
              </Button>
              <button
                className="text-action"
                onClick={() => {
                  finance.startDemo();
                  navigate('/app');
                }}
              >
                Try the demo
                <Icon name="arrow" size={18} />
              </button>
            </div>
            <p className="landing-note">No account needed.</p>
          </div>
          <div className="landing-stage">
            <SoundToggle compact />
            <div className="stage-orbit orbit-one" aria-hidden="true">
              Rs
            </div>
            <div className="stage-orbit orbit-two" aria-hidden="true">
              <Icon name="check" size={30} />
            </div>
            <div className="review-simple-home">
              <Balance get={paid ? 850000 : 1350000} owe={300000} interactive />
            </div>
            <button
              className={`stage-repayment ${paid ? 'is-paid' : ''}`}
              onClick={() => {
                setPaid(!paid);
                playFeedback(
                  paid ? 'undo' : 'settled',
                  finance.data.feedback || defaultFeedback,
                  11,
                );
              }}
              aria-pressed={paid}
            >
              <Avatar seed={11} size={52} happy={paid} />
              <span>
                <b>{paid ? 'Ali paid you!' : 'Ali Raza'}</b>
                <small>{paid ? 'All settled' : 'Rs 5,000 to go'}</small>
              </span>
              <span className="stage-pay-check">
                <Icon name={paid ? 'check' : 'down'} />
              </span>
            </button>
            <span className="stage-hint">{paid ? 'Tap to replay' : 'Sample · tap Ali'}</span>
          </div>
        </section>
        <section className="landing-people" id="features">
          <div>
            <h2>
              A face.
              <br />A name.
              <br />
              <span>A clear balance.</span>
            </h2>
            <p>Lent it. Borrowed it. Remember it.</p>
          </div>
          <div className="landing-person-stack">
            {[
              { name: 'Ali Raza', seed: 11, amount: paid ? 0 : 500000 },
              { name: 'Sara Khan', seed: 29, amount: -300000 },
              { name: 'Zoya', seed: 101, amount: 0 },
            ].map((p, i) => (
              <div key={p.name} className={`landing-person person-${i}`}>
                <Avatar seed={p.seed} size={68} happy={!p.amount} />
                <b>{p.name}</b>
                <span className={p.amount < 0 ? 'review-owe' : p.amount > 0 ? 'review-get' : ''}>
                  {p.amount ? money(Math.abs(p.amount)) : 'Settled'}
                  <small>
                    {p.amount < 0 ? 'you owe' : p.amount > 0 ? 'owes you' : 'A clean slate'}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="landing-accounts">
          <div className="landing-wallets" aria-label="Sample accounts">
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
              Every pocket.
              <br />
              <span>One picture.</span>
            </h2>
            <p>Cash, bank, wallet. Move between them.</p>
            <small className="sample-label">Sample accounts · records only</small>
          </div>
        </section>
        <section className="landing-spending">
          <div>
            <h2>
              Small spends.
              <br />
              <span>Now you see them.</span>
            </h2>
            <p>Spot where this month went.</p>
          </div>
          <div className="landing-spending-visual">
            <header>
              <span>This month</span>
              <b>Rs 12,800</b>
            </header>
            {[
              { title: 'Food', value: 60, color: 'orange', money: '7,680' },
              { title: 'Transport', value: 25, color: 'mango', money: '3,200' },
              { title: 'Other', value: 15, color: 'orchid', money: '1,920' },
            ].map((c) => (
              <div className="landing-spend-row" key={c.title}>
                <span>{c.title}</span>
                <b>Rs {c.money}</b>
                <i style={{ width: `${c.value}%`, background: `var(--${c.color})` }} />
              </div>
            ))}
            <small className="sample-label">Sample spending</small>
          </div>
        </section>
        <section className="landing-close">
          <div className="closing-friends" aria-hidden="true">
            <Avatar seed={63} size={100} happy />
            <Avatar seed={47} size={120} happy />
            <Avatar seed={29} size={100} happy />
          </div>
          <h2>A little lighter.</h2>
          <p>Start on your device. Keep your own backup.</p>
          <Button onClick={start} icon="plus">
            Open Hisaab
          </Button>
        </section>
      </main>
      <footer className="public-footer">
        <Wordmark />
        <span>Your everyday money companion.</span>
        <Link to="/app/settings">Privacy & data</Link>
      </footer>
    </div>
  );
}
