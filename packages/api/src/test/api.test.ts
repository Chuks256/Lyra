import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { LyraServer } from '../server.js';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

describe('LyraServer API', () => {
  let server: LyraServer;
  const port = 14001; // unique port for tests
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyra-api-test-'));
  const base = `http://127.0.0.1:${port}`;

  before(async () => {
    server = new LyraServer(tmpDir);
    await server.start(port, '127.0.0.1', tmpDir);
  });

  after(async () => {
    await server.stop();
    fs.rmSync(tmpDir, { recursive: true });
  });

  test('GET /health returns ok', async () => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    const body = await res.json() as { status: string; models: number };
    assert.equal(body.status, 'ok');
    assert.ok(body.models >= 2);
  });

  test('GET /v1/models returns models', async () => {
    const res = await fetch(`${base}/v1/models`);
    assert.equal(res.status, 200);
    const body = await res.json() as { models: Array<{ id: string; runtime: string }> };
    assert.ok(body.models.length >= 2);
    assert.ok(body.models.some((m) => m.runtime === 'mock'));
  });

  test('POST /v1/chat/completions returns completion', async () => {
    const res = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'mock/fast',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json() as { choices: Array<{ message: { content: string } }> };
    assert.ok(body.choices[0].message.content.length > 0);
  });

  test('POST /v1/conversations creates conversation', async () => {
    const res = await fetch(`${base}/v1/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'mock/fast', title: 'Test Conv' }),
    });
    assert.ok(res.status === 200 || res.status === 201, `Expected 200/201, got ${res.status}`);
    const body = await res.json() as { id: string; title: string };
    assert.ok(body.id);
    assert.equal(body.title, 'Test Conv');
  });

  test('POST /v1/tasks creates and runs task', async () => {
    const res = await fetch(`${base}/v1/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Build a landing page and research five competitors',
        model: 'mock/fast',
      }),
    });
    assert.ok(res.status === 200 || res.status === 201, `Expected 200/201, got ${res.status}`);
    const body = await res.json() as { id: string; status: string; agents: string[] };
    assert.ok(body.id);
    assert.ok(['running', 'completed', 'planning'].includes(body.status));
    assert.ok(Array.isArray(body.agents));
  });

  test('invalid model returns 400 or 500', async () => {
    const res = await fetch(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'nonexistent/model',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    });
    assert.ok(res.status >= 400);
  });
});
