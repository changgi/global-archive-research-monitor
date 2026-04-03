/**
 * Database Service — Unit Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DatabaseService } from '../../src/services/database.js';
import { nanoid } from 'nanoid';
import fs from 'fs';
import path from 'path';

const TEST_DB_PATH = './data/test-records.db';

describe('DatabaseService', () => {
  let db: DatabaseService;

  beforeEach(() => {
    const dir = path.dirname(TEST_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    db = new DatabaseService(TEST_DB_PATH);
    db.initialize();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
    const walPath = `${TEST_DB_PATH}-wal`;
    const shmPath = `${TEST_DB_PATH}-shm`;
    if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
    if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
  });

  describe('createRecord', () => {
    it('기록물을 생성하고 반환해야 한다', () => {
      const record = db.createRecord({
        id: `REC-${nanoid(10)}`,
        title: '테스트 기록물',
        classification: '일반문서',
        retentionPeriod: '5년',
        status: 'active',
        creator: 'tester',
        department: '테스트부서',
        description: '테스트 설명',
        keywords: ['테스트', 'unit-test'],
        fileCount: 1,
        metadata: { referenceCode: 'TEST-001' },
      });

      expect(record).toBeDefined();
      expect(record.title).toBe('테스트 기록물');
      expect(record.classification).toBe('일반문서');
      expect(record.retentionPeriod).toBe('5년');
      expect(record.keywords).toEqual(['테스트', 'unit-test']);
    });

    it('중복 ID는 에러를 발생시켜야 한다', () => {
      const id = `REC-${nanoid(10)}`;
      const base = {
        id,
        title: '기록물 1',
        classification: '일반문서' as const,
        retentionPeriod: '5년' as const,
        status: 'active' as const,
        creator: 'tester',
        department: '테스트',
        description: '',
        keywords: [],
        fileCount: 0,
        metadata: {},
      };

      db.createRecord(base);
      expect(() => db.createRecord({ ...base, title: '기록물 2' })).toThrow();
    });
  });

  describe('getRecord', () => {
    it('존재하는 기록물을 조회해야 한다', () => {
      const id = `REC-${nanoid(10)}`;
      db.createRecord({
        id,
        title: '조회 테스트',
        classification: '전자기록물',
        retentionPeriod: '10년',
        status: 'active',
        creator: 'tester',
        department: '디지털팀',
        description: '조회 테스트용',
        keywords: ['조회'],
        fileCount: 0,
        metadata: {},
      });

      const record = db.getRecord(id);
      expect(record).not.toBeNull();
      expect(record!.title).toBe('조회 테스트');
      expect(record!.classification).toBe('전자기록물');
    });

    it('존재하지 않는 ID는 null을 반환해야 한다', () => {
      expect(db.getRecord('nonexistent')).toBeNull();
    });
  });

  describe('searchRecords', () => {
    beforeEach(() => {
      const records = [
        { title: '교육과정 운영 보고서', classification: '일반문서', department: '교육센터', keywords: ['교육', '보고서'] },
        { title: '전자기록물 보존 지침', classification: '전자기록물', department: '보존과', keywords: ['전자기록', '보존'] },
        { title: '행정박물 목록', classification: '행정박물', department: '교육센터', keywords: ['행정박물'] },
      ];

      for (const r of records) {
        db.createRecord({
          id: `REC-${nanoid(10)}`,
          ...r,
          classification: r.classification as any,
          retentionPeriod: '5년',
          status: 'active',
          creator: 'tester',
          department: r.department,
          description: r.title,
          keywords: r.keywords,
          fileCount: 1,
          metadata: {},
        });
      }
    });

    it('분류 필터로 검색해야 한다', () => {
      const result = db.searchRecords({
        query: '',
        filters: { classification: '일반문서' },
      });
      expect(result.records.length).toBe(1);
      expect(result.records[0].classification).toBe('일반문서');
    });

    it('부서 필터로 검색해야 한다', () => {
      const result = db.searchRecords({
        query: '',
        filters: { department: '교육센터' },
      });
      expect(result.records.length).toBe(2);
    });

    it('전체 조회 시 모든 기록물을 반환해야 한다', () => {
      const result = db.searchRecords({ query: '' });
      expect(result.total).toBe(3);
    });
  });

  describe('logActivity', () => {
    it('활동 로그를 기록하고 조회해야 한다', () => {
      db.logActivity({
        id: nanoid(),
        action: 'test-action',
        userId: 'tester',
        details: '테스트 활동 로그',
      });

      const logs = db.getRecentActivity(10);
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('test-action');
    });
  });

  describe('getStats', () => {
    it('통계를 올바르게 반환해야 한다', () => {
      db.createRecord({
        id: `REC-${nanoid(10)}`,
        title: '통계 테스트',
        classification: '간행물',
        retentionPeriod: '영구',
        status: 'active',
        creator: 'tester',
        department: '테스트',
        description: '',
        keywords: [],
        fileCount: 0,
        metadata: {},
      });

      const stats = db.getStats();
      expect(stats.totalRecords).toBe(1);
      expect(stats.byClassification).toHaveLength(1);
    });
  });
});
