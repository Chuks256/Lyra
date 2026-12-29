export interface ModelInfo {
  id: string;
  name: string;
  runtime: string;
  capabilities: string[];
  available: boolean;
  size?: number;
  contextLength?: number;
  metadata?: Record<string, unknown>;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  streaming?: boolean;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title?: string;
  messages: Message[];
  createdAt: string;
  updatedAt: string;
  model?: string;
}

export interface Task {
  id: string;
  prompt: string;
  model?: string;
  conversationId?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface TaskEvent {
  type: string;
  data: unknown;
  timestamp: string;
}

export interface AgentStatus {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'waiting' | 'completed' | 'failed';
  description?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  conversationIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CodeBlock {
  lang: string;
  code: string;
  messageId: string;
  index: number;
}
