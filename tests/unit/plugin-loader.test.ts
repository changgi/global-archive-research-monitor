/**
 * Plugin Loader — Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PluginLoader } from '../../src/services/plugin-loader.js';
import path from 'path';

describe('PluginLoader', () => {
  let loader: PluginLoader;

  beforeEach(() => {
    loader = new PluginLoader(path.resolve('./plugins'));
  });

  describe('loadAll', () => {
    it('manifest.json에서 플러그인을 로딩해야 한다', async () => {
      await loader.loadAll();
      const status = loader.getStatus();
      expect(status.total).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getStatus', () => {
    it('로딩 전 빈 상태를 반환해야 한다', () => {
      const status = loader.getStatus();
      expect(status.total).toBe(0);
      expect(status.loaded).toBe(0);
    });

    it('로딩 후 플러그인 상태를 반환해야 한다', async () => {
      await loader.loadAll();
      const status = loader.getStatus();
      expect(status.plugins).toBeInstanceOf(Array);
      for (const p of status.plugins) {
        expect(p).toHaveProperty('name');
        expect(p).toHaveProperty('status');
        expect(p).toHaveProperty('hooks');
      }
    });
  });

  describe('executeHook', () => {
    it('존재하지 않는 훅에 에러 없이 실행되어야 한다', async () => {
      await loader.loadAll();
      // executeHook이 에러를 throw하지 않는지 확인
      await expect(
        loader.executeHook('NonExistentHook', {})
      ).resolves.toBeUndefined();
    });
  });

  describe('getPlugin', () => {
    it('로딩되지 않은 플러그인은 null을 반환해야 한다', () => {
      expect(loader.getPlugin('nonexistent')).toBeNull();
    });
  });
});
