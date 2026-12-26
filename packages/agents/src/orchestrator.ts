import { EventEmitter } from 'node:events';
import type { Task, AgentConfig } from '@lyra/shared';
import type { InferenceManager } from '@lyra/core';
import type { ToolRegistry } from '@lyra/tools';
import { TaskDecomposer } from './decomposer.js';
import { AgentRunner } from './runner.js';

function generateId(): string {
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateAgentId(): string {
  return `agent-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class Orchestrator extends EventEmitter {
  private tasks = new Map<string, Task>();
  private runners = new Map<string, AgentRunner>();
  private decomposer: TaskDecomposer;

  constructor(
    private manager: InferenceManager,
    private registry: ToolRegistry,
  ) {
    super();
    this.decomposer = new TaskDecomposer();
  }

  async execute(prompt: string, _conversationId: string): Promise<Task> {
    const taskId = generateId();
    const now = Date.now();

    const task: Task = {
      id: taskId,
      prompt,
      status: 'pending',
      agents: [],
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.set(taskId, task);
    this.emit('task:created', task);

    try {
      // Planning phase
      task.status = 'planning';
      task.updatedAt = Date.now();
      this.emit('task:planning', task);

      const availableModels = await this.manager.getAvailableModels();
      const plan = await this.decomposer.analyze(prompt, availableModels);

      if (plan) {
        task.plan = plan;
        task.updatedAt = Date.now();
        this.emit('task:plan', { task, plan });
      }

      // Running phase
      task.status = 'running';
      task.updatedAt = Date.now();
      this.emit('task:running', task);

      const defaultModel = availableModels[0]?.id ?? 'mock/fast';

      if (!plan || plan.subtasks.length === 0) {
        // Simple single-agent execution
        const agentId = generateAgentId();
        task.agents.push(agentId);

        const agentConfig: AgentConfig = {
          id: agentId,
          name: 'Primary Agent',
          model: defaultModel,
          systemPrompt: 'You are a helpful AI assistant. Answer the user\'s request concisely and accurately.',
          tools: this.registry.list().map((t) => t.name),
          parentTaskId: taskId,
        };

        const runner = new AgentRunner(agentConfig, this.manager, this.registry);
        this.runners.set(agentId, runner);

        // Add user message
        runner.on('step', (data: unknown) => this.emit('agent:step', { taskId, agentId, ...data as object }));
        runner.on('tool:call', (data: unknown) => this.emit('agent:tool:call', { taskId, agentId, data }));
        runner.on('tool:result', (data: unknown) => this.emit('agent:tool:result', { taskId, agentId, data }));

        // Add the user prompt as first message via a wrapper
        const result = await this.runAgentWithPrompt(runner, prompt, agentConfig);

        task.result = result;
        task.status = 'completed';
        task.updatedAt = Date.now();
        this.emit('task:completed', task);
      } else {
        // Multi-agent parallel/sequential execution
        const results: string[] = [];

        for (const subtask of plan.subtasks) {
          const agentId = generateAgentId();
          task.agents.push(agentId);
          subtask.status = 'running';

          const agentConfig: AgentConfig = {
            id: agentId,
            name: `${subtask.agentRole} agent`,
            model: defaultModel,
            systemPrompt: `You are a ${subtask.agentRole} AI agent. Your task: ${subtask.description}`,
            tools: this.registry.list().map((t) => t.name),
            parentTaskId: taskId,
          };

          const runner = new AgentRunner(agentConfig, this.manager, this.registry);
          this.runners.set(agentId, runner);

          runner.on('step', (data: unknown) => this.emit('agent:step', { taskId, agentId, ...data as object }));

          try {
            const result = await this.runAgentWithPrompt(runner, subtask.description, agentConfig);
            subtask.status = 'completed';
            results.push(`[${subtask.agentRole}]: ${result}`);
          } catch {
            subtask.status = 'failed';
          }

          task.updatedAt = Date.now();
        }

        task.result = results.join('\n\n');
        task.status = 'completed';
        task.updatedAt = Date.now();
        this.emit('task:completed', task);
      }
    } catch (err) {
      task.status = 'failed';
      task.error = err instanceof Error ? err.message : String(err);
      task.updatedAt = Date.now();
      this.emit('task:failed', { task, error: err });
    }

    return task;
  }

  private async runAgentWithPrompt(
    runner: AgentRunner,
    prompt: string,
    config: AgentConfig,
  ): Promise<string> {
    // Inject the user prompt into the runner's messages before running
    // We do this by patching the config's systemPrompt to include the task
    // The runner will start with an empty message list and add system prompt
    // We need to inject the user message - use a modified approach

    // Patch: add user message to runner state before run
    // The runner always adds systemPrompt as first message, we add user prompt here
    const originalRun = runner.run.bind(runner);

    // Override by monkey-patching state - access via reflection
    const state = (runner as unknown as { state: { messages: import('@lyra/shared').Message[] } }).state;
    state.messages = [
      {
        id: `msg-${Date.now()}`,
        role: 'system',
        content: config.systemPrompt,
        timestamp: Date.now(),
      },
      {
        id: `msg-${Date.now() + 1}`,
        role: 'user',
        content: prompt,
        timestamp: Date.now(),
      },
    ];

    return originalRun();
  }

  async cancelTask(taskId: string): Promise<void> {
    const task = this.tasks.get(taskId);
    if (!task) return;

    for (const agentId of task.agents) {
      const runner = this.runners.get(agentId);
      runner?.cancel();
    }

    task.status = 'cancelled';
    task.updatedAt = Date.now();
    this.emit('task:cancelled', task);
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  listTasks(): Task[] {
    return Array.from(this.tasks.values());
  }
}
