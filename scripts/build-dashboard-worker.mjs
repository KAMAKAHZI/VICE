// Package the same allowlisted files and market handlers as the Node server.
// The two routes that require private Supabase or relay credentials run in Edge Functions.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const site = new URL('../dist/site/', import.meta.url);
const destination = resolve(process.argv[2] || 'dist/worker');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};
const files = {};
for (const file of readdirSync(site, {withFileTypes: true})) {
  const type = types[extname(file.name)];
  if (!file.isFile() || !type || /^[._]/.test(file.name)) continue;
  const bytes = readFileSync(new URL(file.name, site));
  const binary = type === 'image/png';
  files['/' + file.name] = {type, binary, body: bytes.toString(binary ? 'base64' : 'utf8')};
}
const html = readFileSync(new URL('index.html', site), 'utf8');
const baseUrl = html.match(/const SUPABASE_URL = '([^']+)'/)?.[1];
const publicKey = html.match(/const SUPABASE_ANON_KEY = '([^']+)'/)?.[1];
if (!baseUrl?.endsWith('.supabase.co') || !publicKey) throw Error('Dashboard backend is missing');

function marketModule(name) {
  const source = readFileSync(new URL('../netlify/functions/' + name + '.js', import.meta.url), 'utf8');
  return '(() => { const exports = {};\n' + source + '\nreturn exports.handler; })()';
}

const worker = readFileSync(new URL('../server/dashboard-worker.mjs', import.meta.url), 'utf8');
const constants = [
  'const files = ' + JSON.stringify(files),
  'const baseUrl = ' + JSON.stringify(baseUrl),
  'const publicKey = ' + JSON.stringify(publicKey),
  'const yahoo = ' + marketModule('yahoo'),
  'const search = ' + marketModule('yahoo-search'),
];
mkdirSync(destination, {recursive: true});
writeFileSync(resolve(destination, 'index.js'), constants.join(';\n') + ';\n' + worker);
