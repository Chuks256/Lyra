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
await build({
  entryPoints: [path.join(__dirname, 'src/cli.ts')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: path.join(outDir, 'cli.js'),
  external: [
    // Keep native node built-ins external
    'node:*',
    'fs', 'path', 'os', 'crypto', 'http', 'https', 'net', 'stream',
    'child_process', 'events', 'util', 'url', 'buffer', 'zlib',
    'worker_threads', 'perf_hooks', 'async_hooks', 'readline',
    // Keep npm deps that must stay external (native addons, etc.)
    'better-sqlite3',
    'sharp',
  ],
  logLevel: 'info',
});

// Make executable
fs.chmodSync(path.join(outDir, 'cli.js'), 0o755);

// 2. Build the web frontend and copy into dist/web
const webDir = path.join(root, 'apps/web');
const webDistDir = path.join(webDir, 'dist');
const outWebDir = path.join(outDir, 'web');

console.log('\n  Building frontend…');
execSync('npm run build', { cwd: webDir, stdio: 'inherit' });

fs.cpSync(webDistDir, outWebDir, { recursive: true });
console.log('  Copied frontend build → dist/web');
console.log('\n  Done ✓');
