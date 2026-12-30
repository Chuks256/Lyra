import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import url from 'node:url';
import fs from 'node:fs';
import { startServer } from '@lyra/server';
import os from 'node:os';

const LYRA_DIR = path.join(os.homedir(), '.lyra');
const PID_FILE = path.join(LYRA_DIR, 'lyra.pid');

// Works in ESM source (import.meta.url) and CJS bundle (__dirname injected by esbuild/Node).
let _dir: string;
try {
  _dir = path.dirname(url.fileURLToPath(import.meta.url));
} catch {
  // eslint-disable-next-line no-undef
  _dir = __dirname;
}

function findStaticWeb(): string | null {
  // When installed from npm: dist/cli.cjs lives next to dist/web/
  const bundled = path.resolve(_dir, 'web');
  if (fs.existsSync(path.join(bundled, 'index.html'))) return bundled;
  return null;
}

function findMonorepoWeb(): string | null {
  // In monorepo dev: packages/cli/dist/ → root → apps/web
  const candidates = [
    path.resolve(_dir, '../../../apps/web'),
    path.resolve(_dir, '../../../../apps/web'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'package.json'))) return c;
  }
  return null;
}

function isPwaInstalled(): boolean {
  if (process.platform === 'win32') {
    const startMenuDir = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    return ['Lyra.lnk', path.join('Chrome Apps', 'Lyra.lnk'), path.join('Edge Apps', 'Lyra.lnk')]
      .map(name => path.join(startMenuDir, name))
      .some(p => fs.existsSync(p));
  }
  if (process.platform === 'linux') {
    return [
      path.join(os.homedir(), '.local', 'share', 'applications', 'lyra.desktop'),
      path.join(os.homedir(), '.local', 'share', 'applications', 'Lyra.desktop'),
    ].some(p => fs.existsSync(p));
  }
  return false; // macOS: detected by open exit code, not filesystem
}

function tryLaunchPwa(): Promise<boolean> {
  return new Promise((resolve) => {
    if (process.platform === 'darwin') {
      const pwa = spawn('open', ['-a', 'Lyra'], { detached: true, stdio: 'pipe' });
      pwa.on('exit', (code) => resolve(code === 0));
      pwa.on('error', () => resolve(false));
    } else if (process.platform === 'win32') {
      const startMenuDir = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs');
      const shortcut = ['Lyra.lnk', path.join('Chrome Apps', 'Lyra.lnk'), path.join('Edge Apps', 'Lyra.lnk')]
        .map(name => path.join(startMenuDir, name))
        .find(p => fs.existsSync(p));
      if (shortcut) {
        spawn('cmd', ['/c', 'start', '', shortcut], { detached: true, stdio: 'ignore' }).unref();
        resolve(true);
      } else {
        resolve(false);
      }
    } else {
      const desktopFile = [
        path.join(os.homedir(), '.local', 'share', 'applications', 'lyra.desktop'),
        path.join(os.homedir(), '.local', 'share', 'applications', 'Lyra.desktop'),
      ].find(p => fs.existsSync(p));
      if (desktopFile) {
        spawn('gtk-launch', [path.basename(desktopFile, '.desktop')], { detached: true, stdio: 'ignore' }).unref();
        resolve(true);
      } else {
        resolve(false);
      }
    }
  });
}

function startPwaWatcher(appUrl: string): () => void {
  let prompted = false;
  let stopped = false;

  const tick = async () => {
    if (stopped) return;
    const launched = await tryLaunchPwa();
    if (launched) return; // PWA opened — stop watching

    if (!prompted) {
      console.log(`\n  ◆ PWA not installed yet — open ${appUrl} in your browser and install it.\n  ◆ Lyra will launch automatically once installed.\n`);
      prompted = true;
    }
    if (!stopped) setTimeout(tick, 5000);
  };

  setTimeout(tick, 1200);
  return () => { stopped = true; };
}

function isCommandInstalled(cmd: string): boolean {
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
    return true;
  } catch { return false; }
}

async function ensureOllama(): Promise<void> {
  // 1. Already running?
  try {
    const res = await fetch('http://localhost:11434/api/version', { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      console.log('  ◆ Ollama  → already running');
      return;
    }
  } catch { /* not running */ }

  // 2. Not installed?
  if (!isCommandInstalled('ollama')) {
    console.log('  ⚠ Ollama  → not installed (get it at https://ollama.com)');
    return;
  }

  // 3. Installed but not running — start it
  console.log('  ◆ Ollama  → starting...');
  const child = spawn('ollama', ['serve'], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();

  // Wait up to 20s for Ollama to become ready
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 500));
    try {
      const ping = await fetch('http://localhost:11434/api/version', { signal: AbortSignal.timeout(1000) });
      if (ping.ok) {
        const data = await ping.json() as { version?: string };
        console.log(`  ◆ Ollama  → ready (v${data.version ?? '?'})`);
        return;
      }
    } catch { /* still starting */ }
  }
  console.log('  ⚠ Ollama  → taking longer than expected, continuing anyway...');
}

async function pullAllModels(): Promise<void> {
  // Get list of locally installed models
  let models: string[] = [];
  try {
    const res = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return;
    const data = await res.json() as { models?: Array<{ name: string }> };
    models = (data.models ?? []).map(m => m.name);
  } catch { return; }

  if (models.length === 0) {
    console.log('  ◆ Models  → none installed yet');
    return;
  }

  console.log(`  ◆ Models  → updating ${models.length} model(s)...`);
  for (const model of models) {
    console.log(`    · pulling ${model}...`);
    await new Promise<void>((resolve) => {
      const pull = spawn('ollama', ['pull', model], { stdio: 'inherit' });
      pull.on('error', () => resolve());
      pull.on('close', () => resolve());
    });
  }
  console.log('  ◆ Models  → all up to date');
}

export async function runDev(options: { port?: string; host?: string; webPort?: string }): Promise<void> {
  const apiPort = options.port ? parseInt(options.port, 10) : 4000;
  const host = options.host ?? '127.0.0.1';
  const webPort = options.webPort ? parseInt(options.webPort, 10) : 5173;

  console.log('\n  Lyra — starting up\n');

  // ── 0. Ensure Ollama is running + pull all models ────────────────
  await ensureOllama();
  await pullAllModels();

  // ── 1. Detect frontend mode ───────────────────────────────────────
  const staticWeb = findStaticWeb();

  // ── 2. Start API backend (with static dir if bundled) ─────────────
  console.log(`  ◆ API      → http://${host}:${apiPort}`);
  const { stop } = await startServer({
    port: apiPort, host, dataDir: LYRA_DIR,
    ...(staticWeb ? { webDistDir: staticWeb } : {}),
  });

  fs.mkdirSync(LYRA_DIR, { recursive: true });
  fs.writeFileSync(PID_FILE, String(process.pid), 'utf-8');

  // ── 3. Frontend ───────────────────────────────────────────────────
  let webProc: ReturnType<typeof spawn> | null = null;

  if (staticWeb) {
    console.log(`  ◆ App      → http://${host}:${apiPort}`);
  } else {
    // Monorepo dev — spawn Vite
    const webDir = findMonorepoWeb();
    if (webDir) {
      console.log(`  ◆ Frontend → http://localhost:${webPort}  (Vite dev)`);
      const env = { ...process.env, VITE_API_URL: `http://${host}:${apiPort}`, FORCE_COLOR: '1' };
      const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      webProc = spawn(npmBin, ['run', 'dev', '--', '--port', String(webPort)], {
        cwd: webDir, env, stdio: 'inherit',
      });
      webProc.on('error', (err) => console.error(`\n  Frontend failed: ${err.message}`));
      webProc.on('exit', (code) => {
        if (code !== 0 && code !== null) console.error(`  Frontend exited (${code})`);
      });
    } else {
      console.log('  ◆ Frontend → not found');
    }
  }

  // ── 4. Open installed PWA (retry until installed) ────────────────
  const appUrl = staticWeb
    ? `http://${host}:${apiPort}`
    : `http://localhost:${webPort}`;

  const stopPwaWatcher = startPwaWatcher(appUrl);

  console.log('\n  Ready. Press Ctrl+C to stop.\n');

  // ── 3. Graceful shutdown ──────────────────────────────────────────
  const shutdown = async () => {
    console.log('\n  Shutting down…');
    stopPwaWatcher();
    webProc?.kill('SIGTERM');
    await stop().catch(() => {});
    if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await new Promise(() => {});
}
