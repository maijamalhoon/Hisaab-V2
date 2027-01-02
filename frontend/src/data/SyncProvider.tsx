import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { AUTH_KEY, authRequest, readSession, type Session } from './auth';
import { useFinance } from './context';
import {
  SYNC_KEY,
  SyncClient,
  accessToken,
  fingerprint,
  recordsRequest,
  type CloudCopy,
} from './sync';
import { Button, Dialog, Icon } from '../components/ui';
import { download } from './device';
import { hasRecords, money, today, totals, type Snapshot } from '../domain/model';

type Status = 'paused' | 'syncing' | 'synced' | 'review' | 'error';
type Context = {
  session: Session | null;
  status: Status;
  error: string;
  linked: boolean;
  busy: boolean;
  pending: boolean;
  online: boolean;
  sync: () => void;
  pause: () => void;
  review: () => void;
  signout: () => void;
};
const CloudContext = createContext<Context | null>(null);
function readAuth() {
  try {
    return { session: readSession(), error: '' };
  } catch (e) {
    return { session: null, error: (e as Error).message };
  }
}

const isBlank = (data: Snapshot) => !hasRecords(data) && !data.pin;

export function SyncProvider({ children }: { children: ReactNode }) {
  const finance = useFinance(),
    latest = useRef(finance);
  latest.current = finance;
  const [auth, setAuth] = useState(readAuth),
    [status, setStatus] = useState<Status>('paused'),
    [error, setError] = useState('');
  const [linked, setLinked] = useState(false),
    [busy, setBusy] = useState(false),
    active = useRef(false),
    started = useRef('');
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState<CloudCopy | null>(null),
    [open, setOpen] = useState(false),
    [version, setVersion] = useState(0);
  const userId = auth.session?.user.id || '';
  const client = useMemo(
    () => (userId ? new SyncClient(localStorage, recordsRequest(userId)) : null),
    [userId],
  );
  useEffect(() => {
    const changed = () => setAuth(readAuth());
    const storage = (e: StorageEvent) => {
      if (e.key === AUTH_KEY) changed();
      if (e.key === SYNC_KEY) setVersion((v) => v + 1);
    };
    addEventListener('hisaab-auth-changed', changed);
    addEventListener('storage', storage);
    return () => {
      removeEventListener('hisaab-auth-changed', changed);
      removeEventListener('storage', storage);
    };
  }, []);
  useEffect(() => {
    setPending(null);
    setOpen(false);
    setStatus('paused');
  }, [userId]);
  useEffect(() => {
    try {
      setLinked(!!client?.link(userId)?.linked);
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  }, [client, userId, finance.data, version]);

  const run = useCallback(
    async (manual: boolean) => {
      if (!client || active.current) return;
      const f = latest.current;
      if (f.demo || f.recovery || f.external) {
        if (manual)
          setError(
            f.demo
              ? 'Pehle demo band karo, phir apna asli hisaab jorho.'
              : 'Cloud se milane se pehle is phone ka hisaab dekh lo.',
          );
        return;
      }
      if (!navigator.onLine) {
        if (manual) setError('Internet nahi hai. Aap ka hisaab is phone mein save hai.');
        return;
      }
      active.current = true;
      started.current = userId;
      setBusy(true);
      setError('');
      setStatus('syncing');
      try {
        const first = client.untouched();
        let result = await client.connect(userId, f.data);
        if (readSession()?.user.id !== userId)
          throw new Error('Account badal gaya, is liye cloud par save karna ruk gaya.');
        const unchanged = latest.current.data === f.data;
        if (result.kind === 'newer') {
          // An edit made during the request starts another run, which then asks for a choice.
          if (unchanged) await client.adopt(userId, result.cloud, latest.current.adopt);
          result = { kind: 'synced', revision: result.cloud.revision };
        } else if (result.kind === 'review' && result.cloud.payload && unchanged) {
          // With records on one side only there is nothing to choose between.
          const { cloud } = result;
          if (isBlank(f.data)) {
            await client.useCloud(userId, cloud, (raw) =>
              latest.current.replace(raw, {
                reason: 'Cloud wala hisaab kholne se pehle',
                message: 'Aap ka hisaab aa gaya',
              }),
            );
            result = { kind: 'synced', revision: cloud.revision };
          } else if (isBlank(result.cloud.payload)) {
            await client.useDevice(userId, cloud, f.data, latest.current.preserveCloud);
            result = { kind: 'synced', revision: cloud.revision + 1 };
          }
        }
        if (result.kind === 'review') {
          client.pause(userId);
          setLinked(false);
          setPending(result.cloud);
          setStatus('review');
          if (manual) setOpen(true);
        } else {
          setLinked(true);
          setPending(null);
          setStatus('synced');
          if (manual) latest.current.announce('Cloud par save hai');
          else if (first && hasRecords(latest.current.data))
            latest.current.announce('Ab aap ka hisaab account mein save hota rahega');
        }
      } catch (e) {
        setError((e as Error).message);
        setStatus('error');
      } finally {
        active.current = false;
        setBusy(false);
        setVersion((v) => v + 1);
      }
    },
    [client, userId],
  );
  useEffect(() => {
    if (
      !client ||
      !linked ||
      busy ||
      status === 'error' ||
      status === 'review' ||
      finance.demo ||
      finance.recovery ||
      finance.external
    )
      return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const pref = client.link(userId);
        if (
          !cancelled &&
          pref?.linked &&
          pref.fingerprint !== (await fingerprint(latest.current.data))
        )
          await run(false);
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message);
          setStatus('error');
        }
      }
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    client,
    userId,
    linked,
    busy,
    status,
    finance.data,
    finance.demo,
    finance.recovery,
    finance.external,
    run,
  ]);
  useEffect(() => {
    // Signing in on a device that was never connected turns saving on. A device that belonged to
    // another account, was paused, or restored a copy waits for Connect. A connected one catches up.
    if (
      !client ||
      busy ||
      !online ||
      started.current === userId ||
      finance.demo ||
      finance.recovery ||
      finance.external ||
      !(linked || client.untouched())
    )
      return;
    void run(false);
  }, [client, userId, linked, busy, online, finance.demo, finance.recovery, finance.external, run]);
  useEffect(() => {
    const reconnected = () => {
      setOnline(true);
      if (linked) void run(false);
    };
    const disconnected = () => setOnline(false);
    const visible = () => {
      if (!document.hidden && linked) void run(false);
    };
    addEventListener('online', reconnected);
    addEventListener('offline', disconnected);
    document.addEventListener('visibilitychange', visible);
    return () => {
      removeEventListener('online', reconnected);
      removeEventListener('offline', disconnected);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [linked, run]);

  const pause = () => {
    try {
      client?.pause(userId);
      setLinked(false);
      setStatus('paused');
      setError('');
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  };
  const choose = async (choice: 'device' | 'cloud') => {
    if (!client || !pending || active.current) return;
    if (latest.current.demo || latest.current.recovery || latest.current.external) {
      setError('Pehle demo band karo ya is phone ka hisaab dekh lo.');
      return;
    }
    active.current = true;
    setBusy(true);
    setError('');
    try {
      if (choice === 'device') {
        await client.useDevice(userId, pending, latest.current.data, latest.current.preserveCloud);
      } else
        await client.useCloud(userId, pending, (raw) =>
          latest.current.replace(raw, {
            reason: 'Cloud wala hisaab chunne se pehle',
            message: 'Cloud wala hisaab is phone mein aa gaya',
          }),
        );
      setPending(null);
      setOpen(false);
      setLinked(true);
      setStatus('synced');
      latest.current.announce('Cloud par save hai');
    } catch (e) {
      setError((e as Error).message);
      setStatus('review');
    } finally {
      active.current = false;
      setBusy(false);
      setVersion((v) => v + 1);
    }
  };
  const signout = async () => {
    if (!auth.session || busy) return;
    try {
      client?.pause(userId);
      setLinked(false);
      let revoked = true;
      try {
        await authRequest('signout', { accessToken: auth.session.access_token });
      } catch {
        revoked = false;
      }
      localStorage.removeItem(AUTH_KEY);
      dispatchEvent(new Event('hisaab-auth-changed'));
      latest.current.announce(
        revoked
          ? 'Sign out ho gaya. Phone ka hisaab yahin hai.'
          : 'Is phone se sign out ho gaya. Cloud se pakka hona baqi hai.',
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <CloudContext.Provider
      value={{
        session: auth.session,
        status,
        error: error || auth.error,
        linked,
        busy,
        pending: !!pending,
        online,
        sync: () => {
          void run(true);
        },
        pause,
        review: () => setOpen(true),
        signout,
      }}
    >
      {children}
      {open && pending && (
        <Dialog
          title="Kaunsa hisaab rakhna hai?"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <div className="record-form">
            <div className="sync-copies">
              <CopySummary title="Yeh phone" data={finance.data} />
              <CopySummary title="Cloud" data={pending.payload} />
            </div>
            <p>
              Doosra hisaab mitne se pehle alag mehfooz ho jayega. Dono aapas mein milaye nahi jate.
            </p>
            <div className="sync-export-actions">
              <button onClick={finance.exportData}>Phone wala download karo</button>
              {pending.payload && (
                <button
                  onClick={() =>
                    download(
                      `hisaab-cloud-${today()}.json`,
                      JSON.stringify(pending.payload, null, 2),
                    )
                  }
                >
                  Cloud wala download karo
                </button>
              )}
            </div>
            {error && (
              <p role="alert" className="review-form-error">
                {error}
              </p>
            )}
            <Button
              disabled={busy}
              onClick={() => {
                void choose('cloud');
              }}
            >
              Cloud wala rakho
            </Button>
            <Button
              tone="secondary"
              disabled={busy}
              onClick={() => {
                void choose('device');
              }}
            >
              Phone wala rakho
            </Button>
            {busy && <p role="status">Aap ki pasand save ho rahi hai…</p>}
          </div>
        </Dialog>
      )}
    </CloudContext.Provider>
  );
}
function CopySummary({ title, data }: { title: string; data: Snapshot | null }) {
  const total = data ? totals(data) : { get: 0, owe: 0 };
  return (
    <section>
      <h3>{title}</h3>
      <strong>{money(total.get - total.owe)}</strong>
      <small>Logon ka hisaab</small>
      <p>
        {data?.people.length || 0} log · {data?.tx.length || 0} entries
        <br />
        {data?.accts.length || 0} jebein · {data?.sp.length || 0} kharche
      </p>
    </section>
  );
}
function useCloud() {
  const value = useContext(CloudContext);
  if (!value) throw new Error('SyncProvider is missing');
  return value;
}
export function CloudPanel() {
  const cloud = useCloud();
  return (
    <section className="settings-section">
      <h2>Cloud par copy</h2>
      {cloud.session ? (
        <>
          <p>{cloud.session.user.email}</p>
          <div className="cloud-status">
            <Icon name="cloud" />
            <b>
              {cloud.busy
                ? 'Cloud par save ho raha hai…'
                : cloud.pending
                  ? 'Dono hisaab dekho'
                  : !cloud.online && cloud.linked
                    ? 'Internet nahi'
                    : cloud.linked
                      ? 'Cloud se jura hai'
                      : 'Ruka hua hai'}
            </b>
          </div>
          <div className="cloud-actions">
            <Button disabled={cloud.busy} onClick={cloud.pending ? cloud.review : cloud.sync}>
              {cloud.pending
                ? 'Dono hisaab dekho'
                : cloud.linked
                  ? 'Abhi save karo'
                  : 'Cloud se jorho'}
            </Button>
            {cloud.linked && (
              <Button tone="quiet" disabled={cloud.busy} onClick={cloud.pause}>
                Roko
              </Button>
            )}
            <Button tone="quiet" disabled={cloud.busy} onClick={cloud.signout}>
              Sign out
            </Button>
          </div>
          <p className="review-soft-note">
            {cloud.linked
              ? 'Khud save hota hai. Hisaab is phone mein bhi rehta hai, internet ke baghair bhi.'
              : 'Aap ka hisaab sirf is phone mein hai. Account mein save karne ke liye cloud se jorho.'}
          </p>
          <DeleteCloudAccount />
        </>
      ) : (
        <>
          <p className="review-soft-note">
            Sign in karo to copy mehfooz rahegi aur doosre phone par bhi khulegi. Account ke baghair
            hisaab sirf isi phone mein rehta hai.
          </p>
          <Link className="review-btn secondary" to="/auth/signin">
            Sign in
          </Link>
        </>
      )}
      {cloud.error && (
        <p role="alert" className="review-form-error">
          {cloud.error}
        </p>
      )}
    </section>
  );
}

function DeleteCloudAccount() {
  const cloud = useCloud(),
    finance = useFinance();
  const [open, setOpen] = useState(false),
    [copy, setCopy] = useState<CloudCopy | null>(null);
  const [password, setPassword] = useState(''),
    [confirmation, setConfirmation] = useState('');
  const [backedUp, setBackedUp] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((r) => r.json())
      .then((config) => {
        if (active) setAvailable(config.accountDeletion === true);
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const prepare = async () => {
    if (!cloud.session || finance.demo) {
      finance.announce('Pehle demo band karo, phir asli account badlo.');
      return;
    }
    setOpen(true);
    setBusy(true);
    setError('');
    setCopy(null);
    setPassword('');
    setConfirmation('');
    setBackedUp(false);
    try {
      setCopy((await recordsRequest(cloud.session.user.id)('GET')) as CloudCopy);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!cloud.session || !copy || busy || finance.demo || !backedUp || confirmation !== 'DELETE')
      return;
    setBusy(true);
    setError('');
    try {
      if (copy.payload)
        finance.preserveCloud(
          JSON.stringify(copy.payload),
          'Cloud account mitane se pehle ki copy',
        );
      cloud.pause();
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await accessToken(cloud.session.user.id)}`,
        },
        body: JSON.stringify({ password, confirmation }),
      });
      const result = await response.json();
      if (!response.ok || result.deleted !== true)
        throw new Error(result.error || 'Mitna pakka nahi ho saka. Phone ka hisaab mehfooz hai.');
      localStorage.removeItem(AUTH_KEY);
      dispatchEvent(new Event('hisaab-auth-changed'));
      setOpen(false);
      finance.announce('Cloud account mit gaya. Phone ka hisaab yahin hai.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!available) return null;
  return (
    <>
      <button
        className="settings-row danger"
        disabled={cloud.busy}
        onClick={() => {
          void prepare();
        }}
      >
        <Icon name="trash" />
        <span>Cloud account mitao</span>
      </button>
      {open && (
        <Dialog
          title="Cloud account mitao"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <form
            className="record-form"
            onSubmit={(e) => {
              e.preventDefault();
              void remove();
            }}
          >
            <p>
              Cloud ka hisaab aur sign in hamesha ke liye mit jayega. Phone ka hisaab yahin rahega.
            </p>
            <div className="sync-export-actions">
              <button type="button" onClick={finance.exportData}>
                Phone wala download karo
              </button>
              {copy?.payload && (
                <button
                  type="button"
                  onClick={() =>
                    download(`hisaab-cloud-${today()}.json`, JSON.stringify(copy.payload, null, 2))
                  }
                >
                  Cloud wala download karo
                </button>
              )}
            </div>
            <label className="backup-confirm">
              <input
                type="checkbox"
                checked={backedUp}
                onChange={(e) => setBackedUp(e.target.checked)}
                required
              />
              Maine zaroori backup rakh liye hain
            </label>
            <label className="review-field">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="review-field">
              DELETE likho
              <input
                autoComplete="off"
                required
                pattern="DELETE"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </label>
            {error && (
              <p className="review-form-error" role="alert">
                {error}
              </p>
            )}
            <Button
              disabled={busy || !copy || !backedUp || confirmation !== 'DELETE'}
              tone="danger"
              type="submit"
            >
              {busy ? 'Zara ruko…' : 'Cloud account mitao'}
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
export function SyncBanner() {
  const cloud = useCloud();
  if (cloud.session && cloud.linked && !cloud.online)
    return (
      <div className="sync-banner" role="status">
        <Icon name="cloud" size={18} />
        <span>Internet nahi · phone mein save hai</span>
      </div>
    );
  return cloud.session && (cloud.pending || cloud.status === 'error') ? (
    <div className="sync-banner" role="status">
      <Icon name="cloud" size={18} />
      <span>Phone mein save hai · cloud ruka hua hai</span>
      <Link to="/app/settings">{cloud.pending ? 'Dekho' : 'Tafseel'}</Link>
    </div>
  ) : null;
}
