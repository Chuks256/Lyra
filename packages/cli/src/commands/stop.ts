import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const LYRA_DIR = path.join(os.homedir(), '.lyra');
const PID_FILE = path.join(LYRA_DIR, 'lyra.pid');

export function runStop(): void {
  if (!fs.existsSync(PID_FILE)) {
    console.log('Lyra is not running.');
    return;
  }

  const pidStr = fs.readFileSync(PID_FILE, 'utf-8').trim();
  const pid = parseInt(pidStr, 10);

  if (isNaN(pid)) {
    console.error('Error: Invalid PID file. Remove it manually:', PID_FILE);
    process.exit(1);
  }

  try {
    process.kill(pid, 'SIGTERM');
    console.log(`Sent SIGTERM to Lyra process (PID: ${pid})`);
    // Remove the PID file
    fs.unlinkSync(PID_FILE);
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === 'ESRCH') {
      // Process not found - stale PID file
      console.log('Lyra is not running (stale PID file removed).');
      fs.unlinkSync(PID_FILE);
    } else {
      console.error('Error stopping Lyra:', nodeErr.message);
      process.exit(1);
    }
  }
}
