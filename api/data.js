import { authRequest, databaseRequest, readJson, sendJson, upstreamMessage } from '../lib/supabase.js';
import { parseBackup } from '../shared/backup.js';

function bearer(req) {
  const value = req.headers.authorization || req.headers.Authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7) : '';
}

function validPayload(value) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    ['people', 'tx', 'accts', 'xf', 'sp'].every(key => Array.isArray(value[key]));
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const token = bearer(req);
  if (!token) return sendJson(res, 401, { error: 'Sign in to access cloud data.' });

  try {
    const { response: authResponse, data: user } = await authRequest('user', { token });
    if (!authResponse.ok || !user?.id) return sendJson(res, 401, { error: 'Your session has expired. Sign in again.' });

    if (req.method === 'GET') {
      const path = `hisaab_data?select=payload,revision,updated_at&user_id=eq.${encodeURIComponent(user.id)}`;
      const { response, data } = await databaseRequest(path, { token });
      if (!response.ok) return sendJson(res, response.status, { error: upstreamMessage(data) });
      const row = Array.isArray(data) ? data[0] : null;
      return sendJson(res, 200, { payload: row?.payload ?? null, revision: row?.revision ?? 0, updated_at: row?.updated_at ?? null });
    }

    const body = readJson(req);
    if (!validPayload(body.payload)) {
      return sendJson(res, 400, { error: 'The Hisaab data format is invalid.' });
    }
    if (!Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0) {
      return sendJson(res, 400, { error: 'A valid cloud revision is required.' });
    }
    if (Buffer.byteLength(JSON.stringify(body.payload), 'utf8') > 1_000_000) {
      return sendJson(res, 413, { error: 'This backup is too large to sync.' });
    }
    try { parseBackup(JSON.stringify(body.payload)); }
    catch (error) { return sendJson(res, 400, { error: error.message }); }
    const { response, data } = await databaseRequest('rpc/save_hisaab_data', {
      token,
      method: 'POST',
      body: { p_payload: body.payload, p_expected_revision: body.expectedRevision }
    });
    if (!response.ok) {
      const conflict = response.status === 409 || data?.code === '40001' || /revision_conflict/i.test(upstreamMessage(data));
      return sendJson(res, conflict ? 409 : response.status, {
        error: conflict ? 'Cloud data changed on another device. Review the latest copy before saving.' : upstreamMessage(data)
      });
    }
    return sendJson(res, 200, { revision: data });
  } catch (error) {
    if (error.statusCode === 400) return sendJson(res, 400, { error: error.message });
    console.error('Cloud data request failed:', error);
    return sendJson(res, 500, { error: 'Cloud data is temporarily unavailable.' });
  }
}
