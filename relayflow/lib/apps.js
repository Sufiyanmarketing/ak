// App catalog (served as /api/meta `apps`), connection helpers and app action
// runners. Apps call each service's official REST API with the user's own API key
// or webhook URL. Credentials are looked up from the store at run time; they are
// never put in variables, run records, API responses or error messages.

import { isPlainObject, FORBIDDEN_KEYS, HttpError, randomId, nowIso } from './util.js';
import { normalizeConfig, StepError, readLimited, HTTP_TIMEOUT_MS, MAX_HTTP_RESPONSE_BYTES } from './steps.js';

/** Longer timeout for text generation, which often takes more than 15 s. */
export const GENERATE_TIMEOUT_MS = 60_000;
const MAX_CREDENTIAL_LENGTH = 4096;
const MASK = '••••';

/**
 * Service base URLs. Tests patch this object to point at a local imitation
 * server; it is never read from user config. Webhook apps (slack, discord) keep
 * the path of the user's webhook URL and take the origin from here.
 */
export const APP_BASE_URLS = {
  slack: 'https://hooks.slack.com',
  discord: 'https://discord.com',
  telegram: 'https://api.telegram.org',
  airtable: 'https://api.airtable.com',
  notion: 'https://api.notion.com',
  github: 'https://api.github.com',
  anthropic: 'https://api.anthropic.com',
  resend: 'https://api.resend.com',
};

export const connectionId = () => randomId('cn', 8);

const opt = (value, label) => ({ value, label });
const inBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

// ---------------------------------------------------------------- helpers

function text(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function required(input, key, label) {
  const v = text(input[key]).trim();
  if (!v) throw new StepError(`${label} is required`);
  return v;
}

function kvObject(list, what) {
  const out = {};
  for (const item of Array.isArray(list) ? list : []) {
    const key = text(item?.key).trim();
    if (!key) continue;
    if (FORBIDDEN_KEYS.has(key)) throw new StepError(`${what} name "${key}" is not allowed`);
    out[key] = item.value === undefined || item.value === null ? '' : item.value;
  }
  return out;
}

/** Pull the most useful error text out of a service's error response. */
function serviceErrorText(data) {
  if (typeof data === 'string') return data.trim().slice(0, 500);
  if (!isPlainObject(data)) return '';
  const e = data.error;
  if (isPlainObject(e)) return text(e.message || e.type || JSON.stringify(e));
  if (typeof e === 'string' && !data.message) return e;
  let msg = text(data.message || data.description || data.error || '');
  // GitHub adds field-level details.
  if (Array.isArray(data.errors) && data.errors.length) {
    const details = data.errors
      .map((x) => (isPlainObject(x) ? x.message || [x.resource, x.field, x.code].filter(Boolean).join(' ') : text(x)))
      .filter(Boolean);
    if (details.length) msg += ` (${details.join('; ')})`;
  }
  return msg || JSON.stringify(data).slice(0, 500);
}

/**
 * One request to a service. Returns { status, ok, data } with `data` parsed as
 * JSON when possible. Throws StepError on non-2xx (with the service's message),
 * on timeouts and on network failures.
 */
async function callService(label, { method = 'GET', url, headers = {}, body, signal, timeoutMs = HTTP_TIMEOUT_MS, allowStatus = [] }) {
  const h = new Headers(headers);
  let payload;
  if (body !== undefined) {
    payload = JSON.stringify(body);
    if (!h.has('content-type')) h.set('content-type', 'application/json');
  }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(new StepError(`${label} did not answer within ${timeoutMs / 1000} s`)), timeoutMs);
  const onAbort = () => ac.abort(new StepError('Run was cancelled'));
  if (signal?.aborted) onAbort();
  signal?.addEventListener('abort', onAbort, { once: true });
  let res;
  let raw;
  try {
    res = await fetch(url, { method, headers: h, body: payload, signal: ac.signal, redirect: 'follow' });
    raw = await readLimited(res, MAX_HTTP_RESPONSE_BYTES);
  } catch (err) {
    if (ac.signal.aborted && ac.signal.reason instanceof Error) throw new StepError(ac.signal.reason.message);
    if (err instanceof StepError) throw err;
    const cause = err?.cause?.code || err?.cause?.message;
    throw new StepError(`Could not reach ${label}: ${err.message}${cause ? ` (${cause})` : ''}`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
  let data = raw;
  if (raw !== '') {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  if (!res.ok && !allowStatus.includes(res.status)) {
    const detail = serviceErrorText(data);
    throw new StepError(`${label} error ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  return { status: res.status, ok: res.ok, data };
}

/** Webhook apps: keep the path of the user's webhook URL, origin from APP_BASE_URLS. */
function webhookTarget(app, webhookUrl) {
  const u = new URL(webhookUrl);
  return APP_BASE_URLS[app] + u.pathname + u.search;
}

function checkWebhookUrl(origins, pathPrefix, example) {
  return (value) => {
    let u;
    try {
      u = new URL(value);
    } catch {
      return `must be a URL like ${example}`;
    }
    if (!origins.includes(u.origin) || !u.pathname.startsWith(pathPrefix)) return `must look like ${example}`;
    return null;
  };
}

/** Accept a Notion database id or a link to the database; return the 32-hex id. */
function notionId(raw) {
  const s = text(raw).trim();
  // The id is at the end of the last path segment (links look like
  // https://www.notion.so/ws/My-DB-<32 hex>?v=…); the slug may contain hex letters too.
  const segment = s.split(/[?#]/)[0].split('/').filter(Boolean).pop() || '';
  const m = segment.replace(/-/g, '').match(/[0-9a-f]{32}$/i);
  return m ? m[0].toLowerCase() : s;
}

function notionRichText(content) {
  const s = text(content);
  const parts = [];
  for (let i = 0; i < s.length; i += 2000) parts.push({ type: 'text', text: { content: s.slice(i, i + 2000) } });
  return parts.length ? parts : [{ type: 'text', text: { content: '' } }];
}

const bearer = (token) => ({ authorization: `Bearer ${token}` });
const githubHeaders = (token) => ({
  ...bearer(token),
  accept: 'application/vnd.github+json',
  'x-github-api-version': '2022-11-28',
});
const notionHeaders = (token) => ({ ...bearer(token), 'notion-version': '2022-06-28' });
function anthropicHeaders(apiKey) {
  const h = { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
  if (inBrowser()) h['anthropic-dangerous-direct-browser-access'] = 'true';
  return h;
}

// ---------------------------------------------------------------- catalog

const APPS = [
  {
    app: 'slack',
    label: 'Slack',
    description: 'Post messages to a Slack channel with an Incoming Webhook.',
    color: '#4A154B',
    helpUrl: 'https://api.slack.com/messaging/webhooks',
    canTest: false,
    credentialFields: [
      {
        key: 'webhookUrl', label: 'Incoming Webhook URL', kind: 'secret',
        placeholder: 'https://hooks.slack.com/services/T000/B000/XXXX',
        help: 'Create an app with Incoming Webhooks turned on, then add a webhook to a channel and copy its URL.',
        validate: checkWebhookUrl(['https://hooks.slack.com'], '/services/', 'https://hooks.slack.com/services/…'),
      },
    ],
    actions: [
      {
        action: 'send_message', label: 'Send message', description: 'Post a message to the webhook\'s channel.',
        browser: false,
        fields: [
          { key: 'text', label: 'Message', kind: 'textarea', default: '', required: true, placeholder: 'New signup: {{trigger.body.email}}', help: 'Slack mrkdwn formatting is supported.' },
        ],
        async run(input, creds, env) {
          const msg = required(input, 'text', 'Message');
          await callService('Slack', { method: 'POST', url: webhookTarget('slack', creds.webhookUrl), body: { text: msg }, signal: env.signal });
          return { ok: true };
        },
      },
    ],
  },
  {
    app: 'discord',
    label: 'Discord',
    description: 'Post messages to a Discord channel with a webhook.',
    color: '#5865F2',
    helpUrl: 'https://support.discord.com/hc/en-us/articles/228383668-Intro-to-Webhooks',
    canTest: true,
    credentialFields: [
      {
        key: 'webhookUrl', label: 'Webhook URL', kind: 'secret',
        placeholder: 'https://discord.com/api/webhooks/123/abc',
        help: 'Channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL.',
        validate: checkWebhookUrl(
          ['https://discord.com', 'https://discordapp.com', 'https://canary.discord.com', 'https://ptb.discord.com'],
          '/api/webhooks/', 'https://discord.com/api/webhooks/…',
        ),
      },
    ],
    async test(creds, env) {
      const { data } = await callService('Discord', { url: webhookTarget('discord', creds.webhookUrl), signal: env.signal });
      return data?.name ? `Connected to webhook "${data.name}"` : 'Connected';
    },
    actions: [
      {
        action: 'send_message', label: 'Send message', description: 'Post a message to the webhook\'s channel.',
        browser: true,
        fields: [
          { key: 'content', label: 'Message', kind: 'textarea', default: '', required: true, placeholder: 'New order {{trigger.body.id}}', help: 'Up to 2000 characters.' },
          { key: 'username', label: 'Sender name (optional)', kind: 'text', default: '', placeholder: 'Relayflow', help: 'Overrides the webhook\'s default name.' },
        ],
        async run(input, creds, env) {
          const body = { content: required(input, 'content', 'Message') };
          const username = text(input.username).trim();
          if (username) body.username = username;
          await callService('Discord', { method: 'POST', url: webhookTarget('discord', creds.webhookUrl), body, signal: env.signal });
          return { ok: true };
        },
      },
    ],
  },
  {
    app: 'telegram',
    label: 'Telegram',
    description: 'Send messages with a Telegram bot.',
    color: '#229ED9',
    helpUrl: 'https://core.telegram.org/bots/tutorial#obtain-your-bot-token',
    canTest: true,
    credentialFields: [
      {
        key: 'botToken', label: 'Bot token', kind: 'secret',
        placeholder: '123456789:AAE…',
        help: 'Message @BotFather, send /newbot and copy the token it gives you.',
        validate: (v) => (/^\d+:[\w-]+$/.test(v) ? null : 'must look like 123456789:ABC…'),
      },
    ],
    async test(creds, env) {
      const { data } = await callService('Telegram', { url: `${APP_BASE_URLS.telegram}/bot${creds.botToken}/getMe`, signal: env.signal });
      if (data?.ok === false) throw new StepError(`Telegram error: ${data.description || 'request failed'}`);
      return data?.result?.username ? `Connected as @${data.result.username}` : 'Connected';
    },
    actions: [
      {
        action: 'send_message', label: 'Send message', description: 'Send a text message to a chat, group or channel.',
        browser: true,
        fields: [
          { key: 'chatId', label: 'Chat ID', kind: 'text', default: '', required: true, placeholder: '123456789 or @channelname', help: 'The bot must be a member of the chat. Message the bot first for private chats.' },
          { key: 'text', label: 'Message', kind: 'textarea', default: '', required: true, placeholder: 'Hello {{trigger.body.name}}' },
          { key: 'parseMode', label: 'Formatting', kind: 'select', options: [opt('none', 'Plain text'), opt('Markdown', 'Markdown'), opt('HTML', 'HTML')], default: 'none' },
        ],
        async run(input, creds, env) {
          const body = { chat_id: required(input, 'chatId', 'Chat ID'), text: required(input, 'text', 'Message') };
          if (input.parseMode === 'Markdown' || input.parseMode === 'HTML') body.parse_mode = input.parseMode;
          const { data } = await callService('Telegram', {
            method: 'POST', url: `${APP_BASE_URLS.telegram}/bot${creds.botToken}/sendMessage`, body, signal: env.signal,
          });
          if (data?.ok === false) throw new StepError(`Telegram error: ${data.description || 'request failed'}`);
          return data?.result ?? data;
        },
      },
    ],
  },
  {
    app: 'airtable',
    label: 'Airtable',
    description: 'Create and find records in an Airtable base.',
    color: '#18BFFF',
    helpUrl: 'https://airtable.com/developers/web/guides/personal-access-tokens',
    canTest: true,
    credentialFields: [
      {
        key: 'token', label: 'Personal access token', kind: 'secret',
        placeholder: 'pat…',
        help: 'Create a token with the data.records:read and data.records:write scopes and access to your base.',
      },
    ],
    async test(creds, env) {
      const { data } = await callService('Airtable', { url: `${APP_BASE_URLS.airtable}/v0/meta/whoami`, headers: bearer(creds.token), signal: env.signal });
      return data?.email ? `Connected as ${data.email}` : data?.id ? `Connected (${data.id})` : 'Connected';
    },
    actions: [
      {
        action: 'create_record', label: 'Create record', description: 'Add a row to a table.',
        browser: true,
        fields: [
          { key: 'baseId', label: 'Base ID', kind: 'text', default: '', required: true, placeholder: 'appXXXXXXXXXXXXXX', help: 'The part of the base URL that starts with "app".' },
          { key: 'table', label: 'Table', kind: 'text', default: '', required: true, placeholder: 'Leads', help: 'Table name or ID.' },
          { key: 'fields', label: 'Fields', kind: 'keyvalue', default: [{ key: '', value: '' }], placeholder: 'Field name', valuePlaceholder: '{{trigger.body.email}}', help: 'Field names must match the table. Text is converted to the field type where possible.' },
        ],
        async run(input, creds, env) {
          const baseId = required(input, 'baseId', 'Base ID');
          const table = required(input, 'table', 'Table');
          const { data } = await callService('Airtable', {
            method: 'POST',
            url: `${APP_BASE_URLS.airtable}/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(table)}`,
            headers: bearer(creds.token),
            body: { fields: kvObject(input.fields, 'Field'), typecast: true },
            signal: env.signal,
          });
          return data;
        },
      },
      {
        action: 'find_records', label: 'Find records', description: 'List records, optionally matching a formula.',
        browser: true,
        fields: [
          { key: 'baseId', label: 'Base ID', kind: 'text', default: '', required: true, placeholder: 'appXXXXXXXXXXXXXX' },
          { key: 'table', label: 'Table', kind: 'text', default: '', required: true, placeholder: 'Leads' },
          { key: 'formula', label: 'Filter formula (optional)', kind: 'text', default: '', placeholder: "{Email} = '{{trigger.body.email}}'", help: 'An Airtable formula; records where it is true are returned.' },
          { key: 'maxRecords', label: 'Max records', kind: 'number', min: 1, max: 100, step: 1, default: 10, placeholder: '10', help: 'Between 1 and 100.' },
        ],
        async run(input, creds, env) {
          const baseId = required(input, 'baseId', 'Base ID');
          const table = required(input, 'table', 'Table');
          const params = new URLSearchParams();
          const formula = text(input.formula).trim();
          if (formula) params.set('filterByFormula', formula);
          const max = Math.min(100, Math.max(1, Math.floor(Number(input.maxRecords) || 10)));
          params.set('maxRecords', String(max));
          const { data } = await callService('Airtable', {
            url: `${APP_BASE_URLS.airtable}/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(table)}?${params}`,
            headers: bearer(creds.token),
            signal: env.signal,
          });
          return { records: Array.isArray(data?.records) ? data.records : [] };
        },
      },
    ],
  },
  {
    app: 'notion',
    label: 'Notion',
    description: 'Add pages to a Notion database.',
    color: '#191919',
    helpUrl: 'https://developers.notion.com/docs/create-a-notion-integration',
    canTest: true,
    credentialFields: [
      {
        key: 'token', label: 'Internal integration secret', kind: 'secret',
        placeholder: 'ntn_…',
        help: 'Create an internal integration, copy its secret, then share the database with it (••• → Connections).',
      },
    ],
    async test(creds, env) {
      const { data } = await callService('Notion', { url: `${APP_BASE_URLS.notion}/v1/users/me`, headers: notionHeaders(creds.token), signal: env.signal });
      return data?.name ? `Connected as ${data.name}` : 'Connected';
    },
    actions: [
      {
        action: 'create_page', label: 'Create database page', description: 'Add a page (row) to a database.',
        browser: false,
        fields: [
          { key: 'databaseId', label: 'Database ID or link', kind: 'text', default: '', required: true, placeholder: 'https://www.notion.so/…?v=…', help: 'Paste the database link or its 32-character ID.' },
          { key: 'title', label: 'Title', kind: 'text', default: '', required: true, placeholder: '{{trigger.body.name}}' },
          { key: 'titleProperty', label: 'Title property', kind: 'text', default: 'Name', placeholder: 'Name', help: 'Name of the database\'s title column.' },
          { key: 'properties', label: 'Other properties (text)', kind: 'keyvalue', default: [], placeholder: 'Property name', valuePlaceholder: 'Value', help: 'Each value is written as text; the property must be a Text property.' },
          { key: 'content', label: 'Page content', kind: 'textarea', default: '', placeholder: 'Details: {{trigger.body.message}}', help: 'Added as a paragraph inside the page.' },
        ],
        async run(input, creds, env) {
          const databaseId = notionId(required(input, 'databaseId', 'Database ID'));
          const title = required(input, 'title', 'Title');
          const titleProperty = text(input.titleProperty).trim() || 'Name';
          const properties = {};
          for (const [k, v] of Object.entries(kvObject(input.properties, 'Property'))) {
            properties[k] = { rich_text: notionRichText(v) };
          }
          properties[titleProperty] = { title: notionRichText(title) };
          const body = { parent: { database_id: databaseId }, properties };
          const content = text(input.content);
          if (content.trim()) {
            body.children = [{ object: 'block', type: 'paragraph', paragraph: { rich_text: notionRichText(content) } }];
          }
          const { data } = await callService('Notion', {
            method: 'POST', url: `${APP_BASE_URLS.notion}/v1/pages`, headers: notionHeaders(creds.token), body, signal: env.signal,
          });
          return data;
        },
      },
    ],
  },
  {
    app: 'github',
    label: 'GitHub',
    description: 'Open issues in a GitHub repository.',
    color: '#24292F',
    helpUrl: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens',
    canTest: true,
    credentialFields: [
      {
        key: 'token', label: 'Personal access token', kind: 'secret',
        placeholder: 'github_pat_…',
        help: 'A fine-grained token with "Issues: Read and write" on the repositories you use.',
      },
    ],
    async test(creds, env) {
      const { data } = await callService('GitHub', { url: `${APP_BASE_URLS.github}/user`, headers: githubHeaders(creds.token), signal: env.signal });
      return data?.login ? `Connected as @${data.login}` : 'Connected';
    },
    actions: [
      {
        action: 'create_issue', label: 'Create issue', description: 'Open a new issue.',
        browser: true,
        fields: [
          { key: 'owner', label: 'Owner', kind: 'text', default: '', required: true, placeholder: 'octocat', help: 'User or organization that owns the repository.' },
          { key: 'repo', label: 'Repository', kind: 'text', default: '', required: true, placeholder: 'hello-world' },
          { key: 'title', label: 'Title', kind: 'text', default: '', required: true, placeholder: 'Bug report from {{trigger.body.email}}' },
          { key: 'body', label: 'Description', kind: 'textarea', default: '', placeholder: '{{trigger.body.message}}', help: 'Markdown is supported.' },
          { key: 'labels', label: 'Labels', kind: 'text', default: '', placeholder: 'bug, from-form', help: 'Comma-separated. Labels that do not exist are created only if you have push access.' },
        ],
        async run(input, creds, env) {
          const owner = required(input, 'owner', 'Owner');
          const repo = required(input, 'repo', 'Repository');
          const body = { title: required(input, 'title', 'Title') };
          const desc = text(input.body);
          if (desc) body.body = desc;
          const labels = (Array.isArray(input.labels) ? input.labels.map(text) : text(input.labels).split(','))
            .map((l) => l.trim()).filter(Boolean);
          if (labels.length) body.labels = labels;
          const { data } = await callService('GitHub', {
            method: 'POST',
            url: `${APP_BASE_URLS.github}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
            headers: githubHeaders(creds.token),
            body,
            signal: env.signal,
          });
          return data;
        },
      },
    ],
  },
  {
    app: 'anthropic',
    label: 'Anthropic',
    description: 'Generate text with Claude.',
    color: '#D97757',
    helpUrl: 'https://docs.claude.com/en/api/overview',
    canTest: true,
    credentialFields: [
      {
        key: 'apiKey', label: 'API key', kind: 'secret',
        placeholder: 'sk-ant-…',
        help: 'Create a key in the Claude Console under Settings → API keys.',
      },
    ],
    async test(creds, env) {
      const { data } = await callService('Anthropic', { url: `${APP_BASE_URLS.anthropic}/v1/models`, headers: anthropicHeaders(creds.apiKey), signal: env.signal });
      const n = Array.isArray(data?.data) ? data.data.length : 0;
      return n ? `Connected (${n} models available)` : 'Connected';
    },
    actions: [
      {
        action: 'generate_text', label: 'Generate text', description: 'Send a prompt to Claude and use the reply.',
        browser: true,
        fields: [
          {
            key: 'model', label: 'Model', kind: 'select', default: 'claude-opus-5-5',
            options: [opt('claude-sonnet-5-5', 'Claude Sonnet 5.5'), opt('claude-opus-5-5', 'Claude Opus 5.5'), opt('claude-haiku-5-5', 'Claude Haiku 5.5')],
          },
          { key: 'prompt', label: 'Prompt', kind: 'textarea', default: '', required: true, placeholder: 'Summarize this message in one sentence: {{trigger.body.message}}' },
          { key: 'system', label: 'System prompt (optional)', kind: 'textarea', default: '', placeholder: 'You are a concise assistant.' },
          { key: 'maxTokens', label: 'Max tokens', kind: 'number', min: 1, max: 64000, step: 1, default: 1024, placeholder: '1024', help: 'Upper limit on the length of the reply.' },
        ],
        async run(input, creds, env) {
          const body = {
            model: text(input.model) || 'claude-opus-5-5',
            max_tokens: Math.max(1, Math.floor(Number(input.maxTokens) || 1024)),
            messages: [{ role: 'user', content: required(input, 'prompt', 'Prompt') }],
          };
          const system = text(input.system);
          if (system.trim()) body.system = system;
          const { data } = await callService('Anthropic', {
            method: 'POST', url: `${APP_BASE_URLS.anthropic}/v1/messages`, headers: anthropicHeaders(creds.apiKey), body,
            signal: env.signal, timeoutMs: GENERATE_TIMEOUT_MS,
          });
          const blocks = Array.isArray(data?.content) ? data.content : [];
          return {
            text: blocks.filter((b) => b?.type === 'text').map((b) => b.text).join(''),
            stopReason: data?.stop_reason ?? null,
            usage: data?.usage ?? null,
          };
        },
      },
    ],
  },
  {
    app: 'resend',
    label: 'Resend',
    description: 'Send emails with Resend.',
    color: '#000000',
    helpUrl: 'https://resend.com/docs/dashboard/api-keys/introduction',
    canTest: true,
    credentialFields: [
      {
        key: 'apiKey', label: 'API key', kind: 'secret',
        placeholder: 're_…',
        help: 'Create an API key in the Resend dashboard under API Keys.',
      },
      {
        key: 'from', label: 'Sender address', kind: 'text',
        placeholder: 'Acme <hello@acme.com>',
        help: 'Must use a domain you verified in Resend.',
        validate: (v) => (v.includes('@') ? null : 'must be an email address'),
      },
    ],
    async test(creds, env) {
      const res = await callService('Resend', {
        url: `${APP_BASE_URLS.resend}/domains`, headers: bearer(creds.apiKey), signal: env.signal, allowStatus: [401],
      });
      if (res.status === 401) {
        // Keys with "sending access" only cannot list domains, but are valid.
        if (res.data?.name === 'restricted_api_key') return 'Connected (key can only send emails)';
        throw new StepError(`Resend error 401: ${serviceErrorText(res.data) || 'Unauthorized'}`);
      }
      const n = Array.isArray(res.data?.data) ? res.data.data.length : 0;
      return `Connected (${n} domain${n === 1 ? '' : 's'})`;
    },
    actions: [
      {
        action: 'send_email', label: 'Send email', description: 'Send an email from your sender address.',
        browser: false,
        fields: [
          { key: 'to', label: 'To', kind: 'text', default: '', required: true, placeholder: '{{trigger.body.email}}', help: 'One address, or several separated by commas (max 50).' },
          { key: 'subject', label: 'Subject', kind: 'text', default: '', required: true, placeholder: 'Thanks for signing up' },
          { key: 'text', label: 'Text body', kind: 'textarea', default: '', required: true, placeholder: 'Hi {{trigger.body.name}}, …' },
          { key: 'html', label: 'HTML body (optional)', kind: 'textarea', default: '', placeholder: '<p>Hi {{trigger.body.name}}</p>', help: 'When set, email clients that show HTML use this instead of the text body.' },
        ],
        async run(input, creds, env) {
          const to = (Array.isArray(input.to) ? input.to.map(text) : required(input, 'to', 'To').split(','))
            .map((s) => s.trim()).filter(Boolean);
          if (!to.length) throw new StepError('To is required');
          const body = {
            from: creds.from,
            to,
            subject: required(input, 'subject', 'Subject'),
            text: required(input, 'text', 'Text body'),
          };
          const html = text(input.html);
          if (html.trim()) body.html = html;
          const { data } = await callService('Resend', {
            method: 'POST', url: `${APP_BASE_URLS.resend}/emails`, headers: bearer(creds.apiKey), body, signal: env.signal,
          });
          return { id: data?.id ?? null };
        },
      },
    ],
  },
];

export const APP_NAMES = APPS.map((a) => a.app);
export const appDef = (app) => APPS.find((a) => a.app === app) || null;
export const actionDef = (app, action) => appDef(app)?.actions.find((x) => x.action === action) || null;

/** JSON-safe catalog for /api/meta. */
export function getAppsMeta() {
  return APPS.map((a) => ({
    app: a.app,
    label: a.label,
    description: a.description,
    color: a.color,
    credentialFields: a.credentialFields.map((f) => ({
      key: f.key, label: f.label, kind: f.kind, placeholder: f.placeholder, help: f.help,
    })),
    helpUrl: a.helpUrl,
    canTest: a.canTest,
    actions: a.actions.map((x) => ({
      action: x.action, label: x.label, description: x.description, browser: x.browser, fields: x.fields,
    })),
  }));
}

// ---------------------------------------------------------------- step config

/** Normalize an app step's config: { app, action, connectionId, ...action fields }. */
export function normalizeAppConfig(raw, where, connections = []) {
  if (raw !== undefined && raw !== null && !isPlainObject(raw)) throw new HttpError(400, `${where} must be an object`);
  const src = raw || {};
  const def = appDef(src.app);
  if (!def) throw new HttpError(400, `${where}.app must be one of: ${APP_NAMES.join(', ')}`);
  const act = actionDef(src.app, src.action);
  if (!act) {
    throw new HttpError(400, `${where}.action must be one of: ${def.actions.map((a) => a.action).join(', ')}`);
  }
  let cid = src.connectionId;
  if (cid === undefined || cid === null) cid = '';
  if (typeof cid !== 'string') throw new HttpError(400, `${where}.connectionId must be a string`);
  if (cid !== '' && !connections.some((c) => c.id === cid && c.app === def.app)) {
    throw new HttpError(400, `${where}.connectionId does not match a ${def.label} connection`);
  }
  return { app: def.app, action: act.action, connectionId: cid, ...normalizeConfig(act, src, where) };
}

/** Default step name for an app step. */
export function appStepLabel(app, action) {
  const a = appDef(app);
  const x = actionDef(app, action);
  return a && x ? `${a.label}: ${x.label}` : 'App';
}

// ---------------------------------------------------------------- secrets

function secretValues(def, creds) {
  const out = new Set();
  for (const f of def.credentialFields) {
    if (f.kind !== 'secret') continue;
    const v = typeof creds?.[f.key] === 'string' ? creds[f.key] : '';
    if (v.length < 4) continue;
    out.add(v);
    out.add(encodeURIComponent(v));
    try {
      const u = new URL(v); // webhook URLs: their path is the secret part
      if (u.pathname.length >= 8) out.add(u.pathname);
    } catch { /* not a URL */ }
  }
  // Longest first so a whole value is replaced before any part of it.
  return [...out].sort((a, b) => b.length - a.length);
}

export function scrubText(str, secrets) {
  let s = String(str ?? '');
  for (const secret of secrets) s = s.split(secret).join(MASK);
  return s;
}

function scrubDeep(value, secrets) {
  if (!secrets.length) return value;
  if (typeof value === 'string') return scrubText(value, secrets);
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, secrets));
  if (isPlainObject(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = scrubDeep(v, secrets);
    return out;
  }
  return value;
}

function maskValue(v) {
  const s = typeof v === 'string' ? v : '';
  return s.length >= 12 ? MASK + s.slice(-4) : MASK;
}

/** Connection as returned by the API: credentials replaced by masked values. */
export function maskConnection(c) {
  const credentials = {};
  const fields = appDef(c.app)?.credentialFields || [];
  for (const [k, v] of Object.entries(c.credentials || {})) {
    const f = fields.find((x) => x.key === k);
    // Only fields marked as plain text (e.g. a sender address) are shown as typed.
    credentials[k] = f && f.kind === 'text' && typeof v === 'string' ? v : maskValue(v);
  }
  return {
    id: c.id,
    app: c.app,
    name: c.name,
    credentials,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    lastTest: c.lastTest ?? null,
  };
}

// ---------------------------------------------------------------- connections

function cleanName(raw, fallback) {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') throw new HttpError(400, 'name must be a string');
  return raw.trim().slice(0, 200) || fallback;
}

/**
 * Validate credential input. With `existing`, keys left out or sent as "" keep
 * their stored value; otherwise every field is required.
 */
function cleanCredentials(def, raw, existing) {
  if (raw === undefined || raw === null) {
    if (existing) return { values: { ...existing }, changed: false };
    raw = {};
  }
  if (!isPlainObject(raw)) throw new HttpError(400, 'credentials must be an object');
  const values = {};
  let changed = false;
  for (const f of def.credentialFields) {
    let v = raw[f.key];
    if (v !== undefined && v !== null && typeof v !== 'string') throw new HttpError(400, `${f.label} must be text`);
    v = typeof v === 'string' ? v.trim() : '';
    if (v === '') {
      if (existing && typeof existing[f.key] === 'string' && existing[f.key] !== '') {
        values[f.key] = existing[f.key];
        continue;
      }
      throw new HttpError(400, `${f.label} is required`);
    }
    if (v.length > MAX_CREDENTIAL_LENGTH) throw new HttpError(400, `${f.label} is too long`);
    const problem = f.validate ? f.validate(v) : null;
    if (problem) throw new HttpError(400, `${f.label} ${problem}`);
    if (!existing || existing[f.key] !== v) changed = true;
    values[f.key] = v;
  }
  return { values, changed };
}

export function newConnection(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Request body must be a JSON object');
  const def = appDef(body.app);
  if (!def) throw new HttpError(400, `app must be one of: ${APP_NAMES.join(', ')}`);
  const { values } = cleanCredentials(def, body.credentials, null);
  const t = nowIso();
  return {
    id: connectionId(),
    app: def.app,
    name: cleanName(body.name, def.label),
    credentials: values,
    createdAt: t,
    updatedAt: t,
    lastTest: null,
  };
}

/** Apply a PUT body. Validates first, then mutates. */
export function updateConnection(conn, body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Request body must be a JSON object');
  const def = appDef(conn.app);
  if (!def) throw new HttpError(400, 'This connection\'s app is no longer available');
  const name = cleanName(body.name, conn.name);
  const { values, changed } = cleanCredentials(def, body.credentials, conn.credentials || {});
  conn.name = name;
  conn.credentials = values;
  if (changed) conn.lastTest = null; // the old result no longer applies
  conn.updatedAt = nowIso();
  return conn;
}

/** Names of workflows with a step that uses this connection. */
export function workflowsUsingConnection(workflows, id) {
  return workflows
    .filter((wf) => (wf.steps || []).some((s) => s.type === 'app' && s.config?.connectionId === id))
    .map((wf) => wf.name);
}

/** Test a connection; stores and returns { ok, message }. */
export async function testConnection(conn, { signal } = {}) {
  const def = appDef(conn.app);
  if (!def) throw new HttpError(400, 'This connection\'s app is no longer available');
  if (!def.canTest || !def.test) {
    throw new HttpError(400, `${def.label} connections cannot be tested without sending a message. Use "Test this step" instead.`);
  }
  const secrets = secretValues(def, conn.credentials);
  let result;
  try {
    result = { ok: true, message: scrubText(await def.test(conn.credentials || {}, { signal }), secrets) };
  } catch (err) {
    result = { ok: false, message: scrubText(err?.message || String(err), secrets) };
  }
  conn.lastTest = { ...result, at: nowIso() };
  return result;
}

// ---------------------------------------------------------------- running

/**
 * Run an app step. `input` is the rendered step config ({ app, action,
 * connectionId, ...fields }); credentials come from the store and stay inside
 * this function. Errors and outputs are scrubbed of credential values.
 */
export async function runAppStep(input, { store, signal } = {}) {
  const def = appDef(input?.app);
  if (!def) throw new StepError(`Unknown app "${text(input?.app)}"`);
  const act = actionDef(def.app, input.action);
  if (!act) throw new StepError(`Unknown ${def.label} action "${text(input.action)}"`);
  const cid = text(input.connectionId).trim();
  if (!cid) throw new StepError('Choose a connection');
  const conn = store?.getConnection ? store.getConnection(cid) : null;
  if (!conn || conn.app !== def.app) throw new StepError(`The ${def.label} connection was not found. Choose another connection.`);
  const creds = { ...(conn.credentials || {}) };
  const secrets = secretValues(def, creds);
  try {
    const output = await act.run(input, creds, { signal });
    return scrubDeep(output, secrets);
  } catch (err) {
    throw new StepError(scrubText(err?.message || String(err), secrets));
  }
}
