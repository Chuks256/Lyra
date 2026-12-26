import { EventEmitter } from 'node:events';
import type { ModelInfo, InferenceRequest, InferenceResponse, StreamChunk, LyraConfig } from '@lyra/shared';
import type { ModelAdapter } from './adapters/base.js';

class Semaphore {
  private count: number;
  private queue: Array<() => void> = [];

  constructor(max: number) {
    this.count = max;
  }

  acquire(): Promise<void> {
    if (this.count > 0) {
      this.count--;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.queue.push(resolve);
    });
  }

  release(): void {
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      next();
    } else {
      this.count++;
    }
  }
}

export class InferenceManager extends EventEmitter {
  private adapters = new Map<string, ModelAdapter>();
  private modelAdapterMap = new Map<string, ModelAdapter>();
  private semaphore: Semaphore;

  constructor(private config: LyraConfig) {
    super();
    this.semaphore = new Semaphore(config.inference.maxConcurrent);
  }

  registerAdapter(adapter: ModelAdapter): void {
    this.adapters.set(adapter.runtime, adapter);
  }

  async discoverModels(): Promise<ModelInfo[]> {
    const discovered: ModelInfo[] = [];

    for (const [, adapter] of this.adapters) {
      try {
        const available = await adapter.isAvailable();
        if (!available) continue;

        const models = await adapter.listModels();
        for (const model of models) {
          this.modelAdapterMap.set(model.id, adapter);
          discovered.push(model);
          this.emit('model:discovered', model);
        }
      } catch (err) {
        // Silently skip unavailable adapters
      }
    }

    return discovered;
  }

  async getAvailableModels(): Promise<ModelInfo[]> {
    const models: ModelInfo[] = [];

    for (const [, adapter] of this.adapters) {
      try {
        const available = await adapter.isAvailable();
        if (!available) continue;
        const adapterModels = await adapter.listModels();
        models.push(...adapterModels);
      } catch {
        // skip
      }
    }

    return models;
  }

  private routeToAdapter(modelId: string): ModelAdapter {
    // First check explicitly discovered models
    const adapter = this.modelAdapterMap.get(modelId);
    if (adapter) return adapter;

    // Try to match by runtime prefix (e.g. "mock/fast" -> "mock" runtime)
    const prefix = modelId.split('/')[0];
    const runtimeAdapter = this.adapters.get(prefix);
    if (runtimeAdapter) return runtimeAdapter;

    throw new Error(`No adapter found for model: ${modelId}`);
  }

  async generate(request: InferenceRequest): Promise<InferenceResponse> {
    const adapter = this.routeToAdapter(request.model);

    await this.semaphore.acquire();
    this.emit('inference:start', { request });

    try {
      const response = await adapter.generate(request);
      this.emit('inference:end', { request, response });
      return response;
    } catch (err) {
      this.emit('inference:error', { request, error: err });
      throw err;
    } finally {
      this.semaphore.release();
    }
  }

  async *generateStream(request: InferenceRequest): AsyncIterable<StreamChunk> {
    const adapter = this.routeToAdapter(request.model);

    await this.semaphore.acquire();
    this.emit('inference:start', { request });

    try {
      for await (const chunk of adapter.generateStream(request)) {
        yield chunk;
        if (chunk.done) {
          this.emit('inference:end', { request, finishReason: chunk.finishReason });
        }
      }
    } catch (err) {
      this.emit('inference:error', { request, error: err });
      throw err;
    } finally {
      this.semaphore.release();
    }
  }
}
