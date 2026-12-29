#!/usr/bin/env node
// Suppress Node.js built-in SQLite experimental warning
process.removeAllListeners('warning');
process.on('warning', (w) => {
  if (w.name === 'ExperimentalWarning' && String(w.message).includes('SQLite')) return;
  process.emitWarning(w.message, { type: w.name, code: (w as NodeJS.ErrnoException).code });
});
import { Command } from 'commander';
import { runStop } from './commands/stop.js';
import { runStatus } from './commands/status.js';
import { runModels } from './commands/models.js';
import { runDoctor } from './commands/doctor.js';
import { runDev } from './commands/run.js';
import { runStart } from './commands/start.js';

const program = new Command();

program
  .name('lyra')
  .description('Lyra — Local-first AI inference engine')
  .version('0.1.0')
  .option('--start', 'Start API backend + frontend dev server')
  .option('-p, --port <port>', 'API port', '4000')
  .option('--web-port <port>', 'Frontend port', '5173')
  .option('-h, --host <host>', 'API host', '127.0.0.1')
  // Default action — runs when no subcommand is given
  .action(async () => {
    const opts = program.opts<{ start?: boolean; port?: string; webPort?: string; host?: string }>();
    if (opts.start) {
      await runDev({ port: opts.port, webPort: opts.webPort, host: opts.host });
    } else {
      program.help();
    }
  });

program
  .command('stop')
  .description('Stop the Lyra server')
  .action(() => runStop());

program
  .command('status')
  .description('Show server status')
  .option('-u, --url <url>', 'Base URL', 'http://localhost:4000')
  .action(async (o: { url?: string }) => runStatus(o.url));

program
  .command('models')
  .description('List available models')
  .option('-u, --url <url>', 'Base URL', 'http://localhost:4000')
  .action(async (o: { url?: string }) => runModels(o.url));

program
  .command('doctor')
  .description('Run diagnostic checks')
  .action(async () => runDoctor());

program
  .command('api')
  .description('Start API backend only')
  .option('-p, --port <port>', 'Port', '4000')
  .option('-h, --host <host>', 'Host', '127.0.0.1')
  .option('-d, --data-dir <dir>', 'Data directory')
  .action(async (o: { port?: string; host?: string; dataDir?: string }) => runStart(o));

program.parseAsync(process.argv);
