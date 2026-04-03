/**
 * Validators — Unit Tests
 */

import { describe, it, expect } from 'vitest';
import {
  RecordInputSchema,
  SearchQuerySchema,
  ClassifyInputSchema,
  ResearchInputSchema,
} from '../../src/utils/validators.js';

describe('RecordInputSchema', () => {
  it('유효한 기록물 입력을 통과시켜야 한다', () => {
    const input = {
      title: '테스트 기록물',
      classification: '일반문서',
      retentionPeriod: '5년',
      creator: 'tester',
      department: '테스트부서',
    };
    const result = RecordInputSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it('제목 없는 입력을 거부해야 한다', () => {
    const result = RecordInputSchema.safeParse({
      classification: '일반문서',
      retentionPeriod: '5년',
      creator: 'tester',
      department: '테스트',
    });
    expect(result.success).toBe(false);
  });

  it('잘못된 분류를 거부해야 한다', () => {
    const result = RecordInputSchema.safeParse({
      title: '테스트',
      classification: '존재하지않는분류',
      retentionPeriod: '5년',
      creator: 'tester',
      department: '테스트',
    });
    expect(result.success).toBe(false);
  });
});

describe('SearchQuerySchema', () => {
  it('빈 쿼리를 허용해야 한다', () => {
    const result = SearchQuerySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('limit 범위를 검증해야 한다', () => {
    const tooHigh = SearchQuerySchema.safeParse({ limit: 200 });
    expect(tooHigh.success).toBe(false);

    const valid = SearchQuerySchema.safeParse({ limit: 50 });
    expect(valid.success).toBe(true);
  });
});

describe('ClassifyInputSchema', () => {
  it('필수 필드를 검증해야 한다', () => {
    const missing = ClassifyInputSchema.safeParse({ title: '테스트' });
    expect(missing.success).toBe(false);

    const valid = ClassifyInputSchema.safeParse({
      title: '테스트 기록물',
      description: '테스트 설명',
    });
    expect(valid.success).toBe(true);
  });
});

describe('ResearchInputSchema', () => {
  it('유효한 소스 목록을 검증해야 한다', () => {
    const valid = ResearchInputSchema.safeParse({
      query: 'Korean War',
      sources: ['NARA', 'TNA'],
    });
    expect(valid.success).toBe(true);

    const invalid = ResearchInputSchema.safeParse({
      query: 'test',
      sources: ['INVALID_SOURCE'],
    });
    expect(invalid.success).toBe(false);
  });
});
