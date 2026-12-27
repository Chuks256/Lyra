import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { ToolDefinition, ToolResult } from '@lyra/shared';

export class McpClient {
  private proc: ReturnType<typeof spawn> | null = null;
  private pendingRequests = new Map<number, { resolve: (val: unknown) => void; reject: (err: Error) => void }>();
  private nextId = 1;
  private tools: ToolDefinition[] = [];
  connected = false;

  constructor(
    public readonly serverId: string,
    private command: string,
    private args: string[],
    private env?: Record<string, string>,
  ) {}

  async connect(): Promise<void> {
    this.proc = spawn(this.command, this.args, {
      env: { ...process.env, ...this.env },
      stdio: ['pipe', 'pipe', 'inherit'],
    });

    this.proc.on('error', (err) => {
      console.error(`[MCP:${this.serverId}] process error: ${err.message}`);
      this.connected = false;
    });

    this.proc.on('exit', () => {
      this.connected = false;
    });

    const rl = createInterface({ input: this.proc.stdout! });
    rl.on('line', (line) => {
      try {
        const msg = JSON.parse(line) as { id?: number; result?: unknown; error?: { message: string } };
        if (msg.id !== undefined) {
          const pending = this.pendingRequests.get(msg.id);
          if (pending) {
            this.pendingRequests.delete(msg.id);
            if (msg.error) pending.reject(new Error(msg.error.message));
            else pending.resolve(msg.result);
          }
        }
      } catch { /* non-JSON lines (log output etc.) */ }
    });

    // MCP initialize handshake
    await this.request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'Lyra', version: '0.1.0' },
    });
    this.send({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });

    // Fetch tool list
    const result = await this.request('tools/list', {}) as {
      tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>;
    };
    this.tools = (result.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description ?? '',
      parameters: t.inputSchema ?? { type: 'object', properties: {} },
    }));
    this.connected = true;
  }

  private request(method: string, params: unknown): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, { resolve, reject });
      this.send({ jsonrpc: '2.0', id, method, params });
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`MCP request timed out: ${method}`));
        }
      }, 15_000);
    });
  }

  private send(msg: unknown): void {
    try {
      this.proc?.stdin?.write(JSON.stringify(msg) + '\n');
    } catch { /* ignore if process closed */ }
  }

  getTools(): ToolDefinition[] {
    return this.tools;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
    try {
      const result = await this.request('tools/call', { name, arguments: args }) as {
        content?: Array<{ type: string; text?: string }>;
        isError?: boolean;
      };
      const output = (result.content ?? []).map((c) => c.text ?? '').join('\n');
      return result.isError
        ? { success: false, output: '', error: output }
        : { success: true, output };
    } catch (err) {
      return { success: false, output: '', error: err instanceof Error ? err.message : String(err) };
    }
  }

  disconnect(): void {
    for (const p of this.pendingRequests.values()) p.reject(new Error('MCP client disconnected'));
    this.pendingRequests.clear();
    this.proc?.kill('SIGTERM');
    this.proc = null;
    this.connected = false;
  }
}
