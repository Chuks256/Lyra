import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import type { LyraConfig } from '@lyra/shared';

const DEFAULT_DATA_DIR = path.join(os.homedir(), '.lyra');
const CONFIG_FILE = path.join(DEFAULT_DATA_DIR, 'config.json');

export class ConfigManager {
  static getDefaults(): LyraConfig {
    return {
      server: {
        host: '127.0.0.1',
        port: 3000,
      },
      inference: {
        defaultModel: undefined,
        timeoutMs: 30_000,
        maxConcurrent: 4,
      },
      agents: {
        maxConcurrent: 8,
        maxDepth: 3,
      },
      storage: {
        dataDir: DEFAULT_DATA_DIR,
      },
      security: {
        allowedOrigins: ['http://localhost:3000', 'http://127.0.0.1:3000'],
        requireLocalhost: true,
      },
    };
  }

  static async load(): Promise<LyraConfig> {
    try {
      const raw = await fs.readFile(CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LyraConfig>;
      const defaults = ConfigManager.getDefaults();
      // Deep merge: defaults first, then override with loaded values
      return {
        server: { ...defaults.server, ...parsed.server },
        inference: { ...defaults.inference, ...parsed.inference },
        agents: { ...defaults.agents, ...parsed.agents },
        storage: { ...defaults.storage, ...parsed.storage },
        security: { ...defaults.security, ...parsed.security },
      };
    } catch {
      // File doesn't exist or is invalid – return defaults
      return ConfigManager.getDefaults();
    }
  }

  static async save(config: LyraConfig): Promise<void> {
    const dataDir = config.storage.dataDir;
    await fs.mkdir(dataDir, { recursive: true });
    const configPath = path.join(dataDir, 'config.json');
    await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf-8');
  }
}
