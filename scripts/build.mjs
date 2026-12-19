import { mkdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const localEnv = await readFile(path.join(root, '.env'), 'utf8').catch(() => '');
for (const line of localEnv.split(/\r?\n/u)) {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/u);
  if (!match || match[1] in process.env) continue;
  const value = match[2].replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/u, (_, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted);
  process.env[match[1]] = value;
}
const assets = ['index.html', 'admin.html', 'js/admin.js', 'js/public-content.js', 'js/word-limit.mjs'];
const url = process.env.PUBLIC_SUPABASE_URL || '';
const anon = process.env.PUBLIC_SUPABASE_ANON_KEY || '';
if (Boolean(url) !== Boolean(anon)) throw new Error('Set both PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY, or leave both empty.');
if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) throw new Error('PUBLIC_SUPABASE_URL must be an HTTPS Supabase project URL.');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const asset of assets) {
  const target = path.join(out, asset);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(root, asset), target);
}
await writeFile(path.join(out, 'js/config.js'), `window.CODEBRIDGE_CONFIG = Object.freeze({ supabaseUrl: ${JSON.stringify(url)}, supabaseAnonKey: ${JSON.stringify(anon)} });\n`);
await writeFile(path.join(out, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Cross-Origin-Resource-Policy: same-origin\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co https://cdn.jsdelivr.net; object-src 'none'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'\n`);
console.log(`Built CodeBridge static site (${assets.length} source files plus generated public config and headers).`);
