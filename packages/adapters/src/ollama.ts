import { spawn } from 'node:child_process';
import type {
  ModelInfo,
  ModelRuntime,
  InferenceRequest,
  InferenceResponse,
  StreamChunk,
  ToolCall,
} from '@lyra/shared';
import type { ModelAdapter } from '@lyra/core';

interface OllamaTagsResponse {
  models: Array<{
    name: string;
    size: number;
    details?: {
      parameter_size?: string;
      family?: string;
    };
    modified_at?: string;
  }>;
}

interface OllamaChatMessage {
  role: string;
  content: string;
  tool_calls?: Array<{
    function: {
      name: string;
      arguments: Record<string, unknown>;
    };
  }>;
}

interface OllamaStreamChunk {
  model: string;
  created_at: string;
  message?: OllamaChatMessage;
  done: boolean;
  done_reason?: string;
  eval_count?: number;
  prompt_eval_count?: number;
}

function generateId(): string {
  return `ollama-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class OllamaAdapter implements ModelAdapter {
  readonly runtime: ModelRuntime = 'ollama';
  private baseUrl: string;

  constructor(baseUrl = 'http://localhost:11434') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return [];

      const data = (await response.json()) as OllamaTagsResponse;
      return data.models.map((m) => ({
        id: m.name,
        name: m.name,
        runtime: 'ollama' as ModelRuntime,
        capabilities: ['chat', 'tools'] as ModelInfo['capabilities'],
        available: true,
        size: m.size,
        metadata: { details: m.details },
      }));
    } catch {
      return [];
    }
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    const models = await this.listModels();
    return models.find((m) => m.id === modelId) ?? null;
  }

  async generate(request: InferenceRequest): Promise<InferenceResponse> {
    const chunks: StreamChunk[] = [];
    for await (const chunk of this.generateStream(request)) {
      chunks.push(chunk);
    }

    const content = chunks.map((c) => c.delta).join('');
    const lastChunk = chunks[chunks.length - 1];

    return {
      id: generateId(),
      model: request.model,
      content,
      finishReason: lastChunk?.finishReason ?? 'stop',
    };
  }

  async *generateStream(request: InferenceRequest): AsyncIterable<StreamChunk> {
    const id = generateId();
    const { signal } = request;

    const messages = request.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const body: Record<string, unknown> = {
      model: request.model,
      messages,
      stream: true,
    };

    if (request.temperature !== undefined) {
      body['options'] = { temperature: request.temperature };
    }

    if (request.tools && request.tools.length > 0) {
      body['tools'] = request.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        yield { id, delta: '', done: true, finishReason: 'cancelled' };
        return;
      }
      throw err;
    }

    if (!response.ok || !response.body) {
      let detail = '';
      let isIncompatible = false;
      try {
        const errBody = await response.json() as { error?: string };
        if (errBody.error) {
          detail = ` — ${errBody.error}`;
          isIncompatible = errBody.error.includes('incompatible') || errBody.error.includes('failed to load model');
        }
      } catch { /* ignore */ }

      if (isIncompatible) {
        // Auto-pull the model in the background to fix the incompatibility
        console.log(`[ollama] model ${request.model} is incompatible — running "ollama pull ${request.model}" to update it...`);
        await new Promise<void>((resolve) => {
          const pull = spawn('ollama', ['pull', request.model], { stdio: 'inherit' });
          pull.on('error', () => resolve());
          pull.on('close', () => resolve());
        });
        console.log(`[ollama] pull complete — retrying ${request.model}...`);
        // Retry once after pulling
        yield* this.generateStream(request);
        return;
      }

      throw new Error(`Ollama request failed: ${response.status} ${response.statusText}${detail}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        if (signal?.aborted) {
          yield { id, delta: '', done: true, finishReason: 'cancelled' };
          return;
        }

        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const parsed = JSON.parse(trimmed) as OllamaStreamChunk;
            const delta = parsed.message?.content ?? '';
            const isDone = parsed.done;

            let finishReason: StreamChunk['finishReason'];
            if (isDone) {
              const toolCalls = parsed.message?.tool_calls;
              finishReason = toolCalls && toolCalls.length > 0 ? 'tool_calls' : 'stop';
              if (parsed.done_reason === 'length') finishReason = 'length';
            }

            yield { id, delta, done: isDone, finishReason };
          } catch {
            // skip malformed lines
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
