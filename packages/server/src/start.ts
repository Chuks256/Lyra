import { LyraServer } from '@lyra/api';
import { ConfigManager } from '@lyra/core';
import path from 'node:path';
import url from 'node:url';
import os from 'node:os';
import fs from 'node:fs';

export interface StartOptions {
  port?: number;
  host?: string;
  dataDir?: string;
  webDistDir?: string;
}

function findWebDist(): string | null {
  // Works in both ESM (import.meta.url) and CJS bundle (__dirname injected by esbuild)
  let dir: string;
  try {
    dir = path.dirname(url.fileURLToPath(import.meta.url));
  } catch {
    // eslint-disable-next-line no-undef
    dir = (typeof __dirname !== 'undefined') ? __dirname : process.cwd();
  }
  const candidates = [
    // In the monorepo: packages/server/dist -> apps/web/dist
    path.resolve(dir, '../../..', 'apps/web/dist'),
    // When packaged for npm: alongside the dist folder
    path.resolve(dir, '../web'),
    path.resolve(dir, '../../web'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return null;
}

export async function startServer(options: StartOptions = {}): Promise<{
  url: string;
  stop: () => Promise<void>;
}> {
  const config = await ConfigManager.load();

  const port = options.port ?? config.server.port ?? 4000;
  const host = options.host ?? config.server.host ?? '127.0.0.1';
  const dataDir = options.dataDir ?? config.storage.dataDir ?? path.join(os.homedir(), '.lyra');

  const server = new LyraServer(dataDir);

  const webDistDir = options.webDistDir ?? findWebDist();
  if (webDistDir) {
    server.setStaticDir(webDistDir);
  }

  await server.start(port, host, dataDir);

  const url = `http://${host}:${port}`;

  return {
    url,
    stop: () => server.stop(),
  };
}
