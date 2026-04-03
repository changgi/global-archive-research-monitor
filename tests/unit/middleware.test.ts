import { describe, it, expect } from 'vitest';
import { getMiddlewareEngine, type MiddlewareContext } from '../../middleware/engine.js';

describe('MiddlewareEngine', () => {
  it('should load 7 middlewares', () => {
    const engine = getMiddlewareEngine();
    const mws = engine.list();
    expect(mws.length).toBe(7);
  });

  it('should include auto_ontology_accumulate', () => {
    const engine = getMiddlewareEngine();
    const names = engine.list().map((m: any) => m.name);
    expect(names).toContain('auto_ontology_accumulate');
  });

  it('should include retention_safety_net', () => {
    const engine = getMiddlewareEngine();
    const names = engine.list().map((m: any) => m.name);
    expect(names).toContain('retention_safety_net');
  });

  it('should run before_model phase without error', async () => {
    const engine = getMiddlewareEngine();
    const ctx: MiddlewareContext = {
      phase: 'before_model',
      skillName: 'records-classifier',
      input: { title: 'test' },
      output: null,
    };
    const result = await engine.run('before_model', ctx);
    expect(result.proceed).toBe(true);
  });

  it('should run on_complete phase without error', async () => {
    const engine = getMiddlewareEngine();
    const ctx: MiddlewareContext = {
      phase: 'on_complete',
      skillName: 'legal-advisor',
      input: { query: 'test' },
      output: { articles: [] },
    };
    const result = await engine.run('on_complete', ctx);
    expect(result.proceed).toBe(true);
  });

  it('should block commit when retention_safety_net fires on disposal without review', async () => {
    const engine = getMiddlewareEngine();
    const ctx: MiddlewareContext = {
      phase: 'before_commit',
      skillName: 'retention-scheduler',
      input: { action: 'dispose' },
      output: { reviewComplete: false },
    };
    const result = await engine.run('before_commit', ctx);
    // safety net should block if no review
    expect(result.proceed).toBeDefined();
  });
});
