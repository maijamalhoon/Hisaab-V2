import { decode, emptySnapshot, type Snapshot } from '../domain/model';
import { SYNC_KEY } from './sync';

export const DATA_KEY = 'hisaab-final.v1';
export const RECOVERY_KEY = 'hisaab-recovery.v1';
const CLOUD_KEY = 'hisaab-cloud.v1';
export interface RecoveryCopy {
  id: string;
  date: string;
  reason: string;
  raw: string;
}
export interface DeviceState {
  data: Snapshot;
  raw: string | null;
  error: string;
}
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export class DeviceStore {
  private expected: string | null = null;
  private blocked = false;
  constructor(private storage: Store) {}
  read(): DeviceState {
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(DATA_KEY);
      this.expected = raw;
      const data = raw === null ? emptySnapshot() : decode(raw);
      this.blocked = false;
      return { data, raw, error: '' };
    } catch (error) {
      this.blocked = true;
      return {
        data: emptySnapshot(),
        raw,
        error: error instanceof Error ? error.message : 'Is phone ka data nahi khul saka.',
      };
    }
  }
  private checkCurrent() {
    if (this.storage.getItem(DATA_KEY) !== this.expected)
      throw new Error(
        'Doosre tab mein hisaab badal gaya hai. Page dobara kholo, phir save karo. Jo likha hai woh abhi yahin hai.',
      );
  }
  save(data: Snapshot): Snapshot {
    if (this.blocked)
      throw new Error('Pehle save wali copy download karo ya backup wapas lao, phir badlo.');
    const raw = JSON.stringify(data),
      validated = decode(raw);
    this.checkCurrent();
    try {
      this.storage.setItem(DATA_KEY, raw);
    } catch {
      throw new Error(
        'Phone mein jagah kam hai, save nahi hua. Jagah bana kar dobara koshish karo. Jo likha hai woh abhi yahin hai.',
      );
    }
    this.expected = raw;
    return validated;
  }
  copies(): RecoveryCopy[] {
    const parsed: unknown = JSON.parse(this.storage.getItem(RECOVERY_KEY) || '[]');
    if (
      !Array.isArray(parsed) ||
      parsed.some(
        (c) =>
          !c ||
          typeof c.raw !== 'string' ||
          typeof c.id !== 'string' ||
          typeof c.date !== 'string' ||
          typeof c.reason !== 'string',
      )
    )
      throw new Error('Purani copies nahi khulin. Woh mehfooz hain.');
    return parsed;
  }
  preserve(raw: string | null, reason: string) {
    if (raw !== null) {
      const copies = this.copies();
      if (!copies.some((c) => c.raw === raw)) {
        copies.push({ id: crypto.randomUUID(), date: new Date().toISOString(), reason, raw });
        try {
          this.storage.setItem(RECOVERY_KEY, JSON.stringify(copies));
        } catch {
          throw new Error(
            'Purani copy mehfooz nahi ho saki. Pehle backup download karo aur phone mein jagah banao.',
          );
        }
      }
    }
  }
  replace(raw: string, reason: string): Snapshot {
    const validated = decode(raw);
    this.checkCurrent();
    this.preserve(this.expected, reason);
    // Pause the legacy sync client before replacement. Never silently upload a restored copy.
    const pref = JSON.parse(this.storage.getItem(CLOUD_KEY) || '{}');
    this.storage.setItem(CLOUD_KEY, JSON.stringify({ ...pref, linked: false }));
    const link = JSON.parse(
      this.storage.getItem(SYNC_KEY) || '{"userId":"","revision":0,"fingerprint":""}',
    );
    this.storage.setItem(SYNC_KEY, JSON.stringify({ ...link, linked: false }));
    const next = JSON.stringify(validated);
    try {
      this.storage.setItem(DATA_KEY, next);
    } catch {
      throw new Error('Backup save nahi ho saka. Aap ka purana hisaab isi phone mein hai.');
    }
    this.expected = next;
    this.blocked = false;
    return validated;
  }
}

export function download(name: string, contents: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
