export const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export function reply(statusCode, body) {
  return { statusCode, headers, body: JSON.stringify(body) };
}

export function env() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Server configuration is incomplete.');
  return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_SERVICE_ROLE_KEY };
}

export async function database(path, { method = 'GET', body, prefer } = {}) {
  const { url, key } = env();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
      ...(prefer ? { prefer } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}).`);
  return text ? JSON.parse(text) : null;
}

export async function readJson(event, maxBytes = 12000) {
  if (!event.body || Buffer.byteLength(event.body) > maxBytes) throw new Error('Invalid request size.');
  try { return JSON.parse(event.body); } catch { throw new Error('Request body must be valid JSON.'); }
}

export function wordCount(value) {
  return value.trim() ? value.trim().split(/\s+/u).length : 0;
}

export function safeText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}
