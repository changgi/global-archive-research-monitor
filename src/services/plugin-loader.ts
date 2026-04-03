/**
 * Plugin Loader — 플러그인 매니페스트 기반 동적 로딩 시스템
 *
 * plugins/manifest.json을 읽어 등록된 플러그인을 로드하고,
 * Hook 연결, 커맨드 등록, 설정 주입을 수행합니다.
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

interface PluginManifest {
  name: string;
  version: string;
  description: string;
  plugins: PluginEntry[];
}

interface PluginEntry {
  name: string;
  description: string;
  entry: string;
  hooks?: string[];
  commands?: string[];
  config?: Record<string, string>;
}

interface LoadedPlugin {
  entry: PluginEntry;
  module: any;
  status: 'loaded' | 'error';
  error?: string;
}

export class PluginLoader {
  private plugins: Map<string, LoadedPlugin> = new Map();
  private pluginsDir: string;

  constructor(pluginsDir = './plugins') {
    this.pluginsDir = path.resolve(pluginsDir);
  }

  /** manifest.json 읽기 + 플러그인 로딩 */
  async loadAll(): Promise<void> {
    const manifestPath = path.join(this.pluginsDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      logger.warn('Plugin manifest not found', { path: manifestPath });
      return;
    }

    const manifest: PluginManifest = JSON.parse(
      fs.readFileSync(manifestPath, 'utf-8')
    );

    logger.info(`Plugin manifest loaded: ${manifest.name} v${manifest.version}`);

    for (const entry of manifest.plugins) {
      await this.loadPlugin(entry);
    }

    logger.info(`Plugins: ${this.plugins.size} loaded`);
  }

  /** 개별 플러그인 로딩 */
  private async loadPlugin(entry: PluginEntry): Promise<void> {
    const entryPath = path.join(this.pluginsDir, entry.entry);

    if (!fs.existsSync(entryPath)) {
      logger.warn(`Plugin entry not found: ${entry.name}`, { path: entryPath });
      this.plugins.set(entry.name, { entry, module: null, status: 'error', error: 'Entry file not found' });
      return;
    }

    try {
      // 환경 변수 기반 설정 주입
      if (entry.config) {
        for (const [key, template] of Object.entries(entry.config)) {
          if (typeof template !== 'string') continue;
          const resolved = template.replace(/\$\{(\w+)\}/g, (_, k: string) => process.env[k] || '');
          if (resolved && !resolved.includes('${')) {
            process.env[`PLUGIN_${entry.name.toUpperCase().replace(/-/g, '_')}_${key.toUpperCase()}`] = resolved;
          }
        }
      }

      const module = await import(entryPath);
      this.plugins.set(entry.name, { entry, module, status: 'loaded' });
      logger.info(`Plugin loaded: ${entry.name}`, {
        hooks: entry.hooks?.length || 0,
        commands: entry.commands?.length || 0,
      });
    } catch (err: any) {
      logger.error(`Plugin load failed: ${entry.name}`, { error: err.message });
      this.plugins.set(entry.name, { entry, module: null, status: 'error', error: err.message });
    }
  }

  /** Hook 이벤트에 연결된 플러그인 실행 */
  async executeHook(hookName: string, context: any): Promise<void> {
    for (const [name, plugin] of this.plugins) {
      if (plugin.status !== 'loaded') continue;
      if (!plugin.entry.hooks?.includes(hookName)) continue;

      try {
        const handlerName = `on${hookName}`;
        if (typeof plugin.module[handlerName] === 'function') {
          await plugin.module[handlerName](context);
          logger.debug(`Plugin hook executed: ${name}.${handlerName}`);
        }
      } catch (err: any) {
        logger.error(`Plugin hook error: ${name}.${hookName}`, { error: err.message });
      }
    }
  }

  /** 플러그인 상태 조회 */
  getStatus(): {
    total: number;
    loaded: number;
    errored: number;
    plugins: { name: string; status: string; hooks: string[]; commands: string[]; error?: string }[];
  } {
    const list = Array.from(this.plugins.values());
    return {
      total: list.length,
      loaded: list.filter(p => p.status === 'loaded').length,
      errored: list.filter(p => p.status === 'error').length,
      plugins: list.map(p => ({
        name: p.entry.name,
        status: p.status,
        hooks: p.entry.hooks || [],
        commands: p.entry.commands || [],
        error: p.error,
      })),
    };
  }

  /** 특정 플러그인 모듈 가져오기 */
  getPlugin(name: string): any | null {
    const plugin = this.plugins.get(name);
    return plugin?.status === 'loaded' ? plugin.module : null;
  }
}

let instance: PluginLoader | null = null;

export async function getPluginLoader(pluginsDir?: string): Promise<PluginLoader> {
  if (!instance) {
    instance = new PluginLoader(pluginsDir);
    await instance.loadAll();
  }
  return instance;
}
