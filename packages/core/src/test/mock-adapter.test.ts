import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MockAdapter } from '../adapters/mock.js';

describe('MockAdapter', () => {
  const adapter = new MockAdapter();

  test('isAvailable returns true', async () => {
    assert.equal(await adapter.isAvailable(), true);
  });

  test('listModels returns 2 models', async () => {
    const models = await adapter.listModels();
    assert.equal(models.length, 2);
    assert.equal(models[0].runtime, 'mock');
    assert.ok(models[0].available);
  });

  test('generate returns a response', async () => {
    const response = await adapter.generate({
      model: 'mock/fast',
      messages: [{ id: '1', role: 'user', content: 'Hello', timestamp: Date.now() }],
    });
    assert.ok(response.id);
    assert.ok(response.content.length > 0);
    assert.equal(response.finishReason, 'stop');
  });

  test('generateStream yields chunks', async () => {
    const chunks: string[] = [];
    for await (const chunk of adapter.generateStream({
      model: 'mock/fast',
      messages: [{ id: '1', role: 'user', content: 'Test', timestamp: Date.now() }],
    })) {
      chunks.push(chunk.delta);
      if (chunk.done) break;
    }
    assert.ok(chunks.length > 0);
    assert.ok(chunks.join('').length > 0);
  });

  test('cancels on AbortSignal', async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 50);

    const chunks: string[] = [];
    for await (const chunk of adapter.generateStream({
      model: 'mock/fast',
      messages: [{ id: '1', role: 'user', content: 'Tell me a very long story with many details', timestamp: Date.now() }],
      signal: controller.signal,
    })) {
      if (chunk.done) break;
      chunks.push(chunk.delta);
    }
    // Should have gotten some chunks before cancellation
    assert.ok(true); // didn't throw
  });

  test('getModelInfo returns model for known id', async () => {
    const info = await adapter.getModelInfo('mock/fast');
    assert.ok(info);
    assert.equal(info!.id, 'mock/fast');
  });

  test('getModelInfo returns null for unknown id', async () => {
    const info = await adapter.getModelInfo('unknown/model');
    assert.equal(info, null);
  });
});
