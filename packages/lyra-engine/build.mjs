#!/usr/bin/env node
import { build } from '../../node_modules/esbuild/lib/main.js';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const outDir = path.join(__dirname, 'dist');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// 1. Bundle CLI + all workspace deps into one file
console.log('  Bundling CLI…');
await build({
  entryPoints: [path.join(root, 'packages/cli/src/cli.ts')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: path.join(outDir, 'cli.cjs'),
  external: [
    'node:*', 'fs', 'path', 'os', 'crypto', 'http', 'https', 'net',
    'stream', 'child_process', 'events', 'util', 'url', 'buffer',
    'zlib', 'worker_threads', 'perf_hooks', 'async_hooks', 'readline',
    'better-sqlite3',
  ],
  tsconfig: path.join(root, 'tsconfig.base.json'),
  logLevel: 'info',
});

// Ensure single shebang + make executable
const cjsPath = path.join(outDir, 'cli.cjs');
let content = fs.readFileSync(cjsPath, 'utf8');
content = content.replace(/^#!.*\n/gm, '');  // strip any existing shebangs
fs.writeFileSync(cjsPath, '#!/usr/bin/env node\n' + content);
fs.chmodSync(cjsPath, 0o755);

// 2. Build the web frontend and copy into dist/web
const webDir = path.join(root, 'apps/web');
const outWebDir = path.join(outDir, 'web');

console.log('\n  Building frontend…');
execSync('npm run build', { cwd: webDir, stdio: 'inherit' });

fs.cpSync(path.join(webDir, 'dist'), outWebDir, { recursive: true });

console.log('\n  Done ✓');
console.log(`  → ${outDir}\n`);
