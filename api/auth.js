import { authRequest, readJson, sendJson, upstreamMessage } from '../lib/supabase.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function redirectPath(path) {
  const configured = process.env.APP_URL;
  if (!configured) return path;
  const url = new URL(configured);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('APP_URL must use HTTP or HTTPS.');
  return `${path}${path.includes('?') ? '&' : '?'}redirect_to=${encodeURIComponent(url.href)}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  try {
    const body = readJson(req);
    const { action, email, password, refreshToken, accessToken } = body;
    let path;
    let payload;
    let token;
    let method;
    if (action === 'signup' || action === 'signin') {
      if (typeof email !== 'string' || !EMAIL.test(email) || typeof password !== 'string' || password.length < 8) {
        return sendJson(res, 400, { error: 'Enter a valid email and a password with at least 8 characters.' });
      }
      path = action === 'signup' ? redirectPath('signup') : 'token?grant_type=password';
      payload = { email: email.trim(), password };
    } else if (action === 'resetPassword') {
      if (typeof email !== 'string' || !EMAIL.test(email)) {
        return sendJson(res, 400, { error: 'Enter a valid email address.' });
      }
      path = redirectPath('recover');
      payload = { email: email.trim() };
    } else if (action === 'refresh') {
      if (typeof refreshToken !== 'string' || !refreshToken) {
        return sendJson(res, 400, { error: 'A refresh token is required.' });
      }
      path = 'token?grant_type=refresh_token';
      payload = { refresh_token: refreshToken };
    } else if (action === 'signout') {
      if (typeof accessToken !== 'string' || !accessToken) {
        return sendJson(res, 400, { error: 'An active session is required.' });
      }
      path = 'logout';
      token = accessToken;
      payload = {};
    } else if (action === 'user') {
      if (typeof accessToken !== 'string' || !accessToken) {
        return sendJson(res, 400, { error: 'An access token is required.' });
      }
      path = 'user';
      token = accessToken;
    } else if (action === 'updatePassword') {
      if (typeof accessToken !== 'string' || !accessToken || typeof password !== 'string' || password.length < 8) {
        return sendJson(res, 400, { error: 'A valid access token and password with at least 8 characters are required.' });
      }
      path = 'user';
      token = accessToken;
      method = 'PUT';
      payload = { password };
    } else {
      return sendJson(res, 400, { error: 'Unknown authentication action.' });
    }

    const { response, data } = await authRequest(path, { token, body: payload, method });
    if (!response.ok) return sendJson(res, response.status, { error: upstreamMessage(data) });
    return sendJson(res, response.status === 204 ? 200 : response.status, data || { signedOut: true });
  } catch (error) {
    if (error.statusCode === 400) return sendJson(res, 400, { error: error.message });
    console.error('Authentication request failed:', error);
    return sendJson(res, 500, { error: 'Authentication is temporarily unavailable.' });
  }
}
