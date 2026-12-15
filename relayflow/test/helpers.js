// Shared test helpers (no tests in this file).
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../lib/store.js';
import { createApp } from '../server.js';

export async function tempDir() {
  return mkdtemp(join(tmpdir(), 'relayflow-test-'));
}

export async function tempStore() {
  const dir = await tempDir();
  const store = await new Store(dir).load();
  return { store, dir, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

export async function startApp(opts = {}) {
  const dir = await tempDir();
  const app = await createApp({ dataDir: dir, schedule: false, ...opts });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const api = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  return {
    app, base, api, dir,
    async stop() {
      await app.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export async function waitFor(fn, { timeout = 5000, interval = 20 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, interval));
  }
}
