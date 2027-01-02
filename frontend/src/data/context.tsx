import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DeviceStore, download } from './device';
import { sample } from './sample';
import { defaultFeedback, playFeedback } from './feedback';
import { today, personBalance, type Snapshot } from '../domain/model';

const device = new DeviceStore({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
type Context = {
  data: Snapshot;
  demo: boolean;
  recovery: string;
  original: string | null;
  save: (next: Snapshot, message?: string) => void;
  replace: (raw: string, options?: { reason: string; message: string }) => void;
  /** Takes a newer synced copy when this device has no unsynced changes. */
  adopt: (next: Snapshot) => void;
  preserveCloud: (raw: string, reason?: string) => void;
  startDemo: () => void;
  leaveDemo: () => void;
  exportData: () => void;
  notice: string;
  announce: (message: string) => void;
  undo: (() => void) | null;
  external: boolean;
  unlocked: boolean;
  unlock: () => void;
  celebration: { name: string; seed?: number } | null;
};
const FinanceContext = createContext<Context | null>(null);
export function FinanceProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => device.read());
  const [data, setData] = useState(initial.data),
    [demo, setDemo] = useState(false);
  const [recovery, setRecovery] = useState(initial.error),
    [original, setOriginal] = useState(initial.raw);
  const [real, setReal] = useState<Snapshot | null>(null),
    [notice, announce] = useState('');
  const [undoData, setUndoData] = useState<Snapshot | null>(null),
    [external, setExternal] = useState(false);
  const [unlocked, setUnlocked] = useState(!initial.data.pin);
  const [celebration, setCelebration] = useState<Context['celebration']>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => announce(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (e.key === 'hisaab-final.v1') setExternal(true);
    };
    addEventListener('storage', changed);
    return () => removeEventListener('storage', changed);
  }, []);
  useEffect(() => {
    let hiddenAt = 0;
    const changed = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (data.pin && !demo && hiddenAt && Date.now() - hiddenAt > 30000) setUnlocked(false);
    };
    document.addEventListener('visibilitychange', changed);
    return () => document.removeEventListener('visibilitychange', changed);
  }, [data.pin, demo]);
  const save = (next: Snapshot, message = 'Likh diya') => {
    if (external && !demo)
      throw new Error('Doosre tab mein hisaab badal gaya hai. Page dobara kholo, phir save karo.');
    const saved = demo ? next : device.save(next);
    const settled = data.people.find(
      (p) =>
        personBalance(data, p.id) !== 0 &&
        saved.people.some((s) => s.id === p.id) &&
        personBalance(saved, p.id) === 0,
    );
    setCelebration(settled ? { name: settled.name, seed: settled.seed } : null);
    if (message)
      playFeedback(settled ? 'settled' : 'saved', saved.feedback || defaultFeedback, settled?.seed);
    setUndoData(data);
    setData(saved);
    // A quiet save tells its own story on the screen that made it.
    announce(message && settled ? `${settled.name} ka hisaab barabar!` : message);
  };
  const undo = undoData
    ? () => {
        try {
          const saved = demo ? undoData : device.save(undoData);
          setData(saved);
          setUndoData(null);
          setCelebration(null);
          announce('Wapas ho gaya');
        } catch (e) {
          announce(e instanceof Error ? e.message : 'Undo nahi ho saka.');
        }
      }
    : null;
  return (
    <FinanceContext.Provider
      value={{
        data,
        demo,
        recovery,
        original,
        notice,
        announce,
        save,
        undo,
        external,
        unlocked,
        celebration,
        unlock: () => setUnlocked(true),
        replace: (raw, options) => {
          if (demo) throw new Error('Pehle demo band karo, phir backup wapas lao.');
          const next = device.replace(raw, options?.reason || 'Backup wapas lane se pehle');
          setData(next);
          setRecovery('');
          setOriginal(JSON.stringify(next));
          setUndoData(null);
          setUnlocked(!next.pin);
          announce(options?.message || 'Backup wapas aa gaya. Cloud par save karna ruka hua hai.');
        },
        adopt: (next) => {
          if (demo || external)
            throw new Error(
              'Page dobara kholo, phir cloud par save hoga. Phone ka hisaab mehfooz hai.',
            );
          setData(device.save(next));
          setUndoData(null);
        },
        preserveCloud: (raw, reason) =>
          device.preserve(raw, reason || 'Phone wala chunne se pehle ki cloud copy'),
        startDemo: () => {
          if (!demo) setReal(data);
          setData(sample());
          setDemo(true);
          setUndoData(null);
        },
        leaveDemo: () => {
          if (real) setData(real);
          setDemo(false);
          setReal(null);
          setUndoData(null);
        },
        exportData: () => {
          download(`hisaab-${today()}.json`, JSON.stringify(data, null, 2));
          announce('Backup download ho raha hai');
        },
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}
export function useFinance() {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('FinanceProvider is missing');
  return value;
}
