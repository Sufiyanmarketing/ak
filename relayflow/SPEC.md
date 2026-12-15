# Relayflow spec

Relayflow is a small, self-hosted workflow automation tool. A **workflow** has one
**trigger** and an ordered list of **steps**. When the trigger fires, the steps run
in order; each step can use data from the trigger and from earlier steps.

This spec is the contract between the server (`server.js`, `lib/`) and the
editor (`public/`). Change it only together with both sides.

## Running

- Node.js 22+, **no npm dependencies** (only `node:` built-ins).
- `node relayflow/server.js` serves on `http://127.0.0.1:3210`.
  `PORT` and `HOST` env vars override. Default host is `127.0.0.1`.
- Data lives in `relayflow/data/db.json` (created on first run, git-ignored).
  Writes are atomic (write temp file, then rename).
- The editor is static files in `relayflow/public/`, served at `/`.

## Data model

```jsonc
// Workflow
{
  "id": "wf_xxxxxxxx",
  "name": "New lead to Slack",
  "enabled": true,                 // only affects webhook + schedule triggers
  "webhookToken": "random 24 hex", // generated on create, used in /hooks/:token
  "trigger": { "type": "webhook" | "schedule" | "manual", "config": {} },
  "steps": [ { "id": "st_xxxxxx", "type": "http", "name": "Post to Slack", "config": {} } ],
  "sample": { },                   // last trigger payload seen (used for tests & variable picker)
  "createdAt": "ISO", "updatedAt": "ISO"
}

// Run
{
  "id": "run_xxxxxxxx",
  "workflowId": "wf_xxxxxxxx",
  "test": false,                    // true for runs started from "Test" buttons
  "status": "running" | "success" | "error" | "filtered",
  "trigger": { "type": "webhook", "payload": { } },
  "startedAt": "ISO", "finishedAt": "ISO",
  "steps": [ {
    "stepId": "st_xxxxxx", "index": 1, "type": "http", "name": "Post to Slack",
    "status": "success" | "error" | "filtered" | "skipped",
    "input": { },                   // config after variables were filled in
    "output": { },                  // step result (see step types)
    "error": "message or null",
    "ms": 123
  } ]
}
```

Keep the newest 200 runs per workflow; drop older ones.

## Triggers

| type | config | payload given to steps |
|---|---|---|
| `webhook` | `{}` | `{ method, query, headers, body }` — any HTTP method on `/hooks/:token`. `body` is parsed JSON, or form fields, or raw text. Headers: drop `cookie` and `authorization`. Max body 1 MB. |
| `schedule` | `{ "everyMinutes": 1..1440 }` | `{ firedAt: ISO }` — checked every 15 s; fires when `everyMinutes` have passed since the last fire. |
| `manual` | `{ "samplePayload": "JSON text" }` | the parsed `samplePayload` (or `{}`) |

A webhook call answers right away with `202 {"ok":true,"runId":"..."}` and runs
the workflow in the background. Disabled workflow or unknown token: `404`.

## Variables

Any string in a step config may contain `{{ path }}`:

- `{{trigger.body.email}}` — from the trigger payload.
- `{{steps.2.body.id}}` — from the **output** of step number 2 (1-based, in workflow order).
- `{{now}}` — current ISO time.

Missing paths become an empty string. If the whole string is exactly one
`{{ path }}` and the value is an object/array/number/boolean, keep the raw value
(not stringified). Otherwise objects are JSON-stringified when inserted.

## Step types

| type | config | output |
|---|---|---|
| `filter` | `{ match: "all"\|"any", conditions: [ { left, op, right } ] }`, `op` ∈ `equals, not_equals, contains, not_contains, starts_with, gt, lt, exists, not_exists` | `{ passed: bool }`. If not passed: step status `filtered`, run status `filtered`, later steps `skipped`. |
| `http` | `{ method: GET\|POST\|PUT\|PATCH\|DELETE, url, headers: [ {key,value} ], bodyType: "json"\|"text"\|"none", body }` | `{ status, ok, headers, body }` (`body` parsed as JSON when possible). 15 s timeout. Non-2xx is a step **error** unless `config.allowErrors` is true. |
| `formatter` | `{ operation, input, arg1, arg2 }`; `operation` ∈ `uppercase, lowercase, trim, titlecase, replace (arg1→arg2), split (by arg1 → array), number (parse), length, default (input or arg1 if empty)` | `{ value }` |
| `set` | `{ fields: [ {key,value} ] }` | object of key → value (dotted keys make nested objects) |
| `delay` | `{ seconds: 0..60 }` | `{ waited: seconds }` |
| `storage` | `{ action: "set"\|"get"\|"increment", key, value }` | `{ key, value }` — a small key/value store shared by all workflows, saved in db.json |

No step type may execute user-supplied code.

A step error stops the run: the step gets status `error`, the run gets
`error`, later steps are `skipped`.

## HTTP API (JSON)

| method & path | body | returns |
|---|---|---|
| `GET /api/meta` | | `{ triggers: [...], steps: [...] }` — catalog: each entry `{ type, label, description, fields: [ { key, label, kind: "text"\|"textarea"\|"number"\|"select"\|"keyvalue"\|"conditions"\|"checkbox", options?, placeholder?, help? } ] }`. The editor renders forms from this. |
| `GET /api/workflows` | | `[ workflow + { lastRun: {id,status,startedAt} \| null } ]` |
| `POST /api/workflows` | `{ name? }` | new workflow (manual trigger, no steps, disabled) |
| `GET /api/workflows/:id` | | workflow |
| `PUT /api/workflows/:id` | `{ name, enabled, trigger, steps }` | saved workflow. Server validates types, fills missing step ids, ignores unknown fields. |
| `DELETE /api/workflows/:id` | | `{ ok: true }` (also deletes its runs) |
| `POST /api/workflows/:id/run` | `{ payload? }` | the finished run (`test: true`). Payload defaults to `workflow.sample`, then manual `samplePayload`, then `{}`. |
| `POST /api/workflows/:id/test-step/:stepId` | `{ payload? }` | a finished test run that stops after that step |
| `GET /api/runs?workflowId=&limit=50` | | runs, newest first |
| `GET /api/runs/:id` | | run |
| `* /hooks/:token` | anything | `202 { ok, runId }` |

Errors: `{ "error": "message" }` with 400/404/500. Request bodies max 1 MB.
Every trigger firing (webhook, schedule, run, test) stores its payload as
`workflow.sample`.

## Editor (public/)

Single page, vanilla JS, no external scripts or fonts. Original look and name;
not modelled on any other product's branding.

- **Left sidebar:** workflow list (name, on/off switch, last run status dot), "New workflow".
- **Editor (centre):** workflow name (editable), on/off switch, and a vertical
  chain of cards: the trigger card first, then step cards numbered 1..n, with a
  "+" between cards to insert a step and a final "+ Add step". Cards show type icon,
  name and a one-line summary; reorder with up/down buttons; delete with confirm.
- **Right panel:** settings form for the selected card, built from `/api/meta`.
  Webhook trigger shows its full URL (`location.origin + /hooks/ + token`) with Copy.
  Each text field has an "Insert variable" picker listing paths from the
  trigger sample and from earlier steps' outputs in the last run.
  "Test this step" button shows the step's output or error.
- **Save:** explicit Save button plus autosave 1 s after edits; "Saved" / "Unsaved" indicator.
- **Runs tab:** list of runs (status, time, test badge); clicking one shows each
  step's status, time, input and output as formatted JSON.
- "Run now" button for the whole workflow.

## App connections (v2)

Apps are ready-made actions for common services. A **connection** holds the
credential for one app account; an **app step** uses a connection plus a few
simple fields. Apps reach services over HTTPS with the user's own API key or
webhook URL (no OAuth).

### Data

```jsonc
// db.connections[]
{
  "id": "cn_xxxxxxxx",
  "app": "telegram",
  "name": "My bot",                 // user label
  "credentials": { "botToken": "…" },// secret values, never sent back to the editor
  "createdAt": "ISO", "updatedAt": "ISO",
  "lastTest": { "ok": true, "message": "Connected as @mybot", "at": "ISO" } | null
}
```

Steps of an app action have `type: "app"` and
`config: { app, action, connectionId, ...action fields }`.

### Catalog: `GET /api/meta` gains `apps`

```jsonc
apps: [ {
  "app": "telegram", "label": "Telegram",
  "description": "Send messages with a Telegram bot.",
  "color": "#hex",                 // tile colour; the editor shows the initials on it, no logos
  "credentialFields": [ { key, label, kind: "secret"|"text", placeholder, help } ],
  "helpUrl": "https://…",          // official page explaining where to find the key
  "canTest": true,
  "actions": [ {
    "action": "send_message", "label": "Send message", "description": "…",
    "browser": true,               // false when the service blocks browser requests (CORS)
    "fields": [ /* same field format as steps; variables allowed */ ]
  } ]
} ]
```

Starter apps and actions (follow each service's official REST API):

| app | credentials | actions → output |
|---|---|---|
| `slack` | `webhookUrl` (Incoming Webhook) | `send_message {text}` → `{ok}` · browser: false · no test |
| `discord` | `webhookUrl` | `send_message {content, username?}` → `{ok}` · test: GET the webhook URL |
| `telegram` | `botToken` | `send_message {chatId, text, parseMode: none\|Markdown\|HTML}` → message object · test: getMe |
| `airtable` | `token` (personal access token) | `create_record {baseId, table, fields: keyvalue}` → record · `find_records {baseId, table, formula?, maxRecords}` → `{records}` · test: whoami |
| `notion` | `token` (internal integration) | `create_page {databaseId, title, titleProperty (default "Name"), properties: keyvalue (text values), content (paragraph text)}` → page · browser: false · test: users/me |
| `github` | `token` | `create_issue {owner, repo, title, body, labels (comma list)}` → issue · test: GET /user |
| `anthropic` | `apiKey` | `generate_text {model: claude-sonnet-5-5\|claude-opus-5-5\|claude-haiku-5-5, prompt, system, maxTokens (default 1024)}` → `{text, stopReason, usage}` · test: GET /v1/models. In a browser send `anthropic-dangerous-direct-browser-access: true`. |
| `resend` | `apiKey`, `from` (sender address) | `send_email {to, subject, text, html?}` → `{id}` · browser: false · test: GET /domains |

Outputs are the service's JSON (trimmed where noted). A non-2xx response is a
step error whose message includes the service's own error text. 15 s timeout,
1 MB response cap, same as the http step.

### Secrets

- Credentials are never returned by any API: connections come back with
  `credentials` replaced by `{ key: "••••" + last 4 chars }`.
- Credentials are never available as `{{ }}` variables and never written into
  run records (run step `input` shows the config, which only holds `connectionId`).
- Error messages must not echo a credential.
- `db.json` stores them in plain text; the README says so.

### API additions

| method & path | body | returns |
|---|---|---|
| `GET /api/connections` | | masked connections |
| `POST /api/connections` | `{ app, name?, credentials }` | masked connection (201) |
| `PUT /api/connections/:id` | `{ name?, credentials? }` — credential keys left out or sent as `""` keep their stored value | masked connection |
| `DELETE /api/connections/:id` | | `{ ok }` (400 if a workflow step still uses it, listing the workflow names) |
| `POST /api/connections/:id/test` | | `{ ok, message }` and stores `lastTest` |

`PUT /api/workflows/:id` validates app steps: known app + action, fields per
the action, and `connectionId` that exists for that app (an empty
`connectionId` is allowed while editing; running such a step is a step error
"Choose a connection").

### Editor

- Sidebar gains an **Apps** item opening a Connections page: connected
  accounts grouped by app (tile, name, masked credential, last test result,
  Test / Edit / Delete), and **Connect an app**: app grid → credential form with
  the help link → Save & test.
- The add-step chooser shows **Apps** (app tiles, then that app's actions) above
  the built-in tools. An app step's settings show a connection picker
  ("+ New connection" opens the connect form inline) followed by the action's
  fields with the usual variable picker.
- App tiles: rounded square in the app's `color` with its initials, never a logo.
- Browser edition: actions with `browser: false` show "Needs the server
  version" and are disabled.
