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
import { ReminderSheet } from '../components/Reminders';
import { ScreenHeader } from '../components/ScreenHeader';

export function Recovery() {
  const { recovery, original } = useFinance();
  return (
    <section className="recovery-screen">
      <Icon name="shield" size={44} />
      <h1>Pehle aap ka hisaab mehfooz karein</h1>
      <p>{recovery}</p>
      {original !== null && (
        <Button
          icon="download"
          onClick={() => download(`hisaab-original-${today()}.json`, original)}
        >
          Asli copy download karo
        </Button>
      )}
      <p>Kuch nahi mita. Neeche se sahi backup wapas lao, ya asli copy sambhal kar rakho.</p>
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
            Backup download karo
          </Button>
        )}
        <label className="review-btn secondary file-button">
          <Icon name="swap" size={18} />
          Backup wapas lao
          <input type="file" accept=".json,application/json" onChange={read} />
        </label>
      </div>
      {error && (
        <p className="review-form-error" role="alert">
          {error}
        </p>
      )}
      {pending && counts && (
        <Dialog title="Backup wapas lao" onClose={() => setPending(null)}>
          <div className="record-form">
            <p className="file-name">{pending.name}</p>
            <div className="restore-counts">
              {[
                ['Log', counts.people.length],
                ['Entries', counts.tx.length],
                ['Jebein', counts.accts.length],
                ['Jeb badli', counts.xf.length],
                ['Kharche', counts.sp.length],
              ].map(([label, value]) => (
                <span key={label}>
                  <b>{value}</b>
                  <small>{label}</small>
                </span>
              ))}
            </div>
            <p>
              Phone ka hisaab is backup se badal jayega. Purani copy mehfooz rahegi aur cloud par
              save karna ruk jayega.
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
              Wapas lao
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
    [bell, setBell] = useState(false),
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
      announce('Pehle demo band karo, phir phone ka data mitao.');
      return;
    }
    if (
      prompt(
        'Phone ka hisaab mitane ke liye CLEAR likho. Ek purani copy rahegi. Cloud wala waisa hi rahega.',
      ) !== 'CLEAR'
    )
      return;
    try {
      finance.replace(JSON.stringify({ ...emptySnapshot(), onboarded: true }));
      announce('Phone ka hisaab mit gaya. Purani copy mehfooz hai.');
    } catch (e) {
      announce((e as Error).message);
    }
  };
  return (
    <>
      <ScreenHeader title="Settings" />
      <div className="settings-layout">
        <section className="settings-section">
          <h2>Apni marzi ka</h2>
          <div className="theme-options" aria-label="Rang">
            {(['auto', 'light', 'dark'] as const).map((t) => (
              <button key={t} aria-pressed={data.theme === t} onClick={() => theme(t)}>
                <Icon name={t === 'dark' ? 'moon' : t === 'light' ? 'sun' : 'other'} />
                <span>{t === 'auto' ? 'Phone jaisa' : t === 'dark' ? 'Dark' : 'Roshan'}</span>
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
            <span>Halki vibration</span>
            <small>{data.feedback?.haptics ? 'Chalu' : 'Band'}</small>
          </button>
          <button className="settings-row" onClick={() => setBell(true)}>
            <Icon name="bell" />
            <span>Tareekh par yaad dilao</span>
            <Icon name="chevron" size={17} />
          </button>
          <button className="settings-row" onClick={() => setPin(true)}>
            <Icon name="shield" />
            <span>PIN lock</span>
            <small>{data.pin ? 'Chalu' : 'Band'}</small>
            <Icon name="chevron" size={17} />
          </button>
          <button className="settings-row" onClick={finance.startDemo}>
            <Icon name="people" />
            <span>Demo dekho</span>
            <Icon name="chevron" size={17} />
          </button>
          <Link className="settings-row" to="/">
            <Icon name="home" />
            <span>Hisaab ke baare mein</span>
            <Icon name="chevron" size={17} />
          </Link>
        </section>
        <section className="settings-section">
          <h2>Aap ka data</h2>
          <BackupTools />
          <button
            className="settings-row"
            onClick={() => {
              download(`hisaab-ledger-${today()}.csv`, ledgerCsv(data), 'text/csv;charset=utf-8');
              announce('CSV download ho raha hai');
            }}
          >
            <Icon name="download" />
            <span>CSV download karo</span>
          </button>
          <button className="settings-row" onClick={previous}>
            <Icon name="copy" />
            <span>Purani copies</span>
            <Icon name="chevron" size={17} />
          </button>
          <button className="settings-row danger" onClick={clear}>
            <Icon name="trash" />
            <span>Phone ka hisaab mitao</span>
          </button>
          <p className="review-soft-note">
            Hisaab isi browser mein rehta hai. Browser saaf karne ya phone badalne se pehle backup
            download karo.
          </p>
        </section>
        <CloudPanel />
      </div>
      {bell && <ReminderSheet onClose={() => setBell(false)} />}
      {pin && <Pin setup onClose={() => setPin(false)} />}
      {copies && (
        <Dialog title="Purani copies" onClose={() => setCopies(null)}>
          <div className="record-form">
            {!copies.length && <p>Abhi koi purani copy nahi.</p>}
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
