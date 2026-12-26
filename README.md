# Lyra

Local-first AI inference engine. Run large language models on your own hardware via Ollama, llama.cpp, or any OpenAI-compatible backend — with a built-in agent orchestrator, conversation history, and a full React web UI, all in a single command.

## Install

```bash
npm install -g lyra-engine
```

Requires **Node.js >= 22**.

## Start

```bash
lyra --start
```

Open **http://localhost:4000** in your browser.

That's it. No Docker, no cloud, no config needed.

## CLI Reference

| Command | Description |
|---|---|
| `lyra --start` | Start API + web UI (default port 4000) |
| `lyra --start -p 8080` | Start on a custom port |
| `lyra --start --host 0.0.0.0` | Bind to all interfaces |
| `lyra api` | Start API backend only (no web UI) |
| `lyra stop` | Stop the running server |
| `lyra status` | Show server health and loaded models |
| `lyra models` | List all available models |
| `lyra doctor` | Run diagnostics (checks Ollama, llama.cpp, etc.) |

## Supported Runtimes

| Runtime | Setup |
|---|---|
| **Ollama** | `brew install ollama && ollama pull llama3` |
| **llama.cpp** | Start `llama-server` on port 8080 |
| **LM Studio** | Enable local server in LM Studio settings |
| **OpenAI Compatible** | Set `OPENAI_BASE_URL` env var |
| **Mock** | Always available — no setup needed |

Lyra auto-discovers available backends at startup. Models appear instantly as their runtime becomes reachable.

## Environment Variables

| Variable | Description |
|---|---|
| `OLLAMA_HOST` | Ollama URL (default: `http://localhost:11434`) |
| `LLAMA_CPP_HOST` | llama.cpp URL (default: `http://localhost:8080`) |
| `OPENAI_BASE_URL` | OpenAI-compatible endpoint base URL |
| `OPENAI_API_KEY` | API key for OpenAI-compatible endpoints |

## Configuration

Config is auto-created at `~/.lyra/config.json` on first run:

```json
{
  "server": { "host": "127.0.0.1", "port": 4000 },
  "inference": { "defaultModel": "llama3:8b", "timeoutMs": 30000 },
  "agents": { "maxConcurrent": 8, "maxDepth": 3 },
  "storage": { "dataDir": "~/.lyra" }
}
```

## API

All endpoints are at `http://localhost:4000`.

```
GET  /health
GET  /v1/models
POST /v1/conversations
GET  /v1/conversations
GET  /v1/conversations/:id
POST /v1/conversations/:id/messages   # streaming SSE supported
POST /v1/tasks
GET  /v1/tasks/:id
POST /v1/chat/completions             # OpenAI-compatible
```

## Development

Requirements: Node.js >= 22, pnpm >= 9

```bash
git clone <repo>
cd lyra
pnpm install
pnpm build
lyra --start
```

## Architecture

```
lyra-engine (npm)
├── packages/cli        CLI (commander)
├── packages/server     startServer() entry point
├── packages/api        Hono HTTP server, REST + SSE
├── packages/core       InferenceManager, ConfigManager
├── packages/adapters   Ollama, llama.cpp, OpenAI adapters
├── packages/agents     Orchestrator, AgentRunner
├── packages/tools      Sandboxed file/shell/HTTP tools
├── packages/shared     Shared TypeScript types
└── apps/web            React + Vite frontend
```

## License

MIT
