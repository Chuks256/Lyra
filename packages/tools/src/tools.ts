import fs from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ToolResult, ToolPermission } from '@lyra/shared';
import type { RegisteredTool } from './registry.js';

const execAsync = promisify(exec);

// Shell command allowlist
const SHELL_ALLOWLIST = [
  'ls', 'cat', 'pwd', 'echo', 'grep', 'find', 'wc', 'head', 'tail',
  'sort', 'uniq', 'tr', 'cut', 'awk', 'sed', 'diff', 'date', 'env',
];

function isSafePath(targetPath: string, workspacePath: string): boolean {
  const resolved = path.resolve(targetPath);
  const workspace = path.resolve(workspacePath);
  return resolved.startsWith(workspace + path.sep) || resolved === workspace;
}

function safeResolvePath(targetPath: string, workspacePath: string): string | null {
  const resolved = path.resolve(workspacePath, targetPath);
  if (!isSafePath(resolved, workspacePath)) return null;
  return resolved;
}

export const readFileTool: RegisteredTool = {
  definition: {
    name: 'read-file',
    description: 'Read the contents of a file within the workspace',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative or absolute path to the file' },
        encoding: { type: 'string', description: 'File encoding (default: utf-8)', default: 'utf-8' },
      },
      required: ['path'],
    },
  },
  async handler(args, permissions: ToolPermission, workspacePath: string): Promise<ToolResult> {
    if (!permissions.read) {
      return { success: false, output: '', error: 'Read permission denied' };
    }

    const filePath = args['path'] as string;
    const safePath = safeResolvePath(filePath, workspacePath);
    if (!safePath) {
      return { success: false, output: '', error: 'Path is outside workspace boundary' };
    }

    try {
      const content = await fs.readFile(safePath, 'utf-8');
      return { success: true, output: content };
    } catch (err) {
      return { success: false, output: '', error: `Failed to read file: ${(err as Error).message}` };
    }
  },
};

export const listDirTool: RegisteredTool = {
  definition: {
    name: 'list-dir',
    description: 'List the contents of a directory within the workspace',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative or absolute path to the directory' },
        showHidden: { type: 'boolean', description: 'Show hidden files (default: false)', default: false },
      },
      required: ['path'],
    },
  },
  async handler(args, permissions: ToolPermission, workspacePath: string): Promise<ToolResult> {
    if (!permissions.read) {
      return { success: false, output: '', error: 'Read permission denied' };
    }

    const dirPath = args['path'] as string;
    const showHidden = (args['showHidden'] as boolean) ?? false;
    const safePath = safeResolvePath(dirPath, workspacePath);
    if (!safePath) {
      return { success: false, output: '', error: 'Path is outside workspace boundary' };
    }

    try {
      const entries = await fs.readdir(safePath, { withFileTypes: true });
      const filtered = showHidden ? entries : entries.filter((e) => !e.name.startsWith('.'));
      const lines = filtered.map((e) => {
        const type = e.isDirectory() ? 'd' : e.isSymbolicLink() ? 'l' : '-';
        return `${type} ${e.name}`;
      });
      return { success: true, output: lines.join('\n') };
    } catch (err) {
      return { success: false, output: '', error: `Failed to list directory: ${(err as Error).message}` };
    }
  },
};

export const searchFilesTool: RegisteredTool = {
  definition: {
    name: 'search-files',
    description: 'Search for a pattern in files within the workspace',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Text pattern to search for' },
        directory: { type: 'string', description: 'Directory to search in (default: workspace root)' },
        filePattern: { type: 'string', description: 'File glob pattern (e.g., *.ts)' },
        maxResults: { type: 'number', description: 'Maximum number of results (default: 50)' },
      },
      required: ['pattern'],
    },
  },
  async handler(args, permissions: ToolPermission, workspacePath: string): Promise<ToolResult> {
    if (!permissions.read) {
      return { success: false, output: '', error: 'Read permission denied' };
    }

    const pattern = args['pattern'] as string;
    const directory = (args['directory'] as string) ?? '.';
    const filePattern = (args['filePattern'] as string) ?? '*';
    const maxResults = (args['maxResults'] as number) ?? 50;

    const safePath = safeResolvePath(directory, workspacePath);
    if (!safePath) {
      return { success: false, output: '', error: 'Path is outside workspace boundary' };
    }

    const results: string[] = [];
    let count = 0;

    async function searchDir(dir: string): Promise<void> {
      if (count >= maxResults) return;

      let entries: Dirent[];
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }

      for (const entry of entries) {
        if (count >= maxResults) break;
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
            await searchDir(fullPath);
          }
        } else if (entry.isFile()) {
          // Simple glob matching for filePattern
          if (filePattern !== '*' && !entry.name.endsWith(filePattern.replace('*', ''))) continue;

          try {
            const content = await fs.readFile(fullPath, 'utf-8');
            const lines = content.split('\n');
            for (let i = 0; i < lines.length && count < maxResults; i++) {
              if (lines[i].includes(pattern)) {
                const relPath = path.relative(workspacePath, fullPath);
                results.push(`${relPath}:${i + 1}: ${lines[i].trim()}`);
                count++;
              }
            }
          } catch {
            // skip binary files
          }
        }
      }
    }

    await searchDir(safePath);
    return {
      success: true,
      output: results.length > 0 ? results.join('\n') : 'No matches found',
    };
  },
};

export const writeFileTool: RegisteredTool = {
  definition: {
    name: 'write-file',
    description: 'Write content to a file within the workspace',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Relative or absolute path to the file' },
        content: { type: 'string', description: 'Content to write to the file' },
        append: { type: 'boolean', description: 'Append instead of overwrite (default: false)' },
      },
      required: ['path', 'content'],
    },
  },
  async handler(args, permissions: ToolPermission, workspacePath: string): Promise<ToolResult> {
    if (!permissions.write) {
      return { success: false, output: '', error: 'Write permission denied' };
    }

    const filePath = args['path'] as string;
    const content = args['content'] as string;
    const append = (args['append'] as boolean) ?? false;
    const safePath = safeResolvePath(filePath, workspacePath);
    if (!safePath) {
      return { success: false, output: '', error: 'Path is outside workspace boundary' };
    }

    try {
      await fs.mkdir(path.dirname(safePath), { recursive: true });
      if (append) {
        await fs.appendFile(safePath, content, 'utf-8');
      } else {
        await fs.writeFile(safePath, content, 'utf-8');
      }
      return { success: true, output: `File written: ${path.relative(workspacePath, safePath)}` };
    } catch (err) {
      return { success: false, output: '', error: `Failed to write file: ${(err as Error).message}` };
    }
  },
};

export const httpGetTool: RegisteredTool = {
  definition: {
    name: 'http-get',
    description: 'Make an HTTP GET request to a URL',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to fetch' },
        headers: { type: 'object', description: 'Optional headers to send' },
        timeoutMs: { type: 'number', description: 'Timeout in milliseconds (default: 10000)' },
      },
      required: ['url'],
    },
  },
  async handler(args, permissions: ToolPermission, _workspacePath: string): Promise<ToolResult> {
    if (!permissions.network) {
      return { success: false, output: '', error: 'Network permission denied' };
    }

    const url = args['url'] as string;
    const headers = (args['headers'] as Record<string, string>) ?? {};
    const timeoutMs = (args['timeoutMs'] as number) ?? 10_000;

    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await response.text();
      return {
        success: response.ok,
        output: text,
        error: response.ok ? undefined : `HTTP ${response.status}: ${response.statusText}`,
      };
    } catch (err) {
      return { success: false, output: '', error: `HTTP request failed: ${(err as Error).message}` };
    }
  },
};

interface DuckDuckGoResult {
  AbstractText?: string;
  AbstractURL?: string;
  AbstractSource?: string;
  RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
  Answer?: string;
  AnswerType?: string;
}

export const webSearchTool: RegisteredTool = {
  definition: {
    name: 'web-search',
    description: 'Search the web using DuckDuckGo and return relevant results',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        maxResults: { type: 'number', description: 'Maximum number of results to return (default: 5)' },
      },
      required: ['query'],
    },
  },
  async handler(args, permissions: ToolPermission): Promise<ToolResult> {
    if (!permissions.network) {
      return { success: false, output: '', error: 'Network permission denied' };
    }

    const query = args['query'] as string;
    const maxResults = Math.min((args['maxResults'] as number) ?? 5, 10);
    const encoded = encodeURIComponent(query);

    try {
      const res = await fetch(
        `https://api.duckduckgo.com/?q=${encoded}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Lyra/1.0' } }
      );
      if (!res.ok) return { success: false, output: '', error: `Search failed: HTTP ${res.status}` };

      const data = (await res.json()) as DuckDuckGoResult;
      const lines: string[] = [];

      if (data.Answer) {
        lines.push(`Answer: ${data.Answer}`);
      }
      if (data.AbstractText) {
        lines.push(`Summary: ${data.AbstractText}`);
        if (data.AbstractURL) lines.push(`Source: ${data.AbstractURL}`);
      }

      const topics = (data.RelatedTopics ?? []).slice(0, maxResults);
      for (const topic of topics) {
        if (topic.Text) {
          lines.push(`- ${topic.Text}${topic.FirstURL ? ` (${topic.FirstURL})` : ''}`);
        }
      }

      if (lines.length === 0) {
        return { success: true, output: `No results found for: ${query}` };
      }

      return { success: true, output: lines.join('\n') };
    } catch (err) {
      return { success: false, output: '', error: `Search failed: ${(err as Error).message}` };
    }
  },
};

export const webFetchTool: RegisteredTool = {
  definition: {
    name: 'web-fetch',
    description: 'Fetch a web page and return its readable text content',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to fetch' },
      },
      required: ['url'],
    },
  },
  async handler(args, permissions: ToolPermission): Promise<ToolResult> {
    if (!permissions.network) {
      return { success: false, output: '', error: 'Network permission denied' };
    }

    const url = args['url'] as string;
    try {
      // Use Jina reader to extract clean text from any URL
      const readerUrl = `https://r.jina.ai/${url}`;
      const res = await fetch(readerUrl, {
        signal: AbortSignal.timeout(15000),
        headers: { 'User-Agent': 'Lyra/1.0', Accept: 'text/plain' },
      });
      if (!res.ok) return { success: false, output: '', error: `Fetch failed: HTTP ${res.status}` };
      const text = await res.text();
      // Truncate to ~4000 chars to keep context manageable
      return { success: true, output: text.slice(0, 4000) + (text.length > 4000 ? '\n[truncated]' : '') };
    } catch (err) {
      return { success: false, output: '', error: `Fetch failed: ${(err as Error).message}` };
    }
  },
};

export const shellTool: RegisteredTool = {
  definition: {
    name: 'shell',
    description: `Run a shell command from the allowlist: ${SHELL_ALLOWLIST.join(', ')}`,
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command to run (must be from the allowlist)' },
        args: { type: 'array', items: { type: 'string' }, description: 'Command arguments' },
        cwd: { type: 'string', description: 'Working directory (must be within workspace)' },
      },
      required: ['command'],
    },
  },
  async handler(args, permissions: ToolPermission, workspacePath: string): Promise<ToolResult> {
    if (!permissions.execute) {
      return { success: false, output: '', error: 'Execute permission denied' };
    }

    const command = args['command'] as string;
    const cmdArgs = (args['args'] as string[]) ?? [];
    const cwd = (args['cwd'] as string) ?? workspacePath;

    // Validate command against allowlist
    const baseCommand = command.split('/').pop() ?? command;
    if (!SHELL_ALLOWLIST.includes(baseCommand)) {
      return {
        success: false,
        output: '',
        error: `Command not in allowlist. Allowed: ${SHELL_ALLOWLIST.join(', ')}`,
      };
    }

    // Validate cwd is within workspace
    const safeCwd = safeResolvePath(cwd, workspacePath);
    if (!safeCwd) {
      return { success: false, output: '', error: 'Working directory is outside workspace boundary' };
    }

    // Build safe command string – quote args to prevent injection
    const quotedArgs = cmdArgs.map((a) => `'${a.replace(/'/g, "'\\''")}'`).join(' ');
    const fullCmd = quotedArgs ? `${command} ${quotedArgs}` : command;

    try {
      const { stdout, stderr } = await execAsync(fullCmd, {
        cwd: safeCwd,
        timeout: 10_000,
      });
      return {
        success: true,
        output: stdout,
        error: stderr || undefined,
      };
    } catch (err) {
      return { success: false, output: '', error: `Command failed: ${(err as Error).message}` };
    }
  },
};

