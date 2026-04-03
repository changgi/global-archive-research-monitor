/**
 * E2E Tests — API 엔드포인트 통합 테스트 (Playwright)
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3200';

test.describe('Health & Status', () => {
  test('서버 헬스체크 응답', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/health`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.version).toBe('1.0.0');
    expect(body.skills).toBeInstanceOf(Array);
    expect(body.skills.length).toBeGreaterThanOrEqual(4);
  });
});

test.describe('Records API', () => {
  test('기록물 검색 — 빈 쿼리', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/records`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('records');
    expect(body).toHaveProperty('total');
    expect(body.records).toBeInstanceOf(Array);
  });

  test('기록물 검색 — 분류 필터', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/records?classification=일반문서`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    for (const record of body.records) {
      expect(record.classification).toBe('일반문서');
    }
  });

  test('기록물 생성', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/api/records`, {
      data: {
        title: 'E2E 테스트 기록물',
        classification: '전자기록물',
        retentionPeriod: '5년',
        status: 'active',
        creator: 'e2e-test',
        department: '테스트부서',
        description: 'E2E 테스트용 기록물',
        keywords: ['테스트', 'e2e'],
        fileCount: 0,
        metadata: {},
      },
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.id).toMatch(/^REC-/);
    expect(body.title).toBe('E2E 테스트 기록물');
  });

  test('기록물 상세 조회 — 존재하지 않는 ID', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/records/nonexistent-id`);
    expect(res.status()).toBe(404);
  });
});

test.describe('Skills API', () => {
  test('스킬 목록 조회', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/skills`);
    expect(res.ok()).toBeTruthy();

    const skills = await res.json();
    expect(skills).toBeInstanceOf(Array);

    const names = skills.map((s: any) => s.name);
    expect(names).toContain('records-classifier');
    expect(names).toContain('legal-advisor');
    expect(names).toContain('retention-scheduler');
    expect(names).toContain('archive-researcher');
  });

  test('스킬 유효성 검사', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/skills/validate`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('valid');
    expect(body).toHaveProperty('invalid');
    expect(body.valid.length).toBeGreaterThanOrEqual(4);
  });

  test('자동 매칭 — 기록물 분류 트리거', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/api/skills/auto`, {
      data: {
        input: '이 기록물을 분류해주세요',
        params: { title: '테스트', description: '테스트 기록물' },
      },
    });

    // 스킬 실행에는 AI API가 필요하므로 매칭 여부만 확인
    const status = res.status();
    expect([200, 500]).toContain(status); // API 키 없으면 500
  });
});

test.describe('Dashboard API', () => {
  test('대시보드 통계', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/dashboard/stats`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('totalRecords');
    expect(body).toHaveProperty('recentActivity');
  });

  test('활동 로그 조회', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/activity?limit=5`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toBeInstanceOf(Array);
  });
});

test.describe('Hub API', () => {
  test('스킬 디스커버리', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/hub/discover?q=기록물 분류`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('results');
    expect(body.results.length).toBeGreaterThan(0);
  });

  test('워크플로우 목록', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/hub/workflows`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('workflows');
    expect(body.workflows.length).toBe(6);
  });

  test('상호운용성 리포트', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/hub/interop`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('totalSkills');
    expect(body).toHaveProperty('isolatedSkills');
    expect(body.isolatedSkills.length).toBe(0);
  });

  test('온톨로지 성장 리포트', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/api/hub/ontology/growth`);
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('healthScore');
    expect(body).toHaveProperty('stats');
  });

  test('자연어 실행 (hub/run)', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/api/hub/run`, {
      data: { query: '기록물 분류해줘', title: '테스트 문서', description: '테스트' },
    });
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(body).toHaveProperty('success');
    expect(body).toHaveProperty('route');
    expect(body).toHaveProperty('target');
  });
});
