import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { design } from './design';
import { useFinance } from './data/context';
import type { Draft } from './domain/records';
import { toss, tossLine, type Toss } from './domain/toss';
import { RecordForm } from './components/RecordForm';
import { WriteSheet } from './components/WriteSheet';
import type { Catcher } from './components/Toss';
import { SplitSheet, type SplitStart } from './components/SplitSheet';
import { keepReminders, takeShared } from './data/remind';
import { Icon, Wordmark } from './components/ui';
import { Pin } from './components/Pin';
import { Celebration } from './components/Party';
import { People } from './screens/People';
import { PersonPage } from './screens/Person';
import { Accounts } from './screens/Accounts';
import { SpendingPage } from './screens/Spending';
import { Overview } from './screens/Overview';
import { When } from './screens/When';
import { SyncBanner } from './data/SyncProvider';
import { Settings, Recovery } from './screens/Settings';
import { Landing } from './screens/Landing';
import { AuthPage } from './screens/Auth';
import { FriendPage, YesPage } from './screens/Friend';
import { MonthlyPage } from './screens/Monthly';

const destinations = [
  ['/app', 'Home', 'home'],
  ['/app/people', 'Log', 'people'],
  ['/app/accounts', 'Paisa', 'wallet'],
  ['/app/spending', 'Kharcha', 'chart'],
];
export function App() {
  const finance = useFinance(),
    location = useLocation(),
    navigate = useNavigate(),
    main = useRef<HTMLElement>(null),
    catcher: Catcher = useRef(null);
  const [draft, setDraft] = useState<Draft | null>(null),
    [add, setAdd] = useState<{ text: string } | null>(null),
    [split, setSplit] = useState<SplitStart | null>(null),
    [dark, setDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches);
  const inApp = location.pathname.startsWith('/app');
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const changed = () => setDark(m.matches);
    m.addEventListener('change', changed);
    return () => m.removeEventListener('change', changed);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme =
      finance.data.theme === 'auto' ? (dark ? 'dark' : 'light') : finance.data.theme;
  }, [finance.data.theme, dark]);
  useEffect(() => {
    main.current?.focus();
    scrollTo({ top: 0, behavior: 'instant' });
    document.title = inApp ? 'Hisaab · Aap ka paisa' : 'Hisaab';
  }, [location.pathname]);
  useEffect(() => {
    // The app’s icon, and a message shared to it, can open straight into writing.
    const ask = inApp ? location.search.slice(1) : '';
    if (!['likho', 'baanto', 'bank'].includes(ask)) return;
    navigate(location.pathname, { replace: true });
    if (ask === 'baanto') setSplit({});
    else if (ask === 'likho') setAdd({ text: '' });
    else void takeShared().then((text) => setAdd({ text }));
  }, [location.search]);
  useEffect(() => {
    if (!finance.demo) keepReminders(finance.data);
  }, [finance.data, finance.demo]);
  const atHome = location.pathname === '/app';
  useEffect(() => {
    // On the home screen the scene reaches the top of the phone, so the phone’s own bar takes its colour.
    const night = document.documentElement.dataset.theme === 'dark';
    document.documentElement.toggleAttribute('data-home', atHome);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        design.TOK.color[night ? 'dark' : 'light'][atHome ? 'skyDay' : 'bg'],
      );
  }, [atHome, dark, finance.data.theme]);
  const open = (d: Draft) => {
    setAdd(null);
    setDraft(d);
  };
  // On the home screen the note flies to where it belongs. Elsewhere it is saved with a short word and Undo.
  const write = (t: Toss) => {
    setAdd(null);
    if (catcher.current) return catcher.current(t);
    try {
      const landed = toss(finance.data, t),
        name = landed.next.people.find((p) => p.id === landed.to)?.name.split(' ')[0];
      finance.save(landed.next, tossLine(landed, name));
    } catch (e) {
      finance.announce(e instanceof Error ? e.message : 'Save nahi hua. Dobara koshish karein.');
    }
  };
  const home = <Overview open={open} catcher={catcher} />;
  const nav = (mobile = false) => (
    <nav className={mobile ? 'review-bottom-nav' : ''} aria-label="Menu">
      {destinations.map(([url, label, icon]) => (
        <NavLink
          key={url}
          className={mobile ? undefined : 'review-nav-link'}
          to={url}
          end={url === '/app'}
        >
          {<Icon name={icon} />}
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
  return (
    <>
      <style>{`:root{${design.cssVariables('light')}}:root[data-theme="dark"]{${design.cssVariables('dark')};color-scheme:dark}`}</style>
      {finance.data.pin && !finance.unlocked && !finance.demo ? (
        <Pin />
      ) : (
        <>
          {inApp ? (
            <>
              <a
                href="#main"
                className="review-skip"
                onClick={(e) => {
                  e.preventDefault();
                  main.current?.focus();
                }}
              >
                Seedha andar jao
              </a>
              {finance.demo && (
                <div className="demo-strip">
                  <span>Demo · kuch save nahi hota</span>
                  <button onClick={finance.leaveDemo}>Demo band karo</button>
                </div>
              )}
              <header className="review-sidebar">
                <Wordmark />
                {nav()}
                <div className="review-side-bottom">
                  {!finance.recovery && (
                    <button className="desktop-add review-btn" onClick={() => setAdd({ text: '' })}>
                      <Icon name="plus" size={18} />
                      Likho
                    </button>
                  )}
                  <Link className="review-icon-button" to="/app/settings" aria-label="Settings">
                    <Icon name="gear" />
                  </Link>
                </div>
              </header>
              <main
                className="review-main"
                id="main"
                ref={main}
                tabIndex={-1}
                aria-label="Aap ka paisa"
              >
                {!finance.demo && <SyncBanner />}
                {finance.external && !finance.demo && (
                  <p role="alert" className="review-state-banner">
                    Doosre tab mein hisaab badal gaya hai. Jo likh rahe the woh note kar lo, phir
                    page dobara kholo.<button onClick={() => locationReload()}>Dobara kholo</button>
                  </p>
                )}
                {finance.recovery && !finance.demo ? (
                  <Recovery />
                ) : (
                  <div className="page-scene" key={location.pathname}>
                    <Routes>
                      <Route path="/app" element={home} />
                      <Route path="/app/people" element={<People open={open} />} />
                      <Route path="/app/people/:id" element={<PersonPage open={open} />} />
                      <Route path="/app/accounts" element={<Accounts open={open} />} />
                      <Route path="/app/accounts/:id" element={<Accounts open={open} />} />
                      <Route path="/app/spending" element={<SpendingPage open={open} />} />
                      <Route path="/app/kab" element={<When open={open} />} />
                      <Route path="/app/mahina" element={<MonthlyPage />} />
                      <Route path="/app/settings" element={<Settings />} />
                      <Route path="*" element={home} />
                    </Routes>
                  </div>
                )}
              </main>
              {!finance.recovery && (
                <>
                  {nav(true)}
                  <button
                    className="review-add ts-button"
                    onClick={() => setAdd({ text: '' })}
                    aria-expanded={!!add}
                    aria-label="Naya likho"
                  >
                    <Icon name="plus" size={24} />
                  </button>
                </>
              )}
            </>
          ) : (
            <Routes>
              <Route path="/auth/:mode" element={<AuthPage />} />
              <Route path="/dost/:code" element={<FriendPage />} />
              <Route path="/haan/:code" element={<YesPage />} />
              <Route path="*" element={<Landing />} />
            </Routes>
          )}
          {add && (
            <WriteSheet
              initial={add.text}
              onSplit={(start) => {
                setAdd(null);
                setSplit(start);
              }}
              open={open}
              onToss={write}
              onHold={
                catcher.current
                  ? (hold) => {
                      setAdd(null);
                      catcher.current?.({ hold });
                    }
                  : undefined
              }
              onClose={() => setAdd(null)}
            />
          )}
          {split && <SplitSheet start={split} onClose={() => setSplit(null)} />}
          {draft && (
            <RecordForm
              key={`${draft.type}-${draft.id || 'new'}`}
              initial={draft}
              onClose={() => setDraft(null)}
            />
          )}
        </>
      )}
      <Celebration />
      {finance.notice && (
        <div className="review-toast app-toast" role="status">
          <span>
            <Icon name="check" size={16} />
            {finance.notice}
          </span>
          {finance.undo && <button onClick={finance.undo}>Undo</button>}
        </div>
      )}
    </>
  );
}
function locationReload() {
  window.location.reload();
}
