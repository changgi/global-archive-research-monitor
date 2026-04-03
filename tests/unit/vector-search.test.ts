/**
 * Vector Search Service — Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { VectorSearchService } from '../../src/services/vector-search.js';
import type { Record } from '../../src/types/index.js';

function mockRecord(overrides: Partial<Record> = {}): Record {
  return {
    id: `REC-${Math.random().toString(36).slice(2, 8)}`,
    title: '테스트 기록물',
    classification: '일반문서',
    retentionPeriod: '5년',
    status: 'active',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    creator: 'tester',
    department: '테스트부서',
    description: '테스트 설명',
    keywords: ['테스트'],
    fileCount: 1,
    metadata: {},
    ...overrides,
  };
}

describe('VectorSearchService', () => {
  let service: VectorSearchService;

  beforeEach(() => {
    service = new VectorSearchService();
  });

  describe('indexRecord', () => {
    it('기록물을 인덱싱해야 한다', () => {
      service.indexRecord(mockRecord({ title: '교육과정 운영 보고서' }));
      const stats = service.getStats();
      expect(stats.totalDocuments).toBe(1);
      expect(stats.totalTokens).toBeGreaterThan(0);
    });
  });

  describe('search', () => {
    beforeEach(() => {
      service.indexRecords([
        mockRecord({ id: 'R1', title: '기록관리 교육과정 운영 보고서', description: '2026년 교육센터 교육과정 운영 실적', keywords: ['교육', '운영', '보고서'] }),
        mockRecord({ id: 'R2', title: '공공기록물법 시행령 개정안', description: '공공기록물 관리에 관한 법률 시행령 검토', keywords: ['법률', '시행령', '개정'] }),
        mockRecord({ id: 'R3', title: 'NARA 한국전쟁 기록물 목록', description: '미국 국립기록관리청 소장 한국전쟁 관련 기록물', keywords: ['NARA', '한국전쟁', '미국'] }),
        mockRecord({ id: 'R4', title: '전자기록물 장기보존 계획', description: '전자기록물 PDF/A 변환 및 장기보존 전략', keywords: ['전자기록', '보존', 'PDF'] }),
        mockRecord({ id: 'R5', title: '교육과정 수강생 만족도 조사', description: '교육센터 수강생 설문조사 결과 분석', keywords: ['교육', '만족도', '설문'] }),
      ]);
    });

    it('"교육" 검색 시 교육 관련 기록물이 상위에 와야 한다', () => {
      const results = service.search('교육과정 운영');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].recordId).toBe('R1');
    });

    it('"한국전쟁 NARA" 검색 시 해당 기록물이 매칭되어야 한다', () => {
      const results = service.search('한국전쟁 NARA 미국');
      expect(results.length).toBeGreaterThan(0);
      const ids = results.map(r => r.recordId);
      expect(ids).toContain('R3');
    });

    it('"법률 시행령" 검색 시 법률 관련 기록물이 나와야 한다', () => {
      const results = service.search('공공기록물법 시행령');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].recordId).toBe('R2');
    });

    it('무관한 검색어에는 낮은 점수를 반환해야 한다', () => {
      const results = service.search('우주항공 NASA 로켓');
      // 일부 토큰이 겹칠 수 있으므로 점수가 낮은지 확인
      for (const r of results) {
        expect(r.score).toBeLessThan(0.5);
      }
    });
  });

  describe('findSimilar', () => {
    beforeEach(() => {
      service.indexRecords([
        mockRecord({ id: 'R1', title: '교육과정 운영 보고서', keywords: ['교육', '운영'] }),
        mockRecord({ id: 'R2', title: '교육과정 평가 보고서', keywords: ['교육', '평가'] }),
        mockRecord({ id: 'R3', title: '한국전쟁 기록물 목록', keywords: ['전쟁', '기록물'] }),
      ]);
    });

    it('유사한 교육 기록물을 추천해야 한다', () => {
      const similar = service.findSimilar('R1', 2);
      expect(similar.length).toBeGreaterThan(0);
      expect(similar[0].recordId).toBe('R2');
    });
  });

  describe('getStats', () => {
    it('빈 인덱스에서 0을 반환해야 한다', () => {
      const stats = service.getStats();
      expect(stats.totalDocuments).toBe(0);
      expect(stats.totalTokens).toBe(0);
      expect(stats.uniqueTerms).toBe(0);
    });
  });
});
