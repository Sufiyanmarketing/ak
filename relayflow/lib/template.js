// Variable rules for `{{ path }}` placeholders (see SPEC.md "Variables").
//
//   {{trigger.body.email}}  -> value from the trigger payload
//   {{steps.2.body.id}}     -> value from the output of step 2 (1-based)
//   {{now}}                 -> current ISO time
//
// Missing paths become "". If a string is exactly one placeholder and the value
// is an object/array/number/boolean, the raw value is kept. Otherwise objects
// are JSON-stringified when inserted into text.

const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;
const WHOLE = /^\{\{\s*([^{}]*?)\s*\}\}$/;

/** Split "a.b[0].c" into ["a","b","0","c"]. */
export function splitPath(path) {
  return String(path)
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .map((p) => p.trim())
    .filter((p) => p !== '');
}

/**
 * Resolve a path against the variable context.
 * ctx = { trigger: payload, steps: { "1": output, ... }, now?: ISO }
 * Returns undefined when any part of the path is missing.
 */
export function resolvePath(ctx, path) {
  const parts = splitPath(path);
  if (parts.length === 0) return undefined;
  const [root, ...rest] = parts;
  let cur;
  if (root === 'now') {
    if (rest.length) return undefined;
    return ctx?.now ?? new Date().toISOString();
  } else if (root === 'trigger') {
    cur = ctx?.trigger;
  } else if (root === 'steps') {
    cur = ctx?.steps;
  } else {
    return undefined;
  }
  for (const key of rest) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== 'object') return undefined;
    // Own properties only: never walk into prototypes (__proto__, constructor...).
    if (!Object.prototype.hasOwnProperty.call(cur, key)) return undefined;
    cur = cur[key];
  }
  return cur;
}

function toText(value) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value);
}

/** Render one string. May return a non-string when the whole string is one placeholder. */
export function renderString(str, ctx) {
  if (typeof str !== 'string' || !str.includes('{{')) return str;
  const whole = WHOLE.exec(str);
  if (whole) {
    const value = resolvePath(ctx, whole[1]);
    if (value === undefined || value === null) return '';
    if (typeof value === 'object' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    return String(value);
  }
  return str.replace(PLACEHOLDER, (_, path) => toText(resolvePath(ctx, path)));
}

/** Render every string inside a config value (objects and arrays are walked). */
export function render(value, ctx) {
  if (typeof value === 'string') return renderString(value, ctx);
  if (Array.isArray(value)) return value.map((v) => render(v, ctx));
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = render(v, ctx);
    return out;
  }
  return value;
}

/** Render a value but always return text (used where a field must be a string, e.g. a URL). */
export function renderText(value, ctx) {
  return toText(render(value, ctx));
}
