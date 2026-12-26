export async function runStatus(baseUrl = 'http://localhost:4000'): Promise<void> {
  try {
    const res = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      console.log('Lyra is not running (unexpected response)');
      return;
    }

    const data = (await res.json()) as {
      status: string;
      version: string;
      uptime: number;
      models: number;
    };

    console.log(`Status:  ${data.status}`);
    console.log(`Version: ${data.version}`);
    console.log(`Uptime:  ${data.uptime}s`);
    console.log(`Models:  ${data.models}`);
    console.log(`URL:     ${baseUrl}`);
  } catch {
    console.log('Lyra is not running');
  }
}
