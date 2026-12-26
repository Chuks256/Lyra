import type {
  ModelInfo,
  ModelRuntime,
  InferenceRequest,
  InferenceResponse,
  StreamChunk,
} from '@lyra/shared';
import type { ModelAdapter } from './base.js';

const MOCK_MODELS: ModelInfo[] = [
  {
    id: 'mock/fast',
    name: 'Mock Fast Model',
    runtime: 'mock',
    contextLength: 4096,
    capabilities: ['chat', 'tools'],
    available: true,
    size: 1_000_000_000,
    metadata: { description: 'A fast mock model for testing' },
  },
  {
    id: 'mock/large',
    name: 'Mock Large Model',
    runtime: 'mock',
    contextLength: 32768,
    capabilities: ['chat', 'tools', 'structured-output', 'vision'],
    available: true,
    size: 70_000_000_000,
    metadata: { description: 'A large mock model for testing' },
  },
];

function generateId(): string {
  return `mock-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function buildMockResponse(request: InferenceRequest): string {
  const lastUserMessage = [...request.messages]
    .reverse()
    .find((m) => m.role === 'user');
  const content = lastUserMessage?.content ?? 'Hello';
  return `Mock response to: "${content}". This is a simulated response from the ${request.model} model.`;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(resolve, ms);
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timeout);
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', () => {
        clearTimeout(timeout);
        reject(new DOMException('Aborted', 'AbortError'));
      }, { once: true });
    }
  });
}

export class MockAdapter implements ModelAdapter {
  readonly runtime: ModelRuntime = 'mock';

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async listModels(): Promise<ModelInfo[]> {
    return [...MOCK_MODELS];
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    return MOCK_MODELS.find((m) => m.id === modelId) ?? null;
  }

  async generate(request: InferenceRequest): Promise<InferenceResponse> {
    const { signal } = request;

    try {
      await sleep(100, signal);
    } catch {
      return {
        id: generateId(),
        model: request.model,
        content: '',
        finishReason: 'cancelled',
        usage: { promptTokens: 0, completionTokens: 0 },
      };
    }

    // Randomly call get_time tool if available
    const getTimeTool = request.tools?.find((t) => t.name === 'get_time');
    if (getTimeTool && Math.random() < 0.5) {
      return {
        id: generateId(),
        model: request.model,
        content: '',
        toolCalls: [
          {
            id: generateId(),
            name: 'get_time',
            arguments: { timezone: 'UTC' },
          },
        ],
        finishReason: 'tool_calls',
        usage: { promptTokens: 10, completionTokens: 5 },
      };
    }

    const content = buildMockResponse(request);
    const words = content.split(' ');

    return {
      id: generateId(),
      model: request.model,
      content,
      finishReason: 'stop',
      usage: {
        promptTokens: request.messages.reduce((acc, m) => acc + m.content.length / 4, 0) | 0,
        completionTokens: words.length,
      },
    };
  }

  async *generateStream(request: InferenceRequest): AsyncIterable<StreamChunk> {
    const { signal } = request;
    const id = generateId();

    // Randomly call get_time tool if available
    const getTimeTool = request.tools?.find((t) => t.name === 'get_time');
    if (getTimeTool && Math.random() < 0.5) {
      yield {
        id,
        delta: '',
        done: true,
        finishReason: 'tool_calls',
      };
      return;
    }

    const content = buildMockResponse(request);
    const words = content.split(' ');

    for (let i = 0; i < words.length; i++) {
      if (signal?.aborted) {
        yield { id, delta: '', done: true, finishReason: 'cancelled' };
        return;
      }

      try {
        await sleep(30, signal);
      } catch {
        yield { id, delta: '', done: true, finishReason: 'cancelled' };
        return;
      }

      const delta = i === 0 ? words[i] : ' ' + words[i];
      const isLast = i === words.length - 1;

      yield {
        id,
        delta,
        done: isLast,
        finishReason: isLast ? 'stop' : undefined,
      };
    }
  }
}
