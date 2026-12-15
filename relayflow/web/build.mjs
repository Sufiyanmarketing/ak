// Builds the browser edition: one self-contained HTML page that runs the
// editor and the workflow engine with no server. Output: web/relayflow.html
//
//   node web/build.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

// Module name -> source file, in dependency order.
const MODULES = [
  ['util', join(HERE, 'browser-util.js')],
  ['template', join(ROOT, 'lib/template.js')],
  ['steps', join(ROOT, 'lib/steps.js')],
  ['apps', join(ROOT, 'lib/apps.js')],
  ['engine', join(ROOT, 'lib/engine.js')],
  ['workflows', join(ROOT, 'lib/workflows.js')],
  ['store', join(HERE, 'browser-store.js')],
  ['api', join(HERE, 'browser-api.js')],
];

function wrapModule(name, src) {
  const exported = [];
  let code = src.replace(/^import\s*\{([\s\S]*?)\}\s*from\s*['"]\.\/([\w-]+)\.js['"];?/gm, (_, names, from) => {
    const list = names.split(',').map((n) => n.trim()).filter(Boolean)
      .map((n) => n.replace(/\s+as\s+/, ': '));
    return `const { ${list.join(', ')} } = __m[${JSON.stringify(from)}];`;
  });
  if (/^import\s/m.test(code)) throw new Error(`${name}: unsupported import left in module`);
  code = code.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, id) => {
    exported.push(id);
    return `${kind} ${id}`;
  });
  if (/^export\s/m.test(code)) throw new Error(`${name}: unsupported export left in module`);
  return `__m[${JSON.stringify(name)}] = (function () {\n${code}\nreturn { ${exported.join(', ')} };\n})();\n`;
}

const escScript = (s) => s.replace(/<\/script/gi, '<\\/script');

const parts = [];
for (const [name, file] of MODULES) parts.push(wrapModule(name, await readFile(file, 'utf8')));
const engine = `(function () {\n'use strict';\nconst __m = {};\n${parts.join('\n')}})();`;

const css = await readFile(join(ROOT, 'public/styles.css'), 'utf8');
const app = await readFile(join(ROOT, 'public/app.js'), 'utf8');
const html = await readFile(join(ROOT, 'public/index.html'), 'utf8');

const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'))
  .replace(/<script src="app\.js"><\/script>/, '');
const icon = (html.match(/<link rel="icon"[^>]*>/) || [''])[0];

const banner = `<div class="edition-note" id="edition-note">Browser edition: your workflows are saved in this browser, and schedules run while this page is open. Webhook triggers need the <a href="https://github.com/sufiyanmarketing/ak/tree/claude/happy-planck-r6wuqg/relayflow">server version</a>. HTTP request steps can only call services that allow browser requests (CORS). <button type="button" id="edition-close" aria-label="Hide this note">×</button></div>`;

const extraCss = `
.edition-note { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 90; width: min(720px, calc(100vw - 32px)); background: var(--surface); color: var(--text-2); border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.12); padding: 10px 40px 10px 14px; font-size: 13px; line-height: 1.45; }
.edition-note a { color: var(--brand); }
.edition-note button { position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; border: 0; background: none; color: var(--muted); font-size: 18px; cursor: pointer; border-radius: 6px; }
.edition-note button:hover { background: var(--sunken); }
`;

const closeNote = `document.getElementById('edition-close').addEventListener('click', function () { document.getElementById('edition-note').hidden = true; });`;

const out = `<title>Relayflow</title>
<meta name="claude:search" content="Relayflow is a workflow automation builder that runs in the browser. You pick a trigger (manual or on a schedule), chain steps such as filters, HTTP requests, text formatting, set fields, delays and a small key-value store, test each step and review every run step by step. It works like an automation tool or integration platform, laid out as a vertical chain of step cards with a settings panel.">
<meta name="claude:viewport-fit-sides" content="cover">
${icon}
<style>
${css}
${extraCss}
</style>
${body}
${banner}
<script>
window.RELAYFLOW_EDITION = 'browser';
${escScript(engine)}
</script>
<script>
${escScript(app)}
${closeNote}
</script>
`;

const target = join(HERE, 'relayflow.html');
await writeFile(target, out);
console.log(`Wrote ${target} (${Math.round(out.length / 1024)} KB)`);
