// Reuse both original handlers with the credentials supplied by the Supabase runtime.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const destination = new URL('../dist/vice-dashboard/', import.meta.url);
mkdirSync(destination, {recursive: true});
const entry = readFileSync(new URL('../server/dashboard-edge.mjs', import.meta.url));
writeFileSync(new URL('index.js', destination), entry);
for (const [name, source] of [['turn','turn-credentials.mjs'], ['ouv','ouv-final-deploy.js']]) {
  const content = readFileSync(new URL('../netlify/functions/' + source, import.meta.url), 'utf8');
  const esm = content.replace('exports.handler = async', 'export const handler = async');
  if (!esm.includes('export ') || esm.includes('exports.handler')) throw new Error('Unexpected handler format');
  writeFileSync(new URL(name + '.mjs', destination), "import process from 'node:process';\n" + esm);
}
