import { spawn } from 'node:child_process';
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

function openPWA(appUrl: string): void {
  if (process.platform === 'darwin') {
    const pwa = spawn('open', ['-a', 'Lyra'], { detached: true, stdio: 'pipe' });
    pwa.on('exit', (code) => {
      if (code !== 0) {
        console.log('  ◆ PWA not installed — visit the app URL in your browser and install it first.');
      }
    });
    pwa.unref();

  } else if (process.platform === 'win32') {
    // Chrome/Edge install PWAs as shortcuts in the Start Menu
    const startMenuDirs = [
      path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    ];
    const shortcut = startMenuDirs
      .flatMap(dir => ['Lyra.lnk', path.join('Chrome Apps', 'Lyra.lnk'), path.join('Edge Apps', 'Lyra.lnk')]
        .map(name => path.join(dir, name)))
      .find(p => fs.existsSync(p));

    if (shortcut) {
      spawn('cmd', ['/c', 'start', '', shortcut], { detached: true, stdio: 'ignore' }).unref();
    } else {
      console.log('  ◆ PWA not installed — visit the app URL in your browser and install it first.');
    }

  } else {
    // Linux — check for a .desktop file created by Chrome/Edge PWA install
    const desktopCandidates = [
      path.join(os.homedir(), '.local', 'share', 'applications', 'lyra.desktop'),
      path.join(os.homedir(), '.local', 'share', 'applications', 'Lyra.desktop'),
    ];
    const desktopFile = desktopCandidates.find(p => fs.existsSync(p));
    if (desktopFile) {
      spawn('gtk-launch', [path.basename(desktopFile, '.desktop')], { detached: true, stdio: 'ignore' }).unref();
    } else {
      console.log('  ◆ PWA not installed — visit the app URL in your browser and install it first.');
    }
  }
}

export async function runDev(options: { port?: string; host?: string; webPort?: string }): Promise<void> {
  const apiPort = options.port ? parseInt(options.port, 10) : 4000;
  const host = options.host ?? '127.0.0.1';
  const webPort = options.webPort ? parseInt(options.webPort, 10) : 5173;

  console.log('\n  Lyra — starting up\n');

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

  // ── 4. Open installed PWA ────────────────────────────────────────
  const appUrl = staticWeb
    ? `http://${host}:${apiPort}`
    : `http://localhost:${webPort}`;

  setTimeout(() => openPWA(appUrl), 1200);

  console.log('\n  Ready. Press Ctrl+C to stop.\n');

  // ── 3. Graceful shutdown ──────────────────────────────────────────
  const shutdown = async () => {
    console.log('\n  Shutting down…');
    webProc?.kill('SIGTERM');
    await stop().catch(() => {});
    if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await new Promise(() => {});
}
