import { sayIt } from './say';
import { decode, type Snapshot } from '../domain/model';
import { authRequest, readSession, saveSession } from './auth';

export const SYNC_KEY = 'hisaab-record-sync.v1';
export interface CloudCopy {
  payload: Snapshot | null;
  revision: number;
  legacy: boolean;
  updated_at?: string;
}
interface Link {
  userId: string;
  revision: number;
  fingerprint: string;
  linked: boolean;
}
type Request = (method: string, body?: unknown) => Promise<unknown>;
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export type SyncResult =
  | { kind: 'synced'; revision: number }
  | { kind: 'newer'; cloud: CloudCopy }
  | { kind: 'review'; cloud: CloudCopy };

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, val]) => [key, canonical(val)]),
    );
  return value;
}
export async function fingerprint(data: Snapshot): Promise<string> {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(canonical(data))),
  );
  return [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, '0')).join('');
}
function cloudCopy(value: unknown): CloudCopy {
  const copy = value as CloudCopy;
  if (!copy || !Number.isSafeInteger(copy.revision) || copy.revision < 0)
    throw new Error('Cloud ki copy nahi khuli. Phone ka hisaab mehfooz hai.');
  return {
    ...copy,
    payload: copy.payload === null ? null : decode(JSON.stringify(copy.payload)),
    legacy: copy.legacy === true,
  };
}

/** Revision-checked compatibility transport. Device storage is the durable offline queue. */
export class SyncClient {
  constructor(
    private disk: Store,
    private request: Request,
  ) {}
  /** True until this device has been connected to any account, or has restored a copy. */
  untouched() {
    return this.disk.getItem(SYNC_KEY) === null;
  }
  link(userId: string): Link | null {
    const raw = this.disk.getItem(SYNC_KEY);
    if (!raw) return null;
    const link = JSON.parse(raw) as Link;
    if (
      typeof link.userId !== 'string' ||
      !Number.isSafeInteger(link.revision) ||
      typeof link.fingerprint !== 'string' ||
      typeof link.linked !== 'boolean'
    )
      throw new Error('Cloud ki setting mein masla hai. Phone ka hisaab mehfooz hai.');
    return link.userId === userId ? link : null;
  }
  pause(userId: string) {
    const link = this.link(userId);
    if (link) this.disk.setItem(SYNC_KEY, JSON.stringify({ ...link, linked: false }));
  }
  private async checkpoint(
    userId: string,
    data: Snapshot,
    revision: number,
    expected: string | null,
  ) {
    const link: Link = { userId, revision, fingerprint: await fingerprint(data), linked: true };
    if (this.disk.getItem(SYNC_KEY) !== expected)
      throw new Error('Beech mein cloud par save karna ruk gaya. Phone ka hisaab mehfooz hai.');
    this.disk.setItem(SYNC_KEY, JSON.stringify(link));
  }
  async connect(userId: string, device: Snapshot): Promise<SyncResult> {
    const expected = this.disk.getItem(SYNC_KEY);
    const cloud = cloudCopy(await this.request('GET')),
      localFingerprint = await fingerprint(device);
    const link = this.link(userId);
    if (!cloud.payload) return this.upload(userId, device, cloud.revision, expected);
    if ((await fingerprint(cloud.payload)) === localFingerprint) {
      if (cloud.legacy) {
        await this.request('POST', { action: 'importLegacy' });
        const imported = cloudCopy(await this.request('GET'));
        if (imported.legacy || !imported.payload)
          throw new Error('Purana hisaab cloud par pakka nahi gaya. Phone ka hisaab mehfooz hai.');
        if ((await fingerprint(imported.payload)) !== localFingerprint)
          return { kind: 'review', cloud: imported };
        await this.checkpoint(userId, device, imported.revision, expected);
        return { kind: 'synced', revision: imported.revision };
      }
      await this.checkpoint(userId, device, cloud.revision, expected);
      return { kind: 'synced', revision: cloud.revision };
    }
    if (!cloud.legacy && link?.linked && link.revision === cloud.revision)
      return this.upload(userId, device, cloud.revision, expected);
    // Nothing changed here since the last sync, so the newer cloud copy cannot overwrite any work.
    if (
      !cloud.legacy &&
      link?.linked &&
      link.revision < cloud.revision &&
      link.fingerprint === localFingerprint
    )
      return { kind: 'newer', cloud };
    // New account, legacy import, or a changed cloud copy always needs a visible choice.
    return { kind: 'review', cloud };
  }
  async upload(
    userId: string,
    device: Snapshot,
    revision: number,
    expected = this.disk.getItem(SYNC_KEY),
  ): Promise<SyncResult & { kind: 'synced' }> {
    const result = (await this.request('PUT', { payload: device, expectedRevision: revision })) as {
      revision: number;
    };
    if (!Number.isSafeInteger(result.revision) || result.revision <= revision)
      throw new Error(
        'Cloud par save pakka nahi hua. Phone ka hisaab rakho aur dobara koshish karo.',
      );
    await this.checkpoint(userId, device, result.revision, expected);
    return { kind: 'synced', revision: result.revision };
  }
  async adopt(userId: string, cloud: CloudCopy, apply: (data: Snapshot) => void): Promise<void> {
    if (!cloud.payload) throw new Error('Cloud par kuch nahi hai. Phone ka hisaab mehfooz hai.');
    const expected = this.disk.getItem(SYNC_KEY);
    apply(cloud.payload);
    await this.checkpoint(userId, cloud.payload, cloud.revision, expected);
  }
  async useCloud(userId: string, reviewed: CloudCopy, apply: (raw: string) => void): Promise<void> {
    let cloud = cloudCopy(await this.request('GET'));
    if (
      cloud.revision !== reviewed.revision ||
      cloud.legacy !== reviewed.legacy ||
      JSON.stringify(canonical(cloud.payload)) !== JSON.stringify(canonical(reviewed.payload))
    )
      throw new Error('Is dauran cloud wala hisaab badal gaya. Naya wala dobara dekho.');
    if (cloud.legacy) {
      await this.request('POST', { action: 'importLegacy' });
      cloud = cloudCopy(await this.request('GET'));
      if (JSON.stringify(canonical(cloud.payload)) !== JSON.stringify(canonical(reviewed.payload)))
        throw new Error('Is dauran cloud wala hisaab badal gaya. Naya wala dobara dekho.');
    }
    if (!cloud.payload) throw new Error('Cloud par kuch nahi hai. Phone ka hisaab mehfooz hai.');
    apply(JSON.stringify(cloud.payload)); // Must preserve/write the device copy before linking.
    await this.checkpoint(userId, cloud.payload, cloud.revision, this.disk.getItem(SYNC_KEY));
  }
  async useDevice(
    userId: string,
    reviewed: CloudCopy,
    device: Snapshot,
    preserve: (raw: string) => void,
  ): Promise<void> {
    let cloud = cloudCopy(await this.request('GET'));
    if (
      cloud.revision !== reviewed.revision ||
      cloud.legacy !== reviewed.legacy ||
      JSON.stringify(canonical(cloud.payload)) !== JSON.stringify(canonical(reviewed.payload))
    )
      throw new Error('Is dauran cloud wala hisaab badal gaya. Naya wala dobara dekho.');
    if (cloud.legacy) {
      await this.request('POST', { action: 'importLegacy' });
      cloud = cloudCopy(await this.request('GET'));
      if (JSON.stringify(canonical(cloud.payload)) !== JSON.stringify(canonical(reviewed.payload)))
        throw new Error('Is dauran cloud wala hisaab badal gaya. Naya wala dobara dekho.');
    }
    if (cloud.payload) preserve(JSON.stringify(cloud.payload));
    await this.upload(userId, device, cloud.revision);
  }
}

let refreshing: Promise<string> | null = null;
export async function accessToken(expectedUser: string, force = false): Promise<string> {
  const session = readSession();
  if (!session || session.user.id !== expectedUser)
    throw new Error('Account badal gaya. Dobara sign in karo.');
  if (!force && (session.expires_at || 0) * 1000 > Date.now() + 60000) return session.access_token;
  if (!session.refresh_token) throw new Error('Sign in purana ho gaya. Dobara sign in karo.');
  if (!refreshing)
    refreshing = authRequest('refresh', { refreshToken: session.refresh_token })
      .then((fresh) => {
        if (readSession()?.access_token !== session.access_token)
          throw new Error('Sign in badal gaya, is liye cloud par save karna ruk gaya.');
        saveSession(fresh);
        return fresh.access_token;
      })
      .finally(() => {
        refreshing = null;
      });
  return refreshing;
}
export function recordsRequest(userId: string): Request {
  return async (method, body) => {
    const send = async (force = false) =>
      fetch('/api/records', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await accessToken(userId, force)}`,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    let response = await send();
    if (response.status === 401) response = await send(true);
    const data = await response.json();
    if (readSession()?.user.id !== userId)
      throw new Error('Account badal gaya, is liye cloud par save karna ruk gaya.');
    if (!response.ok)
      throw Object.assign(
        new Error(sayIt(data.error || 'Cloud par save nahi ho saka. Phone ka hisaab mehfooz hai.')),
        { status: response.status },
      );
    return data;
  };
}
