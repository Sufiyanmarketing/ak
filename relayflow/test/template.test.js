import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, renderString, resolvePath } from '../lib/template.js';

const ctx = {
  trigger: { body: { name: 'Ada', age: 36, tags: ['a', 'b'], ok: true, nested: { x: 1 }, nul: null } },
  steps: { 1: { value: 'HELLO' }, 2: { body: { id: 42, list: [{ n: 'first' }] } } },
  now: '2026-01-01T00:00:00.000Z',
};

test('plain strings are unchanged', () => {
  assert.equal(renderString('hello', ctx), 'hello');
  assert.equal(renderString('', ctx), '');
});

test('interpolates trigger and step paths inside text', () => {
  assert.equal(renderString('Hi {{trigger.body.name}}!', ctx), 'Hi Ada!');
  assert.equal(renderString('{{ steps.1.value }} / {{steps.2.body.id}}', ctx), 'HELLO / 42');
  assert.equal(renderString('first={{steps.2.body.list.0.n}}', ctx), 'first=first');
  assert.equal(renderString('first={{steps.2.body.list[0].n}}', ctx), 'first=first');
});

test('whole-string placeholder keeps raw non-string values', () => {
  assert.deepEqual(renderString('{{trigger.body.tags}}', ctx), ['a', 'b']);
  assert.deepEqual(renderString('{{ trigger.body.nested }}', ctx), { x: 1 });
  assert.strictEqual(renderString('{{trigger.body.age}}', ctx), 36);
  assert.strictEqual(renderString('{{trigger.body.ok}}', ctx), true);
  assert.strictEqual(renderString('{{trigger.body.name}}', ctx), 'Ada');
});

test('objects are JSON-stringified when mixed with text', () => {
  assert.equal(renderString('tags: {{trigger.body.tags}}', ctx), 'tags: ["a","b"]');
  assert.equal(renderString('n={{trigger.body.nested}}', ctx), 'n={"x":1}');
  assert.equal(renderString('age {{trigger.body.age}}', ctx), 'age 36');
});

test('missing paths become empty strings', () => {
  assert.equal(renderString('{{trigger.body.missing}}', ctx), '');
  assert.equal(renderString('x{{trigger.body.missing.deeper}}y', ctx), 'xy');
  assert.equal(renderString('{{steps.9.value}}', ctx), '');
  assert.equal(renderString('{{unknown.root}}', ctx), '');
  assert.equal(renderString('{{trigger.body.nul}}', ctx), '');
  assert.equal(renderString('{{trigger.body.name.length}}', ctx), '');
});

test('prototype properties are never reachable', () => {
  assert.equal(renderString('{{trigger.__proto__}}', ctx), '');
  assert.equal(renderString('{{trigger.constructor}}', ctx), '');
  assert.equal(resolvePath(ctx, 'trigger.body.tags.length'), 2); // array length is an own property
});

test('{{now}} gives the current time', () => {
  assert.equal(renderString('{{now}}', ctx), ctx.now);
  const live = renderString('{{now}}', { trigger: {}, steps: {} });
  assert.ok(!Number.isNaN(Date.parse(live)));
});

test('render walks objects and arrays', () => {
  const out = render({ a: '{{trigger.body.name}}', list: [{ v: '{{steps.2.body.id}}' }], n: 5, b: false }, ctx);
  assert.deepEqual(out, { a: 'Ada', list: [{ v: 42 }], n: 5, b: false });
});
