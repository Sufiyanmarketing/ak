# Relayflow

A small self-hosted workflow automation tool. A workflow has one trigger and a
chain of steps; when the trigger fires, the steps run in order and can use data
from the trigger and from earlier steps.

## Start it

Needs Node.js 22 or newer. No `npm install` is needed.

```bash
cd relayflow
npm start            # or: node server.js
```

Open http://127.0.0.1:3210. Data is saved in `relayflow/data/db.json`.
App connections (API keys, bot tokens, webhook URLs) are stored there in plain
text: the editor never shows them again, but anyone who can read `db.json` can.
Use `PORT=4000 npm start` for another port.

## Triggers

- **Webhook**: each workflow gets its own URL (`/hooks/<token>`). Switch the
  workflow on, then send any request to that URL. The JSON body is available as
  `{{trigger.body.…}}`.
- **Schedule**: runs every N minutes while the workflow is on.
- **Manual**: runs when you press **Run now**, using the sample data you enter.

## Steps

| Step | What it does |
|---|---|
| Filter | Stops the run unless the conditions match |
| HTTP request | Calls any web API or webhook (e.g. a Slack or Discord incoming webhook) |
| Formatter | Upper/lower/title case, trim, replace, split, number, length, default |
| Set fields | Builds an object from key/value pairs |
| Delay | Waits up to 60 seconds |
| Storage | Saves, reads or counts values shared across workflows |

Use `{{trigger.body.email}}`, `{{steps.2.body.id}}` or `{{now}}` in any field;
the **{ }** button next to a field lists what is available. **Test this step**
shows a step's output, and the **Runs** tab shows every run step by step.

## Making webhooks reachable from the internet

The server listens on `127.0.0.1` only. To receive webhooks from other services,
run it behind a tunnel or reverse proxy, or start it with `HOST=0.0.0.0` on a
machine you control. The editor and API have no login, so don't expose the
editor port to the public internet; expose only `/hooks/` through a proxy.

## Tests

```bash
npm test
```

See `SPEC.md` for the data model and API.
