import type { ModelInfo } from '@lyra/shared';

export async function runModels(baseUrl = 'http://localhost:4000'): Promise<void> {
  try {
    const res = await fetch(`${baseUrl}/v1/models`, {
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      console.error('Failed to fetch models:', res.statusText);
      return;
    }

    const data = (await res.json()) as { models: ModelInfo[] };
    const { models } = data;

    if (models.length === 0) {
      console.log('No models available.');
      return;
    }

    // Print a formatted table
    const idWidth = Math.max(5, ...models.map((m) => m.id.length));
    const nameWidth = Math.max(4, ...models.map((m) => m.name.length));
    const runtimeWidth = Math.max(7, ...models.map((m) => m.runtime.length));

    const sep = `+${'-'.repeat(idWidth + 2)}+${'-'.repeat(nameWidth + 2)}+${'-'.repeat(runtimeWidth + 2)}+${'-'.repeat(12)}+`;

    console.log(sep);
    console.log(
      `| ${'ID'.padEnd(idWidth)} | ${'Name'.padEnd(nameWidth)} | ${'Runtime'.padEnd(runtimeWidth)} | ${'Available'.padEnd(10)} |`,
    );
    console.log(sep);

    for (const m of models) {
      const avail = m.available ? 'yes' : 'no';
      console.log(
        `| ${m.id.padEnd(idWidth)} | ${m.name.padEnd(nameWidth)} | ${m.runtime.padEnd(runtimeWidth)} | ${avail.padEnd(10)} |`,
      );
    }

    console.log(sep);
    console.log(`\n${models.length} model(s) found`);
  } catch {
    console.log('Lyra is not running');
  }
}
