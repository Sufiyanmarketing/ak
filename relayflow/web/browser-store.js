// Browser replacement for lib/store.js: same methods, kept in localStorage.

import { isPlainObject, nowIso } from './util.js';

export const MAX_RUNS_PER_WORKFLOW = 50;
const KEY = 'relayflow:db:v1';

function emptyDb() {
  return { version: 1, workflows: [], runs: [], storage: {}, schedule: {}, connections: [] };
}

export class Store {
  constructor() {
    this.data = emptyDb();
    this.persistent = true;
  }

  async load() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(KEY);
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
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
    for (const run of db.runs) {
      if (run.status === 'running') {
        run.status = 'error';
        run.finishedAt = run.finishedAt || nowIso();
        for (const s of run.steps || []) {
          if (s.status === 'running') {
            s.status = 'error';
            s.error = s.error || 'The page was closed before this step finished';
          }
        }
      }
    }
    this.data = db;
    return this;
  }

  async save() {
    const write = () => localStorage.setItem(KEY, JSON.stringify(this.data));
    try {
      write();
      this.persistent = true;
    } catch {
      // Storage full or blocked: drop the oldest half of the runs and try once more.
      try {
        this.data.runs = this.data.runs.slice(Math.floor(this.data.runs.length / 2));
        write();
        this.persistent = true;
      } catch {
        this.persistent = false;
      }
    }
  }

  async flush() {}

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

  storageGet(key) {
    return Object.prototype.hasOwnProperty.call(this.data.storage, key) ? this.data.storage[key] : null;
  }
  storageSet(key, value) {
    this.data.storage[key] = value;
  }
}
