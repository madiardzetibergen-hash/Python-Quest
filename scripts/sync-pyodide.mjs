import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'node_modules', 'pyodide');
const dstDir = path.join(rootDir, 'public', 'pyodide');

const REQUIRED_FILES = [
  'pyodide.mjs',
  'pyodide.js',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
];

if (!fs.existsSync(srcDir)) {
  console.warn('[sync-pyodide] node_modules/pyodide not found yet; skipping.');
  process.exit(0);
}

fs.mkdirSync(dstDir, { recursive: true });

let copied = 0;
for (const fileName of REQUIRED_FILES) {
  const from = path.join(srcDir, fileName);
  const to = path.join(dstDir, fileName);
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, to);
    copied += 1;
  }
}

console.log(`[sync-pyodide] Copied ${copied} Pyodide runtime files to public/pyodide/`);
