import type { ModelInfo, ModelRuntime, InferenceRequest, InferenceResponse, StreamChunk } from '@lyra/shared';

export interface ModelAdapter {
  readonly runtime: ModelRuntime;
  isAvailable(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  generate(request: InferenceRequest): Promise<InferenceResponse>;
  generateStream(request: InferenceRequest): AsyncIterable<StreamChunk>;
  getModelInfo(modelId: string): Promise<ModelInfo | null>;
}
