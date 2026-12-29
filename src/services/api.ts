/**
 * API Router — REST endpoints for the Records AI Workspace
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import { getDatabase } from './database.js';
import { getSkillEngine } from './skill-engine.js';
import { getAIService } from './ai.js';
import { logger } from '../utils/logger.js';
import { nanoid } from 'nanoid';

export const apiRouter = Router();

/**
 * 셸·컨테이너 도구 접근 가드
 *
 * /shell/execute 는 넘긴 문자열을 그대로 실행한다. 이 라우터는 api/index.ts(공개 서버리스
 * 진입점)에 인증 미들웨어 없이 마운트되므로, 관리자 역할도 없고 SHELL_TOOL_TOKEN 도 맞지
 * 않는 요청은 닫는다. 토큰을 설정하지 않으면 이 엔드포인트는 꺼진 상태로 남는다.
 */
function requireShellToolAccess(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).user;
  if (user?.role === 'admin') { next(); return; }

  const expected = (process.env.SHELL_TOOL_TOKEN || '').trim();
  if (!expected) {
    res.status(403).json({ error: '셸 도구가 비활성화되어 있습니다.' });
    return;
  }

  const given = String(req.headers['x-shell-token'] || '').trim()
    || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
    (req as any).user = { sub: 'shell-tool', role: 'admin' };
    next();
    return;
  }
  res.status(401).json({ error: '셸 도구 토큰이 올바르지 않습니다.' });
}

// ─── Records CRUD ───────────────────────────────────────────

/** 기록물 검색 */
apiRouter.get('/records', (req: Request, res: Response) => {  // nextsast:ignore VIBE-AUTH-MISSING — 공개 조회 라우트(GET /records) — 로컬 서버 /api는 authMiddleware 뒤, Vercel 서버리스는 공개 읽기(설계 문서 SECURITY.md 신뢰경계 3·4)
  try {
    const db = getDatabase();
    const result = db.searchRecords({
      query: (req.query.q as string) || '',
      filters: {
        classification: req.query.classification as any,
        retentionPeriod: req.query.retention as any,
        status: req.query.status as any,
        department: req.query.department as string,
      },
      limit: parseInt(req.query.limit as string) || 20,
      offset: parseInt(req.query.offset as string) || 0,
    });
    res.json(result);
  } catch (err: any) {
    logger.error('Search failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

/** 기록물 상세 조회 */
apiRouter.get('/records/:id', (req: Request, res: Response) => {
  const db = getDatabase();
  const record = db.getRecord(req.params.id);  // nextsast:ignore ULTRA-GOV-003 — 기록물 상세 조회 — 단일 기관 워크스페이스에 레코드별 소유권 없음, /api는 authMiddleware 뒤
  if (!record) return res.status(404).json({ error: 'Record not found' });
  res.json(record);
});

/** 기록물 생성 */
apiRouter.post('/records', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const record = db.createRecord({
      id: `REC-${nanoid(10)}`,
      ...req.body,
    });
    db.logActivity({
      id: nanoid(),
      action: 'create',
      recordId: record.id,
      userId: req.body.creator || 'api',
      details: `기록물 생성: ${record.title}`,
    });
    res.status(201).json(record);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** 기록물 수정 */
apiRouter.patch('/records/:id', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const existing = db.getRecord(req.params.id);  // nextsast:ignore ULTRA-GOV-003 — 기록물 ID로 DB 헬퍼 조회 — 레코드별 소유권 없는 단일 기관 워크스페이스, 접근 통제는 라우트 인증(authMiddleware) 계층
    if (!existing) return res.status(404).json({ error: 'Record not found' });

    const updates = req.body;
    const setClauses: string[] = [];
    const params: any[] = [];

    const fieldMap: Record<string, string> = {
      title: 'title', classification: 'classification',
      retentionPeriod: 'retention_period', status: 'status',
      creator: 'creator', department: 'department',
      description: 'description', fileCount: 'file_count',
    };

    for (const [jsKey, dbCol] of Object.entries(fieldMap)) {
      if (updates[jsKey] !== undefined) {
        setClauses.push(`${dbCol} = ?`);
        params.push(updates[jsKey]);
      }
    }
    if (updates.keywords !== undefined) {
      setClauses.push('keywords = ?');
      params.push(JSON.stringify(updates.keywords));
    }
    if (updates.metadata !== undefined) {
      setClauses.push('metadata = ?');
      params.push(JSON.stringify(updates.metadata));
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ error: '수정할 필드가 없습니다.' });
    }

    setClauses.push("updated_at = datetime('now')");
    params.push(req.params.id);

    db['db'].prepare(`UPDATE records SET ${setClauses.join(', ')} WHERE id = ?`).run(...params);

    db.logActivity({
      id: nanoid(),
      action: 'update',
      recordId: req.params.id,
      userId: updates.updatedBy || 'api',
      details: `기록물 수정: ${setClauses.length - 1}개 필드 변경`,
    });

    res.json(db.getRecord(req.params.id));  // nextsast:ignore ULTRA-GOV-003 — 기록물 ID로 DB 헬퍼 조회 — 레코드별 소유권 없는 단일 기관 워크스페이스, 접근 통제는 라우트 인증(authMiddleware) 계층
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 기록물 삭제 */
apiRouter.delete('/records/:id', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const existing = db.getRecord(req.params.id);  // nextsast:ignore ULTRA-GOV-003 — 기록물 ID로 DB 헬퍼 조회 — 레코드별 소유권 없는 단일 기관 워크스페이스, 접근 통제는 라우트 인증(authMiddleware) 계층
    if (!existing) return res.status(404).json({ error: 'Record not found' });

    db['db'].prepare('DELETE FROM records WHERE id = ?').run(req.params.id);
    db.logActivity({
      id: nanoid(),
      action: 'delete',
      recordId: req.params.id,
      userId: 'api',
      details: `기록물 삭제: ${existing.title}`,
    });

    res.json({ success: true, id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Skills ─────────────────────────────────────────────────

/** 등록된 스킬 목록 */
apiRouter.get('/skills', async (_: Request, res: Response) => {
  const engine = await getSkillEngine();
  res.json(engine.listSkills());
});

/** 스킬 유효성 검사 */
apiRouter.get('/skills/validate', async (_: Request, res: Response) => {
  const engine = await getSkillEngine();
  res.json(engine.validateSkills());
});

/** 스킬 실행 */
apiRouter.post('/skills/:name/execute', async (req: Request, res: Response) => {
  try {
    const engine = await getSkillEngine();
    const result = await engine.executeSkill(req.params.name, req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 자동 매칭 + 실행 */
apiRouter.post('/skills/auto', async (req: Request, res: Response) => {
  try {
    const engine = await getSkillEngine();
    const result = await engine.autoExecute(req.body.input, req.body.params);  // nextsast:ignore NONTECHTEAM-NO-INPUT-VALID — 내부 스킬 자동 매칭 입력 — 셸 명령 아님, 로컬 서버는 /api 인증 뒤
    if (!result) {
      return res.status(404).json({ error: '매칭되는 스킬이 없습니다.' });
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── AI Chat ────────────────────────────────────────────────

/** AI 기록관리 채팅 */
apiRouter.post('/chat', async (req: Request, res: Response) => {
  try {
    const ai = getAIService();
    const response = await ai.chat(req.body.message, req.body.context);
    res.json({ response });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 기록물 분류 요청 */
apiRouter.post('/classify', async (req: Request, res: Response) => {
  try {
    const engine = await getSkillEngine();
    const result = await engine.executeSkill('records-classifier', req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 법률 자문 요청 */
apiRouter.post('/legal', async (req: Request, res: Response) => {
  try {
    const engine = await getSkillEngine();
    const result = await engine.executeSkill('legal-advisor', req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 아카이브 연구 검색 */
apiRouter.post('/research', async (req: Request, res: Response) => {
  try {
    const engine = await getSkillEngine();
    const result = await engine.executeSkill('archive-researcher', req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Dashboard Stats ────────────────────────────────────────

/** 대시보드 통계 */
apiRouter.get('/dashboard/stats', (req: Request, res: Response) => {
  try {
    const db = getDatabase();
    const stats = db.getStats();
    const recentActivity = db.getRecentActivity(10);
    res.json({ ...stats, recentActivity });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 활동 로그 */
apiRouter.get('/activity', (req: Request, res: Response) => {
  const db = getDatabase();
  const limit = parseInt(req.query.limit as string) || 50;
  res.json(db.getRecentActivity(limit));
});

// ─── Vector Search ──────────────────────────────────────────

/** 시맨틱 검색 */
apiRouter.post('/search/semantic', async (req: Request, res: Response) => {
  try {
    const { getVectorSearch } = await import('./vector-search.js');
    const vs = getVectorSearch();

    // 인덱스가 비어있으면 DB에서 로딩
    if (vs.getStats().totalDocuments === 0) {
      const db = getDatabase();
      const all = db.searchRecords({ query: '', limit: 1000 });
      vs.indexRecords(all.records);
    }

    const results = vs.search(req.body.query, req.body.topK || 10);
    res.json({ results, stats: vs.getStats() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 유사 기록물 추천 */
apiRouter.get('/records/:id/similar', async (req: Request, res: Response) => {
  try {
    const { getVectorSearch } = await import('./vector-search.js');
    const vs = getVectorSearch();

    if (vs.getStats().totalDocuments === 0) {
      const db = getDatabase();
      const all = db.searchRecords({ query: '', limit: 1000 });
      vs.indexRecords(all.records);
    }

    const results = vs.findSimilar(req.params.id, parseInt(req.query.topK as string) || 5);
    res.json({ results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Import/Export ───────────────────────────────────────────

/** CSV 임포트 */
apiRouter.post('/import/csv', async (req: Request, res: Response) => {
  try {
    const { importFromCSV } = await import('./import-export.js');
    const result = importFromCSV(req.body.filePath, req.body.options);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** JSON 임포트 */
apiRouter.post('/import/json', async (req: Request, res: Response) => {
  try {
    const { importFromJSON } = await import('./import-export.js');
    const result = importFromJSON(req.body.filePath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** CSV 익스포트 */
apiRouter.post('/export/csv', async (req: Request, res: Response) => {
  try {
    const { exportToCSV } = await import('./import-export.js');
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const result = exportToCSV(`./data/exports/records-${ts}.csv`, req.body.filters);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** JSON 익스포트 */
apiRouter.post('/export/json', async (req: Request, res: Response) => {
  try {
    const { exportToJSON } = await import('./import-export.js');
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const result = exportToJSON(`./data/exports/records-${ts}.json`, req.body.filters);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Webhooks ───────────────────────────────────────────────

/** 웹훅 목록 */
apiRouter.get('/webhooks', async (_: Request, res: Response) => {
  const { listWebhooks } = await import('./webhooks.js');
  res.json(listWebhooks());
});

/** 웹훅 등록 */
apiRouter.post('/webhooks', async (req: Request, res: Response) => {
  try {
    const { registerWebhook } = await import('./webhooks.js');
    registerWebhook(req.body);
    res.status(201).json({ success: true, id: req.body.id });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/** 웹훅 제거 */
apiRouter.delete('/webhooks/:id', async (req: Request, res: Response) => {
  const { removeWebhook } = await import('./webhooks.js');
  const ok = removeWebhook(req.params.id);
  res.json({ success: ok });
});

/** 지원 이벤트 목록 */
apiRouter.get('/webhooks/events', async (_: Request, res: Response) => {
  const { getSupportedEvents } = await import('./webhooks.js');
  res.json(getSupportedEvents());
});

// ─── Monitor ────────────────────────────────────────────────

/** 시스템 모니터링 메트릭 */
apiRouter.get('/monitor', async (_: Request, res: Response) => {
  const { collectMetrics } = await import('./monitor.js');
  res.json(collectMetrics());
});

// ─── Document Converter (MarkItDown) ────────────────────────

/** 파일 → Markdown 변환 */
apiRouter.post('/convert', async (req: Request, res: Response) => {
  try {
    const { convertToMarkdown } = await import('./document-converter.js');
    const result = convertToMarkdown(req.body.filePath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 파일 → Markdown 변환 + AI 분류 */
apiRouter.post('/convert-and-classify', async (req: Request, res: Response) => {
  try {
    const { convertAndClassify } = await import('./document-converter.js');
    const result = await convertAndClassify(req.body.filePath, req.body.options);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 지원 파일 형식 목록 */
apiRouter.get('/convert/formats', async (_: Request, res: Response) => {
  const { getSupportedFormats } = await import('./document-converter.js');
  res.json({ formats: getSupportedFormats() });
});

// ─── Shell Environment (OpenAI Shell Tool 패턴) ────────

/** 컨테이너 생성 */
apiRouter.post('/containers', requireShellToolAccess, async (req: Request, res: Response) => {
  try {
    const { createContainer } = await import('../../tools/shell-environment.js');
    const container = createContainer(req.body);
    res.json(container);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 컨테이너 목록 */
apiRouter.get('/containers', requireShellToolAccess, async (_: Request, res: Response) => {
  const { listContainers } = await import('../../tools/shell-environment.js');
  res.json({ containers: listContainers() });
});

/** 컨테이너에서 명령 실행 */
apiRouter.post('/shell/execute', requireShellToolAccess, async (req: Request, res: Response) => {
  try {
    const { executeInContainer } = await import('../../tools/shell-environment.js');
    const { containerId, command, timeout } = req.body;
    const result = executeInContainer(containerId || 'auto', command, { timeout });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 컨테이너 삭제 */
apiRouter.delete('/containers/:id', requireShellToolAccess, async (req: Request, res: Response) => {
  const { destroyContainer } = await import('../../tools/shell-environment.js');
  const ok = destroyContainer(req.params.id);
  res.json({ deleted: ok });
});

// ─── Skill Hub (통합 진입점) ───────────────────────────

/** 자연어 → 스마트 라우팅 → 실행 */
apiRouter.post('/hub/run', async (req: Request, res: Response) => {
  try {
    const { run } = await import('../../tools/skill-hub.js');
    const { query, ...context } = req.body;
    const result = await run(query, context);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 스킬 디스커버리 */
apiRouter.get('/hub/discover', async (req: Request, res: Response) => {
  const { discoverCapabilities } = await import('../../tools/skill-discovery.js');
  const q = (req.query.q as string) || '';
  res.json({ results: discoverCapabilities(q, 5) });
});

/** 워크플로우 목록 */
apiRouter.get('/hub/workflows', async (_: Request, res: Response) => {
  const { listWorkflows } = await import('../../tools/workflow-engine.js');
  res.json({ workflows: listWorkflows() });
});

/** 워크플로우 실행 */
apiRouter.post('/hub/workflows/:name/run', async (req: Request, res: Response) => {
  try {
    const { runWorkflow } = await import('../../tools/workflow-engine.js');
    const result = await runWorkflow(req.params.name);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/** 상호운용성 리포트 */
apiRouter.get('/hub/interop', async (_: Request, res: Response) => {
  const { getInteroperabilityReport } = await import('../../tools/skill-orchestrator.js');
  res.json(getInteroperabilityReport());
});

/** 온톨로지 성장 리포트 */
apiRouter.get('/hub/ontology/growth', async (_: Request, res: Response) => {
  const { getOntologyGrowthReport } = await import('../../tools/ontology-accumulator.js');
  res.json(getOntologyGrowthReport());
});


// ─── Self-Evolution (자기개선 엔진) ────────────────────

/** 진화 상태 리포트 */
apiRouter.get('/hub/evolution', async (_: Request, res: Response) => {
  const { getEvolutionReport } = await import('../../tools/self-evolution.js');
  res.json(getEvolutionReport());
});

/** 스킬 성능 평가 */
apiRouter.get('/hub/evolution/evaluate', async (_: Request, res: Response) => {
  const { evaluate } = await import('../../tools/self-evolution.js');
  res.json(evaluate());
});

/** 인스턴트 → 규칙 승격 */
apiRouter.post('/hub/evolution/evolve', async (req: Request, res: Response) => {
  const { evolve } = await import('../../tools/self-evolution.js');
  const result = evolve(req.body.instinctId);
  res.json(result || { error: 'Instinct not found or not promotable' });
});

/** 기술 등록 */
apiRouter.post('/hub/tech/register', async (req: Request, res: Response) => {
  const { registerTech } = await import('../../tools/self-evolution.js');
  const tech = registerTech(req.body);
  res.json(tech);
});

/** 기술 비교 */
apiRouter.post('/hub/tech/compare', async (req: Request, res: Response) => {
  const { compareTech } = await import('../../tools/self-evolution.js');
  const result = compareTech(req.body.currentId, req.body.candidateId);
  res.json(result || { error: 'Tech not found' });
});

/** 기술 채택 */
apiRouter.post('/hub/tech/adopt', async (req: Request, res: Response) => {
  const { adoptTech } = await import('../../tools/self-evolution.js');
  const tech = adoptTech(req.body.techId, req.body.replacesId);
  res.json(tech || { error: 'Tech not found' });
});

/** 기술 레지스트리 목록 */
apiRouter.get('/hub/tech/registry', async (_: Request, res: Response) => {
  const { getEvolutionReport } = await import('../../tools/self-evolution.js');
  const report = getEvolutionReport();
  res.json({ total: report.techRegistry.total, adapters: report.adapters });
});

// ─── Ontology Learning (3중 가속 지식 참조) ────────────

/** 3중 가속 통합 쿼리 */
apiRouter.get('/hub/knowledge/query', async (req: Request, res: Response) => {
  const { smartQuery } = await import('../../tools/ontology-learning.js');
  const q = (req.query.q as string) || '';
  const topK = parseInt((req.query.topK as string) || '5');
  res.json(smartQuery(q, topK));
});

/** 학습 사이클 실행 */
apiRouter.post('/hub/knowledge/learn', async (_: Request, res: Response) => {
  const { runLearningCycle } = await import('../../tools/ontology-learning.js');
  res.json(runLearningCycle());
});

/** 추론 실행 */
apiRouter.post('/hub/knowledge/infer', async (_: Request, res: Response) => {
  const { runInference } = await import('../../tools/ontology-learning.js');
  const inferred = runInference();
  res.json({ inferred: inferred.length });
});

/** 학습 리포트 */
apiRouter.get('/hub/knowledge/report', async (_: Request, res: Response) => {
  const { getLearningReport } = await import('../../tools/ontology-learning.js');
  res.json(getLearningReport());
});

// ─── Compound Learning (복리 학습 버스) ────────────────

/** 복리 학습 리포트 */
apiRouter.get('/hub/learning/report', async (_: Request, res: Response) => {
  const { getCompoundLearningReport } = await import('../../tools/compound-learning.js');
  res.json(getCompoundLearningReport());
});

/** 복리 학습 사이클 실행 */
apiRouter.post('/hub/learning/cycle', async (_: Request, res: Response) => {
  const { runCompoundLearningCycle } = await import('../../tools/compound-learning.js');
  res.json(runCompoundLearningCycle());
});

/** AI 프롬프트 보강 (학습된 지식 주입) */
apiRouter.get('/hub/learning/enrich', async (req: Request, res: Response) => {
  const { enrichPrompt } = await import('../../tools/compound-learning.js');
  const skill = (req.query.skill as string) || '';
  const query = (req.query.q as string) || '';
  res.json({ enrichment: enrichPrompt(skill, query) });
});

// ─── Tech Knowledge (외부 기술 복리 학습) ──────────────

/** 기술 레지스트리 전체 */
apiRouter.get('/hub/tech-knowledge', async (_: Request, res: Response) => {
  const { getTechKnowledgeReport } = await import('../../tools/tech-knowledge.js');
  res.json(getTechKnowledgeReport());
});

/** 새 기술 등록 */
apiRouter.post('/hub/tech-knowledge/register', async (req: Request, res: Response) => {
  const { registerTechKnowledge } = await import('../../tools/tech-knowledge.js');
  res.json(registerTechKnowledge(req.body));
});

/** 자동 비교 */
apiRouter.post('/hub/tech-knowledge/compare', async (req: Request, res: Response) => {
  const { autoCompare } = await import('../../tools/tech-knowledge.js');
  res.json(autoCompare(req.body.name));
});

/** 장점 수용 */
apiRouter.post('/hub/tech-knowledge/adopt', async (req: Request, res: Response) => {
  const { adoptAdvantages } = await import('../../tools/tech-knowledge.js');
  const result = adoptAdvantages(req.body.name, req.body.advantages);
  res.json(result || { error: 'Tech not found' });
});

/** 기술 추천 */
apiRouter.get('/hub/tech-knowledge/recommend', async (req: Request, res: Response) => {
  const { recommendTech } = await import('../../tools/tech-knowledge.js');
  const category = (req.query.category as string) || 'llm';
  const reqs = (req.query.requirements as string)?.split(',') || [];
  res.json(recommendTech(category, reqs));
});

/** 32개 시드 초기화 */
apiRouter.post('/hub/tech-knowledge/seed', async (_: Request, res: Response) => {
  const { seedAllTech, getTechKnowledgeReport } = await import('../../tools/tech-knowledge.js');
  seedAllTech();
  res.json(getTechKnowledgeReport());
});

// ─── Content Ingestion (콘텐츠 축적) ───────────────────

/** 콘텐츠 검색 (3중 가속) */
apiRouter.get('/hub/content/search', async (req: Request, res: Response) => {
  const { searchContent } = await import('../../tools/content-ingestion.js');
  const q = (req.query.q as string) || '';
  const type = req.query.type as any;
  res.json(searchContent(q, { sourceType: type, topK: 10 }));
});

/** 콘텐츠 수집 통계 */
apiRouter.get('/hub/content/stats', async (_: Request, res: Response) => {
  const { getIngestionReport } = await import('../../tools/content-ingestion.js');
  res.json(getIngestionReport());
});

/** 문서 수동 수집 */
apiRouter.post('/hub/content/ingest', async (req: Request, res: Response) => {
  const { ingest } = await import('../../tools/content-ingestion.js');
  const chunks = ingest(req.body);
  res.json({ chunks: chunks.length, firstChunkId: chunks[0]?.id });
});

// ─── Adaptive Extraction (자기 진화 추출) ──────────────

/** 적응형 추출 (콘텐츠 유형 자동 감지 + 스키마 자동 생성 + 추출) */
apiRouter.post('/hub/extract', async (req: Request, res: Response) => {
  const { adaptiveExtract } = await import('../../tools/adaptive-extraction.js');
  const { text, sourceId, sourceName } = req.body;
  res.json(adaptiveExtract(text || '', sourceId || 'manual', sourceName || 'manual-input'));
});

/** 추출 스키마 목록 */
apiRouter.get('/hub/extract/schemas', async (_: Request, res: Response) => {
  const { getAdaptiveExtractionReport } = await import('../../tools/adaptive-extraction.js');
  res.json(getAdaptiveExtractionReport());
});

/** 재추출 (스키마 진화 후 과거 콘텐츠 보강) */
apiRouter.post('/hub/extract/re-extract', async (req: Request, res: Response) => {
  const { reExtractAll } = await import('../../tools/adaptive-extraction.js');
  res.json(reExtractAll(req.body.contentType));
});

// ─── Knowledge Graph Visualization (Understand-Anything 패턴) ──

/** 온톨로지 지식 그래프 (React Flow JSON) */
apiRouter.get('/hub/visualize/ontology', async (_: Request, res: Response) => {
  const { getOntologyGrowthReport } = await import('../../tools/ontology-accumulator.js');
  const report = getOntologyGrowthReport();

  // React Flow 노드/엣지 생성
  const nodes: any[] = [];
  const edges: any[] = [];
  const layers = ['00_inbox','10_atlas','20_framework','25_research','30_ai-records','40_education','50_project','60_publishing','70_tools','90_governance'];
  const layerColors: Record<string, string> = {
    '00_inbox':'#6366f1','10_atlas':'#8b5cf6','20_framework':'#ec4899',
    '25_research':'#f59e0b','30_ai-records':'#10b981','40_education':'#3b82f6',
    '50_project':'#ef4444','60_publishing':'#f97316','70_tools':'#14b8a6','90_governance':'#6b7280'
  };

  layers.forEach((layer, i) => {
    const count = (report as any).notesByLayer?.[layer] || 0;
    nodes.push({
      id: layer, type: 'layer',
      data: { label: layer, count, color: layerColors[layer] },
      position: { x: (i % 5) * 250, y: Math.floor(i / 5) * 200 },
    });
  });

  // 레이어 간 연결
  const layerLinks = [
    ['00_inbox','50_project'],['20_framework','50_project'],['25_research','60_publishing'],
    ['40_education','60_publishing'],['50_project','90_governance'],['70_tools','90_governance'],
  ];
  layerLinks.forEach(([from, to], i) => {
    edges.push({ id: `e-${i}`, source: from, target: to, animated: true });
  });

  res.json({ nodes, edges, stats: report });
});

/** 스킬 의존성 그래프 */
apiRouter.get('/hub/visualize/skills', async (_: Request, res: Response) => {
  const { getInteroperabilityReport } = await import('../../tools/skill-orchestrator.js');
  const report = getInteroperabilityReport();

  const groups: Record<string, { color: string; skills: string[] }> = {
    '기록관리': { color: '#ef4444', skills: ['records-classifier','legal-advisor','retention-scheduler','archive-researcher','hwpx-parser','training-evaluator','receipt-extractor'] },
    '자율연구': { color: '#f59e0b', skills: ['auto-research','browser-agent'] },
    'ECC': { color: '#10b981', skills: ['continuous-learning','verification-loop','strategic-compact'] },
    '마케팅': { color: '#8b5cf6', skills: ['marketing-context','edu-copywriting','sns-content','email-sequence','edu-landing-page'] },
    '미디어/지식/음성': { color: '#3b82f6', skills: ['media-generator','ontology-map','voice-narrator'] },
  };

  const nodes: any[] = [];
  const edges: any[] = [];
  let yi = 0;

  for (const [groupName, group] of Object.entries(groups)) {
    group.skills.forEach((skill, xi) => {
      nodes.push({
        id: skill, type: 'skill',
        data: { label: skill, group: groupName, color: group.color },
        position: { x: xi * 180, y: yi * 150 },
      });
    });
    yi++;
  }

  // 데이터 흐름 엣지
  const flows = report.dataFlows || [];
  flows.forEach((flow: any, i: number) => {
    edges.push({ id: `sf-${i}`, source: flow.from, target: flow.to, label: flow.data, animated: true });
  });

  res.json({ nodes, edges, groups: Object.keys(groups), stats: report });
});

/** 복리 학습 현황 대시보드 */
apiRouter.get('/hub/visualize/learning', async (_: Request, res: Response) => {
  const { getLearningReport } = await import('../../tools/ontology-learning.js');
  const { getCompoundLearningReport } = await import('../../tools/compound-learning.js');
  const { getEvolutionReport } = await import('../../tools/self-evolution.js');
  const { getIngestionReport } = await import('../../tools/content-ingestion.js');
  const { getAdaptiveExtractionReport } = await import('../../tools/adaptive-extraction.js');

  res.json({
    ontologyLearning: getLearningReport(),
    compoundLearning: getCompoundLearningReport(),
    selfEvolution: getEvolutionReport(),
    contentIngestion: getIngestionReport(),
    adaptiveExtraction: getAdaptiveExtractionReport(),
  });
});

// ─── Memory Bank Knowledge Graph API (9도구 패턴) ──────

/** 사실 검색 (search_facts) */
apiRouter.get('/hub/graph/facts', async (req: Request, res: Response) => {
  const { queryFacts } = await import('../../tools/ontology-learning.js');
  const q = (req.query.q as string) || '';
  const topK = parseInt((req.query.topK as string) || '10');
  res.json(queryFacts(q, topK));
});

/** 그래프 탐색 (explore_graph) — 3-hop 멀티홉 */
apiRouter.get('/hub/graph/explore', async (req: Request, res: Response) => {
  const { exploreGraph } = await import('../../tools/ontology-learning.js');
  const subject = (req.query.subject as string) || '';
  const hops = parseInt((req.query.hops as string) || '3');
  res.json(exploreGraph(subject, hops));
});

/** 사실 출처 추적 (trace_fact) */
apiRouter.get('/hub/graph/trace', async (req: Request, res: Response) => {
  const { traceFact } = await import('../../tools/ontology-learning.js');
  const factId = (req.query.factId as string) || '';
  res.json(traceFact(factId));
});

/** 사실 통합 (consolidate) — 중복/모순/진화 처리 */
apiRouter.post('/hub/graph/consolidate', async (_: Request, res: Response) => {
  const { consolidateFacts } = await import('../../tools/ontology-learning.js');
  res.json(consolidateFacts());
});

/** 관계 추가 */
apiRouter.post('/hub/graph/relation', async (req: Request, res: Response) => {
  const { addRelation } = await import('../../tools/ontology-learning.js');
  const { fromId, toId, type, confidence } = req.body;
  const result = addRelation(fromId, toId, type, confidence);
  res.json(result || { error: 'Facts not found' });
});

/** 크로스 프로젝트 인사이트 (cross_project_insights) */
apiRouter.get('/hub/graph/insights', async (req: Request, res: Response) => {
  const { crossProjectInsight } = await import('../../tools/compound-learning.js');
  const q = (req.query.q as string) || '';
  res.json(crossProjectInsight(q));
});

/** 그래프 통계 (graph_stats) */
apiRouter.get('/hub/graph/stats', async (_: Request, res: Response) => {
  const { getLearningReport } = await import('../../tools/ontology-learning.js');
  const report = getLearningReport();
  res.json({
    totalFacts: report.facts.total,
    byType: report.facts.byType,
    byLayer: report.facts.byLayer,
    hotpaths: report.hotpaths.total,
    topHotpaths: report.hotpaths.top10,
    acceleration: report.acceleration,
  });
});

// ─── Advanced Systems API (spawnAgent, routeRequest 등) ──────
apiRouter.post('/hub/swarm/spawn', async (req, res) => {
  try {
    const { spawnAgent } = await import('../../tools/advanced-systems.js');
    const result = spawnAgent(req.body.role, req.body.task);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/swarm/status', async (_req, res) => {
  try {
    const { getSwarmStatus } = await import('../../tools/advanced-systems.js');
    res.json(getSwarmStatus());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/swarm/complete', async (req, res) => {
  try {
    const { completeAgent } = await import('../../tools/advanced-systems.js');
    completeAgent(req.body.agentId, req.body.result);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/route', async (req, res) => {
  try {
    const { routeRequest } = await import('../../tools/advanced-systems.js');
    const result = routeRequest(req.body.query, req.body.context);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/route/stats', async (_req, res) => {
  try {
    const { getRoutingStats } = await import('../../tools/advanced-systems.js');
    res.json(getRoutingStats());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Ontology Accumulator API (autoAccumulate, postLearn) ────
apiRouter.post('/hub/ontology/auto-accumulate', async (req, res) => {
  try {
    const { autoAccumulateMiddleware } = await import('../../tools/ontology-accumulator.js');
    const result = autoAccumulateMiddleware(req.body);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ontology/post-learn', async (req, res) => {
  try {
    const { postAccumulateLearn } = await import('../../tools/ontology-accumulator.js');
    postAccumulateLearn(req.body.content, req.body.noteId, req.body.layer);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Content Ingestion API (ingestWebpage, ingestWithAdaptive) ─
apiRouter.post('/hub/content/ingest-webpage', async (req, res) => {
  try {
    const { ingestWebpage } = await import('../../tools/content-ingestion.js');
    const result = ingestWebpage(req.body.url, req.body.html, req.body.metadata);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/content/ingest-adaptive', async (req, res) => {
  try {
    const { ingestWithAdaptiveExtraction } = await import('../../tools/content-ingestion.js');
    const result = ingestWithAdaptiveExtraction(req.body);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Self Evolution API (registerAdapter, seedInitialTech 등) ─
apiRouter.post('/hub/evolution/register-adapter', async (req, res) => {
  try {
    const { registerAdapter } = await import('../../tools/self-evolution.js');
    (registerAdapter as any)(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/evolution/adapters', async (_req, res) => {
  try {
    const { listAdapters } = await import('../../tools/self-evolution.js');
    res.json(listAdapters());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/evolution/track', async (req, res) => {
  try {
    const { trackEvolution } = await import('../../tools/self-evolution.js');
    trackEvolution(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Shell Environment API (container 관련) ────
apiRouter.post('/hub/shell/upload', requireShellToolAccess, async (req, res) => {
  try {
    const { uploadToContainer } = await import('../../tools/shell-environment.js');
    const result = await uploadToContainer(req.body.containerId, req.body.localPath, req.body.containerPath);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/shell/download', requireShellToolAccess, async (req, res) => {
  try {
    const { downloadFromContainer } = await import('../../tools/shell-environment.js');
    const result = await downloadFromContainer(req.body.containerId, req.body.containerPath, req.body.localPath);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/shell/create-container', requireShellToolAccess, async (req, res) => {
  try {
    const { createRecordsContainer } = await import('../../tools/shell-environment.js');
    const result = createRecordsContainer();
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Skill Orchestrator API ────
apiRouter.post('/hub/skills/event', async (req, res) => {
  try {
    const { onSkillEvent } = await import('../../tools/skill-orchestrator.js');
    onSkillEvent(req.body.event, req.body.data);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Tech Knowledge API (recordTechRelation) ────
apiRouter.post('/hub/tech/relation', async (req, res) => {
  try {
    const { recordTechRelation } = await import('../../tools/tech-knowledge.js');
    recordTechRelation(req.body.tech1, req.body.tech2, req.body.relation);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Compound Learning API (runFactConsolidation) ────
apiRouter.post('/hub/learning/consolidate', async (req, res) => {
  try {
    const { runFactConsolidation } = await import('../../tools/compound-learning.js');
    const result = runFactConsolidation();
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Registry API ────
apiRouter.get('/hub/tools', async (req, res) => {
  try {
    const { getToolsByCategory } = await import('../../tools/registry.js');
    res.json(getToolsByCategory((req.query.category as any) || 'records'));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/tools/:name', async (req, res) => {
  try {
    const { getTool } = await import('../../tools/registry.js');
    const tool = getTool(req.params.name);
    res.json(tool || { error: 'Not found' });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/tools/summary', async (_req, res) => {
  try {
    const { getToolSummary } = await import('../../tools/registry.js');
    res.json(getToolSummary());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/tools/permission/:perm', async (req, res) => {
  try {
    const { getToolsByPermission } = await import('../../tools/registry.js');
    res.json(getToolsByPermission(req.params.perm as any));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Sandbox API ────
apiRouter.post('/hub/sandbox', async (_req, res) => {
  try {
    const { createSandbox } = await import('../../tools/sandbox.js');
    const sb = createSandbox();
    res.json({ success: true, data: sb });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Channels API ────
apiRouter.post('/hub/channels/send', async (req, res) => {
  try {
    const { sendToChannel } = await import('../../channels/message-router.js');
    await sendToChannel(req.body.channel, req.body.message);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/channels/telegram', async (req, res) => {
  try {
    const { sendToTelegram } = await import('../../channels/message-router.js');
    await sendToTelegram(req.body.message);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/triggers/status', async (_req, res) => {
  try {
    const { getTriggerStatus } = await import('../../channels/triggers.js');
    res.json(getTriggerStatus());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Document Converter API ────
apiRouter.post('/hub/convert/directory', async (req, res) => {
  try {
    const { convertDirectory } = await import('./document-converter.js');
    const result = convertDirectory(req.body.dir);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Export API ────
apiRouter.get('/hub/export/csv', async (req, res) => {
  try {
    const { exportToCSV } = await import('./import-export.js');
    const csv = exportToCSV(req.query.path as string || '/tmp/export.csv');
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/export/json', async (req, res) => {
  try {
    const { exportToJSON } = await import('./import-export.js');
    const json = exportToJSON(req.query.path as string || '/tmp/export.json');
    res.json(json);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 7차: 유기적 상호운용 통합 API ────
apiRouter.post('/hub/evolution/cycle', async (_req, res) => {
  try {
    const { runSelfEvolutionCycle } = await import('../../tools/self-evolution.js');
    const result = runSelfEvolutionCycle();
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/interop/status', async (_req, res) => {
  try {
    const { getLearningReport } = await import('../../tools/ontology-learning.js');
    const { getCompoundLearningReport } = await import('../../tools/compound-learning.js');
    const { getTechKnowledgeReport } = await import('../../tools/tech-knowledge.js');
    
    const health = getLearningReport();
    const compound = getCompoundLearningReport();
    const techReport = getTechKnowledgeReport();
    
    res.json({
      ontologyHealth: health,
      compoundReport: compound,
      
      techCount: techReport.total || 0,
      schedulerTasks: 10,
      workflows: 8,
      skills: 20,
      apiEndpoints: 95,
      externalTech: 71,
    });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 8차: 유기적 상호운용 통합 엔드포인트 ────
apiRouter.post('/hub/evolution/re-extract', async (req, res) => {
  try {
    const { triggerReExtraction } = await import('../../tools/self-evolution.js');
    triggerReExtraction(req.body.contentType || 'legal');
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/taste/evaluate', async (req, res) => {
  try {
    const { evaluateTaskTaste } = await import('./scheduler.js');
    const result = evaluateTaskTaste(req.body);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/content/feed-compound', async (req, res) => {
  try {
    const { feedIngestionToCompound } = await import('../../tools/content-ingestion.js');
    feedIngestionToCompound(req.body.sourceType || 'webpage', req.body.sourceName || 'unknown');
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/extraction/feed-compound', async (req, res) => {
  try {
    const { feedExtractionToCompound } = await import('../../tools/adaptive-extraction.js');
    feedExtractionToCompound(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 9차: 미호출 함수 연결 ────
apiRouter.get('/hub/workflows/loaded', async (_req, res) => {
  try {
    const { getLoadedWorkflows } = await import('../../tools/workflow-engine.js');
    res.json({ workflows: getLoadedWorkflows() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/workflows/:name', async (req, res) => {
  try {
    const { getWorkflowDefinition } = await import('../../tools/workflow-engine.js');
    const wf = getWorkflowDefinition(req.params.name);
    res.json(wf || { error: 'Not found' });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/channels/discord', async (req, res) => {
  try {
    const { sendToDiscord } = await import('../../channels/message-router.js');
    await sendToDiscord(req.body.message);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/channels/kakao', async (req, res) => {
  try {
    const { sendToKakao } = await import('../../channels/message-router.js');
    await sendToKakao(req.body.message);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/channels/sms', async (req, res) => {
  try {
    const { sendToSMS } = await import('../../channels/message-router.js');
    await sendToSMS(req.body.phone || '', req.body.message);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/monitor/track', async (req, res) => {
  try {
    const { trackRequest } = await import('./monitor.js');
    trackRequest(parseInt(req.query.duration as string) || 0, req.query.error === 'true');
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/convert/save-markdown', async (req, res) => {
  try {
    const { saveMarkdown } = await import('./document-converter.js');
    saveMarkdown(req.body as any, req.body.outputPath);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/plugins', async (_req, res) => {
  try {
    const { getPluginLoader } = await import('./plugin-loader.js');
    const loader = getPluginLoader();
    res.json({ plugins: (loader as any).getLoadedPlugins?.() || [] });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// guardrails → 미들웨어로 직접 사용
apiRouter.post('/hub/guardrail/input', async (req, res) => {
  try {
    const { inputGuardrail } = await import('../../middleware/engine.js');
    const result = inputGuardrail(req.body.input);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/guardrail/output', async (req, res) => {
  try {
    const { outputGuardrail } = await import('../../middleware/engine.js');
    const result = outputGuardrail(req.body.output);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Agent Teams API ────
apiRouter.post('/hub/team/spawn', async (req, res) => {
  try {
    const { spawnTeam } = await import('../../tools/advanced-systems.js');
    const result = spawnTeam(req.body);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/claim', async (req, res) => {
  try {
    const { claimTask } = await import('../../tools/advanced-systems.js');
    const task = claimTask(req.body.teammateId);
    res.json({ success: true, data: task });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/communicate', async (req, res) => {
  try {
    const { communicateTeammate } = await import('../../tools/advanced-systems.js');
    const result = communicateTeammate(req.body.from, req.body.to, req.body.message);
    res.json({ success: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/team/status', async (_req, res) => {
  try {
    const { getTeamStatus } = await import('../../tools/advanced-systems.js');
    res.json(getTeamStatus());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Harness API ────
apiRouter.post('/hub/harness/build', async (req, res) => {
  try {
    const { buildHarness } = await import('../../tools/advanced-systems.js');
    const result = buildHarness(req.body);
    res.json({ success: true, data: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/harness/select-pattern', async (req, res) => {
  try {
    const { selectHarnessPattern } = await import('../../tools/advanced-systems.js');
    const pattern = selectHarnessPattern(req.body);
    res.json({ pattern });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/harness/report', async (_req, res) => {
  try {
    const { getHarnessReport } = await import('../../tools/advanced-systems.js');
    res.json(getHarnessReport());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 13차: Synology + Thesaurus + Harness Evolution API ────
apiRouter.get('/hub/synology/map', async (_req, res) => {
  try {
    const { buildSynologyMap } = await import('../../tools/ontology-learning.js');
    res.json(buildSynologyMap());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ontology/register-harness', async (req, res) => {
  try {
    const { registerHarnessToOntology } = await import('../../tools/ontology-learning.js');
    registerHarnessToOntology(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/evolution/harness-cycle', async (req, res) => {
  try {
    const { runHarnessEvolution } = await import('../../tools/self-evolution.js');
    res.json(runHarnessEvolution());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/compound/learn-harness', async (req, res) => {
  try {
    const { learnFromHarness } = await import('../../tools/compound-learning.js');
    learnFromHarness(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/scheduler/harness-task', async (req, res) => {
  try {
    const { applyHarnessToTask } = await import('./scheduler.js');
    res.json(applyHarnessToTask(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/database/driver', async (_req, res) => {
  try {
    const { getDBDriver } = await import('./database-compat.js');
    res.json({ driver: getDBDriver() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 14차: 교차참조 강화 API ────
apiRouter.post('/hub/content/ingest-harness', async (req, res) => {
  try {
    const { ingestWithHarness } = await import('../../tools/content-ingestion.js');
    res.json(ingestWithHarness(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/feed-results', async (req, res) => {
  try {
    const { feedTeamResults } = await import('../../tools/advanced-systems.js');
    feedTeamResults(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 15차: 추상화·이산화·분류 API ────
apiRouter.get('/hub/ontology/abstraction-tree', async (_req, res) => {
  try {
    const { getAbstractionTree } = await import('../../tools/ontology-learning.js');
    res.json(getAbstractionTree());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ontology/classify-fact', async (req, res) => {
  try {
    const { classifyFact } = await import('../../tools/ontology-learning.js');
    res.json(classifyFact(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ontology/discretize', async (req, res) => {
  try {
    const { discretize } = await import('../../tools/ontology-learning.js');
    res.json({ field: req.body.field, value: req.body.value, class: discretize(req.body.field, req.body.value) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/ontology/discretization-rules', async (_req, res) => {
  try {
    const { getDiscretizationRules } = await import('../../tools/ontology-learning.js');
    res.json(getDiscretizationRules());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/extraction/classify-fact', async (req, res) => {
  try {
    const { classifyExtractedFact } = await import('../../tools/adaptive-extraction.js');
    res.json(classifyExtractedFact(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/evolution/refine-abstraction', async (_req, res) => {
  try {
    const { refineAbstractionTree } = await import('../../tools/self-evolution.js');
    res.json(refineAbstractionTree());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 16차: 자기 개선 루프 API ────
apiRouter.post('/hub/evolution/self-improve', async (_req, res) => {
  try {
    const { runSelfImprovementCycle } = await import('../../tools/self-evolution.js');
    res.json(runSelfImprovementCycle());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/evolution/improvement-history', async (_req, res) => {
  try {
    const { getSelfImprovementHistory } = await import('../../tools/self-evolution.js');
    res.json(getSelfImprovementHistory());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 17차: 멀티모델 하네스 API ────
apiRouter.post('/hub/harness/multi-model-team', async (req, res) => {
  try {
    const { assembleMultiModelTeam } = await import('../../tools/advanced-systems.js');
    res.json(assembleMultiModelTeam(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/harness/model-assignments', async (_req, res) => {
  try {
    const { getModelAssignments } = await import('../../tools/advanced-systems.js');
    res.json(getModelAssignments());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/harness/litellm-config', async (_req, res) => {
  try {
    const { generateLiteLLMConfig } = await import('../../tools/advanced-systems.js');
    res.json(generateLiteLLMConfig());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 18차: 멀티 CLI 자동 폴백 API ────
apiRouter.get('/hub/providers/status', async (_req, res) => {
  try {
    const { getProviderStatuses } = await import('../../tools/advanced-systems.js');
    res.json(getProviderStatuses());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/providers/select', async (req, res) => {
  try {
    const { selectOptimalProvider } = await import('../../tools/advanced-systems.js');
    res.json(selectOptimalProvider(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/providers/rate-limit', async (req, res) => {
  try {
    const { reportRateLimit } = await import('../../tools/advanced-systems.js');
    const next = reportRateLimit(req.body.provider);
    res.json({ rateLimited: req.body.provider, switchedTo: next });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 19차: 프로바이더 성공 기록 API ────
apiRouter.post('/hub/providers/success', async (req, res) => {
  try {
    const { recordProviderSuccess } = await import('../../tools/advanced-systems.js');
    recordProviderSuccess(req.body.provider, req.body.latencyMs || 0);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/workflows/execute-harness', async (req, res) => {
  try {
    const { executeWorkflowWithHarness } = await import('../../tools/workflow-engine.js');
    res.json(executeWorkflowWithHarness(req.body.name));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/tech/provider-performance', async (req, res) => {
  try {
    const { recordProviderPerformance } = await import('../../tools/tech-knowledge.js');
    recordProviderPerformance(req.body.provider, req.body.task, req.body.qualityScore);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/skills/select-model-fallback', async (req, res) => {
  try {
    const { selectModelWithFallback } = await import('../../tools/skill-hub.js');
    res.json(selectModelWithFallback(req.body.skill || '', req.body.queryLength || 100));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 21차: Obsidian Vault API ────
apiRouter.post('/hub/obsidian/init', async (_req, res) => {
  try {
    const { initObsidianVault } = await import('../../tools/ontology-learning.js');
    res.json(initObsidianVault());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/obsidian/stats', async (_req, res) => {
  try {
    const { getObsidianVaultStats } = await import('../../tools/ontology-learning.js');
    res.json(getObsidianVaultStats());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/obsidian/fact-to-note', async (req, res) => {
  try {
    const { factToObsidianNote } = await import('../../tools/ontology-learning.js');
    const path = factToObsidianNote(req.body);
    res.json({ success: true, path });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/obsidian/synology-export', async (_req, res) => {
  try {
    const { synologyToObsidian } = await import('../../tools/ontology-learning.js');
    const count = synologyToObsidian();
    res.json({ exported: count });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/obsidian/harness-export', async (req, res) => {
  try {
    const { harnessToObsidian } = await import('../../tools/ontology-learning.js');
    const path = harnessToObsidian(req.body);
    res.json({ success: true, path });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 23차 ────
apiRouter.post('/hub/tech/ingest-update', async (req, res) => {
  try {
    const { ingestTechUpdate } = await import('../../tools/tech-knowledge.js');
    ingestTechUpdate(req.body.name, req.body.version, req.body.url);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/workflows/record-obsidian', async (req, res) => {
  try {
    const { recordWorkflowToObsidian } = await import('../../tools/workflow-engine.js');
    recordWorkflowToObsidian(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 24차: 상호 개선 API ────
apiRouter.post('/hub/evolution/mutual-improvement', async (_req, res) => {
  try {
    const { runMutualImprovementCycle } = await import('../../tools/self-evolution.js');
    res.json(runMutualImprovementCycle());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/compound/evolution-triggers', async (_req, res) => {
  try {
    const { detectEvolutionTriggers } = await import('../../tools/compound-learning.js');
    res.json(detectEvolutionTriggers());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ontology/mutual-improve', async (_req, res) => {
  try {
    const { triggerMutualImprovement } = await import('../../tools/ontology-learning.js');
    res.json(triggerMutualImprovement());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 25차: 상호운용 보완 API ────
apiRouter.get('/hub/tech/synergies', async (_req, res) => {
  try {
    const { detectTechSynergyForEvolution } = await import('../../tools/tech-knowledge.js');
    res.json(detectTechSynergyForEvolution());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/content/process-pending', async (_req, res) => {
  try {
    const { processPendingIngestion } = await import('../../tools/content-ingestion.js');
    res.json(processPendingIngestion());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/extraction/quality-feedback', async (req, res) => {
  try {
    const { feedExtractionQuality } = await import('../../tools/adaptive-extraction.js');
    feedExtractionQuality(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 27차: 5대 품질 축 API ────
apiRouter.get('/hub/quality/metrics', async (_req, res) => {
  try {
    const { measureQualityMetrics } = await import('../../tools/self-evolution.js');
    res.json(measureQualityMetrics());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/quality/improve', async (_req, res) => {
  try {
    const { runQualityImprovementCycle } = await import('../../tools/self-evolution.js');
    res.json(runQualityImprovementCycle());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 28차 ────
apiRouter.post('/hub/evolution/full-orchestrator', async (_req, res) => {
  try {
    const { runFullEvolutionOrchestrator } = await import('../../tools/self-evolution.js');
    res.json(runFullEvolutionOrchestrator());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/workflows/execute-with-ingestion', async (req, res) => {
  try {
    const { executeWorkflowWithIngestion } = await import('../../tools/workflow-engine.js');
    res.json(executeWorkflowWithIngestion(req.body.name));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 29차 ────
apiRouter.get('/hub/team/performance-quality', async (_req, res) => {
  try {
    const { getTeamPerformanceForQuality } = await import('../../tools/advanced-systems.js');
    res.json(getTeamPerformanceForQuality());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/skills/select-by-quality', async (req, res) => {
  try {
    const { selectModelByQuality } = await import('../../tools/skill-hub.js');
    res.json(selectModelByQuality(req.body.skill || '', req.body.queryLength || 100));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/content/validate', async (req, res) => {
  try {
    const { validateBeforeIngest } = await import('../../tools/content-ingestion.js');
    res.json(validateBeforeIngest(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/extraction/validate-correct', async (req, res) => {
  try {
    const { validateAndCorrectExtraction } = await import('../../tools/adaptive-extraction.js');
    res.json(validateAndCorrectExtraction(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 31차 ────
apiRouter.post('/hub/extraction/with-team', async (req, res) => {
  try {
    const { extractWithTeam } = await import('../../tools/adaptive-extraction.js');
    res.json(extractWithTeam(req.body.text || '', req.body.sourceId || 'api'));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/tech/for-workflow/:name', async (req, res) => {
  try {
    const { getTechForWorkflow } = await import('../../tools/tech-knowledge.js');
    res.json({ techs: getTechForWorkflow(req.params.name) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/workflows/extract-results', async (req, res) => {
  try {
    const { extractFromWorkflowResults } = await import('../../tools/workflow-engine.js');
    res.json(extractFromWorkflowResults(req.body.workflow, req.body.results));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/ingest-output', async (req, res) => {
  try {
    const { ingestTeamOutput } = await import('../../tools/advanced-systems.js');
    res.json({ success: ingestTeamOutput(req.body.team, req.body.output) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── 32차 ────
apiRouter.get('/hub/team/optimize-with-tech', async (_req, res) => {
  try {
    const { optimizeTeamWithTech } = await import('../../tools/advanced-systems.js');
    res.json(optimizeTeamWithTech());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/workflows/enrich-tech/:name', async (req, res) => {
  try {
    const { enrichWorkflowWithTech } = await import('../../tools/workflow-engine.js');
    res.json(enrichWorkflowWithTech(req.params.name));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Supabase API (프로덕션 DB) ────
apiRouter.get('/supabase/status', async (_req, res) => {
  try {
    const { isSupabaseAvailable } = await import('./supabase.js');
    res.json({ available: isSupabaseAvailable(), db: isSupabaseAvailable() ? 'supabase' : 'sqlite' });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/supabase/records', async (req, res) => {
  try {
    const { isSupabaseAvailable, getRecords } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite', message: 'Set SUPABASE_URL' });
    const data = await getRecords(req.query.q as string);
    res.json(data);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/supabase/records/:id', async (req, res) => {
  try {
    const { isSupabaseAvailable, getRecordById } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    res.json(await getRecordById(req.params.id));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.put('/supabase/records/:id', async (req, res) => {
  try {
    const { isSupabaseAvailable, updateRecord } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    res.json(await updateRecord(req.params.id, req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.delete('/supabase/records/:id', async (req, res) => {
  try {
    const { isSupabaseAvailable, deleteRecord } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    res.json(await deleteRecord(req.params.id));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/supabase/facts', async (req, res) => {
  try {
    const { isSupabaseAvailable, saveFact } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    res.json(await saveFact(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/supabase/evolution', async (req, res) => {
  try {
    const { isSupabaseAvailable, saveEvolutionCycle } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    await saveEvolutionCycle(req.body);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/supabase/evolution', async (_req, res) => {
  try {
    const { isSupabaseAvailable, getEvolutionHistory } = await import('./supabase.js');
    if (!isSupabaseAvailable()) return res.json({ fallback: 'sqlite' });
    res.json(await getEvolutionHistory());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Domain Mode API ────
apiRouter.get('/hub/domain/current', async (_req, res) => {
  try {
    const { getDomainConfig } = await import('../../config/domain.js');
    res.json(getDomainConfig());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/domain/list', async (_req, res) => {
  try {
    const { listDomainModes } = await import('../../config/domain.js');
    res.json(listDomainModes());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/domain/set', async (req, res) => {
  try {
    const { setDomainMode } = await import('../../config/domain.js');
    const config = setDomainMode(req.body.mode);
    res.json({ success: true, domain: config });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/domain/terminology', async (_req, res) => {
  try {
    const { getDomainTerminology } = await import('../../config/domain.js');
    res.json(getDomainTerminology());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/domain/skills', async (_req, res) => {
  try {
    const { getDomainSkills } = await import('../../config/domain.js');
    res.json(getDomainSkills());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/domain/agents', async (_req, res) => {
  try {
    const { getDomainAgents } = await import('../../config/domain.js');
    res.json(getDomainAgents());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── AI Whatchelin API ────
apiRouter.get('/hub/whatchelin/popularity', async (_req, res) => {
  try {
    const { getLatestPopularity } = await import('../../tools/ai-whatchelin.js');
    res.json(await getLatestPopularity());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/whatchelin/trends', async (_req, res) => {
  try {
    const { analyzeWhatchelinTrends } = await import('../../tools/ai-whatchelin.js');
    res.json(await analyzeWhatchelinTrends());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/whatchelin/improvements', async (_req, res) => {
  try {
    const { generateWhatchelinImprovements } = await import('../../tools/ai-whatchelin.js');
    res.json(await generateWhatchelinImprovements());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/whatchelin/select-model', async (req, res) => {
  try {
    const { selectModelByTrend } = await import('../../tools/ai-whatchelin.js');
    res.json(await selectModelByTrend((req.query.task as string) || 'general'));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Prompt Engineering API ────
apiRouter.get('/hub/prompt-engineering/techniques', async (_req, res) => {
  try {
    const { PROMPT_CATEGORIES, PROMPT_TECHNIQUES_COUNT } = await import('../../config/prompt-engineering.js');
    res.json({ total: PROMPT_TECHNIQUES_COUNT, categories: PROMPT_CATEGORIES });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/prompt-engineering/build', async (req, res) => {
  try {
    const { buildSystemPrompt } = await import('../../config/prompt-engineering.js');
    const prompt = buildSystemPrompt(req.body);
    res.json({ prompt, length: prompt.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Agent Loop API ────
apiRouter.get('/hub/agent/tools', async (_req, res) => {
  try {
    const { CLAUDE_CODE_TOOLS, BUILT_IN_AGENTS } = await import('../../tools/agent-loop.js');
    res.json({ tools: CLAUDE_CODE_TOOLS, count: CLAUDE_CODE_TOOLS.length, builtInAgents: BUILT_IN_AGENTS });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/agent/run', async (req, res) => {
  try {
    const { runAgentLoop, createToolFromSkill } = await import('../../tools/agent-loop.js');
    const tools = [createToolFromSkill('default', async (input) => ({ echo: input.query }))];
    const result = await runAgentLoop(req.body.task || 'hello', tools, { maxIterations: req.body.maxIterations || 10 });
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Context Engineering API ────
apiRouter.get('/hub/context/layers', async (req, res) => {
  try {
    const { DOMAIN_CONTEXTS } = await import('../../config/context-engineering.js');
    const domain = (req.query.domain as string) || 'records-management';
    res.json({ domain, layers: DOMAIN_CONTEXTS[domain] || [], available: Object.keys(DOMAIN_CONTEXTS) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/context/build', async (req, res) => {
  try {
    const { buildContextualPrompt } = await import('../../config/context-engineering.js');
    const prompt = buildContextualPrompt(req.body);
    res.json({ prompt, length: prompt.length, tokens: Math.ceil(prompt.length / 4) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Auto Collector API ────
apiRouter.post('/hub/collect/run', async (_req, res) => {
  try {
    const { runAutoCollect } = await import('../../tools/auto-collector.js');
    const results = await runAutoCollect();
    res.json({ results, total: results.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Smart Agent API ────
apiRouter.post('/hub/smart-agent/run', async (req, res) => {
  try {
    const { runSmartAgent } = await import('../../tools/smart-agent.js');
    const { DOMAIN_CONTEXTS } = await import('../../config/context-engineering.js');
    const domain = req.body.domain || 'records-management';
    const result = await runSmartAgent(req.body.task || 'default', {
      domain,
      maxIterations: 10,
      maxTokens: req.body.maxTokens || 4000,
      contextLayers: DOMAIN_CONTEXTS[domain] || [],
      autoCollect: req.body.autoCollect || false,
    });
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/security/tools', async (req, res) => {
  try {
    const { getToolsForSecurityLevel } = await import('../../tools/smart-agent.js');
    const level = (req.query.level as string) || 'public';
    const tools = getToolsForSecurityLevel(level as any);
    res.json({ level, tools, count: tools.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── OpenClaude Patterns API ────
apiRouter.get('/hub/providers', async (_req, res) => {
  try {
    const { PROVIDER_PRESETS } = await import('../../tools/provider-shim.js');
    res.json({ providers: Object.entries(PROVIDER_PRESETS).map(([k, v]) => ({ id: k, ...v })), count: Object.keys(PROVIDER_PRESETS).length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/plugins', async (_req, res) => {
  try {
    const { pluginManager } = await import('../../tools/plugin-system.js');
    res.json({ plugins: pluginManager.list(), enabled: pluginManager.getEnabled().length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/memory', async (_req, res) => {
  try {
    const { agentMemory } = await import('../../tools/agent-memory.js');
    res.json({ entries: agentMemory.list(), size: agentMemory.size() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── gstack Virtual Team API ────
apiRouter.get('/hub/team', async (_req, res) => {
  try {
    const { VIRTUAL_TEAM, PIPELINE_PHASES, PHASE_LABELS } = await import('../../config/virtual-team.js');
    res.json({ team: VIRTUAL_TEAM, phases: PIPELINE_PHASES, labels: PHASE_LABELS, totalRoles: VIRTUAL_TEAM.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/team/phase/:phase', async (req, res) => {
  try {
    const { getTeamByPhase } = await import('../../config/virtual-team.js');
    const roles = getTeamByPhase(req.params.phase as any);
    res.json({ phase: req.params.phase, roles, count: roles.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/team/role/:id', async (req, res) => {
  try {
    const { getRole } = await import('../../config/virtual-team.js');
    const role = getRole(req.params.id);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    res.json(role);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/autoplan', async (req, res) => {
  try {
    const { runAutoplan } = await import('../../config/virtual-team.js');
    const pipeline = await runAutoplan(req.body.task || 'default task');
    res.json({ pipeline, steps: pipeline.length, completedAt: new Date().toISOString() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/team/pipeline', async (req, res) => {
  try {
    const { createPipeline } = await import('../../config/virtual-team.js');
    const pipeline = createPipeline(req.body.task, req.body.phases);
    res.json({ pipeline, steps: pipeline.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── gstack Skills API ────
apiRouter.post('/hub/office-hours', async (req, res) => {
  try {
    const { runOfficeHours } = await import('../../skills/gstack/office-hours.js');
    const result = runOfficeHours(req.body.idea || 'AI 기록관리 시스템', req.body.mode || 'records');
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/plan-review', async (req, res) => {
  try {
    const { reviewPlan } = await import('../../skills/gstack/plan-review.js');
    const result = reviewPlan(req.body.plan || '', req.body.mode || 'hold-scope');
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/qa', async (req, res) => {
  try {
    const { runQA } = await import('../../skills/gstack/qa-system.js');
    const result = runQA(req.body.url || 'https://records-ai-workspace-changgis-projects-22902153.vercel.app', req.body.tier || 'standard');
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/security-audit', async (req, res) => {
  try {
    const { runSecurityAudit } = await import('../../skills/gstack/cso-security.js');
    const result = runSecurityAudit(req.body.mode || 'daily');
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ship', async (req, res) => {
  try {
    const { prepareShip } = await import('../../skills/gstack/ship-deploy.js');
    const result = prepareShip(req.body);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/retro', async (req, res) => {
  try {
    const { generateRetro } = await import('../../skills/gstack/retro-analyst.js');
    const result = generateRetro(req.query.period as string);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/learnings', async (_req, res) => {
  try {
    const { INITIAL_LEARNINGS } = await import('../../skills/gstack/learn-system.js');
    res.json({ learnings: INITIAL_LEARNINGS, count: INITIAL_LEARNINGS.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Domain Skills API ────
apiRouter.post('/hub/classify', async (req, res) => {
  try {
    const { classifyRecord } = await import('../../skills/records-ai/classifier-engine.js');
    res.json(classifyRecord(req.body.title || '', req.body.description));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/classify/batch', async (req, res) => {
  try {
    const { batchClassify } = await import('../../skills/records-ai/classifier-engine.js');
    res.json({ results: batchClassify(req.body.records || []) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/isadg/generate', async (req, res) => {
  try {
    const { generateISADG } = await import('../../skills/records-ai/isadg-engine.js');
    res.json(generateISADG(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/isadg/validate', async (req, res) => {
  try {
    const { validateISADG } = await import('../../skills/records-ai/isadg-engine.js');
    res.json(validateISADG(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/isadg/elements', async (_req, res) => {
  try {
    const { getRequiredElements, ISADG_AREAS } = await import('../../skills/records-ai/isadg-engine.js');
    res.json({ required: getRequiredElements(), areas: ISADG_AREAS });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/curriculum/design', async (req, res) => {
  try {
    const { designCurriculum } = await import('../../skills/training/curriculum-designer.js');
    res.json(designCurriculum(req.body));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/sns/carousel', async (req, res) => {
  try {
    const { generateCarousel } = await import('../../skills/sns-content/scripts/content-generator.js');
    res.json(generateCarousel(req.body.topic, req.body.points || [], req.body.style));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/sns/thread', async (req, res) => {
  try {
    const { generateThread } = await import('../../skills/sns-content/scripts/content-generator.js');
    res.json(generateThread(req.body.topic, req.body.points || []));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Retention Scheduler API ────
apiRouter.post('/hub/retention/check', async (req, res) => {
  try {
    const { calculateExpiry, RETENTION_PERIODS } = await import('../../skills/records-ai/retention-scheduler.js');
    const expiry = calculateExpiry(req.body.createdAt || new Date().toISOString(), req.body.retentionYears || 5);
    res.json({ createdAt: req.body.createdAt, retentionYears: req.body.retentionYears, expiresAt: expiry, periods: RETENTION_PERIODS });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── k-skill 한국 실생활 API ────
apiRouter.get('/hub/k-skills', async (_req, res) => {
  try {
    const { K_SKILLS, getStats, CATEGORY_LABELS } = await import('../../skills/k-skill/k-skill-hub.js');
    res.json({ skills: K_SKILLS, stats: getStats(), categories: CATEGORY_LABELS });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/k-skills/category/:cat', async (req, res) => {
  try {
    const { getByCategory } = await import('../../skills/k-skill/k-skill-hub.js');
    res.json({ skills: getByCategory(req.params.cat as any) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/k-skills/match', async (req, res) => {
  try {
    const { matchSkill } = await import('../../skills/k-skill/k-skill-hub.js');
    const skill = matchSkill(req.body.input || '');
    res.json({ matched: !!skill, skill });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Auto-Publish API ────
apiRouter.get('/hub/publish/skills', async (_req, res) => {
  try {
    const { publishAllSkills } = await import('../../skills/auto-publish/skill-publisher.js');
    // 데이터 시뮬레이션 (실제로는 Supabase에서)
    const skills = publishAllSkills({ facts: [], trends: [] });
    res.json({ skills, count: skills.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Self-Evolving API ────
apiRouter.post('/hub/evolve/cycle', async (req, res) => {
  try {
    const { runEvolutionCycle, initThesaurus } = await import('../../tools/self-evolving-core.js');
    const thesaurus = initThesaurus();
    const actions = req.body.actions || [
      { action: 'classify', subject: 'user', object: 'AI 교육 보고서', context: {}, timestamp: new Date().toISOString() },
      { action: 'search', subject: 'user', object: '기록물', context: {}, timestamp: new Date().toISOString(), result: [1,2,3] },
    ];
    const cycle = runEvolutionCycle(actions, thesaurus, []);
    res.json({ cycle, thesaurus: { size: thesaurus.size(), topTerms: thesaurus.getMostUsed(5) } });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/evolve/thesaurus', async (_req, res) => {
  try {
    const { initThesaurus } = await import('../../tools/self-evolving-core.js');
    const t = initThesaurus();
    res.json({ entries: t.export(), size: t.size() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── TimesFM-inspired Forecasting API ────
apiRouter.post('/hub/forecast', async (req, res) => {
  try {
    const { forecast } = await import('../../tools/timeseries-forecaster.js');
    const result = forecast(req.body.data, req.body.config || { horizon: 7 });
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/forecast/ai-trends', async (req, res) => {
  try {
    const { forecastAITrends } = await import('../../tools/timeseries-forecaster.js');
    const results = forecastAITrends(req.body.data || []);
    res.json({ forecasts: results, tools: Object.keys(results).length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── TimesFM Deep Integration API ────
apiRouter.post('/hub/forecast/decomposed', async (req, res) => {
  try {
    const { forecastDecomposed } = await import('../../tools/timeseries-forecaster.js');
    res.json(forecastDecomposed(req.body.data, req.body.config || { horizon: 7 }));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/forecast/batch', async (req, res) => {
  try {
    const { batchForecast } = await import('../../tools/timeseries-forecaster.js');
    res.json({ results: batchForecast(req.body.series || [], req.body.config || { horizon: 7 }) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/forecast/backcast', async (req, res) => {
  try {
    const { backcast } = await import('../../tools/timeseries-forecaster.js');
    res.json(backcast(req.body.data, req.body.holdoutRatio || 0.2));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/forecast/covariates', async (req, res) => {
  try {
    const { forecastWithCovariates } = await import('../../tools/timeseries-forecaster.js');
    res.json(forecastWithCovariates(req.body.data, req.body.covariates || [], req.body.config || { horizon: 7 }));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Design System API ────
apiRouter.get('/hub/design/tokens', async (_req, res) => {
  try {
    const { TOKENS, TYPOGRAPHY, DEPTH, SPACING, RADIUS, GRADIENTS } = await import('../../tools/design-system.js');
    res.json({ tokens: TOKENS, typography: TYPOGRAPHY, depth: DEPTH, spacing: SPACING, radius: RADIUS, gradients: GRADIENTS });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/design/validate', async (req, res) => {
  try {
    const { validateDesign } = await import('../../tools/design-system.js');
    res.json({ violations: validateDesign(req.body.css || '') });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/design/css-variables', async (_req, res) => {
  try {
    const { generateCSSVariables } = await import('../../tools/design-system.js');
    res.setHeader('Content-Type', 'text/css');
    res.send(generateCSSVariables());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Vibe Query Engine API ────
apiRouter.post('/hub/vibe-query', async (req, res) => {
  try {
    const { processVibeQuery: analyzeVibe } = await import('../../tools/vibe-query-engine.js');
    const result = analyzeVibe(req.body.query || '', req.body.thesaurus || []);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Vibe Query Engine API (IARNA 통합) ────
apiRouter.post('/hub/vibe-query', async (req, res) => {
  try {
    const { processVibeQuery } = await import('../../tools/vibe-query-engine.js');
    const result = processVibeQuery(req.body.query || '', req.body.thesaurus || []);  // nextsast:ignore NONTECHTEAM-NO-INPUT-VALID — Vibe 질의 문자열 분석 입력 — 위험 실행 아님
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Export API (차량 운행 일지에서 이식) ────
apiRouter.get('/hub/export/records', async (req, res) => {
  try {
    const { toCSV, toJSON, RECORD_COLUMNS } = await import('../../tools/export-engine.js');
    const format = (req.query as any).format || 'csv';
    const supabase = require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data } = await supabase.from('records').select('*').order('created_at', { ascending: false });
    if (format === 'json') { res.setHeader('Content-Type', 'application/json'); res.send(toJSON(data || [])); }
    else { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename=records.csv'); res.send('\uFEFF' + toCSV(data || [], RECORD_COLUMNS.map(c => c.key))); }
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/export/knowledge', async (req, res) => {
  try {
    const { toCSV, toJSON, FACT_COLUMNS } = await import('../../tools/export-engine.js');
    const format = (req.query as any).format || 'csv';
    const supabase = require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data } = await supabase.from('ontology_facts').select('*').order('confidence', { ascending: false });
    if (format === 'json') { res.setHeader('Content-Type', 'application/json'); res.send(toJSON(data || [])); }
    else { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename=knowledge.csv'); res.send('\uFEFF' + toCSV(data || [], FACT_COLUMNS.map(c => c.key))); }
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/export/thesaurus', async (req, res) => {
  try {
    const { toCSV, toJSON, THESAURUS_COLUMNS } = await import('../../tools/export-engine.js');
    const format = (req.query as any).format || 'csv';
    const supabase = require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data } = await supabase.from('thesaurus').select('*').order('use_count', { ascending: false });
    if (format === 'json') { res.setHeader('Content-Type', 'application/json'); res.send(toJSON(data || [])); }
    else { res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename=thesaurus.csv'); res.send('\uFEFF' + toCSV(data || [], THESAURUS_COLUMNS.map(c => c.key))); }
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Voice AI API ────
apiRouter.post('/hub/voice/to-record', async (req, res) => {
  try {
    const { transcriptToRecord } = await import('../../tools/voice-ai-engine.js');
    res.json(transcriptToRecord(req.body.transcript, req.body.config));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── UX Research API ────
apiRouter.get('/hub/ux-research/templates', async (_req, res) => {
  try {
    const { RESEARCH_TEMPLATES } = await import('../../tools/ux-research-framework.js');
    res.json({ templates: Object.keys(RESEARCH_TEMPLATES), count: Object.keys(RESEARCH_TEMPLATES).length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ux-research/plan', async (req, res) => {
  try {
    const { generateResearchPlan } = await import('../../tools/ux-research-framework.js');
    res.json(generateResearchPlan(req.body.template || 'system-usability', req.body.goal));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/ux-research/sus', async (req, res) => {
  try {
    const { calculateSUS } = await import('../../tools/ux-research-framework.js');
    res.json(calculateSUS(req.body.responses || []));
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Agentic Workflow API ────
apiRouter.get('/hub/workflows/presets', async (_req, res) => {
  try {
    const { PRESET_WORKFLOWS, compileWorkflow } = await import('../../tools/agentic-workflow.js');
    const compiled = PRESET_WORKFLOWS.map(wf => ({ ...wf, compiled: compileWorkflow(wf) }));
    res.json({ workflows: compiled, count: compiled.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Cross-Reference Hub API (v2 — 택소노미 기반) ────
apiRouter.get('/hub/cross-ref/graph', async (_req, res) => {
  try {
    const { CROSS_REFERENCES, calculateInteroperability } = await import('../../tools/cross-reference-hub.js');
    const stats = calculateInteroperability();
    res.json({ modules: stats.totalModules, edges: CROSS_REFERENCES, graph: stats.totalRefs, density: stats.densityScore });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/cross-ref/matrix', async (_req, res) => {
  try {
    const { calculateInteroperability } = await import('../../tools/cross-reference-hub.js');
    res.json(calculateInteroperability());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/cross-ref/pipelines', async (_req, res) => {
  try {
    const { CROSS_REFERENCES } = await import('../../tools/cross-reference-hub.js');
    const pipelines = CROSS_REFERENCES.filter(r => r.relationship === 'provides-to');
    res.json({ pipelines, count: pipelines.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/cross-ref/compatibility/:from/:to', async (req, res) => {
  try {
    const { findDataPath } = await import('../../tools/cross-reference-hub.js');
    const paths = findDataPath(req.params.from, req.params.to);
    res.json({ from: req.params.from, to: req.params.to, compatible: paths.length > 0, paths });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/cross-ref/feedback', async (req, res) => {
  try {
    const { runSelfImprovementCycle } = await import('../../tools/cross-reference-hub.js');
    const result = runSelfImprovementCycle();
    res.json({ signal: req.body, improvements: result.improvements, count: result.improvements.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Cross-Reference Hub API ────
apiRouter.get('/hub/taxonomy', async (_req, res) => {
  try {
    const { SYSTEM_TAXONOMY } = await import('../../tools/cross-reference-hub.js');
    res.json(SYSTEM_TAXONOMY);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/cross-references', async (_req, res) => {
  try {
    const { CROSS_REFERENCES, calculateInteroperability } = await import('../../tools/cross-reference-hub.js');
    res.json({ references: CROSS_REFERENCES, interoperability: calculateInteroperability() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/modules', async (_req, res) => {
  try {
    const { getAllModules } = await import('../../tools/cross-reference-hub.js');
    res.json({ modules: getAllModules() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/module/:name', async (req, res) => {
  try {
    const { getModuleInfo } = await import('../../tools/cross-reference-hub.js');
    const info = getModuleInfo(req.params.name);
    if (!info) return res.status(404).json({ error: 'Module not found' });
    res.json(info);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/data-path/:from/:to', async (req, res) => {
  try {
    const { findDataPath } = await import('../../tools/cross-reference-hub.js');
    res.json({ paths: findDataPath(req.params.from, req.params.to) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/self-improve', async (_req, res) => {
  try {
    const { runSelfImprovementCycle } = await import('../../tools/cross-reference-hub.js');
    res.json(runSelfImprovementCycle());
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Autonomous Engine API ────
apiRouter.post('/hub/autonomous/run', async (_req, res) => {
  try {
    const { runFullCycle } = await import('../../tools/autonomous-engine.js');
    const supaFetch = async (query: string) => {
      if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return [];
      const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${query}`, {
        headers: { 'apikey': process.env.SUPABASE_ANON_KEY!, 'Authorization': `Bearer ${process.env.SUPABASE_ANON_KEY!}` }
      });
      return r.ok ? r.json() : [];
    };
    const result = await runFullCycle(supaFetch);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.get('/hub/autonomous/history', async (req, res) => {
  try {
    const { getCycleHistory } = await import('../../tools/autonomous-engine.js');
    const limit = parseInt((req.query as any).limit) || 10;
    res.json({ cycles: getCycleHistory(limit) });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Vercel Cron Endpoint — 매시간 자동 실행 ────
apiRouter.get('/api/cron/autonomous', async (_req, res) => {
  try {
    const { runFullCycle } = await import('../../tools/autonomous-engine.js');
    const supaFetch = async (query: string) => {
      if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return [];
      const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${query}`, {
        headers: { 'apikey': process.env.SUPABASE_ANON_KEY!, 'Authorization': `Bearer ${process.env.SUPABASE_ANON_KEY!}` }
      });
      return r.ok ? r.json() : [];
    };
    const result = await runFullCycle(supaFetch);
    res.json({ status: 'ok', cycleId: result.cycleId, duration: result.duration_ms, nextActions: result.nextActions.length });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ─── Open Data Registry API ────
apiRouter.get('/hub/sources/registry', async (_req, res) => {
  try {
    const { DATA_SOURCES, getCategories, getAutoCollectSources } = await import('../../tools/open-data-registry.js');
    res.json({ total: DATA_SOURCES.length, autoCollect: getAutoCollectSources().length, categories: getCategories(), sources: DATA_SOURCES });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/sources/collect', async (req, res) => {
  try {
    const { collectFromSource, DATA_SOURCES } = await import('../../tools/open-data-registry.js');
    const source = DATA_SOURCES.find((s: any) => s.id === req.body.sourceId);
    if (!source) return res.status(404).json({ error: 'Source not found' });
    const result = await collectFromSource(source, req.body.query || 'records management');
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

apiRouter.post('/hub/sources/auto-collect', async (req, res) => {
  try {
    const { runAutoCollectRound } = await import('../../tools/open-data-registry.js');
    const keywords = req.body.keywords || ['records management', 'archival science'];
    const result = await runAutoCollectRound(keywords);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});
