import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

interface CheckResult {
  name: string;
  pass: boolean;
  message: string;
}

async function checkUrl(url: string, timeoutMs = 2000): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

export async function runDoctor(): Promise<void> {
  const results: CheckResult[] = [];

  // 1. Node.js version check
  const nodeVersion = process.version; // e.g. "v22.0.0"
  const major = parseInt(nodeVersion.slice(1).split('.')[0], 10);
  results.push({
    name: 'Node.js version',
    pass: major >= 18,
    message: `${nodeVersion} (requires >= 18)`,
  });

  // 2. Ollama
  const ollamaOk = await checkUrl('http://localhost:11434/api/tags');
  results.push({
    name: 'Ollama',
    pass: ollamaOk,
    message: ollamaOk ? 'Running at http://localhost:11434' : 'Not running at http://localhost:11434',
  });

  // 3. llama.cpp server
  const llamaCppOk = await checkUrl('http://localhost:8080/health');
  results.push({
    name: 'llama.cpp server',
    pass: llamaCppOk,
    message: llamaCppOk
      ? 'Running at http://localhost:8080'
      : 'Not running at http://localhost:8080',
  });

  // 4. LM Studio
  const lmStudioOk = await checkUrl('http://localhost:1234/v1/models');
  results.push({
    name: 'LM Studio',
    pass: lmStudioOk,
    message: lmStudioOk
      ? 'Running at http://localhost:1234'
      : 'Not running at http://localhost:1234',
  });

  // 5. Data directory
  const dataDir = path.join(os.homedir(), '.lyra');
  let dataDirOk = false;
  let dataDirMsg = '';
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    // Try writing a test file
    const testFile = path.join(dataDir, '.write-test');
    fs.writeFileSync(testFile, 'test');
    fs.unlinkSync(testFile);
    dataDirOk = true;
    dataDirMsg = `${dataDir} (writable)`;
  } catch (err) {
    dataDirMsg = `${dataDir} (error: ${err instanceof Error ? err.message : String(err)})`;
  }
  results.push({
    name: 'Data directory',
    pass: dataDirOk,
    message: dataDirMsg,
  });

  // Print results
  console.log('\nLyra Doctor\n');
  for (const r of results) {
    const icon = r.pass ? '\u2713' : '\u2717';
    const label = r.pass ? 'PASS' : 'FAIL';
    console.log(`  ${icon} [${label}] ${r.name}: ${r.message}`);
  }

  const failed = results.filter((r) => !r.pass);
  console.log('');
  if (failed.length === 0) {
    console.log('All checks passed!');
  } else {
    // Required checks only (Node.js and data dir must pass)
    const requiredFailed = failed.filter((r) =>
      r.name === 'Node.js version' || r.name === 'Data directory',
    );
    if (requiredFailed.length > 0) {
      console.log(`${requiredFailed.length} required check(s) failed.`);
      process.exit(1);
    } else {
      console.log(
        `${failed.length} optional check(s) failed (Ollama/llama.cpp/LM Studio not required to run Lyra).`,
      );
    }
  }
}
