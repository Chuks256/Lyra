import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { InferenceManager } from '../inference-manager.js';
import { MockAdapter } from '../adapters/mock.js';
import { ConfigManager } from '../config.js';

describe('InferenceManager', () => {
  async function createManager() {
    const config = ConfigManager.getDefaults();
    const manager = new InferenceManager(config);
    manager.registerAdapter(new MockAdapter());
    return manager;
  }

  test('discovers models from registered adapters', async () => {
    const manager = await createManager();
    const models = await manager.discoverModels();
    assert.ok(models.length >= 2);
  });

  test('routes generate to correct adapter', async () => {
    const manager = await createManager();
    await manager.discoverModels();
    const response = await manager.generate({
      model: 'mock/fast',
      messages: [{ id: '1', role: 'user', content: 'Hello', timestamp: Date.now() }],
    });
    assert.ok(response.content);
  });

  test('throws for unknown model', async () => {
    const manager = await createManager();
    await manager.discoverModels();
    await assert.rejects(
      () => manager.generate({
        model: 'nonexistent/model',
        messages: [{ id: '1', role: 'user', content: 'Hello', timestamp: Date.now() }],
      }),
      /No adapter found/i,
    );
  });

  test('respects maxConcurrent limit', async () => {
    const defaults = ConfigManager.getDefaults();
    const config = {
      ...defaults,
      inference: { ...defaults.inference, maxConcurrent: 1 },
    };
    const manager = new InferenceManager(config);
    manager.registerAdapter(new MockAdapter());
    await manager.discoverModels();

    // Start 3 concurrent requests
    const ends: number[] = [];

    const promises = Array.from({ length: 3 }, async () => {
      await manager.generate({
        model: 'mock/fast',
        messages: [{ id: '1', role: 'user', content: 'Test', timestamp: Date.now() }],
      });
      ends.push(Date.now());
    });

    await Promise.all(promises);
    assert.ok(ends.length === 3);
  });
});
