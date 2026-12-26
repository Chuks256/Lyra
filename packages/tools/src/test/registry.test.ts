import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ToolRegistry, createDefaultRegistry } from '../index.js';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

describe('ToolRegistry', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyra-test-'));

  test('createDefaultRegistry creates a registry with tools', () => {
    const registry = createDefaultRegistry();
    const tools = registry.listTools();
    assert.ok(tools.length > 0);
    const names = tools.map((t) => t.name);
    assert.ok(names.includes('read-file'));
    assert.ok(names.includes('list-dir'));
  });

  test('list-dir lists directory', async () => {
    const registry = createDefaultRegistry();
    registry.setWorkspace(tmpDir);

    // Create a test file
    fs.writeFileSync(path.join(tmpDir, 'test.txt'), 'hello');

    const result = await registry.executeTool('list-dir', { path: tmpDir }, {
      read: true, write: false, execute: false, network: false, workspaceOnly: true,
    });
    assert.ok(result.success);
    assert.ok(result.output.includes('test.txt'));
  });

  test('read-file reads a file', async () => {
    const registry = createDefaultRegistry();
    registry.setWorkspace(tmpDir);

    const testFile = path.join(tmpDir, 'read-test.txt');
    fs.writeFileSync(testFile, 'hello world');

    const result = await registry.executeTool('read-file', { path: testFile }, {
      read: true, write: false, execute: false, network: false, workspaceOnly: true,
    });
    assert.ok(result.success);
    assert.equal(result.output, 'hello world');
  });

  test('blocks path traversal', async () => {
    const registry = createDefaultRegistry();
    registry.setWorkspace(tmpDir);

    const result = await registry.executeTool('read-file', { path: '/etc/passwd' }, {
      read: true, write: false, execute: false, network: false, workspaceOnly: true,
    });
    assert.ok(!result.success);
    assert.ok(
      result.error?.includes('outside') ||
      result.error?.includes('workspace') ||
      result.error?.includes('boundary'),
    );
  });

  test('blocks write without write permission', async () => {
    const registry = createDefaultRegistry();
    registry.setWorkspace(tmpDir);

    const result = await registry.executeTool(
      'write-file',
      { path: path.join(tmpDir, 'test.txt'), content: 'hello' },
      { read: true, write: false, execute: false, network: false, workspaceOnly: true },
    );
    assert.ok(!result.success);
  });

  test('allows write with write permission', async () => {
    const registry = createDefaultRegistry();
    registry.setWorkspace(tmpDir);

    const testFile = path.join(tmpDir, 'write-test.txt');
    const result = await registry.executeTool(
      'write-file',
      { path: testFile, content: 'written content' },
      { read: true, write: true, execute: false, network: false, workspaceOnly: true },
    );
    assert.ok(result.success);
    assert.equal(fs.readFileSync(testFile, 'utf-8'), 'written content');
  });
});
