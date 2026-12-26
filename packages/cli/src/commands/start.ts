import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { startServer } from '@lyra/server';

export interface StartOptions {
  port?: string;
  host?: string;
  dataDir?: string;
}

const LYRA_DIR = path.join(os.homedir(), '.lyra');
const PID_FILE = path.join(LYRA_DIR, 'lyra.pid');

export async function runStart(options: StartOptions): Promise<void> {
  const port = options.port ? parseInt(options.port, 10) : 4000;
  const host = options.host ?? '127.0.0.1';
  const dataDir = options.dataDir ?? LYRA_DIR;

  if (isNaN(port) || port < 1 || port > 65535) {
    console.error('Error: Invalid port number');
    process.exit(1);
  }

  try {
    const { url, stop } = await startServer({ port, host, dataDir });

    // Write PID file
    fs.mkdirSync(LYRA_DIR, { recursive: true });
    fs.writeFileSync(PID_FILE, String(process.pid), 'utf-8');

    console.log(`Lyra is running at ${url}`);
    console.log('Press Ctrl+C to stop');

    // Graceful shutdown handlers
    const shutdown = async () => {
      console.log('\nShutting down Lyra...');
      try {
        await stop();
        // Remove PID file
        if (fs.existsSync(PID_FILE)) {
          fs.unlinkSync(PID_FILE);
        }
        console.log('Lyra stopped.');
      } catch (err) {
        console.error('Error during shutdown:', err);
      }
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start Lyra:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
