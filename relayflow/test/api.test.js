import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { startApp, tempDir, waitFor } from './helpers.js';

let t;
let publicDir;
let outerDir;

before(async () => {
  outerDir = await tempDir();
  publicDir = join(outerDir, 'public');
  await mkdir(join(publicDir, 'css'), { recursive: true });
  await writeFile(join(publicDir, 'index.html'), '<!doctype html><title>x</title>');
  await writeFile(join(publicDir, 'app.js'), 'console.log(1)');
  await writeFile(join(publicDir, 'css', 'site.css'), 'body{}');
  await writeFile(join(outerDir, 'secret.txt'), 'TOP SECRET');
  t = await startApp({ publicDir });
});
after(async () => {
  await t.stop();
  await rm(outerDir, { recursive: true, force: true });
});

/** Raw request so the path is sent exactly as written (fetch would normalize "..") */
function raw(method, path, { headers = {}, body } = {}) {
  const { port } = t.app.server.address();
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, body: data, headers: res.headers }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('serves index.html at / and static files with content types', async () => {
  const home = await fetch(t.base + '/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  const js = await fetch(t.base + '/app.js');
  assert.match(js.headers.get('content-type'), /text\/javascript/);
  const css = await fetch(t.base + '/css/site.css');
  assert.match(css.headers.get('content-type'), /text\/css/);
  assert.equal((await fetch(t.base + '/nope.html')).status, 404);
});

test('path traversal on static files returns 404', async () => {
  for (const p of [
    '/../secret.txt',
    '/%2e%2e/secret.txt',
    '/..%2fsecret.txt',
    '/css/..%2f..%2fsecret.txt',
    '/%2e%2e%5csecret.txt',
    '/..\\secret.txt',
    '/%00index.html',
    '/.hidden',
  ]) {
    const res = await raw('GET', p);
    assert.equal(res.status, 404, p);
    assert.ok(!res.body.includes('TOP SECRET'), p);
  }
});

test('meta catalog', async () => {
  const r = await t.api('GET', '/api/meta');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.json.triggers) && Array.isArray(r.json.steps));
});

test('workflow CRUD round trip', async () => {
  const created = await t.api('POST', '/api/workflows', { name: 'My flow' });
  assert.equal(created.status, 201);
  const wf = created.json;
  assert.match(wf.id, /^wf_[a-z0-9]{8}$/);
  assert.match(wf.webhookToken, /^[a-f0-9]{24}$/);
  assert.equal(wf.enabled, false);
  assert.equal(wf.trigger.type, 'manual');
  assert.deepEqual(wf.steps, []);

  const put = await t.api('PUT', `/api/workflows/${wf.id}`, {
    name: 'Renamed',
    enabled: true,
    trigger: { type: 'webhook', config: { ignored: 1 } },
    steps: [
      { type: 'formatter', name: 'Up', config: { operation: 'uppercase', input: '{{trigger.body.x}}' } },
      { id: 'st_keepme', type: 'delay', config: { seconds: '0' } },
    ],
    webhookToken: 'hacked', id: 'wf_hacked', extra: true,
  });
  assert.equal(put.status, 200, put.text);
  assert.equal(put.json.name, 'Renamed');
  assert.equal(put.json.enabled, true);
  assert.deepEqual(put.json.trigger, { type: 'webhook', config: {} });
  assert.match(put.json.steps[0].id, /^st_/);
  assert.equal(put.json.steps[1].id, 'st_keepme');
  assert.equal(put.json.steps[1].name, 'Delay');
  assert.equal(put.json.steps[1].config.seconds, 0);
  assert.equal(put.json.webhookToken, wf.webhookToken);
  assert.equal(put.json.id, wf.id);
  assert.equal(put.json.extra, undefined);

  const got = await t.api('GET', `/api/workflows/${wf.id}`);
  assert.deepEqual(got.json, put.json);

  const list = await t.api('GET', '/api/workflows');
  const item = list.json.find((w) => w.id === wf.id);
  assert.equal(item.lastRun, null);

  const run = await t.api('POST', `/api/workflows/${wf.id}/run`, { payload: { body: { x: 'hey' } } });
  assert.equal(run.status, 200);
  assert.equal(run.json.status, 'success');
  assert.equal(run.json.test, true);
  assert.equal(run.json.steps[0].output.value, 'HEY');

  const list2 = await t.api('GET', '/api/workflows');
  assert.equal(list2.json.find((w) => w.id === wf.id).lastRun.id, run.json.id);
  assert.deepEqual((await t.api('GET', `/api/workflows/${wf.id}`)).json.sample, { body: { x: 'hey' } });

  // Run without payload falls back to the stored sample.
  const again = await t.api('POST', `/api/workflows/${wf.id}/run`);
  assert.equal(again.json.steps[0].output.value, 'HEY');

  const stepTest = await t.api('POST', `/api/workflows/${wf.id}/test-step/${put.json.steps[0].id}`, { payload: { body: { x: 'one' } } });
  assert.equal(stepTest.status, 200);
  assert.equal(stepTest.json.steps.length, 1);
  assert.equal(stepTest.json.steps[0].output.value, 'ONE');
  assert.equal((await t.api('POST', `/api/workflows/${wf.id}/test-step/st_nothere`, {})).status, 404);

  const runs = await t.api('GET', `/api/runs?workflowId=${wf.id}&limit=2`);
  assert.equal(runs.json.length, 2);
  assert.equal(runs.json[0].id, stepTest.json.id);
  const one = await t.api('GET', `/api/runs/${run.json.id}`);
  assert.equal(one.json.id, run.json.id);

  const del = await t.api('DELETE', `/api/workflows/${wf.id}`);
  assert.deepEqual(del.json, { ok: true });
  assert.equal((await t.api('GET', `/api/workflows/${wf.id}`)).status, 404);
  assert.equal((await t.api('GET', `/api/runs/${run.json.id}`)).status, 404);
  assert.deepEqual((await t.api('GET', `/api/runs?workflowId=${wf.id}`)).json, []);
});

test('manual trigger samplePayload is used when there is no sample', async () => {
  const wf = (await t.api('POST', '/api/workflows', {})).json;
  assert.equal(wf.name, 'Untitled workflow');
  await t.api('PUT', `/api/workflows/${wf.id}`, {
    trigger: { type: 'manual', config: { samplePayload: '{"who":"sam"}' } },
    steps: [{ type: 'formatter', config: { operation: 'titlecase', input: '{{trigger.who}}' } }],
  });
  const run = await t.api('POST', `/api/workflows/${wf.id}/run`, {});
  assert.equal(run.json.steps[0].output.value, 'Sam');
});

test('API validation errors return {error} with 400/404', async () => {
  const wf = (await t.api('POST', '/api/workflows', {})).json;
  const cases = [
    { name: 5 },
    { enabled: 'yes' },
    { trigger: { type: 'cron' } },
    { trigger: { type: 'schedule', config: { everyMinutes: 0 } } },
    { steps: {} },
    { steps: [{ type: 'eval' }] },
    { steps: [{ type: 'http', config: { method: 'TRACE' } }] },
    { steps: [{ type: 'filter', config: { conditions: [{ left: 'a', op: 'regex', right: 'b' }] } }] },
    [1, 2],
  ];
  for (const body of cases) {
    const r = await t.api('PUT', `/api/workflows/${wf.id}`, body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(typeof r.json.error, 'string');
  }
  const bad = await fetch(`${t.base}/api/workflows/${wf.id}`, {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{not json',
  });
  assert.equal(bad.status, 400);
  assert.ok((await bad.json()).error);
  assert.equal((await t.api('GET', '/api/workflows/wf_missing')).status, 404);
  assert.equal((await t.api('GET', '/api/nothing')).status, 404);
  assert.equal((await t.api('GET', '/api/runs?limit=abc')).status, 400);
  // Unchanged after the bad requests.
  assert.equal((await t.api('GET', `/api/workflows/${wf.id}`)).json.updatedAt, wf.updatedAt);
});

test('cross-site and rebinding requests to the API are refused', async () => {
  const r1 = await raw('POST', '/api/workflows', { headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r1.status, 403);
  const r2 = await raw('GET', '/api/workflows', { headers: { host: 'evil.example:3210' } });
  assert.equal(r2.status, 403);
});

test('request bodies over 1 MB are rejected', async () => {
  const big = JSON.stringify({ name: 'x'.repeat(1024 * 1024 + 10) });
  const r = await fetch(`${t.base}/api/workflows`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: big });
  assert.equal(r.status, 413);
  assert.match((await r.json()).error, /1 MB/);

  const wf = (await t.api('POST', '/api/workflows', {})).json;
  await t.api('PUT', `/api/workflows/${wf.id}`, { enabled: true, trigger: { type: 'webhook' } });
  const h = await fetch(`${t.base}/hooks/${wf.webhookToken}`, { method: 'POST', body: 'y'.repeat(1024 * 1024 + 1) });
  assert.equal(h.status, 413);
  // Server still healthy.
  assert.equal((await t.api('GET', '/api/meta')).status, 200);
});

test('webhook: 202 and the run is recorded in the background', async () => {
  const wf = (await t.api('POST', '/api/workflows', { name: 'hook' })).json;
  const put = await t.api('PUT', `/api/workflows/${wf.id}`, {
    enabled: true,
    trigger: { type: 'webhook', config: {} },
    steps: [
      { type: 'formatter', config: { operation: 'uppercase', input: '{{trigger.body.name}}' } },
      { type: 'storage', config: { action: 'increment', key: 'hook-count' } },
    ],
  });
  assert.equal(put.status, 200);

  const res = await fetch(`${t.base}/hooks/${wf.webhookToken}?src=test&src=again`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'a=b', authorization: 'Bearer x', 'x-sig': 's' },
    body: JSON.stringify({ name: 'grace' }),
  });
  assert.equal(res.status, 202);
  const ack = await res.json();
  assert.equal(ack.ok, true);
  assert.match(ack.runId, /^run_/);

  const run = await waitFor(async () => {
    const r = await t.api('GET', `/api/runs/${ack.runId}`);
    return r.status === 200 && r.json.status !== 'running' ? r.json : null;
  });
  assert.equal(run.status, 'success');
  assert.equal(run.test, false);
  assert.equal(run.trigger.type, 'webhook');
  const p = run.trigger.payload;
  assert.equal(p.method, 'POST');
  assert.deepEqual(p.query, { src: ['test', 'again'] });
  assert.deepEqual(p.body, { name: 'grace' });
  assert.equal(p.headers['x-sig'], 's');
  assert.equal(p.headers.cookie, undefined);
  assert.equal(p.headers.authorization, undefined);
  assert.equal(run.steps[0].output.value, 'GRACE');
  assert.deepEqual(run.steps[1].output, { key: 'hook-count', value: 1 });
  assert.deepEqual((await t.api('GET', `/api/workflows/${wf.id}`)).json.sample, p);

  // Form bodies and raw text.
  const form = await fetch(`${t.base}/hooks/${wf.webhookToken}`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'name=lin&x=1',
  });
  const formAck = await form.json();
  const formRun = await waitFor(async () => {
    const r = await t.api('GET', `/api/runs/${formAck.runId}`);
    return r.json.status !== 'running' ? r.json : null;
  });
  assert.deepEqual(formRun.trigger.payload.body, { name: 'lin', x: '1' });
  assert.equal(formRun.steps[0].output.value, 'LIN');

  const text = await fetch(`${t.base}/hooks/${wf.webhookToken}`, { method: 'PUT', headers: { 'content-type': 'text/plain' }, body: 'hello' });
  const textAck = await text.json();
  const textRun = await waitFor(async () => {
    const r = await t.api('GET', `/api/runs/${textAck.runId}`);
    return r.json.status !== 'running' ? r.json : null;
  });
  assert.equal(textRun.trigger.payload.body, 'hello');
  assert.equal(textRun.trigger.payload.method, 'PUT');
});

test('webhook: disabled workflow and unknown token give 404', async () => {
  const wf = (await t.api('POST', '/api/workflows', {})).json;
  await t.api('PUT', `/api/workflows/${wf.id}`, { enabled: false, trigger: { type: 'webhook' } });
  const r = await fetch(`${t.base}/hooks/${wf.webhookToken}`, { method: 'POST', body: '{}' });
  assert.equal(r.status, 404);
  assert.ok((await r.json()).error);
  assert.equal((await fetch(`${t.base}/hooks/${'0'.repeat(24)}`)).status, 404);
  assert.equal((await fetch(`${t.base}/hooks/not-a-token`)).status, 404);
  const runs = await t.api('GET', `/api/runs?workflowId=${wf.id}`);
  assert.deepEqual(runs.json, []);
});
