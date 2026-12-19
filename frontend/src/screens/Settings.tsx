import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { DeviceStore, download } from '../data/device';
import { CloudPanel } from '../data/SyncProvider';
import { decode, emptySnapshot, today } from '../domain/model';
import { ledgerCsv } from '../data/csv';
import { Button, Dialog, Icon } from '../components/ui';
import { Pin } from '../components/Pin';
import { SoundToggle } from '../components/Character';
import { defaultFeedback, playFeedback } from '../data/feedback';
import { InstallButton } from '../components/Pwa';
import { ScreenHeader } from '../components/ScreenHeader';

export function Recovery() {
  const { recovery, original } = useFinance();
  return (
    <section className="recovery-screen">
      <Icon name="shield" size={44} />
      <h1>Let’s keep your copy safe</h1>
      <p>{recovery}</p>
      {original !== null && (
        <Button
          icon="download"
          onClick={() => download(`hisaab-original-${today()}.json`, original)}
        >
          Export original
        </Button>
      )}
      <p>
        Nothing has been replaced. Restore a valid backup below or keep the original for recovery.
      </p>
      <BackupTools recovery />
    </section>
  );
}
function BackupTools({ recovery = false }: { recovery?: boolean }) {
  const finance = useFinance(),
    [pending, setPending] = useState<{ raw: string; name: string } | null>(null),
    [error, setError] = useState('');
  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      decode(raw);
      setPending({ raw, name: file.name });
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const counts = pending ? decode(pending.raw) : null;
  return (
    <>
      <div className="backup-actions">
        {!recovery && (
          <Button tone="secondary" icon="download" onClick={finance.exportData}>
            Export backup
          </Button>
        )}
        <label className="review-btn secondary file-button">
          <Icon name="swap" size={18} />
          Restore backup
          <input type="file" accept=".json,application/json" onChange={read} />
        </label>
      </div>
      {error && (
        <p className="review-form-error" role="alert">
          {error}
        </p>
      )}
      {pending && counts && (
        <Dialog title="Restore backup" onClose={() => setPending(null)}>
          <div className="record-form">
            <p className="file-name">{pending.name}</p>
            <div className="restore-counts">
              {[
                ['People', counts.people.length],
                ['Entries', counts.tx.length],
                ['Accounts', counts.accts.length],
                ['Transfers', counts.xf.length],
                ['Spending', counts.sp.length],
              ].map(([label, value]) => (
                <span key={label}>
                  <b>{value}</b>
                  <small>{label}</small>
                </span>
              ))}
            </div>
            <p>
              This replaces your device copy. Your previous copy will be preserved and cloud sync
              paused.
            </p>
            {error && (
              <p className="review-form-error" role="alert">
                {error}
              </p>
            )}
            <Button
              onClick={() => {
                try {
                  finance.replace(pending.raw);
                  setPending(null);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Restore
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Settings() {
  const finance = useFinance(),
    { data, save, announce } = finance;
  const [pin, setPin] = useState(false),
    [copies, setCopies] = useState<ReturnType<DeviceStore['copies']> | null>(null);
  const theme = (value: 'auto' | 'light' | 'dark') => {
    try {
      save({ ...data, theme: value }, '');
    } catch (e) {
      announce((e as Error).message);
    }
  };
  const previous = () => {
    try {
      setCopies(new DeviceStore(localStorage).copies());
    } catch (e) {
      announce((e as Error).message);
    }
  };
  const clear = () => {
    if (finance.demo) {
      announce('Leave the demo before clearing device records.');
      return;
    }
    if (
      prompt(
        'Type CLEAR to clear this device. A previous copy will be kept. Cloud data stays unchanged.',
      ) !== 'CLEAR'
    )
      return;
    try {
      finance.replace(JSON.stringify({ ...emptySnapshot(), onboarded: true }));
      announce('Device cleared. Previous copy kept.');
    } catch (e) {
      announce((e as Error).message);
    }
  };
  return (
    <>
      <ScreenHeader title="Settings" />
      <div className="settings-layout">
        <section className="settings-section">
          <h2>Make it yours</h2>
          <div className="theme-options" aria-label="Appearance">
            {(['auto', 'light', 'dark'] as const).map((t) => (
              <button key={t} aria-pressed={data.theme === t} onClick={() => theme(t)}>
                <Icon name={t === 'dark' ? 'moon' : t === 'light' ? 'sun' : 'other'} />
                <span>{t === 'auto' ? 'System' : t === 'dark' ? 'Dark' : 'Light'}</span>
              </button>
            ))}
          </div>
          <InstallButton />
          <SoundToggle />
          <button
            className="settings-row"
            aria-pressed={!!data.feedback?.haptics}
            onClick={() => {
              const feedback = {
                ...(data.feedback || defaultFeedback),
                haptics: !data.feedback?.haptics,
              };
              try {
                save({ ...data, feedback }, '');
                playFeedback('hello', feedback);
              } catch (e) {
                announce((e as Error).message);
              }
            }}
          >
            <Icon name="vibrate" />
            <span>Haptics</span>
            <small>{data.feedback?.haptics ? 'On' : 'Off'}</small>
          </button>
          <button className="settings-row" onClick={() => setPin(true)}>
            <Icon name="shield" />
            <span>PIN lock</span>
            <small>{data.pin ? 'On' : 'Off'}</small>
            <Icon name="chevron" size={17} />
          </button>
          <button className="settings-row" onClick={finance.startDemo}>
            <Icon name="people" />
            <span>Explore demo</span>
            <Icon name="chevron" size={17} />
          </button>
          <Link className="settings-row" to="/">
            <Icon name="home" />
            <span>About Hisaab</span>
            <Icon name="chevron" size={17} />
          </Link>
        </section>
        <section className="settings-section">
          <h2>Your data</h2>
          <BackupTools />
          <button
            className="settings-row"
            onClick={() => {
              download(`hisaab-ledger-${today()}.csv`, ledgerCsv(data), 'text/csv;charset=utf-8');
              announce('CSV download requested');
            }}
          >
            <Icon name="download" />
            <span>Export CSV</span>
          </button>
          <button className="settings-row" onClick={previous}>
            <Icon name="copy" />
            <span>Previous copies</span>
            <Icon name="chevron" size={17} />
          </button>
          <button className="settings-row danger" onClick={clear}>
            <Icon name="trash" />
            <span>Clear device</span>
          </button>
          <p className="review-soft-note">
            Records stay in this browser. Export a backup before clearing browser storage or
            changing devices.
          </p>
        </section>
        <CloudPanel />
      </div>
      {pin && <Pin setup onClose={() => setPin(false)} />}
      {copies && (
        <Dialog title="Previous copies" onClose={() => setCopies(null)}>
          <div className="record-form">
            {!copies.length && <p>No previous copies yet.</p>}
            {copies.map((copy) => (
              <button
                key={copy.id}
                className="settings-row"
                onClick={() => download(`hisaab-recovery-${copy.date.slice(0, 10)}.json`, copy.raw)}
              >
                <Icon name="download" />
                <span>
                  {copy.reason}
                  <small>{new Date(copy.date).toLocaleString()}</small>
                </span>
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
