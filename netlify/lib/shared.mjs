export const headers = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-resource-policy': 'same-origin',
};

/** A problem with the caller's input. Its message is safe to show to them. */
export class InvalidRequest extends Error {}

// Visitors share one copy for 30 seconds, so a traffic spike does not reach the database.
// Browsers still check every time, and nothing private or failed is ever cached.
export const publicCache = {
  'cache-control': 'public, max-age=0, must-revalidate',
  'netlify-cdn-cache-control': 'public, s-maxage=30',
  'netlify-vary': 'query=resource|all',
};

export function reply(statusCode, body, extraHeaders) {
  return { statusCode, headers: { ...headers, ...extraHeaders }, body: JSON.stringify(body) };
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

/** Calls a Supabase service with the server-only key. Never return its raw response to a browser. */
export async function serviceFetch(path, { headers: extra, ...options } = {}) {
  const { url, key } = env();
  return fetch(`${url}${path}`, {
    ...options,
    headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { authorization: `Bearer ${key}` }), ...extra },
  });
}

export async function database(path, { method = 'GET', body, prefer } = {}) {
  const response = await serviceFetch(`/rest/v1/${path}`, {
    method,
    headers: {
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
  if (!event.body || Buffer.byteLength(event.body) > maxBytes) throw new InvalidRequest('The request is empty or too large.');
  try { return JSON.parse(event.body); } catch { throw new InvalidRequest('Request body must be valid JSON.'); }
}

export function wordCount(value) {
  return value.trim() ? value.trim().split(/\s+/u).length : 0;
}

export function safeText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}
