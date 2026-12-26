import type {
  ModelInfo,
  ModelRuntime,
  InferenceRequest,
  InferenceResponse,
  StreamChunk,
} from '@lyra/shared';
import type { ModelAdapter } from '@lyra/core';

interface OpenAIModel {
  id: string;
  object: string;
  owned_by?: string;
}

interface OpenAIModelsResponse {
  data: OpenAIModel[];
}

interface OpenAIDelta {
  role?: string;
  content?: string | null;
  tool_calls?: Array<{
    index?: number;
    id?: string;
    type?: string;
    function?: {
      name?: string;
      arguments?: string;
    };
  }>;
}

interface OpenAIStreamChunk {
  id: string;
  object: string;
  choices: Array<{
    index: number;
    delta: OpenAIDelta;
    finish_reason?: string | null;
  }>;
}

function generateId(): string {
  return `llamacpp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class LlamaCppAdapter implements ModelAdapter {
  readonly runtime: ModelRuntime = 'llamacpp';
  private baseUrl: string;

  constructor(baseUrl = 'http://localhost:8080') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/v1/models`, { signal: AbortSignal.timeout(3000) });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    try {
      const response = await fetch(`${this.baseUrl}/v1/models`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return [];

      const data = (await response.json()) as OpenAIModelsResponse;
      return data.data.map((m) => ({
        id: m.id,
        name: m.id,
        runtime: 'llamacpp' as ModelRuntime,
        capabilities: ['chat', 'tools'] as ModelInfo['capabilities'],
        available: true,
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

    if (request.temperature !== undefined) body['temperature'] = request.temperature;
    if (request.maxTokens !== undefined) body['max_tokens'] = request.maxTokens;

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
      response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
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
      throw new Error(`LlamaCpp request failed: ${response.status} ${response.statusText}`);
    }

    yield* parseSSEStream(id, response.body, signal);
  }
}

export async function* parseSSEStream(
  id: string,
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncIterable<StreamChunk> {
  const reader = body.getReader();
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
        if (!trimmed || trimmed === 'data: [DONE]') continue;
        if (!trimmed.startsWith('data: ')) continue;

        const jsonStr = trimmed.slice(6);
        try {
          const parsed = JSON.parse(jsonStr) as OpenAIStreamChunk;
          const choice = parsed.choices[0];
          if (!choice) continue;

          const delta = choice.delta?.content ?? '';
          const finishReason = choice.finish_reason;
          const isDone = finishReason != null;

          let mappedReason: StreamChunk['finishReason'];
          if (isDone) {
            switch (finishReason) {
              case 'tool_calls': mappedReason = 'tool_calls'; break;
              case 'length': mappedReason = 'length'; break;
              case 'stop': mappedReason = 'stop'; break;
              default: mappedReason = 'stop';
            }
          }

          yield { id, delta, done: isDone, finishReason: mappedReason };
        } catch {
          // skip malformed
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
