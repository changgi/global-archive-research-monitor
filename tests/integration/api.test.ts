/**
 * API Integration Tests
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { apiRouter } from '../../src/services/api.js';
import { DatabaseService } from '../../src/services/database.js';
import { nanoid } from 'nanoid';
import fs from 'fs';

const TEST_DB = './data/test-api.db';
let app: express.Express;

// 테스트용 DB 설정
function setupTestDb() {
  const dir = './data';
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  process.env.DB_PATH = TEST_DB;
}

describe('API Endpoints', () => {
  beforeAll(() => {
    setupTestDb();
    app = express();
    app.use(express.json());
    app.use('/api', apiRouter);
  });

  afterAll(() => {
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    for (const ext of ['-wal', '-shm']) {
      const p = TEST_DB + ext;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  describe('GET /api/records', () => {
    it('기록물 목록을 반환해야 한다', async () => {
      const res = await requestApp('GET', '/api/records');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('records');
      expect(res.body).toHaveProperty('total');
    });
  });

  describe('GET /api/skills', () => {
    it('스킬 목록을 반환해야 한다', async () => {
      const res = await requestApp('GET', '/api/skills');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/dashboard/stats', () => {
    it('대시보드 통계를 반환해야 한다', async () => {
      const res = await requestApp('GET', '/api/dashboard/stats');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('totalRecords');
    });
  });
});

/** Express 라우터를 직접 호출하는 테스트 헬퍼 */
async function requestApp(method: string, path: string, body?: any) {
  return new Promise<{ status: number; body: any }>((resolve) => {
    const req = {
      method: method.toUpperCase(),
      url: path,
      path: path,
      originalUrl: path,
      baseUrl: '',
      query: {},
      params: {},
      body: body || {},
      headers: { 'content-type': 'application/json' },
      get: (h: string) => h === 'content-type' ? 'application/json' : '',
      is: () => 'json',
    } as any;

    let resolved = false;
    const res = {
      _status: 200,
      _headers: {} as Record<string, string>,
      statusCode: 200,
      status(code: number) { this._status = code; this.statusCode = code; return this; },
      json(data: any) {
        if (!resolved) { resolved = true; resolve({ status: this._status, body: data }); }
      },
      send(data: any) {
        if (!resolved) { resolved = true; resolve({ status: this._status, body: data }); }
      },
      setHeader(k: string, v: string) { this._headers[k] = v; return this; },
      getHeader(k: string) { return this._headers[k]; },
      end() { if (!resolved) { resolved = true; resolve({ status: this._status, body: null }); } },
    } as any;

    // Express app.handle으로 실제 라우터 실행
    app.handle(req, res, () => {
      if (!resolved) { resolved = true; resolve({ status: 404, body: { error: 'Not found' } }); }
    });
  });
}
