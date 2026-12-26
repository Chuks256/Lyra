#!/usr/bin/env node
/**
 * lyra-engine bin entry point.
 * Delegates to @lyra/cli. In a workspace dev setup the CLI package is
 * resolved via node_modules symlinks; in a published npm install the CLI
 * dist is bundled alongside this package.
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const require = createRequire(import.meta.url);

try {
  // Resolve the CLI entry point from the installed @lyra/cli package
  const cliPath = require.resolve('@lyra/cli/dist/cli.js');
  await import(cliPath);
} catch {
  console.error(
    'Error: Could not locate @lyra/cli. Run `npm install` to ensure all dependencies are installed.',
  );
  process.exit(1);
}
