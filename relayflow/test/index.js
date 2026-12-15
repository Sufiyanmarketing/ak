// Entry point for `node --test test/`: on Node 22 a directory argument is
// resolved as a module (test/index.js), so this file loads every *.test.js here.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
for (const name of readdirSync(here).filter((n) => n.endsWith('.test.js')).sort()) {
  await import(pathToFileURL(join(here, name)).href);
}
