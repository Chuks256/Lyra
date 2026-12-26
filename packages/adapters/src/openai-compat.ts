import type {
  ModelInfo,
  ModelRuntime,
  InferenceRequest,
  InferenceResponse,
  StreamChunk,
} from '@lyra/shared';
import type { ModelAdapter } from '@lyra/core';
import { parseSSEStream } from './llamacpp.js';

interface OpenAIModel {
  id: string;
  object: string;
  owned_by?: string;
}

interface OpenAIModelsResponse {
  data: OpenAIModel[];
}

function generateId(): string {
  return `openai-compat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class OpenAICompatAdapter implements ModelAdapter {
  readonly runtime: ModelRuntime = 'openai-compat';
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl = 'http://localhost:1234/v1', apiKey = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiKey = apiKey;
  }

  private get headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) h['Authorization'] = `Bearer ${this.apiKey}`;
    return h;
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: this.headers,
        signal: AbortSignal.timeout(3000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelInfo[]> {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: this.headers,
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return [];

      const data = (await response.json()) as OpenAIModelsResponse;
      return data.data.map((m) => ({
        id: m.id,
        name: m.id,
        runtime: 'openai-compat' as ModelRuntime,
        capabilities: ['chat', 'tools'] as ModelInfo['capabilities'],
        available: true,
        metadata: { ownedBy: m.owned_by },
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
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: this.headers,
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
      throw new Error(`OpenAI-compat request failed: ${response.status} ${response.statusText}`);
    }

    yield* parseSSEStream(id, response.body, signal);
  }
}
