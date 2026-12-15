// Runs workflows: fills in variables, executes steps in order, records the run.

import { render } from './template.js';
import { runStep } from './steps.js';
import { runAppStep } from './apps.js';
import { runId, nowIso, clone } from './util.js';

/** Abort controller shared by all in-flight runs; aborted on shutdown. */
const shutdown = new AbortController();
export function cancelAllRuns() {
  shutdown.abort();
}

/**
 * Start a run. Returns { run, done } right away: `run` is already stored (status
 * "running") so its id can be returned to webhook callers; `done` resolves with
 * the finished run.
 *
 * options: { triggerType, payload, test, stopAfterStepId }
 */
export function startRun(store, workflow, { triggerType, payload, test = false, stopAfterStepId = null } = {}) {
  const wf = clone(workflow); // edits made while the run is in flight do not affect it
  const payloadCopy = payload === undefined ? {} : clone(payload);

  // Every trigger firing stores its payload as workflow.sample.
  workflow.sample = clone(payloadCopy);

  let steps = Array.isArray(wf.steps) ? wf.steps : [];
  if (stopAfterStepId) {
    const idx = steps.findIndex((s) => s.id === stopAfterStepId);
    if (idx >= 0) steps = steps.slice(0, idx + 1);
  }

  const run = {
    id: runId(),
    workflowId: wf.id,
    test: Boolean(test),
    status: 'running',
    trigger: { type: triggerType || wf.trigger?.type || 'manual', payload: payloadCopy },
    startedAt: nowIso(),
    finishedAt: null,
    steps: steps.map((s, i) => ({
      stepId: s.id,
      index: i + 1,
      type: s.type,
      name: s.name || '',
      status: 'skipped',
      input: null,
      output: null,
      error: null,
      ms: 0,
    })),
  };
  store.addRun(run);
  store.save().catch(() => {});

  const done = execute(store, run, steps).catch((err) => {
    // Should not happen (execute catches step errors), but never leave a run hanging.
    console.error('[relayflow] run failed unexpectedly:', err);
    run.status = 'error';
    run.finishedAt = nowIso();
    return run;
  });
  return { run, done: done.then(() => run) };
}

/** Convenience: start a run and wait for it to finish. */
export async function runWorkflow(store, workflow, options) {
  const { done } = startRun(store, workflow, options);
  return done;
}

async function execute(store, run, steps) {
  const ctx = { trigger: run.trigger.payload, steps: {} };
  let status = 'success';

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const rec = run.steps[i];
    if (status !== 'success') break; // remaining steps stay "skipped"

    rec.status = 'running';
    const t0 = performance.now();
    try {
      ctx.now = nowIso();
      const input = render(step.config || {}, ctx);
      rec.input = input;
      // App steps look up their credentials from the store themselves; the
      // credentials never enter `ctx`, `input` or the run record.
      const output = step.type === 'app'
        ? await runAppStep(input, { store, signal: shutdown.signal })
        : await runStep(step.type, input, { store, signal: shutdown.signal });
      rec.output = output;
      ctx.steps[String(i + 1)] = output;
      if (step.type === 'filter' && output && output.passed === false) {
        rec.status = 'filtered';
        status = 'filtered';
      } else {
        rec.status = 'success';
      }
    } catch (err) {
      rec.status = 'error';
      rec.error = err?.message || String(err);
      if (err && err.output !== undefined) rec.output = err.output;
      status = 'error';
    }
    rec.ms = Math.round(performance.now() - t0);
  }

  run.status = status;
  run.finishedAt = nowIso();
  await store.save().catch(() => {});
  return run;
}
