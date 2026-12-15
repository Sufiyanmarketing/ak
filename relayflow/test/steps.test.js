import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { runStep, evaluateCondition, getMeta, normalizeConfig, stepDef } from '../lib/steps.js';
import { tempStore } from './helpers.js';

let srv;
let base;
const seen = [];

before(async () => {
  srv = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      if (req.url === '/json') {
        res.writeHead(200, { 'content-type': 'application/json', 'x-test': 'yes' });
        res.end(JSON.stringify({ id: 7, echo: body ? JSON.parse(body) : null }));
      } else if (req.url === '/text') {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('plain words');
      } else if (req.url === '/slow') {
        // never answers within the test
      } else {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end('{"error":"boom"}');
      }
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => {
  srv.closeAllConnections();
  srv.close();
});

test('filter: conditions and match modes', async () => {
  assert.equal(evaluateCondition({ left: 'abc', op: 'equals', right: 'abc' }), true);
  assert.equal(evaluateCondition({ left: 5, op: 'equals', right: '5' }), true);
  assert.equal(evaluateCondition({ left: 'a', op: 'not_equals', right: 'b' }), true);
  assert.equal(evaluateCondition({ left: 'hello world', op: 'contains', right: 'world' }), true);
  assert.equal(evaluateCondition({ left: ['x', 'y'], op: 'contains', right: 'y' }), true);
  assert.equal(evaluateCondition({ left: 'hello', op: 'not_contains', right: 'z' }), true);
  assert.equal(evaluateCondition({ left: 'hello', op: 'starts_with', right: 'he' }), true);
  assert.equal(evaluateCondition({ left: '10', op: 'gt', right: '9' }), true);
  assert.equal(evaluateCondition({ left: 'abc', op: 'gt', right: '1' }), false);
  assert.equal(evaluateCondition({ left: 2, op: 'lt', right: '3' }), true);
  assert.equal(evaluateCondition({ left: 'x', op: 'exists', right: '' }), true);
  assert.equal(evaluateCondition({ left: '', op: 'exists', right: '' }), false);
  assert.equal(evaluateCondition({ left: '', op: 'not_exists', right: '' }), true);

  const all = { match: 'all', conditions: [{ left: 'a', op: 'equals', right: 'a' }, { left: 'a', op: 'equals', right: 'b' }] };
  assert.deepEqual(await runStep('filter', all), { passed: false });
  assert.deepEqual(await runStep('filter', { ...all, match: 'any' }), { passed: true });
  assert.deepEqual(await runStep('filter', { match: 'all', conditions: [] }), { passed: true });
});

test('formatter: every operation', async () => {
  const f = (operation, input, arg1 = '', arg2 = '') => runStep('formatter', { operation, input, arg1, arg2 });
  assert.deepEqual(await f('uppercase', 'ada'), { value: 'ADA' });
  assert.deepEqual(await f('lowercase', 'ADA'), { value: 'ada' });
  assert.deepEqual(await f('trim', '  x  '), { value: 'x' });
  assert.deepEqual(await f('titlecase', 'ada LOVELACE-byron'), { value: 'Ada Lovelace-Byron' });
  assert.deepEqual(await f('replace', 'a-b-c', '-', '+'), { value: 'a+b+c' });
  assert.deepEqual(await f('split', 'a, b ,c', ','), { value: ['a', 'b', 'c'] });
  assert.deepEqual(await f('split', 'a|b', '|'), { value: ['a', 'b'] });
  assert.deepEqual(await f('number', '1,234.5'), { value: 1234.5 });
  await assert.rejects(f('number', 'abc'), /Cannot parse/);
  assert.deepEqual(await f('length', 'hello'), { value: 5 });
  assert.deepEqual(await f('length', [1, 2, 3]), { value: 3 });
  assert.deepEqual(await f('default', '', 'fallback'), { value: 'fallback' });
  assert.deepEqual(await f('default', 'given', 'fallback'), { value: 'given' });
});

test('set: builds nested objects and keeps raw values', async () => {
  const out = await runStep('set', {
    fields: [
      { key: 'a', value: '1' },
      { key: 'user.name', value: 'Ada' },
      { key: 'user.tags', value: ['x'] },
      { key: '', value: 'ignored' },
    ],
  });
  assert.deepEqual(out, { a: '1', user: { name: 'Ada', tags: ['x'] } });
  await assert.rejects(runStep('set', { fields: [{ key: '__proto__.polluted', value: 'x' }] }), /not allowed/);
  assert.equal({}.polluted, undefined);
});

test('delay: waits and validates range', async () => {
  const t0 = Date.now();
  assert.deepEqual(await runStep('delay', { seconds: 0.05 }), { waited: 0.05 });
  assert.ok(Date.now() - t0 >= 40);
  await assert.rejects(runStep('delay', { seconds: 61 }), /between 0 and 60/);
});

test('storage: set, get, increment', async () => {
  const { store, cleanup } = await tempStore();
  try {
    assert.deepEqual(await runStep('storage', { action: 'get', key: 'k' }, { store }), { key: 'k', value: null });
    assert.deepEqual(await runStep('storage', { action: 'set', key: 'k', value: 'v' }, { store }), { key: 'k', value: 'v' });
    assert.deepEqual(await runStep('storage', { action: 'get', key: 'k' }, { store }), { key: 'k', value: 'v' });
    assert.deepEqual(await runStep('storage', { action: 'increment', key: 'n', value: '' }, { store }), { key: 'n', value: 1 });
    assert.deepEqual(await runStep('storage', { action: 'increment', key: 'n', value: '5' }, { store }), { key: 'n', value: 6 });
    await assert.rejects(runStep('storage', { action: 'increment', key: 'k', value: '1' }, { store }), /not a number/);
    await assert.rejects(runStep('storage', { action: 'get', key: '' }, { store }), /Key is required/);
  } finally {
    await cleanup();
  }
});

test('http: POST JSON, parse JSON response', async () => {
  const out = await runStep('http', {
    method: 'POST',
    url: `${base}/json`,
    headers: [{ key: 'X-Custom', value: 'abc' }],
    bodyType: 'json',
    body: '{"hello":"world"}',
  });
  assert.equal(out.status, 200);
  assert.equal(out.ok, true);
  assert.equal(out.headers['x-test'], 'yes');
  assert.deepEqual(out.body, { id: 7, echo: { hello: 'world' } });
  const req = seen.at(-1);
  assert.equal(req.headers['x-custom'], 'abc');
  assert.equal(req.headers['content-type'], 'application/json');
});

test('http: raw object body and text response', async () => {
  await runStep('http', { method: 'PUT', url: `${base}/json`, headers: [], bodyType: 'json', body: { a: 1 } });
  assert.equal(seen.at(-1).body, '{"a":1}');
  const out = await runStep('http', { method: 'GET', url: `${base}/text`, headers: [], bodyType: 'none', body: '' });
  assert.equal(out.body, 'plain words');
});

test('http: non-2xx is an error unless allowErrors', async () => {
  await assert.rejects(
    runStep('http', { method: 'GET', url: `${base}/fail`, headers: [], bodyType: 'none' }),
    (err) => /HTTP 500/.test(err.message) && err.output.status === 500,
  );
  const out = await runStep('http', { method: 'GET', url: `${base}/fail`, headers: [], bodyType: 'none', allowErrors: true });
  assert.equal(out.status, 500);
  assert.equal(out.ok, false);
  assert.deepEqual(out.body, { error: 'boom' });
});

test('http: rejects bad URLs and invalid JSON bodies', async () => {
  await assert.rejects(runStep('http', { method: 'GET', url: 'file:///etc/passwd' }), /http:\/\/ or https:\/\//);
  await assert.rejects(runStep('http', { method: 'GET', url: 'not a url' }), /Invalid URL/);
  await assert.rejects(runStep('http', { method: 'GET', url: '' }), /URL is required/);
  await assert.rejects(
    runStep('http', { method: 'POST', url: `${base}/json`, bodyType: 'json', body: '{bad' }),
    /not valid JSON/,
  );
});

test('http: cancelled by signal', async () => {
  const ac = new AbortController();
  const p = runStep('http', { method: 'GET', url: `${base}/slow`, bodyType: 'none' }, { signal: ac.signal });
  setTimeout(() => ac.abort(), 50);
  await assert.rejects(p, /cancelled/);
});

test('meta catalog describes every field for a form renderer', () => {
  const meta = getMeta();
  assert.deepEqual(meta.triggers.map((t) => t.type), ['webhook', 'schedule', 'manual']);
  assert.deepEqual(meta.steps.map((s) => s.type), ['filter', 'http', 'formatter', 'set', 'delay', 'storage']);
  const kinds = new Set(['text', 'textarea', 'number', 'select', 'keyvalue', 'conditions', 'checkbox']);
  for (const entry of [...meta.triggers, ...meta.steps]) {
    assert.ok(entry.label && entry.description, entry.type);
    for (const f of entry.fields) {
      assert.ok(kinds.has(f.kind), `${entry.type}.${f.key}`);
      assert.ok(f.label, `${entry.type}.${f.key} label`);
      assert.ok('default' in f, `${entry.type}.${f.key} default`);
      if (f.kind === 'select') assert.ok(f.options.every((o) => o.value && o.label));
    }
  }
});

test('normalizeConfig fills defaults, drops unknown keys, rejects bad types', () => {
  const def = stepDef('http');
  const cfg = normalizeConfig(def, { url: 'https://x', junk: 1 }, 'c');
  assert.deepEqual(cfg, { method: 'POST', url: 'https://x', headers: [], bodyType: 'json', body: '', allowErrors: false });
  assert.throws(() => normalizeConfig(def, { method: 'TRACE' }, 'c'), /method must be one of/);
  assert.throws(() => normalizeConfig(def, { headers: 'x' }, 'c'), /headers/);
  assert.throws(() => normalizeConfig(stepDef('delay'), { seconds: 99 }, 'c'), /at most 60/);
});
