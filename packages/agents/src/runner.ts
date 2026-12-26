import { EventEmitter } from 'node:events';
import type { AgentConfig, AgentState, Message, ToolCall } from '@lyra/shared';
import type { InferenceManager } from '@lyra/core';
import type { ToolRegistry } from '@lyra/tools';

const MAX_STEPS = 20;

function generateId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class AgentRunner extends EventEmitter {
  private state: AgentState;
  private abortController = new AbortController();

  constructor(
    private config: AgentConfig,
    private manager: InferenceManager,
    private registry: ToolRegistry,
  ) {
    super();
    this.state = {
      config,
      status: 'pending',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  cancel(): void {
    this.abortController.abort();
    this.state.status = 'cancelled';
    this.state.updatedAt = Date.now();
  }

  async run(): Promise<string> {
    this.state.status = 'running';
    this.state.updatedAt = Date.now();

    // Initialize messages with system prompt
    const messages: Message[] = [
      {
        id: generateId(),
        role: 'system',
        content: this.config.systemPrompt,
        timestamp: Date.now(),
      },
    ];

    this.state.messages = messages;

    const tools = this.registry.list().filter((t) => this.config.tools.includes(t.name));

    let steps = 0;

    try {
      while (steps < MAX_STEPS) {
        if (this.abortController.signal.aborted) {
          this.state.status = 'cancelled';
          this.state.updatedAt = Date.now();
          throw new Error('Agent cancelled');
        }

        this.emit('step', { step: steps, messages: [...messages] });

        const response = await this.manager.generate({
          model: this.config.model,
          messages: [...messages],
          tools: tools.length > 0 ? tools : undefined,
          signal: this.abortController.signal,
        });

        steps++;

        // Add assistant message
        const assistantMessage: Message = {
          id: generateId(),
          role: 'assistant',
          content: response.content,
          toolCalls: response.toolCalls,
          timestamp: Date.now(),
        };
        messages.push(assistantMessage);
        this.state.messages = [...messages];
        this.state.updatedAt = Date.now();

        // Check if done
        if (response.finishReason === 'stop' || response.finishReason === 'length') {
          this.state.status = 'completed';
          this.state.result = response.content;
          this.state.updatedAt = Date.now();
          this.emit('complete', response.content);
          return response.content;
        }

        if (response.finishReason === 'cancelled') {
          this.state.status = 'cancelled';
          this.state.updatedAt = Date.now();
          throw new Error('Agent cancelled');
        }

        // Handle tool calls
        if (response.finishReason === 'tool_calls' && response.toolCalls) {
          for (const toolCall of response.toolCalls) {
            await this.executeToolCall(toolCall, messages);
          }
        }
      }

      // Max steps reached
      const result = messages.filter((m) => m.role === 'assistant').pop()?.content ?? '';
      this.state.status = 'completed';
      this.state.result = result;
      this.state.updatedAt = Date.now();
      this.emit('complete', result);
      return result;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      if (this.state.status !== 'cancelled') {
        this.state.status = 'failed';
        this.state.error = error;
        this.state.updatedAt = Date.now();
      }
      this.emit('error', err);
      throw err;
    }
  }

  private async executeToolCall(toolCall: ToolCall, messages: Message[]): Promise<void> {
    this.emit('tool:call', toolCall);

    const result = await this.registry.execute(
      toolCall.name,
      toolCall.arguments,
      {
        read: true,
        write: false,
        execute: false,
        network: false,
        workspaceOnly: true,
      },
      process.cwd(),
    );

    this.emit('tool:result', { toolCall, result });

    const toolMessage: Message = {
      id: generateId(),
      role: 'tool',
      content: result.success ? result.output : (result.error ?? 'Tool execution failed'),
      toolCallId: toolCall.id,
      timestamp: Date.now(),
    };
    messages.push(toolMessage);
    this.state.messages = [...messages];
    this.state.updatedAt = Date.now();
  }
}
