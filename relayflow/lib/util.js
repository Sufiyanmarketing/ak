import { randomBytes } from 'node:crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function randomId(prefix, length) {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `${prefix}_${out}`;
}

export const workflowId = () => randomId('wf', 8);
export const stepId = () => randomId('st', 6);
export const runId = () => randomId('run', 8);
export const webhookToken = () => randomBytes(12).toString('hex');

export const nowIso = () => new Date().toISOString();

export function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Keys that must never be used as object keys built from user input. */
export const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function clone(v) {
  return v === undefined ? undefined : structuredClone(v);
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
