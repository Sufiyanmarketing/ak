// Relayflow server: static editor, JSON API, webhooks and the schedule loop.
// Node 22+, built-ins only.

import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { resolve, join, sep, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Store } from './lib/store.js';
import { getMeta } from './lib/steps.js';
import { startRun, runWorkflow, cancelAllRuns } from './lib/engine.js';
import {
  newWorkflow, validateName, applyUpdate, resolveTestPayload, scheduleTick,
} from './lib/workflows.js';
import { HttpError, isPlainObject } from './lib/util.js';
import {
  getAppsMeta, newConnection, updateConnection, maskConnection, testConnection, workflowsUsingConnection,
} from './lib/apps.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const MAX_BODY_BYTES = 1024 * 1024;
/** Past this, we stop draining an oversized body and drop the connection. */
const MAX_DRAIN_BYTES = 16 * 1024 * 1024;
export const SCHEDULE_INTERVAL_MS = 15_000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

// ---------------------------------------------------------------- helpers

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

const sendError = (res, status, message) => sendJson(res, status, { error: message });

/** Read the request body (max 1 MB). Oversized bodies are drained, then rejected with 413. */
function readBody(req) {
  return new Promise((resolvePromise, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > MAX_DRAIN_BYTES) {
      reject(Object.assign(new HttpError(413, 'Request body is larger than 1 MB'), { destroy: true }));
      return;
    }
    const chunks = [];
    let total = 0;
    let tooBig = Number.isFinite(declared) && declared > MAX_BODY_BYTES;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) tooBig = true;
      if (total > MAX_DRAIN_BYTES) {
        req.removeAllListeners('data');
        reject(Object.assign(new HttpError(413, 'Request body is larger than 1 MB'), { destroy: true }));
        return;
      }
      if (!tooBig) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooBig) reject(new HttpError(413, 'Request body is larger than 1 MB'));
      else resolvePromise(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

function mediaType(req) {
  return String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
}

/** Parse a JSON API body. Empty body -> {}. */
async function readJson(req) {
  const buf = await readBody(req);
  if (buf.length === 0) return {};
  const type = mediaType(req);
  if (type && type !== 'application/json' && !type.endsWith('+json')) {
    throw new HttpError(400, 'Content-Type must be application/json');
  }
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON');
  }
}

function queryObject(searchParams) {
  const out = {};
  for (const [k, v] of searchParams) {
    if (k === '__proto__') continue;
    if (Object.prototype.hasOwnProperty.call(out, k)) {
      out[k] = Array.isArray(out[k]) ? [...out[k], v] : [out[k], v];
    } else out[k] = v;
  }
  return out;
}

const DROPPED_HOOK_HEADERS = new Set(['cookie', 'authorization', 'proxy-authorization']);

function hookPayload(req, url, buf) {
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!DROPPED_HOOK_HEADERS.has(k)) headers[k] = v;
  }
  const text = buf.toString('utf8');
  const type = mediaType(req);
  let body = text;
  if (text.length > 0) {
    if (type === 'application/json' || type.endsWith('+json') || (!type && /^\s*[[{]/.test(text))) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    } else if (type === 'application/x-www-form-urlencoded') {
      body = queryObject(new URLSearchParams(text));
    }
  }
  return { method: req.method, query: queryObject(url.searchParams), headers, body };
}

function withLastRun(store, wf) {
  const r = store.lastRun(wf.id);
  return { ...wf, lastRun: r ? { id: r.id, status: r.status, startedAt: r.startedAt } : null };
}

// ---------------------------------------------------------------- app

export async function createApp({
  dataDir = process.env.RELAYFLOW_DATA_DIR || join(HERE, 'data'),
  publicDir = join(HERE, 'public'),
  host = process.env.HOST || '127.0.0.1',
  schedule = true,
} = {}) {
  const store = await new Store(dataDir).load();
  const publicRoot = resolve(publicDir);
  const loopbackBind = LOOPBACK_HOSTS.has(host);

  // ---- API ----
  async function handleApi(req, res, url, parts) {
    const { method } = req;
    // parts: ['api', ...]
    if (parts[1] === 'meta' && parts.length === 2) {
      if (method !== 'GET') return sendError(res, 405, 'Method not allowed');
      return sendJson(res, 200, { ...getMeta(), apps: getAppsMeta() });
    }

    if (parts[1] === 'workflows') {
      if (parts.length === 2) {
        if (method === 'GET') return sendJson(res, 200, store.listWorkflows().map((w) => withLastRun(store, w)));
        if (method === 'POST') {
          const body = await readJson(req);
          if (!isPlainObject(body)) throw new HttpError(400, 'Request body must be a JSON object');
          const wf = newWorkflow(validateName(body.name, 'Untitled workflow'));
          store.addWorkflow(wf);
          await store.save();
          return sendJson(res, 201, wf);
        }
        return sendError(res, 405, 'Method not allowed');
      }
      const wf = store.getWorkflow(parts[2]);
      if (!wf) return sendError(res, 404, 'Workflow not found');

      if (parts.length === 3) {
        if (method === 'GET') return sendJson(res, 200, wf);
        if (method === 'PUT') {
          const body = await readJson(req);
          applyUpdate(wf, body, store);
          await store.save();
          return sendJson(res, 200, wf);
        }
        if (method === 'DELETE') {
          store.deleteWorkflow(wf.id);
          await store.save();
          return sendJson(res, 200, { ok: true });
        }
        return sendError(res, 405, 'Method not allowed');
      }

      if (parts.length === 4 && parts[3] === 'run') {
        if (method !== 'POST') return sendError(res, 405, 'Method not allowed');
        const body = await readJson(req);
        const payload = resolveTestPayload(wf, body);
        const run = await runWorkflow(store, wf, { triggerType: wf.trigger.type, payload, test: true });
        return sendJson(res, 200, run);
      }

      if (parts.length === 5 && parts[3] === 'test-step') {
        if (method !== 'POST') return sendError(res, 405, 'Method not allowed');
        const step = wf.steps.find((s) => s.id === parts[4]);
        if (!step) return sendError(res, 404, 'Step not found');
        const body = await readJson(req);
        const payload = resolveTestPayload(wf, body);
        const run = await runWorkflow(store, wf, {
          triggerType: wf.trigger.type, payload, test: true, stopAfterStepId: step.id,
        });
        return sendJson(res, 200, run);
      }
      return sendError(res, 404, 'Not found');
    }

    if (parts[1] === 'connections') {
      if (parts.length === 2) {
        if (method === 'GET') return sendJson(res, 200, store.listConnections().map(maskConnection));
        if (method === 'POST') {
          const conn = newConnection(await readJson(req));
          store.addConnection(conn);
          await store.save();
          return sendJson(res, 201, maskConnection(conn));
        }
        return sendError(res, 405, 'Method not allowed');
      }
      const conn = store.getConnection(parts[2]);
      if (!conn) return sendError(res, 404, 'Connection not found');
      if (parts.length === 3) {
        if (method === 'GET') return sendJson(res, 200, maskConnection(conn));
        if (method === 'PUT') {
          updateConnection(conn, await readJson(req));
          await store.save();
          return sendJson(res, 200, maskConnection(conn));
        }
        if (method === 'DELETE') {
          const users = workflowsUsingConnection(store.listWorkflows(), conn.id);
          if (users.length) {
            throw new HttpError(400, `This connection is used by: ${users.join(', ')}. Remove it from those workflows first.`);
          }
          store.deleteConnection(conn.id);
          await store.save();
          return sendJson(res, 200, { ok: true });
        }
        return sendError(res, 405, 'Method not allowed');
      }
      if (parts.length === 4 && parts[3] === 'test') {
        if (method !== 'POST') return sendError(res, 405, 'Method not allowed');
        const result = await testConnection(conn);
        await store.save();
        return sendJson(res, 200, result);
      }
      return sendError(res, 404, 'Not found');
    }

    if (parts[1] === 'runs') {
      if (method !== 'GET') return sendError(res, 405, 'Method not allowed');
      if (parts.length === 2) {
        const workflowId = url.searchParams.get('workflowId') || undefined;
        let limit = 50;
        const rawLimit = url.searchParams.get('limit');
        if (rawLimit !== null && rawLimit !== '') {
          limit = Number(rawLimit);
          if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
            throw new HttpError(400, 'limit must be a whole number between 1 and 1000');
          }
        }
        return sendJson(res, 200, store.listRuns({ workflowId, limit }));
      }
      if (parts.length === 3) {
        const run = store.getRun(parts[2]);
        if (!run) return sendError(res, 404, 'Run not found');
        return sendJson(res, 200, run);
      }
    }
    return sendError(res, 404, 'Not found');
  }

  // ---- webhooks ----
  async function handleHook(req, res, url, token) {
    const wf = /^[a-f0-9]{24}$/.test(token) ? store.findByToken(token) : null;
    if (!wf || !wf.enabled || wf.trigger?.type !== 'webhook') {
      // Drain so the client gets a clean response.
      await readBody(req).catch(() => {});
      return sendError(res, 404, 'Not found');
    }
    const buf = await readBody(req);
    const payload = hookPayload(req, url, buf);
    const { run } = startRun(store, wf, { triggerType: 'webhook', payload, test: false });
    return sendJson(res, 202, { ok: true, runId: run.id });
  }

  // ---- static files ----
  async function handleStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendError(res, 405, 'Method not allowed');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return sendError(res, 404, 'Not found');
    }
    if (pathname.includes('\0') || pathname.includes('\\')) return sendError(res, 404, 'Not found');
    const segments = pathname.split('/').filter(Boolean);
    // No dot-files and no parent references.
    if (segments.some((s) => s.startsWith('.'))) return sendError(res, 404, 'Not found');
    let file = resolve(publicRoot, ...segments);
    if (file !== publicRoot && !file.startsWith(publicRoot + sep)) return sendError(res, 404, 'Not found');
    try {
      let st = await stat(file);
      if (st.isDirectory()) {
        file = join(file, 'index.html');
        st = await stat(file);
      }
      if (!st.isFile()) return sendError(res, 404, 'Not found');
      const data = await readFile(file);
      res.writeHead(200, {
        'content-type': CONTENT_TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
        'content-length': data.length,
        'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) {
      if (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'EISDIR') {
        return sendError(res, 404, 'Not found');
      }
      throw err;
    }
  }

  /** Reject browser requests from other sites and DNS-rebinding hosts for the API. */
  function apiRequestAllowed(req) {
    const hostHeader = String(req.headers.host || '');
    if (loopbackBind) {
      const hostname = hostHeader.replace(/:\d+$/, '').toLowerCase();
      if (!LOOPBACK_HOSTS.has(hostname)) return false;
    }
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      try {
        if (new URL(origin).host !== hostHeader) return false;
      } catch {
        return false;
      }
    } else if (origin === 'null') return false;
    return true;
  }

  async function handle(req, res) {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return sendError(res, 400, 'Bad request');
    }
    const parts = url.pathname.split('/').filter(Boolean);
    try {
      if (parts[0] === 'api') {
        if (!apiRequestAllowed(req)) return sendError(res, 403, 'Forbidden');
        return await handleApi(req, res, url, parts.map((p, i) => (i === 0 ? p : safeDecode(p))));
      }
      if (parts[0] === 'hooks' && parts.length === 2) return await handleHook(req, res, url, parts[1]);
      return await handleStatic(req, res, url);
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof HttpError) {
        if (err.destroy) res.setHeader('connection', 'close');
        sendError(res, err.status, err.message);
        if (err.destroy) res.on('finish', () => req.destroy());
        return;
      }
      console.error('[relayflow] request failed:', err);
      return sendError(res, 500, 'Internal server error');
    }
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error('[relayflow] unhandled:', err);
      if (!res.headersSent) sendError(res, 500, 'Internal server error');
    });
  });
  server.requestTimeout = 60_000;
  server.headersTimeout = 30_000;

  let timer = null;
  if (schedule) {
    timer = setInterval(() => {
      try {
        scheduleTick(store);
      } catch (err) {
        console.error('[relayflow] schedule tick failed:', err);
      }
    }, SCHEDULE_INTERVAL_MS);
    timer.unref();
  }

  async function close() {
    if (timer) clearInterval(timer);
    cancelAllRuns();
    await new Promise((r) => {
      server.close(() => r());
      server.closeIdleConnections();
      setTimeout(() => {
        server.closeAllConnections();
        r();
      }, 3000).unref();
    });
    await store.flush();
  }

  return { server, store, close };
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// ---------------------------------------------------------------- main

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3210);
  const host = process.env.HOST || '127.0.0.1';
  const app = await createApp({ host });
  app.server.listen(port, host, () => {
    const shown = host.includes(':') ? `[${host}]` : host;
    console.log(`Relayflow running at http://${shown}:${port}`);
    console.log(`Data: ${app.store.file}`);
  });
  app.server.on('error', (err) => {
    console.error(`[relayflow] server error: ${err.message}`);
    process.exit(1);
  });
  let stopping = false;
  const stop = async (sig) => {
    if (stopping) return;
    stopping = true;
    console.log(`\nReceived ${sig}, shutting down...`);
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
}
