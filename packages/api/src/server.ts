import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { z } from 'zod';
import { createEngine } from '@lyra/core';
import { OllamaAdapter } from '@lyra/adapters';
import { LlamaCppAdapter } from '@lyra/adapters';
import { OpenAICompatAdapter } from '@lyra/adapters';
import { Orchestrator } from '@lyra/agents';
import { createDefaultRegistry, ToolRegistry, McpClient } from '@lyra/tools';
import type { Conversation, Message, AgentState, McpServerConfig } from '@lyra/shared';
import type { UsageRecord, Project } from './storage.js';
import { StorageManager } from './storage.js';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import type { Server } from 'node:http';

const startTime = Date.now();

function uuid(): string {
  return crypto.randomUUID();
}

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status });
}

// Zod schemas for request validation
const ChatCompletionSchema = z.object({
  model: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(['system', 'user', 'assistant', 'tool']),
      content: z.string(),
    }),
  ),
  stream: z.boolean().optional(),
  temperature: z.number().optional(),
  max_tokens: z.number().optional(),
});

const CreateConversationSchema = z.object({
  model: z.string(),
  title: z.string().optional(),
  projectId: z.string().optional(),
});

const SendMessageSchema = z.object({
  content: z.string(),
  stream: z.boolean().optional(),
  webSearch: z.boolean().optional(),
});

const CreateTaskSchema = z.object({
  prompt: z.string(),
  model: z.string().optional(),
  conversationId: z.string().optional(),
});

interface CloudProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}

export class LyraServer {
  private app: Hono;
  private storage: StorageManager;
  private httpServer: Server | null = null;
  private orchestrator: Orchestrator | null = null;
  private agentStates = new Map<string, AgentState>();
  private manager: import('@lyra/core').InferenceManager | null = null;
  private discoveredModels: import('@lyra/shared').ModelInfo[] = [];
  private discoveryTimer: NodeJS.Timeout | null = null;
  private dataDir: string;
  private cloudProviders: CloudProvider[] = [];
  private workspacePath: string | null = null;
  private registry: import('@lyra/tools').ToolRegistry | null = null;
  private mcpClients = new Map<string, McpClient>();
  private ollamaStatus: { available: boolean; version?: string; models: number; error?: string } = { available: false, models: 0 };

  constructor(dataDir?: string) {
    this.dataDir = dataDir ?? path.join(os.homedir(), '.lyra');
    this.storage = new StorageManager(this.dataDir);
    this.app = new Hono();
  }

  private get providersFile(): string {
    return path.join(this.dataDir, 'providers.json');
  }

  private get workspaceFile(): string {
    return path.join(this.dataDir, 'workspace.json');
  }

  private loadWorkspace(): void {
    try {
      if (fs.existsSync(this.workspaceFile)) {
        const data = JSON.parse(fs.readFileSync(this.workspaceFile, 'utf-8')) as { path: string };
        this.workspacePath = data.path ?? null;
        if (this.workspacePath && this.registry) this.registry.setWorkspace(this.workspacePath);
      }
    } catch { this.workspacePath = null; }
  }

  private saveWorkspace(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.workspaceFile, JSON.stringify({ path: this.workspacePath }));
  }

  private estimateTokens(text: string): number {
    return Math.max(1, Math.ceil(text.length / 4));
  }

  extractCodeBlocks(markdown: string): Array<{ filename: string; content: string }> {
    const results: Array<{ filename: string; content: string }> = [];
    const fenceRe = /```[\w.+-]*\n([\s\S]*?)```/g;
    let m: RegExpExecArray | null;
    while ((m = fenceRe.exec(markdown)) !== null) {
      const body = m[1];
      const firstLine = body.split('\n')[0].trim();
      // Detect filename: comment like "// src/file.ts" or "# file.py" or "<!-- file.html -->"
      const fnMatch = firstLine.match(/^(?:\/\/|#|<!--)\s*([\w./-]+\.\w+)/);
      if (fnMatch) {
        const filename = fnMatch[1];
        const content = body.split('\n').slice(1).join('\n');
        results.push({ filename, content });
      }
    }
    return results;
  }

  listWorkspaceFiles(dir: string, base = dir, results: string[] = [], depth = 0): string[] {
    if (depth > 4 || results.length > 300) return results;
    const IGNORE = new Set(['node_modules', '.git', '.next', 'dist', 'build', '__pycache__', '.DS_Store']);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORE.has(entry.name) || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(base, full);
      if (entry.isDirectory()) {
        results.push(rel + '/');
        this.listWorkspaceFiles(full, base, results, depth + 1);
      } else {
        results.push(rel);
      }
    }
    return results;
  }

  private loadProviders(): void {
    try {
      if (fs.existsSync(this.providersFile)) {
        this.cloudProviders = JSON.parse(fs.readFileSync(this.providersFile, 'utf-8')) as CloudProvider[];
      }
    } catch { this.cloudProviders = []; }
  }

  private saveProviders(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.providersFile, JSON.stringify(this.cloudProviders, null, 2));
  }

  private async registerCloudAdapters(): Promise<void> {
    if (!this.manager) return;
    for (const p of this.cloudProviders.filter(p => p.enabled)) {
      const inner = new OpenAICompatAdapter(p.baseUrl, p.apiKey);
      const providerName = p.name;
      // Wrap to override runtime to 'cloud' and inject provider name in metadata
      const cloudAdapter: import('@lyra/core').ModelAdapter = {
        runtime: 'cloud' as import('@lyra/shared').ModelRuntime,
        isAvailable: () => inner.isAvailable(),
        listModels: async () => {
          const models = await inner.listModels();
          return models.map(m => ({
            ...m,
            runtime: 'cloud' as import('@lyra/shared').ModelRuntime,
            metadata: { ...m.metadata, provider: providerName },
          }));
        },
        getModelInfo: async (id) => {
          const m = await inner.getModelInfo(id);
          if (!m) return null;
          return { ...m, runtime: 'cloud' as import('@lyra/shared').ModelRuntime, metadata: { ...m.metadata, provider: providerName } };
        },
        generate: (req) => inner.generate(req),
        generateStream: (req) => inner.generateStream(req),
      };
      this.manager.registerAdapter(cloudAdapter);
    }
  }

  private setupRoutes(
    manager: import('@lyra/core').InferenceManager,
  ): void {
    const app = this.app;
    const storage = this.storage;
    const orchestrator = this.orchestrator!;
    const agentStates = this.agentStates;
    // Live reference — updated by rediscoverModels()
    const self = this;

    // CORS - allow all origins (server only binds to localhost, so this is safe)
    app.use(
      '*',
      cors({
        origin: (origin) => origin || '*',
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization'],
      }),
    );

    // ---- Health ----
    app.get('/health', (c) => {
      return c.json({
        status: 'ok',
        version: '0.1.0',
        uptime: Math.floor((Date.now() - startTime) / 1000),
        models: self.discoveredModels.length,
        ollama: self.ollamaStatus,
      });
    });

    // ---- System status ----
    app.get('/v1/system/status', async (c) => {
      return c.json({
        ollama: self.ollamaStatus,
        models: {
          total: self.discoveredModels.length,
          byRuntime: Object.fromEntries(
            ['ollama', 'llamacpp', 'cloud', 'openai-compat'].map(r => [
              r, self.discoveredModels.filter(m => m.runtime === r).length
            ])
          ),
        },
        providers: self.cloudProviders.map(p => ({ id: p.id, name: p.name, enabled: p.enabled })),
      });
    });

    // ---- Models ----
    app.get('/v1/models', async (c) => {
      // Always do a live scan so models appear immediately when Ollama/llama.cpp is running
      await self.rediscoverModels();
      return c.json({ models: self.discoveredModels });
    });

    app.get('/v1/models/refresh', async (c) => {
      await self.rediscoverModels();
      return c.json({ models: self.discoveredModels, refreshed: true });
    });

    app.get('/v1/models/:id', (c) => {
      const id = c.req.param('id');
      const model = self.discoveredModels.find((m) => m.id === id);
      if (!model) return errorResponse('not_found', `Model not found: ${id}`, 404);
      return c.json(model);
    });

    // ---- Cloud Providers ----
    app.get('/v1/config/providers', (c) => {
      const safe = self.cloudProviders.map(p => ({
        ...p,
        apiKey: p.apiKey ? '••••••••' + p.apiKey.slice(-4) : '',
      }));
      return c.json({ providers: safe });
    });

    app.post('/v1/config/providers', async (c) => {
      let body: unknown;
      try { body = await c.req.json(); } catch {
        return errorResponse('invalid_request', 'Invalid JSON', 400);
      }
      const { id, name, baseUrl, apiKey, enabled } = body as Partial<CloudProvider>;
      if (!name || !baseUrl) return errorResponse('invalid_request', 'name and baseUrl are required', 400);

      const pid = id ?? crypto.randomUUID();
      const existing = self.cloudProviders.findIndex(p => p.id === pid);
      const provider: CloudProvider = {
        id: pid, name: name!, baseUrl: baseUrl!,
        apiKey: apiKey ?? (existing >= 0 ? self.cloudProviders[existing].apiKey : ''),
        enabled: enabled ?? true,
      };

      if (existing >= 0) self.cloudProviders[existing] = provider;
      else self.cloudProviders.push(provider);

      self.saveProviders();
      await self.registerCloudAdapters();
      await self.rediscoverModels();

      return c.json({ provider: { ...provider, apiKey: provider.apiKey ? '••••' : '' } });
    });

    app.delete('/v1/config/providers/:id', async (c) => {
      const id = c.req.param('id');
      const idx = self.cloudProviders.findIndex(p => p.id === id);
      if (idx < 0) return errorResponse('not_found', 'Provider not found', 404);
      self.cloudProviders.splice(idx, 1);
      self.saveProviders();
      await self.rediscoverModels();
      return c.json({ deleted: true });
    });

    // ---- Workspace ----
    app.get('/v1/workspace', (c) => {
      const wp = self.workspacePath;
      if (!wp) return c.json({ connected: false, path: null, files: [] });
      let files: string[] = [];
      try {
        files = self.listWorkspaceFiles(wp);
      } catch { files = []; }
      return c.json({ connected: true, path: wp, files });
    });

    app.post('/v1/workspace', async (c) => {
      let body: unknown;
      try { body = await c.req.json(); } catch {
        return errorResponse('invalid_request', 'Invalid JSON', 400);
      }
      const { path: wp } = body as { path?: string };
      if (!wp) return errorResponse('invalid_request', 'path is required', 400);
      if (!fs.existsSync(wp)) return errorResponse('not_found', `Path does not exist: ${wp}`, 404);
      self.workspacePath = wp;
      self.saveWorkspace();
      if (self.registry) self.registry.setWorkspace(wp);
      const files = self.listWorkspaceFiles(wp);
      return c.json({ connected: true, path: wp, files });
    });

    app.delete('/v1/workspace', (c) => {
      self.workspacePath = null;
      self.saveWorkspace();
      return c.json({ connected: false });
    });

    app.get('/v1/workspace/files', (c) => {
      if (!self.workspacePath) return c.json({ files: [] });
      try {
        return c.json({ files: self.listWorkspaceFiles(self.workspacePath), path: self.workspacePath });
      } catch { return c.json({ files: [] }); }
    });

    // ---- Usage ----
    app.get('/v1/usage', (c) => {
      return c.json(storage.getUsageSummary());
    });

    // ---- Projects ----
    app.get('/v1/projects', (c) => {
      return c.json({ projects: storage.listProjects() });
    });

    app.post('/v1/projects', async (c) => {
      let body: { name: string; description?: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_json', 'Invalid JSON', 400); }
      if (!body.name?.trim()) return errorResponse('missing_field', 'name is required', 400);
      const now = Date.now();
      const project: Project = {
        id: uuid(), name: body.name.trim(),
        description: body.description?.trim(),
        conversationIds: [], createdAt: now, updatedAt: now,
      };
      storage.saveProject(project);
      return c.json(project, 201);
    });

    app.put('/v1/projects/:id', async (c) => {
      const project = storage.getProject(c.req.param('id'));
      if (!project) return errorResponse('not_found', 'Project not found', 404);
      let body: { name?: string; description?: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_json', 'Invalid JSON', 400); }
      if (body.name) project.name = body.name.trim();
      if (body.description !== undefined) project.description = body.description.trim();
      project.updatedAt = Date.now();
      storage.saveProject(project);
      return c.json(project);
    });

    app.delete('/v1/projects/:id', (c) => {
      const project = storage.getProject(c.req.param('id'));
      if (!project) return errorResponse('not_found', 'Project not found', 404);
      storage.deleteProject(c.req.param('id'));
      return c.json({ ok: true });
    });

    app.post('/v1/projects/:id/conversations', async (c) => {
      const project = storage.getProject(c.req.param('id'));
      if (!project) return errorResponse('not_found', 'Project not found', 404);
      let body: { conversationId: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_json', 'Invalid JSON', 400); }
      if (!project.conversationIds.includes(body.conversationId)) {
        project.conversationIds.push(body.conversationId);
        project.updatedAt = Date.now();
        storage.saveProject(project);
      }
      return c.json(project);
    });

    app.delete('/v1/projects/:id/conversations/:convId', (c) => {
      const project = storage.getProject(c.req.param('id'));
      if (!project) return errorResponse('not_found', 'Project not found', 404);
      project.conversationIds = project.conversationIds.filter(id => id !== c.req.param('convId'));
      project.updatedAt = Date.now();
      storage.saveProject(project);
      return c.json(project);
    });

    // ---- Chat Completions ----
    app.post('/v1/chat/completions', async (c) => {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return errorResponse('invalid_request', 'Invalid JSON body', 400);
      }

      const parsed = ChatCompletionSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('invalid_request', parsed.error.message, 400);
      }

      const { model, messages, stream, temperature, max_tokens } = parsed.data;

      // Convert to internal Message format
      const internalMessages: Message[] = messages.map((m) => ({
        id: uuid(),
        role: m.role as Message['role'],
        content: m.content,
        timestamp: Date.now(),
      }));

      const completionId = `chatcmpl-${uuid()}`;

      if (stream) {
        // SSE streaming
        const encoder = new TextEncoder();
        const readable = new ReadableStream({
          async start(controller) {
            try {
              const gen = manager.generateStream({
                model,
                messages: internalMessages,
                temperature,
                maxTokens: max_tokens,
                stream: true,
              });

              for await (const chunk of gen) {
                const data = JSON.stringify({
                  id: completionId,
                  object: 'chat.completion.chunk',
                  model,
                  choices: [
                    {
                      index: 0,
                      delta: { content: chunk.delta },
                      finish_reason: chunk.done ? (chunk.finishReason ?? 'stop') : null,
                    },
                  ],
                });
                controller.enqueue(encoder.encode(`data: ${data}\n\n`));
              }

              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            } catch (err) {
              const errData = JSON.stringify({ error: String(err) });
              controller.enqueue(encoder.encode(`data: ${errData}\n\n`));
            } finally {
              controller.close();
            }
          },
        });

        return new Response(readable, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        });
      }

      // Non-streaming
      try {
        const response = await manager.generate({
          model,
          messages: internalMessages,
          temperature,
          maxTokens: max_tokens,
        });

        return c.json({
          id: completionId,
          object: 'chat.completion',
          model,
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: response.content },
              finish_reason: response.finishReason,
            },
          ],
          usage: response.usage
            ? {
                prompt_tokens: response.usage.promptTokens,
                completion_tokens: response.usage.completionTokens,
                total_tokens: response.usage.promptTokens + response.usage.completionTokens,
              }
            : undefined,
        });
      } catch (err) {
        return errorResponse('inference_error', err instanceof Error ? err.message : String(err), 500);
      }
    });

    // ---- Conversations ----
    app.get('/v1/conversations', (c) => {
      const conversations = storage.listConversations();
      return c.json({ conversations });
    });

    app.post('/v1/conversations', async (c) => {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return errorResponse('invalid_request', 'Invalid JSON body', 400);
      }

      const parsed = CreateConversationSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('invalid_request', parsed.error.message, 400);
      }

      const now = Date.now();
      const conv: Conversation = {
        id: uuid(),
        title: parsed.data.title ?? 'New Conversation',
        model: parsed.data.model,
        messages: [],
        projectId: parsed.data.projectId,
        createdAt: now,
        updatedAt: now,
      };

      storage.saveConversation(conv);
      return c.json(conv, 201);
    });

    app.get('/v1/conversations/:id', (c) => {
      const id = c.req.param('id');
      const conv = storage.getConversation(id);
      if (!conv) return errorResponse('not_found', `Conversation not found: ${id}`, 404);
      return c.json(conv);
    });

    app.delete('/v1/conversations/:id', (c) => {
      const id = c.req.param('id');
      const conv = storage.getConversation(id);
      if (!conv) return errorResponse('not_found', `Conversation not found: ${id}`, 404);
      storage.deleteConversation(id);
      return c.json({ success: true });
    });

    app.patch('/v1/conversations/:id', async (c) => {
      const id = c.req.param('id');
      const conv = storage.getConversation(id);
      if (!conv) return errorResponse('not_found', `Conversation not found: ${id}`, 404);
      let body: { model?: string; title?: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_request', 'Invalid JSON', 400); }
      if (body.model) conv.model = body.model;
      if (body.title) conv.title = body.title;
      conv.updatedAt = Date.now();
      storage.saveConversation(conv);
      return c.json(conv);
    });

    app.post('/v1/conversations/:id/messages', async (c) => {
      const id = c.req.param('id');
      const conv = storage.getConversation(id);
      if (!conv) return errorResponse('not_found', `Conversation not found: ${id}`, 404);

      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return errorResponse('invalid_request', 'Invalid JSON body', 400);
      }

      const parsed = SendMessageSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('invalid_request', parsed.error.message, 400);
      }

      const { content, stream, webSearch } = parsed.data;
      const now = Date.now();

      // ── Web search RAG ───────────────────────────────────────────────
      let searchContext = '';
      if (webSearch) {
        try {
          const encoded = encodeURIComponent(content);
          const res = await fetch(
            `https://api.duckduckgo.com/?q=${encoded}&format=json&no_html=1&skip_disambig=1`,
            { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Lyra/1.0' } }
          );
          if (res.ok) {
            const data = await res.json() as {
              AbstractText?: string; AbstractURL?: string; Answer?: string;
              RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
            };
            const parts: string[] = [];
            if (data.Answer) parts.push(`Direct answer: ${data.Answer}`);
            if (data.AbstractText) {
              parts.push(`Summary: ${data.AbstractText}`);
              if (data.AbstractURL) parts.push(`Source: ${data.AbstractURL}`);
            }
            const topics = (data.RelatedTopics ?? []).slice(0, 4);
            for (const t of topics) {
              if (t.Text) parts.push(`- ${t.Text}`);
            }
            if (parts.length > 0) searchContext = parts.join('\n');
          }
        } catch { /* search failure is non-fatal */ }
      }

      // Add user message
      const userMsg: Message = {
        id: uuid(),
        role: 'user',
        content,
        timestamp: now,
      };
      conv.messages.push(userMsg);

      let internalMessages: Message[] = conv.messages.map((m) => ({ ...m }));

      // Prepend search context as a system message if available
      if (searchContext) {
        const ctxMsg: Message = {
          id: uuid(),
          role: 'system',
          content: `Web search results for the user's question:\n\n${searchContext}\n\nUse the above information to answer accurately. If the results are not relevant, rely on your training knowledge.`,
          timestamp: now,
        };
        internalMessages = [ctxMsg, ...internalMessages];
      }

      if (stream) {
        const encoder = new TextEncoder();
        const readable = new ReadableStream({
          async start(controller) {
            let closed = false;
            const enqueue = (data: string) => {
              if (!closed) controller.enqueue(encoder.encode(data));
            };
            const close = () => {
              if (!closed) { closed = true; controller.close(); }
            };
            try {
              const gen = manager.generateStream({
                model: conv.model,
                messages: internalMessages,
                stream: true,
              });

              let fullContent = '';
              const msgId = uuid();

              for await (const chunk of gen) {
                fullContent += chunk.delta;
                const data = JSON.stringify({
                  id: msgId,
                  delta: chunk.delta,
                  done: chunk.done,
                  finish_reason: chunk.done ? chunk.finishReason : null,
                });
                enqueue(`data: ${data}\n\n`);
              }

              // Save assistant message
              const assistantMsg: Message = {
                id: uuid(),
                role: 'assistant',
                content: fullContent,
                timestamp: Date.now(),
              };
              conv.messages.push(assistantMsg);
              conv.updatedAt = Date.now();
              storage.saveConversation(conv);

              // Record usage
              const promptText = internalMessages.map(m => m.content).join(' ');
              storage.saveUsage({
                id: uuid(), timestamp: Date.now(), model: conv.model,
                promptTokens: self.estimateTokens(promptText),
                completionTokens: self.estimateTokens(fullContent),
                conversationId: conv.id,
              } as UsageRecord);

              // Auto-write code blocks to workspace
              if (self.workspacePath) {
                try {
                  const blocks = self.extractCodeBlocks(fullContent);
                  for (const { filename, content: code } of blocks) {
                    const target = path.join(self.workspacePath, filename);
                    fs.mkdirSync(path.dirname(target), { recursive: true });
                    fs.writeFileSync(target, code, 'utf-8');
                  }
                  if (blocks.length > 0) {
                    enqueue(`data: ${JSON.stringify({ filesWritten: blocks.map(b => b.filename) })}\n\n`);
                  }
                } catch { /* silent */ }
              }

              console.log(`[model response] model=${conv.model} chars=${fullContent.length}\n${fullContent}`);
              enqueue('data: [DONE]\n\n');
            } catch (err) {
              console.error(`[model error] model=${conv.model}`, err);
              enqueue(`data: ${JSON.stringify({ error: String(err) })}\n\n`);
            } finally {
              close();
            }
          },
        });

        return new Response(readable, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        });
      }

      // Non-streaming
      try {
        const response = await manager.generate({
          model: conv.model,
          messages: internalMessages,
        });

        console.log(`[model response] model=${conv.model} chars=${response.content.length}\n${response.content}`);
        const assistantMsg: Message = {
          id: uuid(),
          role: 'assistant',
          content: response.content,
          timestamp: Date.now(),
        };
        conv.messages.push(assistantMsg);
        conv.updatedAt = Date.now();
        storage.saveConversation(conv);

        // Record usage
        const promptText = internalMessages.map(m => m.content).join(' ');
        storage.saveUsage({
          id: uuid(), timestamp: Date.now(), model: conv.model,
          promptTokens: self.estimateTokens(promptText),
          completionTokens: self.estimateTokens(response.content),
          conversationId: conv.id,
        } as UsageRecord);

        return c.json(assistantMsg);
      } catch (err) {
        return errorResponse('inference_error', err instanceof Error ? err.message : String(err), 500);
      }
    });

    // ---- Tasks ----
    app.post('/v1/tasks', async (c) => {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return errorResponse('invalid_request', 'Invalid JSON body', 400);
      }

      const parsed = CreateTaskSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse('invalid_request', parsed.error.message, 400);
      }

      const { prompt, conversationId } = parsed.data;

      // Start task asynchronously
      const taskPromise = orchestrator.execute(prompt, conversationId ?? '');

      // We need to get the task id. The orchestrator creates it synchronously in its map.
      // We wait a tick for the task to be created.
      const task = await taskPromise;
      storage.saveTask(task);

      return c.json(task, 201);
    });

    app.get('/v1/tasks', (c) => {
      // Only return tasks from the current session (in-memory)
      return c.json({ tasks: orchestrator.listTasks() });
    });

    app.get('/v1/tasks/:id', (c) => {
      const id = c.req.param('id');
      const inMemory = orchestrator.getTask(id);
      if (inMemory) return c.json(inMemory);
      const persisted = storage.getTask(id);
      if (!persisted) return errorResponse('not_found', `Task not found: ${id}`, 404);
      return c.json(persisted);
    });

    app.delete('/v1/tasks/:id/cancel', async (c) => {
      const id = c.req.param('id');
      const task = orchestrator.getTask(id);
      if (!task) return errorResponse('not_found', `Task not found: ${id}`, 404);
      await orchestrator.cancelTask(id);
      const updated = orchestrator.getTask(id)!;
      storage.saveTask(updated);
      return c.json(updated);
    });

    // ---- Agents ----
    app.get('/v1/agents', (c) => {
      const persisted = storage.listAgents();
      const all = [...agentStates.values()];
      const persistedIds = new Set(all.map((a) => a.config.id));
      const extra = persisted.filter((a) => !persistedIds.has(a.config.id));
      return c.json({ agents: [...all, ...extra] });
    });

    app.get('/v1/agents/:id', (c) => {
      const id = c.req.param('id');
      const inMemory = agentStates.get(id);
      if (inMemory) return c.json(inMemory);
      const persisted = storage.getAgent(id);
      if (!persisted) return errorResponse('not_found', `Agent not found: ${id}`, 404);
      return c.json(persisted);
    });

    app.put('/v1/agents/:id', async (c) => {
      const id = c.req.param('id');
      const agent = agentStates.get(id) ?? storage.getAgent(id);
      if (!agent) return errorResponse('not_found', `Agent not found: ${id}`, 404);
      let body: { name?: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_json', 'Invalid JSON', 400); }
      if (!body.name?.trim()) return errorResponse('missing_field', 'name is required', 400);
      const updated = { ...agent, config: { ...agent.config, name: body.name.trim() }, updatedAt: Date.now() };
      storage.saveAgent(updated);
      if (agentStates.has(id)) agentStates.set(id, updated);
      return c.json(updated);
    });

    app.post('/v1/agents/:id/run', async (c) => {
      const id = c.req.param('id');
      const agent = agentStates.get(id) ?? storage.getAgent(id);
      if (!agent) return errorResponse('not_found', `Agent not found: ${id}`, 404);
      let body: { prompt: string };
      try { body = await c.req.json(); } catch { return errorResponse('invalid_json', 'Invalid JSON', 400); }
      if (!body.prompt?.trim()) return errorResponse('missing_field', 'prompt is required', 400);
      const now = Date.now();
      const task = {
        id: uuid(), prompt: body.prompt.trim(),
        model: agent.config.model, status: 'pending' as const,
        agents: [], createdAt: now, updatedAt: now,
      };
      storage.saveTask(task);
      orchestrator.execute(task.prompt, task.id).catch(() => {});
      return c.json(task, 201);
    });

    // ---- Task Events (SSE) ----
    app.get('/v1/tasks/:id/events', (c) => {
      const id = c.req.param('id');
      const encoder = new TextEncoder();

      const readable = new ReadableStream({
        start(controller) {
          function sendEvent(eventName: string, data: unknown) {
            const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
            try {
              controller.enqueue(encoder.encode(payload));
            } catch {
              // client disconnected
            }
          }

          function onTaskEvent(event: string, data: unknown) {
            sendEvent(event, data);
          }

          // Filter events relevant to this task
          const handlers: Record<string, (data: unknown) => void> = {
            'task:planning': (data) => {
              const task = data as { id?: string };
              if (task?.id === id) onTaskEvent('task:planning', data);
            },
            'task:plan': (data) => {
              const d = data as { task?: { id?: string } };
              if (d?.task?.id === id) onTaskEvent('task:plan', data);
            },
            'task:running': (data) => {
              const task = data as { id?: string };
              if (task?.id === id) onTaskEvent('task:running', data);
            },
            'task:completed': (data) => {
              const task = data as { id?: string };
              if (task?.id === id) {
                onTaskEvent('task:completed', data);
                try {
                  controller.close();
                } catch {
                  // already closed
                }
              }
            },
            'task:failed': (data) => {
              const d = data as { task?: { id?: string } };
              if (d?.task?.id === id) {
                onTaskEvent('task:failed', data);
                try {
                  controller.close();
                } catch {
                  // already closed
                }
              }
            },
            'agent:step': (data) => {
              const d = data as { taskId?: string };
              if (d?.taskId === id) onTaskEvent('agent:step', data);
            },
            'agent:tool:call': (data) => {
              const d = data as { taskId?: string };
              if (d?.taskId === id) onTaskEvent('agent:tool:call', data);
            },
          };

          for (const [event, handler] of Object.entries(handlers)) {
            orchestrator.on(event, handler);
          }

          // Clean up when stream closes
          const cleanup = () => {
            for (const [event, handler] of Object.entries(handlers)) {
              orchestrator.off(event, handler);
            }
          };

          // Send initial task state
          const task = orchestrator.getTask(id) ?? storage.getTask(id);
          if (task) {
            sendEvent('task:state', task);
            if (task.status === 'completed' || task.status === 'failed' || task.status === 'cancelled') {
              cleanup();
              controller.close();
              return;
            }
          }

          // Store cleanup reference - will run when request ends
          c.req.raw.signal?.addEventListener('abort', () => {
            cleanup();
            try {
              controller.close();
            } catch {
              // already closed
            }
          });
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    });

    // ── MCP servers ─────────────────────────────────────────────────────────
    app.get('/v1/mcp/servers', (c) => {
      const servers = self.storage.listMcpServers();
      return c.json({
        servers: servers.map((s) => ({ ...s, connected: self.mcpClients.get(s.id)?.connected ?? false })),
      });
    });

    app.post('/v1/mcp/servers', async (c) => {
      const body = await c.req.json() as { name?: string; command?: string; args?: string[]; env?: Record<string, string>; enabled?: boolean };
      if (!body.name || !body.command) return errorResponse('INVALID', 'name and command required', 400);
      const cfg: McpServerConfig = {
        id: uuid(),
        name: body.name,
        command: body.command,
        args: body.args ?? [],
        env: body.env,
        enabled: body.enabled ?? true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      self.storage.saveMcpServer(cfg);
      if (cfg.enabled) {
        await self.connectMcpServer(cfg).catch((err: Error) => console.error(`[MCP] ${err.message}`));
      }
      return c.json(cfg, 201);
    });

    app.put('/v1/mcp/servers/:id', async (c) => {
      const id = c.req.param('id');
      const existing = self.storage.getMcpServer(id);
      if (!existing) return errorResponse('NOT_FOUND', 'MCP server not found', 404);
      const body = await c.req.json() as Partial<McpServerConfig>;
      const updated: McpServerConfig = { ...existing, ...body, id, updatedAt: Date.now() };
      self.storage.saveMcpServer(updated);
      self.disconnectMcpServer(id);
      if (updated.enabled) {
        await self.connectMcpServer(updated).catch((err: Error) => console.error(`[MCP] ${err.message}`));
      }
      return c.json(updated);
    });

    app.delete('/v1/mcp/servers/:id', (c) => {
      const id = c.req.param('id');
      self.disconnectMcpServer(id);
      self.storage.deleteMcpServer(id);
      return c.json({ ok: true });
    });

    app.post('/v1/mcp/servers/:id/test', async (c) => {
      const id = c.req.param('id');
      const cfg = self.storage.getMcpServer(id);
      if (!cfg) return errorResponse('NOT_FOUND', 'MCP server not found', 404);
      const test = new McpClient(cfg.id, cfg.command, cfg.args, cfg.env);
      try {
        await test.connect();
        const tools = test.getTools();
        test.disconnect();
        return c.json({ ok: true, toolCount: tools.length, tools: tools.map((t) => t.name) });
      } catch (err) {
        test.disconnect();
        return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    });

    // ---- Self-update ----
    app.post('/v1/self-update', (c) => {
      const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      return new Response(
        new ReadableStream({
          start(controller) {
            const enc = new TextEncoder();
            const send = (data: object) => controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
            const child = spawn(npm, ['install', '-g', 'lyra-engine'], { stdio: ['ignore', 'pipe', 'pipe'] });
            child.stdout.on('data', (d: Buffer) => send({ type: 'log', text: d.toString() }));
            child.stderr.on('data', (d: Buffer) => send({ type: 'log', text: d.toString() }));
            child.on('error', (err) => { send({ type: 'error', text: err.message }); controller.close(); });
            child.on('close', (code) => { send({ type: 'done', ok: code === 0, code }); controller.close(); });
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' } },
      );
    });

    // ---- Static frontend serving ----
    const staticDir = this.staticDir;
    if (staticDir && fs.existsSync(staticDir)) {
      app.get('*', (c) => {
        const reqPath = c.req.path;
        // Try to serve the exact file
        const filePath = path.join(staticDir, reqPath === '/' ? 'index.html' : reqPath);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath);
          const mimeTypes: Record<string, string> = {
            '.html': 'text/html',
            '.js': 'application/javascript',
            '.css': 'text/css',
            '.svg': 'image/svg+xml',
            '.ico': 'image/x-icon',
            '.png': 'image/png',
            '.json': 'application/json',
            '.woff2': 'font/woff2',
            '.woff': 'font/woff',
          };
          const mime = mimeTypes[ext] ?? 'application/octet-stream';
          return new Response(fs.readFileSync(filePath), {
            headers: { 'Content-Type': mime },
          });
        }
        // SPA fallback
        const indexPath = path.join(staticDir, 'index.html');
        if (fs.existsSync(indexPath)) {
          return c.html(fs.readFileSync(indexPath, 'utf-8'));
        }
        return c.text('Frontend not found', 404);
      });
    }
  }

  setStaticDir(dir: string): void {
    this.staticDir = dir;
  }

  private staticDir: string | null = null;

  private _ollamaStarting = false;

  private isCommandInstalled(cmd: string): boolean {
    try {
      execFileSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
      return true;
    } catch { return false; }
  }

  private isLmStudioInstalled(): boolean {
    if (process.platform === 'darwin') return fs.existsSync('/Applications/LM Studio.app');
    if (process.platform === 'win32') return fs.existsSync(path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'LM Studio', 'LM Studio.exe'));
    return fs.existsSync(path.join(os.homedir(), '.local', 'share', 'applications', 'lmstudio.desktop'));
  }

  async detectInstalledRuntimes(): Promise<void> {
    const installed: string[] = [];
    if (this.isCommandInstalled('ollama')) installed.push('Ollama');
    if (this.isCommandInstalled('llama-server') || this.isCommandInstalled('llama-cpp')) installed.push('llama.cpp');
    if (this.isLmStudioInstalled()) installed.push('LM Studio');
    if (installed.length > 0) {
      console.log(`  ◆ Runtimes found: ${installed.join(', ')}`);
    } else {
      console.log('  ⚠ No local runtimes detected (Ollama / llama.cpp / LM Studio)');
    }
  }

  private async checkOllama(): Promise<void> {
    // 1. Try the API — already running
    try {
      const res = await fetch('http://localhost:11434/api/version', { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json() as { version?: string };
        const ollamaModels = this.discoveredModels.filter(m => m.runtime === 'ollama');
        this.ollamaStatus = { available: true, version: data.version, models: ollamaModels.length };
        return;
      }
    } catch { /* not running */ }

    // 2. Not running — check if installed before attempting to spawn
    if (!this.isCommandInstalled('ollama')) {
      this.ollamaStatus = { available: false, models: 0, error: 'Ollama not installed.' };
      return;
    }

    // 3. Installed but not running — spawn once per check cycle
    if (this._ollamaStarting) return; // already waiting for a previous spawn
    this._ollamaStarting = true;
    console.log('  ◆ Ollama installed but not running — starting it...');
    try {
      const child = spawn('ollama', ['serve'], { detached: true, stdio: 'ignore' });
      child.on('error', () => {});
      child.unref();

      // Wait up to 15 s for Ollama to become ready
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 500));
        try {
          const ping = await fetch('http://localhost:11434/api/version', { signal: AbortSignal.timeout(1000) });
          if (ping.ok) {
            const data = await ping.json() as { version?: string };
            const ollamaModels = this.discoveredModels.filter(m => m.runtime === 'ollama');
            this.ollamaStatus = { available: true, version: data.version, models: ollamaModels.length };
            console.log(`  ◆ Ollama ${data.version ?? ''} ready — triggering model scan...`);
            this._ollamaStarting = false;
            // Immediately re-discover models now that Ollama is up
            this.rediscoverModels().catch(() => {});
            return;
          }
        } catch { /* still starting */ }
      }
      console.log('  ⚠ Ollama taking longer than expected — will retry in 30s');
      this.ollamaStatus = { available: false, models: 0, error: 'Ollama starting...' };
    } catch {
      this.ollamaStatus = { available: false, models: 0, error: 'Could not start Ollama.' };
    }
    this._ollamaStarting = false;
  }

  private _lastModelCount = -1;

  async rediscoverModels(): Promise<void> {
    if (!this.manager) return;
    try {
      const models = await this.manager.discoverModels();
      this.discoveredModels = models;

      // Only log when the model list changes
      if (models.length !== this._lastModelCount) {
        this._lastModelCount = models.length;
        if (models.length === 0) {
          console.log('  ◆ Models: none found — start Ollama or llama.cpp to load models');
        } else {
          const byRuntime = models.reduce<Record<string, number>>((acc, m) => {
            acc[m.runtime] = (acc[m.runtime] ?? 0) + 1;
            return acc;
          }, {});
          const summary = Object.entries(byRuntime).map(([r, n]) => `${n} via ${r}`).join(', ');
          console.log(`  ◆ Models: ${models.length} found (${summary})`);
          for (const m of models) {
            const size = m.size ? ` — ${(m.size / 1e9).toFixed(1)}GB` : '';
            console.log(`    · ${m.name} [${m.runtime}]${size}`);
          }
        }
      }
    } catch {
      // silent
    }
    await this.checkOllama();
  }

  async start(port = 4000, host = '127.0.0.1', dataDir?: string): Promise<void> {
    if (dataDir) this.dataDir = dataDir;
    await this.storage.init();

    // Cancel stale running/planning tasks from previous session
    const staleTasks = this.storage.listTasks()
      .filter(t => t.status === 'running' || t.status === 'planning');
    for (const task of staleTasks) {
      this.storage.saveTask({ ...task, status: 'cancelled', updatedAt: Date.now() });
    }
    if (staleTasks.length > 0) {
      console.log(`  ◆ Cancelled ${staleTasks.length} stale task(s) from previous session`);
    }

    // Load saved cloud providers
    this.loadProviders();

    // Create engine + register all adapters
    const { manager } = await createEngine();
    this.manager = manager;

    manager.registerAdapter(new OllamaAdapter());
    manager.registerAdapter(new LlamaCppAdapter());
    manager.registerAdapter(new OpenAICompatAdapter());
    await this.registerCloudAdapters();

    // Detect installed runtimes then discover models
    await this.detectInstalledRuntimes();
    await this.rediscoverModels();

    // Re-discover every 30 s so newly started runtimes appear automatically
    this.discoveryTimer = setInterval(() => {
      this.rediscoverModels().catch(() => {});
    }, 30_000);

    // Create orchestrator + store registry for workspace control
    const registry = createDefaultRegistry();
    this.registry = registry;
    this.loadWorkspace();
    this.orchestrator = new Orchestrator(manager, registry);

    // Connect any configured MCP servers and register their tools
    await this.initMcpServers();

    this.setupRoutes(manager);

    return new Promise((resolve) => {
      this.httpServer = serve(
        {
          fetch: this.app.fetch,
          port,
          hostname: host,
        },
        (info) => {
          console.log(`Lyra API server running at http://${info.address}:${info.port}`);
          resolve();
        },
      ) as unknown as Server;
    });
  }

  private async initMcpServers(): Promise<void> {
    const configs = this.storage.listMcpServers();
    for (const cfg of configs) {
      if (cfg.enabled) {
        await this.connectMcpServer(cfg).catch((err: Error) =>
          console.error(`[MCP] failed to connect ${cfg.name}: ${err.message}`)
        );
      }
    }
  }

  private async connectMcpServer(cfg: McpServerConfig): Promise<void> {
    const client = new McpClient(cfg.id, cfg.command, cfg.args, cfg.env);
    await client.connect();
    this.mcpClients.set(cfg.id, client);
    for (const tool of client.getTools()) {
      this.registry?.register({
        definition: tool,
        handler: async (args) => client.callTool(tool.name, args),
      });
    }
    console.log(`[MCP] connected ${cfg.name} — ${client.getTools().length} tools`);
  }

  private disconnectMcpServer(id: string): void {
    const client = this.mcpClients.get(id);
    client?.disconnect();
    this.mcpClients.delete(id);
  }

  async stop(): Promise<void> {
    if (this.discoveryTimer) {
      clearInterval(this.discoveryTimer);
      this.discoveryTimer = null;
    }
    for (const client of this.mcpClients.values()) client.disconnect();
    this.mcpClients.clear();
    return new Promise((resolve, reject) => {
      this.storage.close();
      if (this.httpServer) {
        this.httpServer.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      } else {
        resolve();
      }
    });
  }
}
