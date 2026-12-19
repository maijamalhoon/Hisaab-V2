import { authRequest, getSupabaseConfig, readJson, sendJson } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', 'DELETE');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return sendJson(res, 401, { error: 'Sign in before deleting your cloud account.' });
  try {
    const body = readJson(req);
    if (body.confirmation !== 'DELETE' || typeof body.password !== 'string' || !body.password) {
      return sendJson(res, 400, { error: 'Enter your password and type DELETE to confirm.' });
    }
    const verified = await authRequest('user', { token });
    if (!verified.response.ok || !verified.data?.id || !verified.data?.email) {
      return sendJson(res, 401, { error: 'Sign in again before deleting your cloud account.' });
    }
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) return sendJson(res, 503, { error: 'Cloud account deletion is not available in this environment.' });
    const reauthenticated = await authRequest('token?grant_type=password', {
      body: { email: verified.data.email, password: body.password },
    });
    if (!reauthenticated.response.ok || reauthenticated.data?.user?.id !== verified.data.id) {
      return sendJson(res, 403, { error: 'The password didn’t match. Your account has not been deleted.' });
    }
    // Revoke refresh sessions before removal; admin credentials stay on the server.
    const logout = await authRequest('logout?scope=global', {
      token: reauthenticated.data.access_token, body: {},
    });
    if (!logout.response.ok) return sendJson(res, 503, { error: 'Sessions could not be revoked. Your account has not been deleted.' });
    const { url } = getSupabaseConfig();
    const removed = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(verified.data.id)}`, {
      method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!removed.ok) return sendJson(res, 503, { error: 'Account deletion could not finish. Your device copy is kept. Sign in again to retry.' });
    return sendJson(res, 200, { deleted: true });
  } catch (error) {
    if (error.statusCode === 400) return sendJson(res, 400, { error: error.message });
    console.error('Account deletion failed:', error.message);
    return sendJson(res, 500, { error: 'Account deletion could not finish. Your device copy is kept.' });
  }
}
