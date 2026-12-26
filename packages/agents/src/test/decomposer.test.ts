import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TaskDecomposer } from '../decomposer.js';

describe('TaskDecomposer', () => {
  const decomposer = new TaskDecomposer();

  test('returns null for simple questions', async () => {
    const plan = await decomposer.analyze('What is 2+2?', []);
    assert.equal(plan, null);
  });

  test('returns null for simple chat', async () => {
    const plan = await decomposer.analyze('Explain recursion to me', []);
    assert.equal(plan, null);
  });

  test('creates plan for complex multi-task prompt', async () => {
    const plan = await decomposer.analyze(
      'Build a landing page for my product, research five competitors, and review the code for security issues',
      [],
    );
    assert.ok(plan !== null);
    assert.ok(plan!.subtasks.length >= 2);
    assert.ok(plan!.reasoning.length > 0);
  });

  test('creates plan for build + research task', async () => {
    const plan = await decomposer.analyze(
      'Create a REST API and research best practices for authentication',
      [],
    );
    assert.ok(plan !== null);
    assert.ok(plan!.subtasks.length >= 1);
  });

  test('subtasks have required fields', async () => {
    const plan = await decomposer.analyze(
      'Build a frontend application, implement the backend API, and research best practices for security',
      [],
    );
    assert.ok(plan !== null);
    for (const subtask of plan!.subtasks) {
      assert.ok(subtask.id);
      assert.ok(subtask.description);
      assert.ok(subtask.agentRole);
      assert.ok(Array.isArray(subtask.dependsOn));
    }
  });
});
