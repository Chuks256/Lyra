import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import type { Conversation, Task, AgentState, McpServerConfig } from '@lyra/shared';

export interface UsageRecord {
  id: string;
  timestamp: number;
  model: string;
  promptTokens: number;
  completionTokens: number;
  conversationId?: string;
}

export class StorageManager {
  private db!: Database.Database;

  constructor(private dataDir: string) {}

  async init(): Promise<void> {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const dbPath = path.join(this.dataDir, 'lyra.db');
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        task_id TEXT,
        data TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS usage (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER NOT NULL,
        completion_tokens INTEGER NOT NULL,
        conversation_id TEXT
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mcp_servers (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
  }

  // Conversations
  saveConversation(conv: Conversation): void {
    const stmt = this.db.prepare(`
      INSERT INTO conversations (id, data, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `);
    stmt.run(conv.id, JSON.stringify(conv), conv.createdAt, conv.updatedAt);
  }

  getConversation(id: string): Conversation | null {
    const stmt = this.db.prepare('SELECT data FROM conversations WHERE id = ?');
    const row = stmt.get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as Conversation) : null;
  }

  listConversations(): Conversation[] {
    const stmt = this.db.prepare('SELECT data FROM conversations ORDER BY updated_at DESC');
    const rows = stmt.all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Conversation);
  }

  deleteConversation(id: string): void {
    const stmt = this.db.prepare('DELETE FROM conversations WHERE id = ?');
    stmt.run(id);
  }

  // Tasks
  saveTask(task: Task): void {
    const stmt = this.db.prepare(`
      INSERT INTO tasks (id, data, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `);
    stmt.run(task.id, JSON.stringify(task), task.createdAt, task.updatedAt);
  }

  getTask(id: string): Task | null {
    const stmt = this.db.prepare('SELECT data FROM tasks WHERE id = ?');
    const row = stmt.get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as Task) : null;
  }

  listTasks(): Task[] {
    const stmt = this.db.prepare('SELECT data FROM tasks ORDER BY created_at DESC');
    const rows = stmt.all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Task);
  }

  // Agents
  saveAgent(agent: AgentState): void {
    const taskId = agent.config.parentTaskId ?? null;
    const stmt = this.db.prepare(`
      INSERT INTO agents (id, task_id, data, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `);
    stmt.run(agent.config.id, taskId, JSON.stringify(agent), agent.createdAt, agent.updatedAt);
  }

  getAgent(id: string): AgentState | null {
    const stmt = this.db.prepare('SELECT data FROM agents WHERE id = ?');
    const row = stmt.get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as AgentState) : null;
  }

  listAgents(): AgentState[] {
    const stmt = this.db.prepare('SELECT data FROM agents ORDER BY created_at DESC');
    const rows = stmt.all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as AgentState);
  }

  // Usage
  saveUsage(record: UsageRecord): void {
    const stmt = this.db.prepare(`
      INSERT INTO usage (id, timestamp, model, prompt_tokens, completion_tokens, conversation_id)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `);
    stmt.run(record.id, record.timestamp, record.model, record.promptTokens, record.completionTokens, record.conversationId ?? null);
  }

  getUsageSummary(): {
    totalRequests: number;
    totalPromptTokens: number;
    totalCompletionTokens: number;
    todayRequests: number;
    todayPromptTokens: number;
    todayCompletionTokens: number;
    byModel: Record<string, { requests: number; promptTokens: number; completionTokens: number }>;
    recent: UsageRecord[];
  } {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayTs = todayStart.getTime();

    const all = (this.db.prepare('SELECT * FROM usage ORDER BY timestamp DESC').all() as Array<{
      id: string; timestamp: number; model: string;
      prompt_tokens: number; completion_tokens: number; conversation_id: string | null;
    }>).map(r => ({
      id: r.id, timestamp: r.timestamp, model: r.model,
      promptTokens: r.prompt_tokens, completionTokens: r.completion_tokens,
      conversationId: r.conversation_id ?? undefined,
    } as UsageRecord));

    const totalPromptTokens = all.reduce((s, r) => s + r.promptTokens, 0);
    const totalCompletionTokens = all.reduce((s, r) => s + r.completionTokens, 0);
    const today = all.filter(r => r.timestamp >= todayTs);

    const byModel: Record<string, { requests: number; promptTokens: number; completionTokens: number }> = {};
    for (const r of all) {
      if (!byModel[r.model]) byModel[r.model] = { requests: 0, promptTokens: 0, completionTokens: 0 };
      byModel[r.model].requests++;
      byModel[r.model].promptTokens += r.promptTokens;
      byModel[r.model].completionTokens += r.completionTokens;
    }

    return {
      totalRequests: all.length,
      totalPromptTokens,
      totalCompletionTokens,
      todayRequests: today.length,
      todayPromptTokens: today.reduce((s, r) => s + r.promptTokens, 0),
      todayCompletionTokens: today.reduce((s, r) => s + r.completionTokens, 0),
      byModel,
      recent: all.slice(0, 20),
    };
  }

  // Projects
  saveProject(project: Project): void {
    const stmt = this.db.prepare(`
      INSERT INTO projects (id, data, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `);
    stmt.run(project.id, JSON.stringify(project), project.createdAt, project.updatedAt);
  }

  getProject(id: string): Project | null {
    const stmt = this.db.prepare('SELECT data FROM projects WHERE id = ?');
    const row = stmt.get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as Project) : null;
  }

  listProjects(): Project[] {
    const stmt = this.db.prepare('SELECT data FROM projects ORDER BY updated_at DESC');
    const rows = stmt.all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Project);
  }

  deleteProject(id: string): void {
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  }

  // MCP Servers
  saveMcpServer(server: McpServerConfig): void {
    const stmt = this.db.prepare(`
      INSERT INTO mcp_servers (id, data, created_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `);
    stmt.run(server.id, JSON.stringify(server), server.createdAt, server.updatedAt);
  }

  getMcpServer(id: string): McpServerConfig | null {
    const row = this.db.prepare('SELECT data FROM mcp_servers WHERE id = ?').get(id) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as McpServerConfig) : null;
  }

  listMcpServers(): McpServerConfig[] {
    const rows = this.db.prepare('SELECT data FROM mcp_servers ORDER BY created_at ASC').all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as McpServerConfig);
  }

  deleteMcpServer(id: string): void {
    this.db.prepare('DELETE FROM mcp_servers WHERE id = ?').run(id);
  }

  close(): void {
    this.db?.close();
  }
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  conversationIds: string[];
  createdAt: number;
  updatedAt: number;
}
