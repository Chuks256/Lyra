export type ModelRuntime = 'ollama' | 'llamacpp' | 'openai-compat' | 'cloud' | 'mock';
export type ModelCapability = 'chat' | 'tools' | 'structured-output' | 'vision';

export interface ModelInfo {
  id: string;
  name: string;
  runtime: ModelRuntime;
  contextLength?: number;
  capabilities: ModelCapability[];
  available: boolean;
  size?: number;
  metadata?: Record<string, unknown>;
}

export interface Message {
  id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCallId?: string;
  toolCalls?: ToolCall[];
  timestamp: number;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface InferenceRequest {
  model: string;
  messages: Message[];
  temperature?: number;
  maxTokens?: number;
  tools?: ToolDefinition[];
  stream?: boolean;
  signal?: AbortSignal;
}

export interface InferenceResponse {
  id: string;
  model: string;
  content: string;
  toolCalls?: ToolCall[];
  usage?: { promptTokens: number; completionTokens: number };
  finishReason: 'stop' | 'length' | 'tool_calls' | 'cancelled';
}

export interface StreamChunk {
  id: string;
  delta: string;
  done: boolean;
  finishReason?: InferenceResponse['finishReason'];
}

export type AgentStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface AgentConfig {
  id: string;
  name: string;
  model: string;
  systemPrompt: string;
  tools: string[];
  parentTaskId?: string;
}

export interface AgentState {
  config: AgentConfig;
  status: AgentStatus;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  result?: string;
  error?: string;
}

export type TaskStatus = 'pending' | 'planning' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface SubTask {
  id: string;
  description: string;
  agentRole: string;
  dependsOn: string[];
  status: TaskStatus;
}

export interface TaskPlan {
  subtasks: SubTask[];
  reasoning: string;
}

export interface Task {
  id: string;
  prompt: string;
  status: TaskStatus;
  agents: string[];
  plan?: TaskPlan;
  result?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  model: string;
  messages: Message[];
  projectId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ToolPermission {
  read: boolean;
  write: boolean;
  execute: boolean;
  network: boolean;
  workspaceOnly: boolean;
}

export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
}

export interface LyraConfig {
  server: { host: string; port: number; };
  inference: { defaultModel?: string; timeoutMs: number; maxConcurrent: number; };
  agents: { maxConcurrent: number; maxDepth: number; };
  storage: { dataDir: string; };
  security: { allowedOrigins: string[]; requireLocalhost: boolean; };
}

export interface McpServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}
