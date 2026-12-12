import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

execFileSync(process.execPath, ['scripts/build-dashboard-worker.mjs']);
execFileSync(process.execPath, ['scripts/build-dashboard-edge.mjs']);
const {default: worker} = await import('../dist/worker/index.js');
const get = (path, options) => worker.fetch(new Request('https://dashboard.vicecapital.org' + path, options));

test('the Worker serves the original dashboard, service worker and published files only', async () => {
  const base = new URL('../dist/site/', import.meta.url);
  for (const name of await readdir(base)) {
    const response = await get('/' + name);
    if (name.startsWith('_')) {
      assert.equal(response.status,404);
      continue;
    }
    assert.equal(response.status,200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(new URL(name,base)));
  }
  for (const path of ['/', '/dashboard','/index']) {
    const response = await get(path);
    assert.equal(response.headers.get('x-frame-options'),'DENY');
    assert.equal(await response.text(),await readFile(new URL('index.html',base),'utf8'));
  }
  assert.equal((await get('/server/dashboard.mjs')).status,404);
  assert.equal((await get('/api/turn-credentials')).status,401);
  assert.equal((await get('/.netlify/functions/ouv-final-deploy',{method:'POST'})).status,401);
  assert.equal((await get('/.netlify/functions/yahoo')).status,400);
  assert.equal((await get('/.netlify/functions/yahoo-search')).status,200);
});

test('edge adapter requires user credentials and enforces allowed methods and body size', async t => {
  let handler;
  globalThis.Deno = {serve(fn) { handler = fn; }};
  t.after(() => { delete globalThis.Deno; });
  await import('../dist/vice-dashboard/index.js');
  const post = (route, options) => handler(new Request('https://project.example.test/functions/v1/vice-dashboard/' + route, options));
  assert.equal((await post('turn')).status,401);
  assert.equal((await post('ouv')).status,405);
  assert.equal((await post('ouv',{method:'POST'})).status,401);
  const headers = {authorization:'Bearer synthetic'};
  assert.equal((await post('ouv',{method:'POST',headers,body:'x'.repeat(8193)})).status,413);
  assert.equal((await post('ouv',{method:'POST',headers,body:'{}'})).status,400);
});
