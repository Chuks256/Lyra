#!/usr/bin/env node
/**
 * copy-web.js
 * Copies the built web frontend from apps/web/dist into packages/lyra-engine/web/
 * so it gets included in the npm publish via the "files" field.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const src = path.resolve(__dirname, '../../../apps/web/dist');
const dest = path.resolve(__dirname, '../web');

if (!fs.existsSync(src)) {
  console.warn(`Warning: web dist not found at ${src}. Skipping copy.`);
  console.warn('Run `pnpm --filter apps/web build` first to generate the web UI.');
  process.exit(0);
}

// Remove existing web dir
if (fs.existsSync(dest)) {
  fs.rmSync(dest, { recursive: true });
}

// Recursive copy
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const destPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDir(src, dest);
console.log(`Web assets copied: ${src} -> ${dest}`);
