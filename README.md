# Lyra

Local-first AI inference engine. Run large language models on your own hardware via Ollama, llama.cpp, or any OpenAI-compatible backend, with a built-in agent orchestrator, tool execution sandbox, and React web UI — all over a single HTTP server.

## Quick Start

```bash
npm install -g lyra-engine
lyra start
```

Open http://localhost:4000 in your browser.

## CLI Commands

| Command | Description |
|---|---|
| `lyra start` | Start the server (default port 4000) |
| `lyra start -p 8080` | Start on a custom port |
| `lyra start --host 0.0.0.0` | Bind to all interfaces |
| `lyra stop` | Stop the running server |
| `lyra status` | Show server health and loaded models |
| `lyra models` | List all available models |
| `lyra doctor` | Run diagnostics (checks Ollama, llama.cpp, etc.) |

## Supported Runtimes

| Runtime | Description | Setup |
|---|---|---|
| **Ollama** | Pull and run GGUF models locally | `brew install ollama && ollama pull llama3` |
| **llama.cpp** | Run models via llama.cpp server | Start `llama-server` on port 8080 |
| **OpenAI Compatible** | Any OpenAI-API-compatible endpoint | Set `OPENAI_BASE_URL` env var |
| **Mock** | Built-in mock adapter for testing | Always available, no setup needed |

Lyra auto-discovers available backends at startup. Models appear in `/v1/models` as soon as their backend is reachable.

## Architecture

```
lyra-engine (npm package)
├── packages/cli        CLI binary (commander)
├── packages/server     startServer() entry point
├── packages/api        Hono HTTP server, REST + SSE endpoints
├── packages/core       InferenceManager, ConfigManager, MockAdapter
├── packages/adapters   OllamaAdapter, LlamaCppAdapter, OpenAICompatAdapter
├── packages/agents     Orchestrator, AgentRunner, TaskDecomposer
├── packages/tools      ToolRegistry with sandboxed file/shell/HTTP tools
├── packages/shared     Shared TypeScript types
└── apps/web            React frontend (Vite)
```

Request flow:

```
Client -> Hono API -> InferenceManager -> ModelAdapter (Ollama/llama.cpp/…)
                   -> Orchestrator -> AgentRunner -> ToolRegistry
```

Complex prompts (multiple tasks, sequence keywords) are automatically decomposed by `TaskDecomposer` into parallel subtasks, each handled by a dedicated `AgentRunner`.

## Development Setup

Requirements: Node.js >= 22, pnpm >= 9

```bash
git clone <repo>
cd lyra
pnpm install
pnpm build          # Build all packages
pnpm dev            # Start all packages in watch mode
```

Run the server directly from source:

```bash
node packages/cli/dist/cli.js start
```

Run tests:

```bash
pnpm test                                           # All packages
node --test packages/core/dist/test/*.test.js       # Core only
node --test packages/agents/dist/test/*.test.js     # Agents only
node --test packages/tools/dist/test/*.test.js      # Tools only
node --test packages/api/dist/test/*.test.js        # API integration
```

## Configuration

Config file: `~/.lyra/config.json` (created automatically on first run)

```json
{
  "server": {
    "host": "127.0.0.1",
    "port": 4000
  },
  "inference": {
    "defaultModel": "llama3:8b",
    "timeoutMs": 30000,
    "maxConcurrent": 4
  },
  "agents": {
    "maxConcurrent": 8,
    "maxDepth": 3
  },
  "storage": {
    "dataDir": "~/.lyra"
  }
}
```

Environment variables:

| Variable | Description |
|---|---|
| `OLLAMA_HOST` | Ollama server URL (default: `http://localhost:11434`) |
| `LLAMA_CPP_HOST` | llama.cpp server URL (default: `http://localhost:8080`) |
| `OPENAI_BASE_URL` | OpenAI-compatible endpoint base URL |
| `OPENAI_API_KEY` | API key for OpenAI-compatible endpoints |

## API Reference

All endpoints are served at `http://localhost:4000`.

### Health

```
GET /health
```
Returns `{ status, version, uptime, models }`.

### Models

```
GET /v1/models
```
Returns `{ models: [{ id, name, runtime, contextLength, capabilities, available }] }`.

### Chat Completions

```
POST /v1/chat/completions
Content-Type: application/json

{
  "model": "llama3:8b",
  "messages": [{ "role": "user", "content": "Hello" }],
  "stream": false
}
```

Streaming: set `"stream": true` — response is SSE (`text/event-stream`), each event is an OpenAI-compatible chunk.

### Conversations

```
POST /v1/conversations          # Create conversation
GET  /v1/conversations          # List conversations
GET  /v1/conversations/:id      # Get conversation
POST /v1/conversations/:id/messages  # Send message (supports streaming)
```

### Agent Tasks

```
POST /v1/tasks
Content-Type: application/json

{
  "prompt": "Build a landing page and research five competitors",
  "model": "llama3:8b"
}
```

Returns `{ id, status, agents, subtasks }`. Complex prompts are automatically decomposed into parallel agent subtasks.

```
GET /v1/tasks/:id    # Get task status
```

## License

MIT
