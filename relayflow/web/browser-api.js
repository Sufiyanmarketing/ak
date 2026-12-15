// Browser edition: answers the editor's /api/* requests inside the page, using the
// same engine and validation as the server. Webhook triggers need a server, so
// they are left out of the catalog here.

import { getMeta } from './steps.js';
import { newWorkflow, validateName, applyUpdate, resolveTestPayload, scheduleTick } from './workflows.js';
import { runWorkflow } from './engine.js';
import { Store } from './store.js';
import {
  getAppsMeta, newConnection, updateConnection, maskConnection, testConnection, workflowsUsingConnection,
} from './apps.js';
import { isPlainObject, HttpError } from './util.js';

const store = new Store();
const ready = store.load();

function browserMeta() {
  const meta = getMeta();
  meta.triggers = meta.triggers.filter((t) => t.type !== 'webhook');
  meta.apps = getAppsMeta();
  return meta;
}

function withLastRun(wf) {
  const r = store.lastRun(wf.id);
  return { ...wf, lastRun: r ? { id: r.id, status: r.status, startedAt: r.startedAt } : null };
}

async function handle(method, url, body) {
  await ready;
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[1] === 'meta' && parts.length === 2 && method === 'GET') return [200, browserMeta()];

  if (parts[1] === 'workflows') {
    if (parts.length === 2) {
      if (method === 'GET') return [200, store.listWorkflows().map(withLastRun)];
      if (method === 'POST') {
        if (!isPlainObject(body)) throw new HttpError(400, 'Request body must be a JSON object');
        const wf = newWorkflow(validateName(body.name, 'Untitled workflow'));
        store.addWorkflow(wf);
        await store.save();
        return [201, wf];
      }
      throw new HttpError(405, 'Method not allowed');
    }
    const wf = store.getWorkflow(parts[2]);
    if (!wf) throw new HttpError(404, 'Workflow not found');
    if (parts.length === 3) {
      if (method === 'GET') return [200, wf];
      if (method === 'PUT') {
        if (isPlainObject(body) && isPlainObject(body.trigger) && body.trigger.type === 'webhook') {
          throw new HttpError(400, 'Webhook triggers need the server version of Relayflow');
        }
        applyUpdate(wf, body, store);
        await store.save();
        return [200, wf];
      }
      if (method === 'DELETE') {
        store.deleteWorkflow(wf.id);
        await store.save();
        return [200, { ok: true }];
      }
      throw new HttpError(405, 'Method not allowed');
    }
    if (parts.length === 4 && parts[3] === 'run' && method === 'POST') {
      const payload = resolveTestPayload(wf, body);
      const run = await runWorkflow(store, wf, { triggerType: wf.trigger.type, payload, test: true });
      return [200, run];
    }
    if (parts.length === 5 && parts[3] === 'test-step' && method === 'POST') {
      const step = wf.steps.find((s) => s.id === parts[4]);
      if (!step) throw new HttpError(404, 'Step not found');
      const payload = resolveTestPayload(wf, body);
      const run = await runWorkflow(store, wf, {
        triggerType: wf.trigger.type, payload, test: true, stopAfterStepId: step.id,
      });
      return [200, run];
    }
    throw new HttpError(404, 'Not found');
  }

  if (parts[1] === 'connections') {
    if (parts.length === 2) {
      if (method === 'GET') return [200, store.listConnections().map(maskConnection)];
      if (method === 'POST') {
        const conn = newConnection(body);
        store.addConnection(conn);
        await store.save();
        return [201, maskConnection(conn)];
      }
      throw new HttpError(405, 'Method not allowed');
    }
    const conn = store.getConnection(parts[2]);
    if (!conn) throw new HttpError(404, 'Connection not found');
    if (parts.length === 3) {
      if (method === 'GET') return [200, maskConnection(conn)];
      if (method === 'PUT') {
        updateConnection(conn, body);
        await store.save();
        return [200, maskConnection(conn)];
      }
      if (method === 'DELETE') {
        const users = workflowsUsingConnection(store.listWorkflows(), conn.id);
        if (users.length) {
          throw new HttpError(400, `This connection is used by: ${users.join(', ')}. Remove it from those workflows first.`);
        }
        store.deleteConnection(conn.id);
        await store.save();
        return [200, { ok: true }];
      }
      throw new HttpError(405, 'Method not allowed');
    }
    if (parts.length === 4 && parts[3] === 'test' && method === 'POST') {
      const result = await testConnection(conn);
      await store.save();
      return [200, result];
    }
    throw new HttpError(404, 'Not found');
  }

  if (parts[1] === 'runs' && method === 'GET') {
    if (parts.length === 2) {
      const workflowId = url.searchParams.get('workflowId') || undefined;
      const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit')) || 50));
      return [200, store.listRuns({ workflowId, limit })];
    }
    if (parts.length === 3) {
      const run = store.getRun(parts[2]);
      if (!run) throw new HttpError(404, 'Run not found');
      return [200, run];
    }
  }
  throw new HttpError(404, 'Not found');
}

// Route same-page /api/ requests to the handler; everything else (the HTTP
// request step) goes to the network as usual.
const realFetch = window.fetch.bind(window);
window.fetch = async function (input, init) {
  const raw = typeof input === 'string' ? input : input && input.url;
  if (typeof raw === 'string' && raw.startsWith('/api/')) {
    const url = new URL(raw, 'https://relayflow.local');
    const method = ((init && init.method) || 'GET').toUpperCase();
    let body;
    if (init && typeof init.body === 'string' && init.body !== '') {
      try {
        body = JSON.parse(init.body);
      } catch {
        return new Response(JSON.stringify({ error: 'Request body is not valid JSON' }), { status: 400 });
      }
    }
    try {
      const [status, data] = await handle(method, url, body);
      return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      const message = err instanceof HttpError ? err.message : (err && err.message) || 'Something went wrong';
      return new Response(JSON.stringify({ error: message }), { status, headers: { 'content-type': 'application/json' } });
    }
  }
  return realFetch(input, init);
};

// Schedules run while the page is open.
ready.then(() => {
  setInterval(() => {
    try { scheduleTick(store); } catch { /* keep ticking */ }
  }, 15_000);
});
