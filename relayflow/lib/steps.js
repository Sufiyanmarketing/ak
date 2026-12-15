// Trigger + step catalog (served at /api/meta), config normalization, and
// step implementations. No step executes user-supplied code.

import { isPlainObject, FORBIDDEN_KEYS, HttpError } from './util.js';

export const HTTP_TIMEOUT_MS = 15_000;
export const MAX_HTTP_RESPONSE_BYTES = 1024 * 1024;

const opt = (value, label) => ({ value, label });

export const FILTER_OPS = [
  opt('equals', 'equals'),
  opt('not_equals', 'does not equal'),
  opt('contains', 'contains'),
  opt('not_contains', 'does not contain'),
  opt('starts_with', 'starts with'),
  opt('gt', 'is greater than'),
  opt('lt', 'is less than'),
  opt('exists', 'exists'),
  opt('not_exists', 'does not exist'),
];
const FILTER_OP_VALUES = FILTER_OPS.map((o) => o.value);
/** Operators that ignore `right`. */
const UNARY_OPS = ['exists', 'not_exists'];

const FORMATTER_OPS = [
  opt('uppercase', 'Uppercase'),
  opt('lowercase', 'Lowercase'),
  opt('trim', 'Trim whitespace'),
  opt('titlecase', 'Title Case'),
  opt('replace', 'Replace text'),
  opt('split', 'Split into list'),
  opt('number', 'Parse number'),
  opt('length', 'Length'),
  opt('default', 'Default value if empty'),
];

// ---------------------------------------------------------------- catalog

export const TRIGGERS = [
  {
    type: 'webhook',
    label: 'Webhook',
    icon: 'webhook',
    description:
      'Starts when any HTTP request reaches this workflow\'s unique URL. The payload is { method, query, headers, body }.',
    fields: [],
  },
  {
    type: 'schedule',
    label: 'Schedule',
    icon: 'clock',
    description: 'Starts every N minutes while the workflow is on. The payload is { firedAt }.',
    fields: [
      {
        key: 'everyMinutes',
        label: 'Run every (minutes)',
        kind: 'number',
        min: 1,
        max: 1440,
        step: 1,
        default: 60,
        required: true,
        placeholder: '60',
        help: 'Between 1 and 1440 (one day). Checked every 15 seconds.',
      },
    ],
  },
  {
    type: 'manual',
    label: 'Manual',
    icon: 'play',
    description: 'Starts only when you press "Run now". Use a sample payload to test with.',
    fields: [
      {
        key: 'samplePayload',
        label: 'Sample payload (JSON)',
        kind: 'textarea',
        default: '{}',
        placeholder: '{ "name": "Ada", "email": "ada@example.com" }',
        help: 'JSON given to the steps as {{trigger...}} when you run the workflow.',
      },
    ],
  },
];

export const STEPS = [
  {
    type: 'filter',
    label: 'Filter',
    icon: 'filter',
    description: 'Only continue when conditions match. Otherwise the run stops as "filtered".',
    fields: [
      {
        key: 'match',
        label: 'Continue when',
        kind: 'select',
        options: [opt('all', 'All conditions match'), opt('any', 'Any condition matches')],
        default: 'all',
      },
      {
        key: 'conditions',
        label: 'Conditions',
        kind: 'conditions',
        ops: FILTER_OPS,
        unaryOps: UNARY_OPS,
        default: [{ left: '', op: 'equals', right: '' }],
        placeholder: '{{trigger.body.status}}',
        help: 'Left and right may use variables. gt/lt compare as numbers; contains works on text and lists.',
      },
    ],
  },
  {
    type: 'http',
    label: 'HTTP request',
    icon: 'globe',
    description: 'Send an HTTP request and use the response in later steps.',
    fields: [
      {
        key: 'method',
        label: 'Method',
        kind: 'select',
        options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => opt(m, m)),
        default: 'POST',
      },
      {
        key: 'url',
        label: 'URL',
        kind: 'text',
        default: '',
        required: true,
        placeholder: 'https://example.com/api/items',
        help: 'Must start with http:// or https://. Variables are allowed.',
      },
      {
        key: 'headers',
        label: 'Headers',
        kind: 'keyvalue',
        default: [],
        placeholder: 'Header name',
        valuePlaceholder: 'Value',
        help: 'Extra request headers. Content-Type is set from the body type unless you set it here.',
      },
      {
        key: 'bodyType',
        label: 'Body type',
        kind: 'select',
        options: [opt('json', 'JSON'), opt('text', 'Plain text'), opt('none', 'No body')],
        default: 'json',
      },
      {
        key: 'body',
        label: 'Body',
        kind: 'textarea',
        default: '',
        placeholder: '{ "text": "New signup: {{trigger.body.email}}" }',
        help: 'For JSON, write JSON text (variables allowed) or a single variable holding an object.',
        showIf: { field: 'bodyType', in: ['json', 'text'] },
      },
      {
        key: 'allowErrors',
        label: 'Continue on non-2xx responses',
        kind: 'checkbox',
        default: false,
        help: 'When off, a response status outside 200-299 fails the step.',
      },
    ],
  },
  {
    type: 'formatter',
    label: 'Formatter',
    icon: 'type',
    description: 'Transform text or numbers.',
    fields: [
      {
        key: 'operation',
        label: 'Operation',
        kind: 'select',
        options: FORMATTER_OPS,
        default: 'uppercase',
      },
      {
        key: 'input',
        label: 'Input',
        kind: 'text',
        default: '',
        placeholder: '{{trigger.body.name}}',
        help: 'The value to transform.',
      },
      {
        key: 'arg1',
        label: 'Argument 1',
        kind: 'text',
        default: '',
        placeholder: 'Find / separator / default',
        help: 'replace: text to find. split: separator (default ","). default: value used when input is empty.',
        showIf: { field: 'operation', in: ['replace', 'split', 'default'] },
      },
      {
        key: 'arg2',
        label: 'Argument 2',
        kind: 'text',
        default: '',
        placeholder: 'Replace with',
        help: 'replace: replacement text.',
        showIf: { field: 'operation', in: ['replace'] },
      },
    ],
  },
  {
    type: 'set',
    label: 'Set fields',
    icon: 'list',
    description: 'Build an object from fixed values and variables. Dotted keys (a.b) create nested objects.',
    fields: [
      {
        key: 'fields',
        label: 'Fields',
        kind: 'keyvalue',
        default: [{ key: '', value: '' }],
        placeholder: 'customer.email',
        valuePlaceholder: '{{trigger.body.email}}',
        help: 'Each key becomes a property of this step\'s output.',
      },
    ],
  },
  {
    type: 'delay',
    label: 'Delay',
    icon: 'hourglass',
    description: 'Wait before running the next step.',
    fields: [
      {
        key: 'seconds',
        label: 'Seconds',
        kind: 'number',
        min: 0,
        max: 60,
        step: 1,
        default: 5,
        placeholder: '5',
        help: 'Between 0 and 60.',
      },
    ],
  },
  {
    type: 'storage',
    label: 'Storage',
    icon: 'database',
    description: 'Read or write a small key/value store shared by all workflows.',
    fields: [
      {
        key: 'action',
        label: 'Action',
        kind: 'select',
        options: [opt('set', 'Set value'), opt('get', 'Get value'), opt('increment', 'Increment number')],
        default: 'get',
      },
      {
        key: 'key',
        label: 'Key',
        kind: 'text',
        default: '',
        required: true,
        placeholder: 'signups-count',
        help: 'Name of the stored value. Variables are allowed.',
      },
      {
        key: 'value',
        label: 'Value',
        kind: 'text',
        default: '',
        placeholder: '1',
        help: 'set: value to store. increment: amount to add (default 1).',
        showIf: { field: 'action', in: ['set', 'increment'] },
      },
    ],
  },
];

export const TRIGGER_TYPES = TRIGGERS.map((t) => t.type);
export const STEP_TYPES = STEPS.map((s) => s.type);

export function getMeta() {
  return { triggers: TRIGGERS, steps: STEPS, filterOps: FILTER_OPS };
}

// ---------------------------------------------------------------- normalization

const MAX_TEXT = 100_000;
const MAX_LIST = 200;

function coerceText(v, where) {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string') {
    if (v.length > MAX_TEXT) throw new HttpError(400, `${where} is too long`);
    return v;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  throw new HttpError(400, `${where} must be a string`);
}

function normalizeField(field, raw, where) {
  const w = `${where}.${field.key}`;
  const dflt = structuredClone(field.default);
  switch (field.kind) {
    case 'text':
    case 'textarea': {
      const v = coerceText(raw, w);
      return v === undefined ? dflt : v;
    }
    case 'number': {
      if (raw === undefined || raw === null || raw === '') return dflt;
      const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
      if (!Number.isFinite(n)) throw new HttpError(400, `${w} must be a number`);
      if (field.min !== undefined && n < field.min) throw new HttpError(400, `${w} must be at least ${field.min}`);
      if (field.max !== undefined && n > field.max) throw new HttpError(400, `${w} must be at most ${field.max}`);
      return n;
    }
    case 'select': {
      if (raw === undefined || raw === null || raw === '') return dflt;
      if (!field.options.some((o) => o.value === raw)) {
        throw new HttpError(400, `${w} must be one of: ${field.options.map((o) => o.value).join(', ')}`);
      }
      return raw;
    }
    case 'checkbox': {
      if (raw === undefined || raw === null) return dflt;
      if (typeof raw !== 'boolean') throw new HttpError(400, `${w} must be true or false`);
      return raw;
    }
    case 'keyvalue': {
      if (raw === undefined || raw === null) return dflt;
      if (!Array.isArray(raw)) throw new HttpError(400, `${w} must be a list of {key, value}`);
      if (raw.length > MAX_LIST) throw new HttpError(400, `${w} has too many entries`);
      return raw.map((item, i) => {
        if (!isPlainObject(item)) throw new HttpError(400, `${w}[${i}] must be {key, value}`);
        return {
          key: coerceText(item.key, `${w}[${i}].key`) ?? '',
          value: coerceText(item.value, `${w}[${i}].value`) ?? '',
        };
      });
    }
    case 'conditions': {
      if (raw === undefined || raw === null) return dflt;
      if (!Array.isArray(raw)) throw new HttpError(400, `${w} must be a list of {left, op, right}`);
      if (raw.length > MAX_LIST) throw new HttpError(400, `${w} has too many entries`);
      return raw.map((item, i) => {
        if (!isPlainObject(item)) throw new HttpError(400, `${w}[${i}] must be {left, op, right}`);
        const op = item.op === undefined || item.op === null || item.op === '' ? 'equals' : item.op;
        if (!FILTER_OP_VALUES.includes(op)) {
          throw new HttpError(400, `${w}[${i}].op must be one of: ${FILTER_OP_VALUES.join(', ')}`);
        }
        return {
          left: coerceText(item.left, `${w}[${i}].left`) ?? '',
          op,
          right: coerceText(item.right, `${w}[${i}].right`) ?? '',
        };
      });
    }
    default:
      return dflt;
  }
}

/** Build a clean config from catalog fields; unknown keys are dropped. */
export function normalizeConfig(def, rawConfig, where) {
  if (rawConfig !== undefined && rawConfig !== null && !isPlainObject(rawConfig)) {
    throw new HttpError(400, `${where} must be an object`);
  }
  const src = rawConfig || {};
  const out = {};
  for (const field of def.fields) out[field.key] = normalizeField(field, src[field.key], where);
  return out;
}

export function defaultConfig(def) {
  return normalizeConfig(def, {}, 'config');
}

export const triggerDef = (type) => TRIGGERS.find((t) => t.type === type) || null;
export const stepDef = (type) => STEPS.find((s) => s.type === type) || null;

// ---------------------------------------------------------------- helpers

export class StepError extends Error {}

function isEmpty(v) {
  return v === undefined || v === null || v === '';
}

function asText(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function toNumber(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v !== 'string') return NaN;
  const s = v.trim().replace(/,/g, '');
  if (s === '') return NaN;
  return Number(s);
}

function looseEquals(a, b) {
  if (typeof a === 'object' && a !== null) a = JSON.stringify(a);
  if (typeof b === 'object' && b !== null) b = JSON.stringify(b);
  const na = toNumber(a);
  const nb = toNumber(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== 'boolean' && typeof b !== 'boolean') {
    return na === nb;
  }
  return asText(a) === asText(b);
}

export function evaluateCondition({ left, op, right }) {
  switch (op) {
    case 'equals':
      return looseEquals(left, right);
    case 'not_equals':
      return !looseEquals(left, right);
    case 'contains':
    case 'not_contains': {
      let has;
      if (Array.isArray(left)) has = left.some((item) => looseEquals(item, right));
      else has = asText(left).includes(asText(right));
      return op === 'contains' ? has : !has;
    }
    case 'starts_with':
      return asText(left).startsWith(asText(right));
    case 'gt':
    case 'lt': {
      const a = toNumber(left);
      const b = toNumber(right);
      if (Number.isNaN(a) || Number.isNaN(b)) return false;
      return op === 'gt' ? a > b : a < b;
    }
    case 'exists':
      return !isEmpty(left);
    case 'not_exists':
      return isEmpty(left);
    default:
      return false;
  }
}

function setDeep(target, dottedKey, value) {
  const parts = dottedKey.split('.').map((p) => p.trim());
  if (parts.some((p) => p === '')) throw new StepError(`Invalid field name "${dottedKey}"`);
  if (parts.some((p) => FORBIDDEN_KEYS.has(p))) throw new StepError(`Field name "${dottedKey}" is not allowed`);
  let cur = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!isPlainObject(cur[p])) cur[p] = {};
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
}

function titleCase(s) {
  return s.toLowerCase().replace(/(^|[\s\-_/])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());
}

// ---------------------------------------------------------------- implementations
//
// Each runner gets the step config *after* variables were filled in, and a
// context { store, signal }. It returns the step output, or throws.
// The filter runner returns { passed } and the engine handles stopping.

const runners = {
  async filter(input) {
    const conditions = Array.isArray(input.conditions) ? input.conditions : [];
    if (conditions.length === 0) return { passed: true };
    const results = conditions.map(evaluateCondition);
    const passed = input.match === 'any' ? results.some(Boolean) : results.every(Boolean);
    return { passed };
  },

  async http(input, { signal } = {}) {
    const method = String(input.method || 'GET').toUpperCase();
    if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      throw new StepError(`Unsupported method ${method}`);
    }
    const url = asText(input.url).trim();
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new StepError(url ? `Invalid URL: ${url}` : 'URL is required');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new StepError('URL must start with http:// or https://');
    }

    const headers = new Headers();
    for (const h of Array.isArray(input.headers) ? input.headers : []) {
      const key = asText(h?.key).trim();
      if (!key) continue;
      try {
        headers.append(key, asText(h.value));
      } catch {
        throw new StepError(`Invalid header "${key}"`);
      }
    }

    let body;
    const bodyType = input.bodyType || 'json';
    if (method !== 'GET' && bodyType !== 'none') {
      if (bodyType === 'json') {
        const b = input.body;
        if (typeof b === 'string') {
          const trimmed = b.trim();
          if (trimmed === '') body = undefined;
          else {
            try {
              body = JSON.stringify(JSON.parse(trimmed));
            } catch {
              throw new StepError('Body is not valid JSON (after filling in variables)');
            }
          }
        } else if (b !== undefined && b !== null) {
          body = JSON.stringify(b);
        }
        if (body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
      } else {
        body = asText(input.body);
        if (!headers.has('content-type')) headers.set('content-type', 'text/plain; charset=utf-8');
      }
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(new StepError(`Request timed out after ${HTTP_TIMEOUT_MS / 1000} s`)), HTTP_TIMEOUT_MS);
    const onAbort = () => ac.abort(new StepError('Run was cancelled'));
    signal?.addEventListener('abort', onAbort, { once: true });
    let res;
    let text;
    try {
      res = await fetch(parsed, { method, headers, body, signal: ac.signal, redirect: 'follow' });
      text = await readLimited(res, MAX_HTTP_RESPONSE_BYTES);
    } catch (err) {
      if (ac.signal.aborted && ac.signal.reason instanceof Error) throw new StepError(ac.signal.reason.message);
      const cause = err?.cause?.code || err?.cause?.message;
      throw new StepError(`Request failed: ${err.message}${cause ? ` (${cause})` : ''}`);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }

    let resBody = text;
    if (text !== '') {
      try {
        resBody = JSON.parse(text);
      } catch {
        resBody = text;
      }
    }
    const output = {
      status: res.status,
      ok: res.ok,
      headers: Object.fromEntries(res.headers.entries()),
      body: resBody,
    };
    if (!res.ok && input.allowErrors !== true) {
      const err = new StepError(`HTTP ${res.status} ${res.statusText || ''}`.trim());
      err.output = output;
      throw err;
    }
    return output;
  },

  async formatter(input) {
    const op = input.operation;
    const v = input.input;
    const s = asText(v);
    switch (op) {
      case 'uppercase':
        return { value: s.toUpperCase() };
      case 'lowercase':
        return { value: s.toLowerCase() };
      case 'trim':
        return { value: s.trim() };
      case 'titlecase':
        return { value: titleCase(s) };
      case 'replace': {
        const find = asText(input.arg1);
        if (find === '') return { value: s };
        return { value: s.split(find).join(asText(input.arg2)) };
      }
      case 'split': {
        if (Array.isArray(v)) return { value: v };
        const sep = asText(input.arg1) === '' ? ',' : asText(input.arg1);
        if (s === '') return { value: [] };
        return { value: s.split(sep).map((p) => p.trim()) };
      }
      case 'number': {
        const n = toNumber(v);
        if (Number.isNaN(n)) throw new StepError(`Cannot parse "${s}" as a number`);
        return { value: n };
      }
      case 'length': {
        if (Array.isArray(v)) return { value: v.length };
        if (isPlainObject(v)) return { value: Object.keys(v).length };
        return { value: [...s].length };
      }
      case 'default':
        return { value: isEmpty(v) ? input.arg1 ?? '' : v };
      default:
        throw new StepError(`Unknown operation "${op}"`);
    }
  },

  async set(input) {
    const out = {};
    for (const f of Array.isArray(input.fields) ? input.fields : []) {
      const key = asText(f?.key).trim();
      if (!key) continue;
      setDeep(out, key, f.value === undefined ? '' : f.value);
    }
    return out;
  },

  async delay(input, { signal } = {}) {
    const seconds = toNumber(input.seconds);
    if (Number.isNaN(seconds) || seconds < 0 || seconds > 60) {
      throw new StepError('Delay must be between 0 and 60 seconds');
    }
    await new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new StepError('Run was cancelled'));
      const onAbort = () => {
        clearTimeout(t);
        reject(new StepError('Run was cancelled'));
      };
      const t = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, seconds * 1000);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
    return { waited: seconds };
  },

  async storage(input, { store } = {}) {
    if (!store) throw new StepError('Storage is not available');
    const key = asText(input.key).trim();
    if (!key) throw new StepError('Key is required');
    if (key.length > 200) throw new StepError('Key is too long (max 200 characters)');
    switch (input.action) {
      case 'get':
        return { key, value: store.storageGet(key) };
      case 'set': {
        const value = input.value === undefined ? '' : input.value;
        store.storageSet(key, value);
        await store.save();
        return { key, value };
      }
      case 'increment': {
        const by = isEmpty(input.value) ? 1 : toNumber(input.value);
        if (Number.isNaN(by)) throw new StepError(`Cannot increment by "${asText(input.value)}"`);
        const current = store.storageGet(key);
        const base = isEmpty(current) ? 0 : toNumber(current);
        if (Number.isNaN(base)) throw new StepError(`Stored value for "${key}" is not a number`);
        const value = base + by;
        store.storageSet(key, value);
        await store.save();
        return { key, value };
      }
      default:
        throw new StepError(`Unknown action "${input.action}"`);
    }
  },
};

export async function readLimited(res, limit) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      throw new StepError(`Response body is larger than ${limit / 1024 / 1024} MB`);
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(all);
}

export async function runStep(type, input, ctx) {
  const runner = runners[type];
  if (!runner) throw new StepError(`Unknown step type "${type}"`);
  return runner(input, ctx);
}
