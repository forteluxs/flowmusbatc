import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const contentPath = path.join(root, 'dist', 'extension', 'content.js');

const code = readFileSync(contentPath, 'utf8');
// tsc (NodeNext + "type": "module") appends "export {};" to mark the file as a
// module. Content scripts must be classic scripts, so strip it.
const fixed = code.replace(/^export \{\};\s*$/m, '');

if (fixed === code) {
  console.error('[postbuild] WARNING: no "export {};" found, nothing to strip.');
} else {
  writeFileSync(contentPath, fixed);
  console.log('[postbuild] Stripped "export {};" from dist/extension/content.js');
}
