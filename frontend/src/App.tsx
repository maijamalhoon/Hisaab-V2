import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { design } from './design';
import { useFinance } from './data/context';
import type { Draft } from './domain/records';
import { RecordForm } from './components/RecordForm';
import { Avatar, Dialog, Icon, Wordmark } from './components/ui';
import { Pin } from './components/Pin';
import { People } from './screens/People';
import { PersonPage } from './screens/Person';
import { Accounts } from './screens/Accounts';
import { SpendingPage } from './screens/Spending';
import { Overview } from './screens/Overview';
import { SyncBanner } from './data/SyncProvider';
import { Settings, Recovery } from './screens/Settings';
import { Landing } from './screens/Landing';
import { AuthPage } from './screens/Auth';

const destinations = [
  ['/app', 'Overview', 'home'],
  ['/app/people', 'People', 'people'],
  ['/app/accounts', 'Accounts', 'wallet'],
  ['/app/spending', 'Spending', 'chart'],
];
export function App() {
  const finance = useFinance(),
    location = useLocation(),
    main = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null),
    [add, setAdd] = useState(false),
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
    document.title = inApp ? 'Hisaab · Your money' : 'Hisaab';
  }, [location.pathname]);
  const open = (d: Draft) => {
    setAdd(false);
    setDraft(d);
  };
  const nav = (mobile = false) => (
    <nav className={mobile ? 'review-bottom-nav' : ''} aria-label="Main navigation">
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
                Skip to content
              </a>
              <header className="review-sidebar">
                <Wordmark />
                {nav()}
                <div className="review-side-bottom">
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
                aria-label="Your money"
              >
                {finance.demo && (
                  <div className="demo-strip">
                    <span>
                      <Icon name="people" size={16} />
                      Demo · in memory only
                    </span>
                    <button onClick={finance.leaveDemo}>Leave demo</button>
                  </div>
                )}
                {!finance.demo && <SyncBanner />}
                {finance.external && !finance.demo && (
                  <p role="alert" className="review-state-banner">
                    Another tab changed your records. Export any draft details, then reload before
                    saving.<button onClick={() => locationReload()}>Reload</button>
                  </p>
                )}
                {finance.recovery && !finance.demo ? (
                  <Recovery />
                ) : (
                  <div className="page-scene" key={location.pathname}>
                    <Routes>
                      <Route path="/app" element={<Overview />} />
                      <Route path="/app/people" element={<People open={open} />} />
                      <Route path="/app/people/:id" element={<PersonPage open={open} />} />
                      <Route path="/app/accounts" element={<Accounts open={open} />} />
                      <Route path="/app/accounts/:id" element={<Accounts open={open} />} />
                      <Route path="/app/spending" element={<SpendingPage open={open} />} />
                      <Route path="/app/settings" element={<Settings />} />
                      <Route path="*" element={<Overview />} />
                    </Routes>
                  </div>
                )}
              </main>
              {!finance.recovery && (
                <>
                  {nav(true)}
                  <button
                    className="review-add ts-button"
                    onClick={() => setAdd(true)}
                    aria-expanded={add}
                    aria-label="Add a record"
                  >
                    <Icon name="plus" size={24} />
                  </button>
                  <button className="desktop-add review-btn" onClick={() => setAdd(true)}>
                    <Icon name="plus" size={18} />
                    Add
                  </button>
                </>
              )}
            </>
          ) : (
            <Routes>
              <Route path="/auth/:mode" element={<AuthPage />} />
              <Route path="*" element={<Landing />} />
            </Routes>
          )}
          {add && (
            <Dialog title="Add" onClose={() => setAdd(false)}>
              <div className="review-add-choices">
                {[
                  ['entry', 'Lent or borrowed', 'people'],
                  ['spending', 'Spending', 'chart'],
                  ['transfer', 'Move money', 'swap'],
                  ['account', 'Account', 'wallet'],
                ].map(([type, label, icon]) => (
                  <button
                    key={type}
                    className="review-add-choice"
                    onClick={() => open({ type: type as Draft['type'] })}
                  >
                    <span className="review-icon-tile">
                      <Icon name={icon} />
                    </span>
                    <b>{label}</b>
                    <Icon name="chevron" size={17} />
                  </button>
                ))}
              </div>
            </Dialog>
          )}
          {draft && (
            <RecordForm
              key={`${draft.type}-${draft.id || 'new'}`}
              initial={draft}
              onClose={() => setDraft(null)}
            />
          )}
        </>
      )}
      {finance.notice && (
        <div
          className={`review-toast app-toast ${finance.celebration ? 'settlement-toast' : ''}`}
          role="status"
        >
          <span>
            {finance.celebration ? (
              <span className="settlement-avatar">
                <Avatar seed={finance.celebration.seed} size={58} happy />
                <i />
                <i />
                <i />
              </span>
            ) : (
              <Icon name="check" size={16} />
            )}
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
