import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runWorkflow } from '../lib/engine.js';
import { newWorkflow, applyUpdate, scheduleTick } from '../lib/workflows.js';
import { MAX_RUNS_PER_WORKFLOW, Store } from '../lib/store.js';
import { tempStore, waitFor } from './helpers.js';

function makeWorkflow(store, steps, trigger = { type: 'manual', config: {} }) {
  const wf = newWorkflow('t');
  applyUpdate(wf, { trigger, steps });
  store.addWorkflow(wf);
  return wf;
}

test('steps see trigger data and earlier outputs', async () => {
  const { store, cleanup } = await tempStore();
  try {
    const wf = makeWorkflow(store, [
      { type: 'formatter', config: { operation: 'uppercase', input: '{{trigger.name}}' } },
      { type: 'set', config: { fields: [{ key: 'greeting', value: 'Hi {{steps.1.value}}' }, { key: 'raw', value: '{{trigger.list}}' }] } },
    ]);
    const run = await runWorkflow(store, wf, { payload: { name: 'ada', list: [1, 2] }, test: true });
    assert.equal(run.status, 'success');
    assert.equal(run.test, true);
    assert.equal(run.steps[0].output.value, 'ADA');
    assert.equal(run.steps[0].input.input, 'ada');
    assert.deepEqual(run.steps[1].output, { greeting: 'Hi ADA', raw: [1, 2] });
    assert.equal(run.steps[1].index, 2);
    assert.ok(run.finishedAt);
    assert.deepEqual(wf.sample, { name: 'ada', list: [1, 2] });
  } finally {
    await cleanup();
  }
});

test('a failing filter stops the run; later steps are skipped', async () => {
  const { store, cleanup } = await tempStore();
  try {
    const wf = makeWorkflow(store, [
      { type: 'filter', config: { match: 'all', conditions: [{ left: '{{trigger.plan}}', op: 'equals', right: 'pro' }] } },
      { type: 'storage', config: { action: 'increment', key: 'pro-count' } },
    ]);
    const run = await runWorkflow(store, wf, { payload: { plan: 'free' } });
    assert.equal(run.status, 'filtered');
    assert.equal(run.steps[0].status, 'filtered');
    assert.deepEqual(run.steps[0].output, { passed: false });
    assert.equal(run.steps[1].status, 'skipped');
    assert.equal(store.storageGet('pro-count'), null);

    const ok = await runWorkflow(store, wf, { payload: { plan: 'pro' } });
    assert.equal(ok.status, 'success');
    assert.equal(store.storageGet('pro-count'), 1);
  } finally {
    await cleanup();
  }
});

test('a step error stops the run; later steps are skipped', async () => {
  const { store, cleanup } = await tempStore();
  try {
    const wf = makeWorkflow(store, [
      { type: 'formatter', config: { operation: 'number', input: 'not a number' } },
      { type: 'set', config: { fields: [{ key: 'a', value: 'b' }] } },
    ]);
    const run = await runWorkflow(store, wf, { payload: {} });
    assert.equal(run.status, 'error');
    assert.equal(run.steps[0].status, 'error');
    assert.match(run.steps[0].error, /Cannot parse/);
    assert.equal(run.steps[1].status, 'skipped');
    assert.equal(run.steps[1].output, null);
  } finally {
    await cleanup();
  }
});

test('test-step stops after the chosen step', async () => {
  const { store, cleanup } = await tempStore();
  try {
    const wf = makeWorkflow(store, [
      { type: 'set', config: { fields: [{ key: 'a', value: '1' }] } },
      { type: 'set', config: { fields: [{ key: 'b', value: '{{steps.1.a}}' }] } },
      { type: 'storage', config: { action: 'increment', key: 'never' } },
    ]);
    const run = await runWorkflow(store, wf, { payload: {}, test: true, stopAfterStepId: wf.steps[1].id });
    assert.equal(run.status, 'success');
    assert.equal(run.steps.length, 2);
    assert.deepEqual(run.steps[1].output, { b: '1' });
    assert.equal(store.storageGet('never'), null);
  } finally {
    await cleanup();
  }
});

test('only the newest 200 runs per workflow are kept', async () => {
  const { store, dir, cleanup } = await tempStore();
  try {
    const a = makeWorkflow(store, []);
    const b = makeWorkflow(store, []);
    await runWorkflow(store, b, { payload: { first: true } });
    const ids = [];
    for (let i = 0; i < MAX_RUNS_PER_WORKFLOW + 15; i++) {
      ids.push((await runWorkflow(store, a, { payload: { i } })).id);
    }
    const runsA = store.listRuns({ workflowId: a.id, limit: 1000 });
    assert.equal(runsA.length, MAX_RUNS_PER_WORKFLOW);
    assert.equal(runsA[0].id, ids.at(-1));
    assert.equal(runsA.at(-1).id, ids[15]);
    assert.equal(store.getRun(ids[0]), null);
    assert.equal(store.listRuns({ workflowId: b.id }).length, 1);

    await store.flush();
    const reloaded = await new Store(dir).load();
    assert.equal(reloaded.listRuns({ workflowId: a.id, limit: 1000 }).length, MAX_RUNS_PER_WORKFLOW);
  } finally {
    await cleanup();
  }
});

test('schedule tick fires after the interval and only when enabled', async () => {
  const { store, cleanup } = await tempStore();
  try {
    const wf = makeWorkflow(store, [{ type: 'set', config: { fields: [{ key: 'at', value: '{{trigger.firedAt}}' }] } }],
      { type: 'schedule', config: { everyMinutes: 5 } });
    const t0 = Date.parse('2026-01-01T00:00:00Z');
    assert.equal(scheduleTick(store, t0).length, 0); // disabled
    wf.enabled = true;
    assert.equal(scheduleTick(store, t0).length, 0); // clock starts
    assert.equal(scheduleTick(store, t0 + 4 * 60_000).length, 0);
    const [run] = scheduleTick(store, t0 + 5 * 60_000);
    assert.ok(run);
    await waitFor(() => run.status !== 'running');
    assert.equal(run.status, 'success');
    assert.equal(run.trigger.type, 'schedule');
    assert.equal(run.steps[0].output.at, new Date(t0 + 5 * 60_000).toISOString());
    assert.equal(scheduleTick(store, t0 + 6 * 60_000).length, 0);
  } finally {
    await cleanup();
  }
});

test('runs left "running" by a crash are marked as errors on load', async () => {
  const { store, dir, cleanup } = await tempStore();
  try {
    store.addRun({ id: 'run_x', workflowId: 'wf_x', status: 'running', steps: [{ status: 'running' }] });
    await store.save();
    const reloaded = await new Store(dir).load();
    assert.equal(reloaded.getRun('run_x').status, 'error');
    assert.equal(reloaded.getRun('run_x').steps[0].status, 'error');
  } finally {
    await cleanup();
  }
});
