import { authRequest, databaseRequest, readJson, sendJson, upstreamMessage } from '../lib/supabase.js';
import { parseBackup } from '../shared/backup.js';

/** Normalized records API. The original /api/data stays available for rollback. */
export default async function handler(req, res) {
  if (!['GET', 'PUT', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, PUT, POST'); return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const header = req.headers.authorization || '', token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return sendJson(res, 401, { error: 'Sign in to access cloud records.' });
  try {
    const verified = await authRequest('user', { token });
    if (!verified.response.ok || !verified.data?.id) return sendJson(res, 401, { error: 'Your session has expired. Sign in again.' });
    let result;
    if (req.method === 'GET') {
      result = await databaseRequest('rpc/read_hisaab_records', { method: 'POST', token, body: {} });
      if (result.response.ok) {
        if (result.data.payload === null) {
          const legacy = await databaseRequest(`hisaab_data?select=payload,revision,updated_at&user_id=eq.${encodeURIComponent(verified.data.id)}`, { token });
          if (!legacy.response.ok) return sendJson(res, legacy.response.status, { error: upstreamMessage(legacy.data) });
          if (legacy.data?.[0]) return sendJson(res, 200, { ...legacy.data[0], revision: 0, legacy: true });
        }
        return sendJson(res, 200, { ...result.data, legacy: false });
      }
    } else if (req.method === 'POST') {
      const body = readJson(req);
      if (body.action !== 'importLegacy') return sendJson(res, 400, { error: 'Unknown records action.' });
      result = await databaseRequest('rpc/import_hisaab_legacy', { method: 'POST', token, body: {} });
      if (result.response.ok) return sendJson(res, 200, { revision: result.data });
    } else {
      const body = readJson(req);
      if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) return sendJson(res, 400, { error: 'Choose a valid Hisaab copy.' });
      if (!Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0) return sendJson(res, 400, { error: 'A valid cloud revision is required.' });
      const serialized = JSON.stringify(body.payload);
      if (Buffer.byteLength(serialized, 'utf8') > 1_000_000) return sendJson(res, 413, { error: 'This copy is too large for the current sync transport. Export a backup; your device records are kept.' });
      try { parseBackup(serialized); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      result = await databaseRequest('rpc/save_hisaab_records', { method: 'POST', token, body: { p_payload: body.payload, p_expected_revision: body.expectedRevision } });
      if (result.response.ok) return sendJson(res, 200, { revision: result.data });
    }
    const conflict = result.response.status === 409 || ['40001', 'PT409'].includes(result.data?.code);
    return sendJson(res, conflict ? 409 : result.response.status, { error: conflict ? 'Your cloud copy changed. Review both copies before saving.' : upstreamMessage(result.data) });
  } catch (error) {
    if (error.statusCode === 400) return sendJson(res, 400, { error: error.message });
    console.error('Records request failed:', error.message);
    return sendJson(res, 500, { error: 'Cloud records are temporarily unavailable. Your device copy is kept.' });
  }
}
