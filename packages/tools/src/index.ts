export * from './registry.js';
export * from './tools.js';
export * from './mcp-client.js';

import { ToolRegistry } from './registry.js';
import {
  readFileTool,
  listDirTool,
  searchFilesTool,
  writeFileTool,
  httpGetTool,
  shellTool,
  webSearchTool,
  webFetchTool,
} from './tools.js';

export function createDefaultRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.register(readFileTool);
  registry.register(listDirTool);
  registry.register(searchFilesTool);
  registry.register(writeFileTool);
  registry.register(httpGetTool);
  registry.register(shellTool);
  registry.register(webSearchTool);
  registry.register(webFetchTool);
  return registry;
}
