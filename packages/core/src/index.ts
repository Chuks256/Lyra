export * from './adapters/base.js';
export * from './adapters/mock.js';
export * from './config.js';
export * from './inference-manager.js';

import { ConfigManager } from './config.js';
import { InferenceManager } from './inference-manager.js';

// MockAdapter is intentionally not registered here — use it only in tests.
export async function createEngine() {
  const config = await ConfigManager.load();
  const manager = new InferenceManager(config);
  return { manager, config };
}
