import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { handler as yahoo } from '../netlify/functions/yahoo.js';
import { handler as search } from '../netlify/functions/yahoo-search.js';
import { handler as turn } from '../netlify/functions/turn-credentials.mjs';
import { handler as ouv } from '../netlify/functions/ouv-final-deploy.js';

// Preserve the URLs used by already-published dashboard clients.
const handlers = new Map([
  ['/.netlify/functions/yahoo', yahoo],
  ['/.netlify/functions/yahoo-search', search],
  ['/.netlify/functions/turn-credentials', turn],
  ['/api/turn-credentials', turn],
  ['/.netlify/functions/ouv-final-deploy', ouv],
]);

const site = new URL('../dist/site/', import.meta.url);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

// Use the same static response headers as the public build.
const headerRules = new Map();
let rule;
for (const line of readFileSync(new URL('_headers', site), 'utf8').split(/\r?\n/)) {
  if (line.startsWith('/')) {
    rule = {};
    headerRules.set(line.trim(), rule);
  } else if (line.trim() && !line.trim().startsWith('#')) {
    const separator = line.indexOf(':');
    if (!rule || separator < 0) throw new Error('Invalid public header rule');
    rule[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
}

// Snapshot only regular client files from the clean publication directory.
// URL input is never used to resolve or open a filesystem path.
const assets = new Map();
for (const file of readdirSync(site, { withFileTypes: true })) {
  const type = contentTypes[extname(file.name)];
  if (!file.isFile() || !type || /^[._]/.test(file.name)) continue;
  const path = '/' + file.name;
  const body = readFileSync(new URL(file.name, site));
  const headers = {
    ...headerRules.get('/*'), ...headerRules.get(path),
    'Content-Type': type, 'Content-Length': body.length,
  };
  const asset = { headers, body };
  assets.set(path, asset);
  if (file.name.endsWith('.html')) assets.set(path.slice(0, -5), asset);
}
const dashboard = assets.get('/index.html');
if (!dashboard) throw new Error('Build the dashboard before starting the server');
assets.set('/', dashboard);
assets.set('/dashboard', dashboard);

const bodyLimit = 8192;
async function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const handler = handlers.get(url.pathname);
  if (handler) {
    let body = '';
    if (handler === ouv && req.method === 'POST') {
      const chunks = [];
      let length = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > bodyLimit) {
          req.resume();
          res.writeHead(413, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Connection: 'close' });
          res.end(JSON.stringify({ error: 'Request too large' }));
          return;
        }
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const result = await handler({
      httpMethod: req.method, headers: req.headers,
      queryStringParameters: Object.fromEntries(url.searchParams), body,
    });
    res.writeHead(result.statusCode, result.headers);
    res.end(result.body);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (url.pathname === '/dashboard/') {
    res.writeHead(308, { Location: '/dashboard' + url.search }).end();
    return;
  }
  const asset = assets.get(url.pathname);
  if (!asset) {
    res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
    return;
  }
  res.writeHead(200, asset.headers);
  res.end(req.method === 'HEAD' ? undefined : asset.body);
}

const server = createServer((req, res) => {
  serve(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500, { 'Cache-Control': 'no-store' });
    res.end();
  });
});
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '0.0.0.0', () => {
  console.log('Serving VICE dashboard on port ' + server.address().port);
});
