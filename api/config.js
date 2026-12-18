import { getSupabaseConfig, sendJson } from '../lib/supabase.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  try {
    getSupabaseConfig();
    return sendJson(res, 200, { configured: true });
  } catch {
    return sendJson(res, 200, { configured: false });
  }
}
