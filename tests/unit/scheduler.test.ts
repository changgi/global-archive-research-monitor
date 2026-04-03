/**
 * Scheduler Service — Unit Tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SchedulerService } from '../../src/services/scheduler.js';

describe('SchedulerService', () => {
  let scheduler: SchedulerService;

  beforeEach(() => {
    scheduler = new SchedulerService();
  });

  afterEach(() => {
    scheduler.stop();
  });

  describe('register', () => {
    it('태스크를 등록해야 한다', () => {
      scheduler.register({
        id: 'test-task',
        name: '테스트 태스크',
        description: '테스트용',
        intervalMs: 60000,
        enabled: true,
        handler: async () => {},
      });

      const tasks = scheduler.listTasks();
      expect(tasks).toHaveLength(1);
      expect(tasks[0].name).toBe('테스트 태스크');
      expect(tasks[0].runCount).toBe(0);
    });
  });

  describe('runTask', () => {
    it('태스크를 수동 실행해야 한다', async () => {
      const handler = vi.fn();
      scheduler.register({
        id: 'manual-task',
        name: '수동 실행 태스크',
        description: '테스트',
        intervalMs: 60000,
        enabled: true,
        handler,
      });

      const result = await scheduler.runTask('manual-task');
      expect(result).toBe(true);
      expect(handler).toHaveBeenCalledOnce();
    });

    it('존재하지 않는 태스크 실행은 false를 반환해야 한다', async () => {
      const result = await scheduler.runTask('nonexistent');
      expect(result).toBe(false);
    });

    it('실패한 태스크는 errorCount를 증가시켜야 한다', async () => {
      scheduler.register({
        id: 'fail-task',
        name: '실패 태스크',
        description: '테스트',
        intervalMs: 60000,
        enabled: true,
        handler: async () => { throw new Error('의도된 실패'); },
      });

      await scheduler.runTask('fail-task');
      const tasks = scheduler.listTasks();
      expect(tasks[0].errorCount).toBe(1);
    });
  });

  describe('getStatus', () => {
    it('스케줄러 상태를 반환해야 한다', () => {
      const status = scheduler.getStatus();
      expect(status.running).toBe(false);
      expect(status.totalTasks).toBe(0);
    });

    it('시작 후 running=true여야 한다', () => {
      scheduler.register({
        id: 't1',
        name: 'Task 1',
        description: '',
        intervalMs: 999999,
        enabled: true,
        handler: async () => {},
      });

      scheduler.start();
      expect(scheduler.getStatus().running).toBe(true);
      expect(scheduler.getStatus().activeTasks).toBe(1);
    });
  });

  describe('stop', () => {
    it('중지 후 running=false여야 한다', () => {
      scheduler.start();
      scheduler.stop();
      expect(scheduler.getStatus().running).toBe(false);
    });
  });
});
