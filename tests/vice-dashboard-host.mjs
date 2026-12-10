import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

test('dedicated dashboard host serves the build and all original function routes', { timeout: 15000 }, async (t) => {
  const site = new URL('../dist/site/', import.meta.url);
  const child = spawn(process.execPath, ['server/dashboard.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { PORT: '0', HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill());
  const [output] = await once(child.stdout, 'data');
  const port = /Serving VICE dashboard on port (\d+)/.exec(String(output))?.[1];
  assert.ok(port);
  const url = 'http://127.0.0.1:' + port;
  for (const file of await readdir(site)) {
    if (file.startsWith('_')) continue;
    const res = await fetch(url + '/' + file);
    assert.equal(res.status, 200, file);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), await readFile(new URL(file, site)), file);
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  }
  const index = await readFile(new URL('index.html', site), 'utf8');
  for (const path of ['/', '/dashboard', '/dashboard/']) {
    assert.equal(await (await fetch(url + path)).text(), index);
  }
  for (const path of ['/_headers', '/_redirects', '/server/dashboard.mjs', '/.git/config']) {
    assert.equal((await fetch(url + path)).status, 404);
  }
  const head = await fetch(url + '/sw.js', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  for (const [path, method, code] of [
    ['/.netlify/functions/yahoo?symbol=', 'GET', 400],
    ['/.netlify/functions/yahoo-search', 'GET', 200],
    ['/.netlify/functions/turn-credentials', 'GET', 503],
    ['/api/turn-credentials', 'GET', 503],
    ['/.netlify/functions/ouv-final-deploy', 'POST', 401],
  ]) {
    const res = await fetch(url + path, { method });
    assert.equal(res.status, code, path);
    assert.ok(await res.json());
  }
  const tooLarge = await fetch(url + '/.netlify/functions/ouv-final-deploy', {
    method: 'POST',
    body: 'x'.repeat(8193),
  });
  assert.equal(tooLarge.status, 413);
});
