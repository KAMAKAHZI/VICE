const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {stripTypeScriptTypes} = require('node:module');

for (const name of ['vice-institutional', 'vice-mt5-cloud', 'vice-trading-source']) {
  test(name + ' allows approved dashboard origins and preserves authentication', async () => {
    const file = path.join(__dirname, '../supabase/functions', name, 'index.ts');
    const source = fs.readFileSync(file, 'utf8').replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
    let handler;
    const runtime = {env: {get(name) { return name.startsWith('SUPABASE_') ? 'synthetic-value' : undefined; }}, serve(fn) { handler = fn; }};
    new Function('Deno', stripTypeScriptTypes(source))(runtime);
    const request = (origin, method) => handler(new Request('https://project.example.test/', {
      method, headers: {Origin: origin},
    }));
    for (const origin of ['https://dashboard.vicecapital.org', 'https://vice-capital-dashboard.kahzl.chatgpt.site', 'https://vice4x.netlify.app']) {
      const preflight = await request(origin, 'OPTIONS');
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
      assert.match(preflight.headers.get('Vary'), /Origin/i);
      assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /authorization/i);
      const anonymous = await request(origin, 'POST');
      assert.equal(anonymous.status, 401);
      assert.equal(anonymous.headers.get('Access-Control-Allow-Origin'), origin);
    }
    for (const origin of ['https://dashboard.vicecapital.org.example.test', 'http://dashboard.vicecapital.org']) {
      const denied = await request(origin, 'POST');
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
    }
  });
}
