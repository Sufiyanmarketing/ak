// db.json persistence: in-memory state, atomic writes (temp file + rename),
// serialized and coalesced saves.

import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { isPlainObject, nowIso } from './util.js';

export const MAX_RUNS_PER_WORKFLOW = 200;

function emptyDb() {
  return { version: 1, workflows: [], runs: [], storage: {}, schedule: {}, connections: [] };
}

export class Store {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.file = join(dataDir, 'db.json');
    this.data = emptyDb();
    this._chain = Promise.resolve();
    this._pending = null;
  }

  async load() {
    await mkdir(this.dataDir, { recursive: true });
    let raw = null;
    try {
      raw = await readFile(this.file, 'utf8');
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    if (raw === null) {
      this.data = emptyDb();
      await this.save();
      return this;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Keep the unreadable file for the user instead of overwriting it.
      const aside = `${this.file}.corrupt-${Date.now()}`;
      await rename(this.file, aside);
      console.error(`[relayflow] db.json was not valid JSON; moved it to ${aside} and started fresh`);
      parsed = null;
    }
    const db = emptyDb();
    if (isPlainObject(parsed)) {
      if (Array.isArray(parsed.workflows)) db.workflows = parsed.workflows.filter(isPlainObject);
      if (Array.isArray(parsed.runs)) db.runs = parsed.runs.filter(isPlainObject);
      if (isPlainObject(parsed.storage)) db.storage = parsed.storage;
      if (isPlainObject(parsed.schedule)) db.schedule = parsed.schedule;
      if (Array.isArray(parsed.connections)) db.connections = parsed.connections.filter(isPlainObject);
    }
    // Runs that were in flight when the server stopped can never finish.
    let changed = false;
    for (const run of db.runs) {
      if (run.status === 'running') {
        run.status = 'error';
        run.finishedAt = run.finishedAt || nowIso();
        for (const s of run.steps || []) {
          if (s.status === 'running') {
            s.status = 'error';
            s.error = 'Interrupted: the server stopped during this step';
          }
        }
        changed = true;
      }
    }
    this.data = db;
    if (changed || parsed === null) await this.save();
    return this;
  }

  /**
   * Persist the current state. Calls are serialized; calls made while a write is
   * queued (not yet started) share that write.
   */
  save() {
    if (this._pending) return this._pending;
    const p = this._chain.then(() => {
      this._pending = null;
      return this._write();
    });
    this._pending = p;
    this._chain = p.catch(() => {});
    return p;
  }

  /** Wait for all queued writes. */
  async flush() {
    while (this._pending) await this._pending.catch(() => {});
    await this._chain;
  }

  async _write() {
    const json = JSON.stringify(this.data, null, 2);
    const tmp = `${this.file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    try {
      await writeFile(tmp, json, 'utf8');
      await rename(tmp, this.file);
    } catch (err) {
      await unlink(tmp).catch(() => {});
      console.error('[relayflow] failed to save db.json:', err.message);
      throw err;
    }
  }

  // ---- workflows ----
  listWorkflows() {
    return this.data.workflows;
  }
  getWorkflow(id) {
    return this.data.workflows.find((w) => w.id === id) || null;
  }
  findByToken(token) {
    return this.data.workflows.find((w) => w.webhookToken === token) || null;
  }
  addWorkflow(wf) {
    this.data.workflows.push(wf);
    return wf;
  }
  deleteWorkflow(id) {
    const before = this.data.workflows.length;
    this.data.workflows = this.data.workflows.filter((w) => w.id !== id);
    this.data.runs = this.data.runs.filter((r) => r.workflowId !== id);
    delete this.data.schedule[id];
    return this.data.workflows.length !== before;
  }

  // ---- runs (stored oldest first) ----
  addRun(run) {
    this.data.runs.push(run);
    let count = 0;
    for (const r of this.data.runs) if (r.workflowId === run.workflowId) count++;
    if (count > MAX_RUNS_PER_WORKFLOW) {
      let drop = count - MAX_RUNS_PER_WORKFLOW;
      this.data.runs = this.data.runs.filter((r) => {
        if (drop > 0 && r.workflowId === run.workflowId) {
          drop--;
          return false;
        }
        return true;
      });
    }
    return run;
  }
  getRun(id) {
    return this.data.runs.find((r) => r.id === id) || null;
  }
  /** Newest first. */
  listRuns({ workflowId, limit = 50 } = {}) {
    const out = [];
    for (let i = this.data.runs.length - 1; i >= 0 && out.length < limit; i--) {
      const r = this.data.runs[i];
      if (!workflowId || r.workflowId === workflowId) out.push(r);
    }
    return out;
  }
  lastRun(workflowId) {
    return this.listRuns({ workflowId, limit: 1 })[0] || null;
  }

  // ---- app connections (credentials are stored in plain text) ----
  listConnections() {
    return this.data.connections;
  }
  getConnection(id) {
    return this.data.connections.find((c) => c.id === id) || null;
  }
  addConnection(conn) {
    this.data.connections.push(conn);
    return conn;
  }
  deleteConnection(id) {
    const before = this.data.connections.length;
    this.data.connections = this.data.connections.filter((c) => c.id !== id);
    return this.data.connections.length !== before;
  }

  // ---- key/value storage shared by all workflows ----
  storageGet(key) {
    return Object.prototype.hasOwnProperty.call(this.data.storage, key) ? this.data.storage[key] : null;
  }
  storageSet(key, value) {
    this.data.storage[key] = value;
  }
}
