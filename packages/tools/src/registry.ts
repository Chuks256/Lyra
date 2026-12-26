import type { ToolDefinition, ToolResult, ToolPermission } from '@lyra/shared';

export type ToolHandler = (
  args: Record<string, unknown>,
  permissions: ToolPermission,
  workspacePath: string,
) => Promise<ToolResult>;

export interface RegisteredTool {
  definition: ToolDefinition;
  handler: ToolHandler;
}

export class ToolRegistry {
  private tools = new Map<string, RegisteredTool>();
  private workspacePath = process.cwd();

  register(tool: RegisteredTool): void {
    this.tools.set(tool.definition.name, tool);
  }

  get(name: string): RegisteredTool | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values()).map((t) => t.definition);
  }

  /** Convenience alias for list() */
  listTools(): ToolDefinition[] {
    return this.list();
  }

  /** Set the workspace directory used by executeTool() */
  setWorkspace(dir: string): void {
    this.workspacePath = dir;
  }

  /** Convenience wrapper that uses the stored workspacePath */
  async executeTool(
    name: string,
    args: Record<string, unknown>,
    permissions: ToolPermission,
  ): Promise<ToolResult> {
    return this.execute(name, args, permissions, this.workspacePath);
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
    permissions: ToolPermission,
    workspacePath: string,
  ): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { success: false, output: '', error: `Tool not found: ${name}` };
    }
    try {
      return await tool.handler(args, permissions, workspacePath);
    } catch (err) {
      return {
        success: false,
        output: '',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
