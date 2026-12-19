export const headers = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-resource-policy': 'same-origin',
};

export function reply(statusCode, body) {
  return { statusCode, headers, body: JSON.stringify(body) };
}

export function supabaseUrl() {
  const url = process.env.SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL;
  if (!url) throw new Error('Server configuration is incomplete.');
  return url.replace(/\/$/u, '');
}

export function env() {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('Server configuration is incomplete.');
  return { url: supabaseUrl(), key };
}

export async function database(path, { method = 'GET', body, prefer } = {}) {
  const { url, key } = env();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      ...(key.startsWith('sb_secret_') ? {} : { authorization: `Bearer ${key}` }),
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
