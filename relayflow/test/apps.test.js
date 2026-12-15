import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startApp } from './helpers.js';
import { APP_BASE_URLS, getAppsMeta, runAppStep } from '../lib/apps.js';

// ---------------------------------------------------------------- fake services

const SECRETS = {
  slack: { webhookUrl: 'https://hooks.slack.com/services/T0/B0/SECRETslackXYZ' },
  discord: { webhookUrl: 'https://discord.com/api/webhooks/42/SECRETdiscordXYZ' },
  telegram: { botToken: '123456:SECRET-telegram-token-abc' },
  airtable: { token: 'patSECRETairtable0001' },
  notion: { token: 'ntn_SECRETnotion0002' },
  github: { token: 'github_pat_SECRETgithub0003' },
  anthropic: { apiKey: 'sk-ant-SECRETanthropic0004' },
  resend: { apiKey: 're_SECRETresend0005', from: 'Acme <hello@acme.test>' },
};
const SECRET_STRINGS = Object.values(SECRETS).flatMap((c) => Object.entries(c))
  .filter(([k]) => k !== 'from').map(([, v]) => v);
// The secret part of webhook URLs (the path) must not leak either.
const SECRET_PARTS = [...SECRET_STRINGS, 'SECRETslackXYZ', 'SECRETdiscordXYZ', 'SECRET-telegram-token-abc'];

let srv;
let fakeBase;
let seen = [];
/** When set, the next request gets this response instead of the normal one. */
let failNext = null;
const savedBase = { ...APP_BASE_URLS };

function reply(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function route(req, body, res) {
  const { method, url } = req;
  const p = url.split('?')[0];
  if (p === '/services/T0/B0/SECRETslackXYZ' && method === 'POST') return reply(res, 200, 'ok', 'text/plain');
  if (p === '/api/webhooks/42/SECRETdiscordXYZ') {
    if (method === 'GET') return reply(res, 200, { id: '42', name: 'Alerts', token: 'SECRETdiscordXYZ' });
    if (method === 'POST') { res.writeHead(204); return res.end(); }
  }
  if (p === `/bot${SECRETS.telegram.botToken}/getMe`) return reply(res, 200, { ok: true, result: { id: 1, is_bot: true, username: 'relaybot' } });
  if (p === `/bot${SECRETS.telegram.botToken}/sendMessage`) {
    const b = JSON.parse(body);
    return reply(res, 200, { ok: true, result: { message_id: 5, chat: { id: b.chat_id }, text: b.text } });
  }
  if (p === '/v0/meta/whoami') return reply(res, 200, { id: 'usr1', email: 'ada@example.com' });
  if (p === '/v0/appBASE/Leads%20Table' && method === 'POST') {
    return reply(res, 200, { id: 'rec1', createdTime: '2026-01-01T00:00:00.000Z', fields: JSON.parse(body).fields });
  }
  if (p === '/v0/appBASE/Leads%20Table' && method === 'GET') return reply(res, 200, { records: [{ id: 'rec1', fields: {} }], offset: 'x' });
  if (p === '/v1/users/me') return reply(res, 200, { object: 'user', name: 'Relay integration', type: 'bot' });
  if (p === '/v1/pages' && method === 'POST') return reply(res, 200, { object: 'page', id: 'page1', url: 'https://notion.so/page1' });
  if (p === '/user') return reply(res, 200, { login: 'octocat', id: 1 });
  if (p === '/repos/octo/hello/issues' && method === 'POST') return reply(res, 201, { number: 7, title: JSON.parse(body).title });
  if (p === '/v1/models') return reply(res, 200, { data: [{ id: 'claude-opus-5-5' }, { id: 'claude-sonnet-5-5' }] });
  if (p === '/v1/messages' && method === 'POST') {
    return reply(res, 200, {
      id: 'msg1', type: 'message', role: 'assistant',
      content: [{ type: 'text', text: 'Hello ' }, { type: 'text', text: 'there' }],
      stop_reason: 'end_turn', usage: { input_tokens: 3, output_tokens: 2 },
    });
  }
  if (p === '/domains') return reply(res, 200, { data: [{ id: 'd1', name: 'acme.test' }] });
  if (p === '/emails' && method === 'POST') return reply(res, 200, { id: 'email_1' });
  return reply(res, 404, { message: `no route ${method} ${p}` });
}

before(async () => {
  srv = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body, json: body ? safeJson(body) : undefined });
      if (failNext) {
        const f = failNext;
        failNext = null;
        return reply(res, f.status, f.body, typeof f.body === 'string' ? 'text/plain' : 'application/json');
      }
      route(req, body, res);
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  fakeBase = `http://127.0.0.1:${srv.address().port}`;
  for (const k of Object.keys(APP_BASE_URLS)) APP_BASE_URLS[k] = fakeBase;
  t = await startApp();
  for (const app of Object.keys(SECRETS)) conns[app] = await connect(app);
});
after(async () => {
  await t.stop();
  Object.assign(APP_BASE_URLS, savedBase);
  srv.closeAllConnections();
  srv.close();
});
beforeEach(() => {
  seen = [];
  failNext = null;
});

function safeJson(s) {
  try { return JSON.parse(s); } catch { return undefined; }
}

function assertNoSecrets(text, where) {
  for (const s of SECRET_PARTS) assert.ok(!String(text).includes(s), `${where} leaks ${s}`);
}

// ---------------------------------------------------------------- helpers over the API

let t;

async function connect(app, name) {
  const r = await t.api('POST', '/api/connections', { app, name, credentials: SECRETS[app] });
  assert.equal(r.status, 201, r.text);
  assertNoSecrets(r.text, 'POST /api/connections');
  return r.json;
}

async function workflowWith(steps, payload = {}) {
  const wf = (await t.api('POST', '/api/workflows', { name: `wf ${Math.random()}` })).json;
  const r = await t.api('PUT', `/api/workflows/${wf.id}`, {
    trigger: { type: 'manual', config: { samplePayload: JSON.stringify(payload) } },
    steps,
  });
  assert.equal(r.status, 200, r.text);
  return r.json;
}

async function runApp(app, action, connectionId, fields, payload) {
  const wf = await workflowWith([{ type: 'app', config: { app, action, connectionId, ...fields } }], payload);
  const r = await t.api('POST', `/api/workflows/${wf.id}/run`, {});
  assert.equal(r.status, 200, r.text);
  assertNoSecrets(r.text, `run of ${app}.${action}`);
  const stored = await t.api('GET', `/api/runs/${r.json.id}`);
  assertNoSecrets(stored.text, `GET /api/runs/:id for ${app}.${action}`);
  return { wf, run: r.json, step: r.json.steps[0] };
}

const conns = {};

// ---------------------------------------------------------------- catalog

test('meta lists the 8 starter apps with their actions', async () => {
  const r = await t.api('GET', '/api/meta');
  assert.equal(r.status, 200);
  const apps = r.json.apps;
  assert.deepEqual(apps.map((a) => a.app), ['slack', 'discord', 'telegram', 'airtable', 'notion', 'github', 'anthropic', 'resend']);
  const colors = new Set(apps.map((a) => a.color));
  assert.equal(colors.size, 8);
  for (const a of apps) {
    assert.match(a.color, /^#[0-9a-f]{6}$/i);
    assert.match(a.helpUrl, /^https:\/\//);
    assert.ok(a.credentialFields.length > 0);
    for (const f of a.credentialFields) assert.ok(['secret', 'text'].includes(f.kind));
    for (const x of a.actions) {
      assert.equal(typeof x.browser, 'boolean');
      assert.ok(Array.isArray(x.fields));
    }
  }
  const byApp = Object.fromEntries(apps.map((a) => [a.app, a]));
  assert.equal(byApp.slack.canTest, false);
  for (const name of ['slack', 'notion', 'resend']) assert.equal(byApp[name].actions[0].browser, false, name);
  assert.deepEqual(byApp.airtable.actions.map((x) => x.action), ['create_record', 'find_records']);
  assert.deepEqual(byApp.anthropic.actions[0].fields.find((f) => f.key === 'model').options.map((o) => o.value),
    ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5']);
  assert.deepEqual(byApp.resend.credentialFields.map((f) => f.key), ['apiKey', 'from']);
  assert.deepEqual(getAppsMeta(), apps);
});

// ---------------------------------------------------------------- actions

test('slack send_message posts {text} to the webhook path', async () => {
  const { step } = await runApp('slack', 'send_message', conns.slack.id, { text: 'Hi {{trigger.name}}' }, { name: 'Ada' });
  assert.equal(step.status, 'success', step.error);
  assert.deepEqual(step.output, { ok: true });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/services/T0/B0/SECRETslackXYZ');
  assert.match(seen[0].headers['content-type'], /application\/json/);
  assert.deepEqual(seen[0].json, { text: 'Hi Ada' });
  assert.deepEqual(step.input, { app: 'slack', action: 'send_message', connectionId: conns.slack.id, text: 'Hi Ada' });
});

test('discord send_message posts {content, username}', async () => {
  const { step } = await runApp('discord', 'send_message', conns.discord.id, { content: 'Order 5', username: 'Bot' });
  assert.equal(step.status, 'success', step.error);
  assert.deepEqual(step.output, { ok: true });
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/api/webhooks/42/SECRETdiscordXYZ');
  assert.deepEqual(seen[0].json, { content: 'Order 5', username: 'Bot' });
  seen = [];
  await runApp('discord', 'send_message', conns.discord.id, { content: 'No name' });
  assert.deepEqual(seen[0].json, { content: 'No name' });
});

test('telegram send_message calls sendMessage and returns the message', async () => {
  const { step } = await runApp('telegram', 'send_message', conns.telegram.id, { chatId: '99', text: '*hi*', parseMode: 'Markdown' });
  assert.equal(step.status, 'success', step.error);
  assert.deepEqual(step.output, { message_id: 5, chat: { id: '99' }, text: '*hi*' });
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, `/bot${SECRETS.telegram.botToken}/sendMessage`);
  assert.deepEqual(seen[0].json, { chat_id: '99', text: '*hi*', parse_mode: 'Markdown' });
  seen = [];
  await runApp('telegram', 'send_message', conns.telegram.id, { chatId: '99', text: 'plain' });
  assert.deepEqual(seen[0].json, { chat_id: '99', text: 'plain' });
});

test('airtable create_record and find_records', async () => {
  let { step } = await runApp('airtable', 'create_record', conns.airtable.id, {
    baseId: 'appBASE', table: 'Leads Table', fields: [{ key: 'Email', value: '{{trigger.email}}' }, { key: '', value: 'x' }],
  }, { email: 'a@b.c' });
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/v0/appBASE/Leads%20Table');
  assert.equal(seen[0].headers.authorization, `Bearer ${SECRETS.airtable.token}`);
  assert.deepEqual(seen[0].json, { fields: { Email: 'a@b.c' }, typecast: true });
  assert.equal(step.output.id, 'rec1');
  assert.deepEqual(step.output.fields, { Email: 'a@b.c' });

  seen = [];
  ({ step } = await runApp('airtable', 'find_records', conns.airtable.id, {
    baseId: 'appBASE', table: 'Leads Table', formula: "{Email} = 'x'", maxRecords: 5,
  }));
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'GET');
  const u = new URL(seen[0].url, 'http://x');
  assert.equal(u.pathname, '/v0/appBASE/Leads%20Table');
  assert.equal(u.searchParams.get('filterByFormula'), "{Email} = 'x'");
  assert.equal(u.searchParams.get('maxRecords'), '5');
  assert.equal(seen[0].headers.authorization, `Bearer ${SECRETS.airtable.token}`);
  assert.deepEqual(step.output, { records: [{ id: 'rec1', fields: {} }] });
});

test('notion create_page builds title, text properties and a paragraph', async () => {
  const dbId = '0123456789abcdef0123456789abcdef';
  const { step } = await runApp('notion', 'create_page', conns.notion.id, {
    databaseId: `https://www.notion.so/ws/My-DB-${dbId}?v=1`, title: 'Ada', titleProperty: '',
    properties: [{ key: 'Email', value: 'a@b.c' }], content: 'Hello',
  });
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/v1/pages');
  assert.equal(seen[0].headers.authorization, `Bearer ${SECRETS.notion.token}`);
  assert.equal(seen[0].headers['notion-version'], '2022-06-28');
  assert.deepEqual(seen[0].json, {
    parent: { database_id: dbId },
    properties: {
      Email: { rich_text: [{ type: 'text', text: { content: 'a@b.c' } }] },
      Name: { title: [{ type: 'text', text: { content: 'Ada' } }] },
    },
    children: [{ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: 'Hello' } }] } }],
  });
  assert.equal(step.output.id, 'page1');
});

test('github create_issue', async () => {
  const { step } = await runApp('github', 'create_issue', conns.github.id, {
    owner: 'octo', repo: 'hello', title: 'Bug', body: 'Details', labels: 'bug, , form',
  });
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/repos/octo/hello/issues');
  assert.equal(seen[0].headers.authorization, `Bearer ${SECRETS.github.token}`);
  assert.equal(seen[0].headers.accept, 'application/vnd.github+json');
  assert.equal(seen[0].headers['x-github-api-version'], '2022-11-28');
  assert.deepEqual(seen[0].json, { title: 'Bug', body: 'Details', labels: ['bug', 'form'] });
  assert.deepEqual(step.output, { number: 7, title: 'Bug' });
});

test('anthropic generate_text', async () => {
  const { step } = await runApp('anthropic', 'generate_text', conns.anthropic.id, {
    model: 'claude-haiku-5-5', prompt: 'Say hi', system: 'Be brief', maxTokens: 50,
  });
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/v1/messages');
  assert.equal(seen[0].headers['x-api-key'], SECRETS.anthropic.apiKey);
  assert.equal(seen[0].headers['anthropic-version'], '2023-06-01');
  assert.equal(seen[0].headers['anthropic-dangerous-direct-browser-access'], undefined);
  assert.deepEqual(seen[0].json, {
    model: 'claude-haiku-5-5', max_tokens: 50, system: 'Be brief', messages: [{ role: 'user', content: 'Say hi' }],
  });
  assert.deepEqual(step.output, { text: 'Hello there', stopReason: 'end_turn', usage: { input_tokens: 3, output_tokens: 2 } });
  // maxTokens defaults to 1024
  seen = [];
  await runApp('anthropic', 'generate_text', conns.anthropic.id, { prompt: 'x' });
  assert.equal(seen[0].json.max_tokens, 1024);
  assert.equal(seen[0].json.system, undefined);
});

test('resend send_email', async () => {
  const { step } = await runApp('resend', 'send_email', conns.resend.id, {
    to: 'a@b.c, d@e.f', subject: 'Hi', text: 'Body', html: '<p>Body</p>',
  });
  assert.equal(step.status, 'success', step.error);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].url, '/emails');
  assert.equal(seen[0].headers.authorization, `Bearer ${SECRETS.resend.apiKey}`);
  assert.deepEqual(seen[0].json, {
    from: 'Acme <hello@acme.test>', to: ['a@b.c', 'd@e.f'], subject: 'Hi', text: 'Body', html: '<p>Body</p>',
  });
  assert.deepEqual(step.output, { id: 'email_1' });
});

// ---------------------------------------------------------------- errors

const ERRORS = [
  ['slack', 'send_message', { text: 'x' }, 403, 'invalid_token', 'invalid_token'],
  ['discord', 'send_message', { content: 'x' }, 404, { message: 'Unknown Webhook', code: 10015 }, 'Unknown Webhook'],
  ['telegram', 'send_message', { chatId: '1', text: 'x' }, 400,
    { ok: false, error_code: 400, description: `Bad Request: chat not found for bot${SECRETS.telegram.botToken}` }, 'Bad Request: chat not found'],
  ['airtable', 'create_record', { baseId: 'appBASE', table: 'T' }, 422,
    { error: { type: 'INVALID_VALUE_FOR_COLUMN', message: `Field "Age" cannot accept "x" (token ${SECRETS.airtable.token})` } }, 'Field "Age" cannot accept'],
  ['notion', 'create_page', { databaseId: 'abc', title: 'x' }, 400,
    { object: 'error', status: 400, code: 'validation_error', message: 'Name is not a property that exists.' }, 'Name is not a property'],
  ['github', 'create_issue', { owner: 'o', repo: 'r', title: 'x' }, 422,
    { message: 'Validation Failed', errors: [{ resource: 'Issue', field: 'title', code: 'missing_field' }] }, 'Validation Failed (Issue title missing_field)'],
  ['anthropic', 'generate_text', { prompt: 'x' }, 401,
    { type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key ${SECRETS.anthropic.apiKey}` } }, 'invalid x-api-key'],
  ['resend', 'send_email', { to: 'a@b.c', subject: 's', text: 't' }, 422,
    { statusCode: 422, name: 'validation_error', message: 'Invalid `to` field.' }, 'Invalid `to` field.'],
];

for (const [app, action, fields, status, body, expected] of ERRORS) {
  test(`${app}: non-2xx is a step error with the service message and no credential`, async () => {
    failNext = { status, body };
    const { run, step } = await runApp(app, action, conns[app].id, fields);
    assert.equal(run.status, 'error');
    assert.equal(step.status, 'error');
    assert.ok(step.error.includes(expected), `${step.error} should include ${expected}`);
    assert.ok(step.error.includes(String(status)), step.error);
    assert.equal(step.output, null);
  });
}

test('telegram ok:false with 200 is still an error', async () => {
  failNext = { status: 200, body: { ok: false, description: 'Forbidden: bot was blocked by the user' } };
  const { step } = await runApp('telegram', 'send_message', conns.telegram.id, { chatId: '1', text: 'x' });
  assert.equal(step.status, 'error');
  assert.match(step.error, /bot was blocked/);
});

test('empty connectionId is a "Choose a connection" step error; required fields are checked', async () => {
  let { step } = await runApp('slack', 'send_message', '', { text: 'x' });
  assert.equal(step.status, 'error');
  assert.equal(step.error, 'Choose a connection');
  assert.equal(seen.length, 0);
  ({ step } = await runApp('slack', 'send_message', conns.slack.id, { text: '' }));
  assert.equal(step.error, 'Message is required');
  assert.equal(seen.length, 0);
});

test('runAppStep never sees credentials in its input and scrubs echoed secrets from output', async () => {
  const store = t.app.store;
  failNext = { status: 200, body: { ok: true, result: { echoed: `token ${SECRETS.telegram.botToken}` } } };
  const out = await runAppStep(
    { app: 'telegram', action: 'send_message', connectionId: conns.telegram.id, chatId: '1', text: 'x' },
    { store },
  );
  assert.equal(out.echoed, 'token ••••');
});

// ---------------------------------------------------------------- connection tests

const TESTS = [
  ['discord', 'GET', '/api/webhooks/42/SECRETdiscordXYZ', null, 'Connected to webhook "Alerts"'],
  ['telegram', 'GET', `/bot${SECRETS.telegram.botToken}/getMe`, null, 'Connected as @relaybot'],
  ['airtable', 'GET', '/v0/meta/whoami', ['authorization', `Bearer ${SECRETS.airtable.token}`], 'Connected as ada@example.com'],
  ['notion', 'GET', '/v1/users/me', ['authorization', `Bearer ${SECRETS.notion.token}`], 'Connected as Relay integration'],
  ['github', 'GET', '/user', ['authorization', `Bearer ${SECRETS.github.token}`], 'Connected as @octocat'],
  ['anthropic', 'GET', '/v1/models', ['x-api-key', SECRETS.anthropic.apiKey], 'Connected (2 models available)'],
  ['resend', 'GET', '/domains', ['authorization', `Bearer ${SECRETS.resend.apiKey}`], 'Connected (1 domain)'],
];

for (const [app, method, path, header, message] of TESTS) {
  test(`${app}: connection test success and failure`, async () => {
    const c = await connect(app, `test ${app}`);
    let r = await t.api('POST', `/api/connections/${c.id}/test`);
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(r.json, { ok: true, message });
    assert.equal(seen[0].method, method);
    assert.equal(seen[0].url, path);
    if (header) assert.equal(seen[0].headers[header[0]], header[1]);
    let listed = (await t.api('GET', '/api/connections')).json.find((x) => x.id === c.id);
    assert.equal(listed.lastTest.ok, true);
    assert.equal(listed.lastTest.message, message);
    assert.ok(listed.lastTest.at);

    const secret = Object.values(SECRETS[app])[0];
    failNext = { status: 401, body: { message: `Bad credentials ${secret}`, description: `Unauthorized ${secret}`, error: { message: `Unauthorized ${secret}` } } };
    r = await t.api('POST', `/api/connections/${c.id}/test`);
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, false);
    assert.match(r.json.message, /401/);
    assertNoSecrets(r.text, `${app} failed test`);
    listed = (await t.api('GET', '/api/connections')).json.find((x) => x.id === c.id);
    assert.equal(listed.lastTest.ok, false);
    await t.api('DELETE', `/api/connections/${c.id}`);
  });
}

test('resend test accepts send-only keys', async () => {
  failNext = { status: 401, body: { statusCode: 401, name: 'restricted_api_key', message: 'This API key is restricted to only send emails' } };
  const r = await t.api('POST', `/api/connections/${conns.resend.id}/test`);
  assert.deepEqual(r.json, { ok: true, message: 'Connected (key can only send emails)' });
});

test('slack connections cannot be tested', async () => {
  const r = await t.api('POST', `/api/connections/${conns.slack.id}/test`);
  assert.equal(r.status, 400);
  assert.equal(seen.length, 0);
});

// ---------------------------------------------------------------- connections API

test('connections are masked in every endpoint', async () => {
  const list = await t.api('GET', '/api/connections');
  assert.equal(list.status, 200);
  assertNoSecrets(list.text, 'GET /api/connections');
  const tg = list.json.find((c) => c.id === conns.telegram.id);
  assert.deepEqual(tg.credentials, { botToken: '••••-abc' });
  assert.equal(tg.name, 'Telegram');
  assert.deepEqual(Object.keys(tg).sort(), ['app', 'createdAt', 'credentials', 'id', 'lastTest', 'name', 'updatedAt']);

  const one = await t.api('GET', `/api/connections/${conns.github.id}`);
  assertNoSecrets(one.text, 'GET /api/connections/:id');
  assert.deepEqual(one.json.credentials, { token: '••••0003' });

  const put = await t.api('PUT', `/api/connections/${conns.github.id}`, { name: 'Work' });
  assert.equal(put.status, 200);
  assertNoSecrets(put.text, 'PUT /api/connections/:id');
  assert.equal(put.json.name, 'Work');

  const created = await t.api('POST', '/api/connections', { app: 'anthropic', credentials: { apiKey: 'short' } });
  assert.equal(created.status, 201);
  assert.deepEqual(created.json.credentials, { apiKey: '••••' }); // short values are masked entirely
  assert.ok(!created.text.includes('short'));
  await t.api('DELETE', `/api/connections/${created.json.id}`);

  const meta = await t.api('GET', '/api/meta');
  assertNoSecrets(meta.text, 'GET /api/meta');
  const wfs = await t.api('GET', '/api/workflows');
  assertNoSecrets(wfs.text, 'GET /api/workflows');
});

test('credential validation on create', async () => {
  let r = await t.api('POST', '/api/connections', { app: 'nope', credentials: {} });
  assert.equal(r.status, 400);
  r = await t.api('POST', '/api/connections', { app: 'telegram', credentials: {} });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /Bot token is required/);
  r = await t.api('POST', '/api/connections', { app: 'slack', credentials: { webhookUrl: 'https://evil.example/services/x' } });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /hooks\.slack\.com/);
  r = await t.api('POST', '/api/connections', { app: 'resend', credentials: { apiKey: 're_x', from: 'nobody' } });
  assert.equal(r.status, 400);
  r = await t.api('POST', '/api/connections', { app: 'github', credentials: { token: 123 } });
  assert.equal(r.status, 400);
});

test('PUT keeps credentials when keys are omitted or empty, replaces them when given', async () => {
  const c = await connect('resend', 'mail');
  const id = c.id;
  const stored = () => t.app.store.getConnection(id);
  stored().lastTest = { ok: true, message: 'x', at: 'now' };

  let r = await t.api('PUT', `/api/connections/${id}`, { name: 'Renamed' });
  assert.equal(r.status, 200);
  assert.deepEqual(stored().credentials, SECRETS.resend);
  assert.equal(stored().name, 'Renamed');
  assert.ok(stored().lastTest, 'lastTest kept when credentials unchanged');

  r = await t.api('PUT', `/api/connections/${id}`, { credentials: { apiKey: '', from: '' } });
  assert.equal(r.status, 200);
  assert.deepEqual(stored().credentials, SECRETS.resend);

  r = await t.api('PUT', `/api/connections/${id}`, { credentials: { from: 'New <new@acme.test>' } });
  assert.equal(r.status, 200);
  assert.deepEqual(stored().credentials, { apiKey: SECRETS.resend.apiKey, from: 'New <new@acme.test>' });
  assert.equal(stored().lastTest, null, 'lastTest cleared when credentials change');

  r = await t.api('PUT', `/api/connections/${id}`, { credentials: { apiKey: 're_NEWKEY000000000' } });
  assert.equal(stored().credentials.apiKey, 're_NEWKEY000000000');
  assert.equal(r.json.credentials.apiKey, '••••0000');

  r = await t.api('PUT', `/api/connections/${id}`, { credentials: 'nope' });
  assert.equal(r.status, 400);
  assert.equal((await t.api('PUT', '/api/connections/cn_missing', {})).status, 404);
  await t.api('DELETE', `/api/connections/${id}`);
});

test('deleting a connection in use is a 400 listing the workflows', async () => {
  const c = await connect('github', 'to delete');
  const wf = (await t.api('POST', '/api/workflows', { name: 'Issue bot' })).json;
  await t.api('PUT', `/api/workflows/${wf.id}`, {
    steps: [{ type: 'app', config: { app: 'github', action: 'create_issue', connectionId: c.id, owner: 'o', repo: 'r', title: 't' } }],
  });
  let r = await t.api('DELETE', `/api/connections/${c.id}`);
  assert.equal(r.status, 400);
  assert.match(r.json.error, /Issue bot/);
  assert.ok(t.app.store.getConnection(c.id));

  await t.api('PUT', `/api/workflows/${wf.id}`, { steps: [] });
  r = await t.api('DELETE', `/api/connections/${c.id}`);
  assert.deepEqual(r.json, { ok: true });
  assert.equal(t.app.store.getConnection(c.id), null);
  assert.equal((await t.api('DELETE', `/api/connections/${c.id}`)).status, 404);
});

// ---------------------------------------------------------------- workflow validation

test('PUT /api/workflows validates app steps', async () => {
  const wf = (await t.api('POST', '/api/workflows', {})).json;
  const put = (steps) => t.api('PUT', `/api/workflows/${wf.id}`, { steps });

  let r = await put([{ type: 'app', config: { app: 'myspace', action: 'x' } }]);
  assert.equal(r.status, 400);
  assert.match(r.json.error, /app must be one of/);
  r = await put([{ type: 'app', config: { app: 'slack', action: 'nope' } }]);
  assert.equal(r.status, 400);
  assert.match(r.json.error, /action must be one of: send_message/);
  r = await put([{ type: 'app', config: { app: 'slack', action: 'send_message', connectionId: 'cn_missing' } }]);
  assert.equal(r.status, 400);
  r = await put([{ type: 'app', config: { app: 'slack', action: 'send_message', connectionId: conns.discord.id } }]);
  assert.equal(r.status, 400, 'connection of another app is rejected');
  r = await put([{ type: 'app', config: { app: 'telegram', action: 'send_message', parseMode: 'BBCode' } }]);
  assert.equal(r.status, 400);

  r = await put([{
    type: 'app',
    config: { app: 'telegram', action: 'send_message', connectionId: '', chatId: 5, extra: 'dropped', botToken: 'x' },
  }]);
  assert.equal(r.status, 200, r.text);
  const s = r.json.steps[0];
  assert.equal(s.name, 'Telegram: Send message');
  assert.deepEqual(s.config, {
    app: 'telegram', action: 'send_message', connectionId: '', chatId: '5', text: '', parseMode: 'none',
  });

  r = await put([{ type: 'app', name: 'Ping', config: { app: 'telegram', action: 'send_message', connectionId: conns.telegram.id } }]);
  assert.equal(r.status, 200);
  assert.equal(r.json.steps[0].name, 'Ping');
  assert.equal(r.json.steps[0].config.connectionId, conns.telegram.id);
});

test('credentials are not variables and never written into stored runs or db runs', async () => {
  const { run } = await runApp('telegram', 'send_message', conns.telegram.id, {
    chatId: '1', text: 'token={{connection.botToken}}{{credentials.botToken}}{{steps.0.botToken}}',
  });
  assert.equal(run.steps[0].status, 'success', run.steps[0].error);
  assert.equal(seen[0].json.text, 'token=');
  await t.app.store.flush();
  const db = JSON.parse(await readFile(join(t.dir, 'db.json'), 'utf8'));
  assert.ok(Array.isArray(db.connections) && db.connections.length > 0);
  assertNoSecrets(JSON.stringify(db.runs), 'db.json runs');
  assertNoSecrets(JSON.stringify(db.workflows), 'db.json workflows');
  const runs = await t.api('GET', '/api/runs?limit=1000');
  assertNoSecrets(runs.text, 'GET /api/runs');
});

test('test-step works for an app step', async () => {
  const wf = await workflowWith([
    { type: 'set', config: { fields: [{ key: 'msg', value: 'hey' }] } },
    { type: 'app', config: { app: 'slack', action: 'send_message', connectionId: conns.slack.id, text: '{{steps.1.msg}}' } },
  ]);
  const r = await t.api('POST', `/api/workflows/${wf.id}/test-step/${wf.steps[1].id}`, {});
  assert.equal(r.json.status, 'success');
  assert.deepEqual(seen[0].json, { text: 'hey' });
  assertNoSecrets(r.text, 'test-step');
});
