import type { ModelInfo, Conversation, Task, Project } from './types';

// In dev, Vite proxies /v1 and /health to localhost:4000.
// In production (served by the backend), same origin works directly.
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<{ status: string; ollama?: { available: boolean; version?: string; models: number; error?: string } }> {
  return request('/health');
}

export async function getSystemStatus(): Promise<{
  ollama: { available: boolean; version?: string; models: number; error?: string };
  models: { total: number; byRuntime: Record<string, number> };
  providers: Array<{ id: string; name: string; enabled: boolean }>;
}> {
  return request('/v1/system/status');
}

export async function renameAgent(id: string, name: string): Promise<unknown> {
  return request(`/v1/agents/${id}`, { method: 'PUT', body: JSON.stringify({ name }) });
}

export async function runAgent(id: string, prompt: string): Promise<unknown> {
  return request(`/v1/agents/${id}/run`, { method: 'POST', body: JSON.stringify({ prompt }) });
}

export async function getModels(): Promise<{ models: ModelInfo[] }> {
  return request('/v1/models');
}

export async function getConversations(): Promise<{ conversations: Conversation[] }> {
  return request('/v1/conversations');
}

export async function getConversation(id: string): Promise<Conversation> {
  return request(`/v1/conversations/${id}`);
}

export async function createConversation(model: string, title?: string): Promise<Conversation> {
  return request('/v1/conversations', {
    method: 'POST',
    body: JSON.stringify({ model, title }),
  });
}

export async function deleteConversation(id: string): Promise<void> {
  await request(`/v1/conversations/${id}`, { method: 'DELETE' });
}

export async function sendMessage(
  conversationId: string,
  content: string,
  stream = true,
): Promise<Response> {
  const res = await fetch(`${BASE_URL}/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, stream }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res;
}

export async function createTask(params: {
  prompt: string;
  model?: string;
  conversationId?: string;
}): Promise<Task> {
  return request('/v1/tasks', { method: 'POST', body: JSON.stringify(params) });
}

export async function getTasks(): Promise<Task[]> {
  return request('/v1/tasks');
}

export function getTaskEventsUrl(taskId: string): string {
  return `${BASE_URL}/v1/tasks/${taskId}/events`;
}

export async function cancelTask(taskId: string): Promise<void> {
  await request(`/v1/tasks/${taskId}/cancel`, { method: 'DELETE' });
}

export async function getProjects(): Promise<{ projects: Project[] }> {
  return request('/v1/projects');
}

export async function createProject(params: { name: string; description?: string }): Promise<Project> {
  return request('/v1/projects', { method: 'POST', body: JSON.stringify(params) });
}

export async function deleteProject(id: string): Promise<void> {
  await request(`/v1/projects/${id}`, { method: 'DELETE' });
}

export async function addConversationToProject(projectId: string, conversationId: string): Promise<Project> {
  return request(`/v1/projects/${projectId}/conversations`, {
    method: 'POST', body: JSON.stringify({ conversationId }),
  });
}

export async function removeConversationFromProject(projectId: string, convId: string): Promise<Project> {
  return request(`/v1/projects/${projectId}/conversations/${convId}`, { method: 'DELETE' });
}

export interface McpServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  enabled: boolean;
  connected?: boolean;
  createdAt: number;
  updatedAt: number;
}

export async function getMcpServers(): Promise<{ servers: McpServerConfig[] }> {
  return request('/v1/mcp/servers');
}

export async function addMcpServer(params: { name: string; command: string; args?: string[]; env?: Record<string, string>; enabled?: boolean }): Promise<McpServerConfig> {
  return request('/v1/mcp/servers', { method: 'POST', body: JSON.stringify(params) });
}

export async function updateMcpServer(id: string, params: Partial<McpServerConfig>): Promise<McpServerConfig> {
  return request(`/v1/mcp/servers/${id}`, { method: 'PUT', body: JSON.stringify(params) });
}

export async function deleteMcpServer(id: string): Promise<void> {
  await request(`/v1/mcp/servers/${id}`, { method: 'DELETE' });
}

export async function testMcpServer(id: string): Promise<{ ok: boolean; toolCount?: number; tools?: string[]; error?: string }> {
  return request(`/v1/mcp/servers/${id}/test`, { method: 'POST' });
}

export function selfUpdate(onLog: (text: string) => void): Promise<{ ok: boolean }> {
  const BASE = (typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ?? '';
  return new Promise((resolve, reject) => {
    fetch(`${BASE}/v1/self-update`, { method: 'POST' })
      .then(async (res) => {
        const reader = res.body?.getReader();
        if (!reader) { reject(new Error('No stream')); return; }
        const dec = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const line of dec.decode(value).split('\n')) {
            if (!line.startsWith('data: ')) continue;
            try {
              const msg = JSON.parse(line.slice(6));
              if (msg.type === 'log') onLog(msg.text);
              if (msg.type === 'done') resolve({ ok: msg.ok });
              if (msg.type === 'error') reject(new Error(msg.text));
            } catch { /* skip */ }
          }
        }
      })
      .catch(reject);
  });
}
