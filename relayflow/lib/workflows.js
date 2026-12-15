// Workflow creation/validation and the schedule loop.

import {
  TRIGGER_TYPES, STEP_TYPES, triggerDef, stepDef, normalizeConfig, defaultConfig,
} from './steps.js';
import { workflowId, stepId, webhookToken, nowIso, isPlainObject, HttpError } from './util.js';
import { startRun } from './engine.js';
import { normalizeAppConfig, appStepLabel } from './apps.js';

export const MAX_STEPS = 100;
const STEP_ID_RE = /^st_[a-z0-9]{1,32}$/;

export function newWorkflow(name) {
  const t = nowIso();
  return {
    id: workflowId(),
    name: name || 'Untitled workflow',
    enabled: false,
    webhookToken: webhookToken(),
    trigger: { type: 'manual', config: defaultConfig(triggerDef('manual')) },
    steps: [],
    sample: {},
    createdAt: t,
    updatedAt: t,
  };
}

export function validateName(raw, fallback) {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') throw new HttpError(400, 'name must be a string');
  const name = raw.trim().slice(0, 200);
  return name || 'Untitled workflow';
}

function validateTrigger(raw) {
  if (!isPlainObject(raw)) throw new HttpError(400, 'trigger must be an object');
  if (!TRIGGER_TYPES.includes(raw.type)) {
    throw new HttpError(400, `trigger.type must be one of: ${TRIGGER_TYPES.join(', ')}`);
  }
  return { type: raw.type, config: normalizeConfig(triggerDef(raw.type), raw.config, 'trigger.config') };
}

const ALL_STEP_TYPES = [...STEP_TYPES, 'app'];

function validateSteps(raw, connections) {
  if (!Array.isArray(raw)) throw new HttpError(400, 'steps must be a list');
  if (raw.length > MAX_STEPS) throw new HttpError(400, `a workflow can have at most ${MAX_STEPS} steps`);
  const seen = new Set();
  return raw.map((s, i) => {
    const where = `steps[${i}]`;
    if (!isPlainObject(s)) throw new HttpError(400, `${where} must be an object`);
    if (!ALL_STEP_TYPES.includes(s.type)) {
      throw new HttpError(400, `${where}.type must be one of: ${ALL_STEP_TYPES.join(', ')}`);
    }
    let id = typeof s.id === 'string' && STEP_ID_RE.test(s.id) ? s.id : null;
    if (!id || seen.has(id)) {
      do id = stepId();
      while (seen.has(id));
    }
    seen.add(id);
    let name = s.name;
    if (name === undefined || name === null) name = '';
    if (typeof name !== 'string') throw new HttpError(400, `${where}.name must be a string`);
    if (s.type === 'app') {
      const config = normalizeAppConfig(s.config, `${where}.config`, connections);
      return {
        id,
        type: 'app',
        name: name.trim().slice(0, 200) || appStepLabel(config.app, config.action),
        config,
      };
    }
    const def = stepDef(s.type);
    return {
      id,
      type: s.type,
      name: name.trim().slice(0, 200) || def.label,
      config: normalizeConfig(def, s.config, `${where}.config`),
    };
  });
}

/**
 * Apply a PUT body to a workflow. Validates everything first, then mutates.
 * Missing top-level fields keep their current value; unknown fields are ignored.
 * `store` (optional) supplies the connections that app steps may refer to.
 */
export function applyUpdate(wf, body, store) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Request body must be a JSON object');
  const next = {};
  if (body.name !== undefined) next.name = validateName(body.name, wf.name);
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') throw new HttpError(400, 'enabled must be true or false');
    next.enabled = body.enabled;
  }
  if (body.trigger !== undefined) next.trigger = validateTrigger(body.trigger);
  if (body.steps !== undefined) {
    const connections = store && typeof store.listConnections === 'function' ? store.listConnections() : [];
    next.steps = validateSteps(body.steps, connections);
  }
  Object.assign(wf, next);
  wf.updatedAt = nowIso();
  return wf;
}

/** Payload for "Run now" / "Test step": body.payload, else sample, else samplePayload, else {}. */
export function resolveTestPayload(wf, body) {
  if (isPlainObject(body) && body.payload !== undefined) return body.payload;
  if (wf.sample !== undefined && wf.sample !== null && !(isPlainObject(wf.sample) && Object.keys(wf.sample).length === 0)) {
    return wf.sample;
  }
  if (wf.trigger?.type === 'manual') return parseSamplePayload(wf.trigger.config?.samplePayload);
  return {};
}

export function parseSamplePayload(text) {
  if (typeof text !== 'string' || text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'The manual trigger\'s sample payload is not valid JSON');
  }
}

// ---------------------------------------------------------------- schedule

/**
 * One schedule tick: fire every enabled schedule workflow whose interval has
 * passed since its last fire. The first time a workflow is seen, the clock
 * starts (it fires after the first full interval).
 * Returns the runs started (for tests).
 */
export function scheduleTick(store, now = Date.now()) {
  const state = store.data.schedule;
  const started = [];
  const active = new Set();
  let changed = false;
  for (const wf of store.listWorkflows()) {
    if (!wf.enabled || wf.trigger?.type !== 'schedule') continue;
    const minutes = Number(wf.trigger.config?.everyMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) continue;
    active.add(wf.id);
    const last = state[wf.id] ? Date.parse(state[wf.id].lastFiredAt) : NaN;
    if (!state[wf.id] || Number.isNaN(last) || state[wf.id].everyMinutes !== minutes) {
      state[wf.id] = { lastFiredAt: new Date(now).toISOString(), everyMinutes: minutes };
      changed = true;
      continue;
    }
    if (now - last >= minutes * 60_000) {
      const firedAt = new Date(now).toISOString();
      state[wf.id] = { lastFiredAt: firedAt, everyMinutes: minutes };
      changed = true;
      const { run } = startRun(store, wf, { triggerType: 'schedule', payload: { firedAt }, test: false });
      started.push(run);
    }
  }
  // Forget workflows that were turned off, so turning on again restarts the clock.
  for (const id of Object.keys(state)) {
    if (!active.has(id)) {
      delete state[id];
      changed = true;
    }
  }
  if (changed) store.save().catch(() => {});
  return started;
}
