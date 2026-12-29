/**
 * Records AI Agent Workspace — Main Server (v2)
 *
 * Express API 서버 — Skills, MCP, Agents, Auth, Scheduler, Batch, Swagger 통합
 */

// Windows 환경 한글 깨짐 완전 방지 (최상단 import 필수)
import './utils/win-utf8.js';

import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { config } from 'dotenv';
import { getDatabase } from './services/database.js';
import { getSkillEngine } from './services/skill-engine.js';
import { logger } from './utils/logger.js';
import { apiRouter } from './services/api.js';
import { authMiddleware, handleLogin } from './services/auth.js';
import { createDefaultScheduler } from './services/scheduler.js';
import { getVectorSearch } from './services/vector-search.js';

config();

const PORT = parseInt(process.env.PORT || '3200');
const HOST = process.env.HOST || '127.0.0.1';

async function main() {
  // 1) Database
  const db = getDatabase();
  logger.info('Database ready');

  // 2) Skill Engine
  const engine = await getSkillEngine();
  const skills = engine.listSkills();
  logger.info(`Skills loaded: ${skills.map(s => s.name).join(', ')}`);

  const validation = engine.validateSkills();
  if (validation.invalid.length > 0) {
    logger.warn('Invalid skills found', { invalid: validation.invalid });
  }

  // 3) Vector Search 초기화
  const vs = getVectorSearch();
  const allRecords = db.searchRecords({ query: '', limit: 5000 });
  if (allRecords.total > 0) {
    vs.indexRecords(allRecords.records);
    logger.info(`Vector index: ${vs.getStats().totalDocuments} docs`);
  }

  // 4) Scheduler
  const scheduler = createDefaultScheduler();
  if (process.env.ENABLE_SCHEDULER !== 'false') {
    scheduler.start();
  }

  // 5) Express
  const app = express();  // nextsast:ignore RELIABILITY-NO-HEALTH-CHECK, RELIABILITY-NO-OBSERVABILITY — GET /health 라우트와 requestLogger·rateLimiter 있음 — 줄 단위 탐지
  app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3200'] }));
  app.use(express.json({ limit: '10mb' }));

  // 보안 미들웨어 (OpenClaw 교훈 적용)
  try {
    const { rateLimiter, requestLogger, securityHeaders } = await import('./utils/middleware.js');
    app.use(securityHeaders());
    app.use(requestLogger());
    app.use(rateLimiter());
  } catch { /* middleware optional */ }

  // Health (인증 불필요)
  app.get('/health', (_, res) => {
    res.json({
      status: 'ok', version: '1.0.0',
      skills: skills.map(s => s.name),
      uptime: process.uptime(),
      scheduler: scheduler.getStatus(),
      vectorIndex: vs.getStats(),
    });
  });

  // Swagger UI (인증 불필요)
  app.get('/api/docs/openapi.json', (_, res) => {
    const p = path.resolve('./docs/openapi.json');
    if (fs.existsSync(p)) res.json(JSON.parse(fs.readFileSync(p, 'utf-8')));
    else res.status(404).json({ error: 'OpenAPI spec not found' });
  });
  app.get('/api/docs', (_, res) => {
    res.send(`<!DOCTYPE html><html><head><title>API Docs</title>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
    </head><body><div id="swagger-ui"></div>
      <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
      <script>SwaggerUIBundle({url:'/api/docs/openapi.json',dom_id:'#swagger-ui'})</script>
    </body></html>`);
  });

  // 인증
  app.post('/api/auth/login', handleLogin);  // nextsast:ignore KR-GOV-KISA-3-04-CSRF — Bearer JWT(Authorization 헤더) 로그인 — 쿠키 세션 아님, CSRF 해당 없음
  app.use('/api', authMiddleware);

  // Core API
  // 관리자 전용 엔드포인트에 requireRole 적용
  try {
    const { requireRole } = await import('./services/auth.js');
    app.use('/api/admin', requireRole('admin'));
  } catch {}
  app.use('/api', apiRouter);

  // Scheduler
  app.get('/api/scheduler/status', (_, res) => res.json(scheduler.getStatus()));
  app.post('/api/scheduler/run/:taskId', async (req, res) => {
    const ok = await scheduler.runTask(req.params.taskId);
    res.json({ success: ok });
  });

  // Batch
  app.post('/api/batch/classify', async (req, res) => {
    try {
      const { batchClassify } = await import('../plugins/batch-processor/index.js');
      res.json(await batchClassify(req.body.items, req.body.options));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.get('/api/batch/jobs', async (_, res) => {
    const { listJobs } = await import('../plugins/batch-processor/index.js');
    res.json(listJobs());
  });

  // Audit Export
  app.post('/api/audit/export', async (req, res) => {
    try {
      const { exportAuditLog } = await import('../plugins/audit-export/index.js');
      res.json(await exportAuditLog(req.body));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/reports/records', async (req, res) => {
    try {
      const { exportRecordsReport } = await import('../plugins/audit-export/index.js');
      res.json(await exportRecordsReport(req.body));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // 404 & Error
  app.use((req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.path}` }));
  app.use((err: any, _req: any, res: any, _next: any) => {
    logger.error('Unhandled error', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  });

  // Start
  const server = app.listen(PORT, HOST, () => {
    logger.info(`🚀 Records AI Workspace v2 — http://${HOST}:${PORT}`);
    logger.info(`📋 Skills: ${skills.length} | 🔍 Vector: ${vs.getStats().totalDocuments} docs | ⏰ Scheduler: ${scheduler.getStatus().activeTasks} tasks`);
    logger.info(`📖 Swagger: http://${HOST}:${PORT}/api/docs`);

    // 50개 외부 기술 시드 등록 (서버 시작 시 1회)
    import('../tools/tech-knowledge.js').then(async (tk) => {
      const seeds = [
        'seedOpenDataLoader', 'seedUnderstandAnything', 'seedMemoryBank',
        'seedOpenClawSecurityLessons', 'seedOpenAIAgentGuide', 'seedHFJobs',
        'seedRustunnel', 'seedAwesomeTunneling', 'seedMacroPulse',
        'seedOpenAIFrontendPlaybook', 'seedLukukuDesignGuide',
        'seedFlashMoE', 'seedPascalEditor', 'seedGrokCLI',
        'seedAIEngineeringToolkit', 'seedVercelEmulate', 'seedGWS',
        'seedClaudeBackupManager', 'seedTermaid', 'seedClaudeSkills25',
        'seedClaudeScientificSkills',
        'seedFeynman',
        'seedAIScientist', 'seedKoreanResearchDBs',
        'seedMementoSkills', 'seedProofShot',
        'seedGovChatBot',
        'seedXMemory', 'seedNotebookLMImporter',
        'seedLiteLLM', 'seedAimighty',
        'seedNvidiaAIStudio', 'seedHfMount',
        'seedPMSkills',
        'seedCodexSDK', 'seedClaudeAgentSDK', 'seedMemoryDecay',
        'seedRLCF',
        'seedJHUAgenticAI',
        'seedTurboQuant',
      ];
      for (const fn of seeds) {
        if (typeof (tk as any)[fn] === 'function') {
          try { (tk as any)[fn](); } catch {}
        }
      }
      try { const se = await import('../tools/self-evolution.js'); if (typeof (se as any).seedInitialTech === 'function') (se as any).seedInitialTech(); } catch {} logger.info(`🔧 Tech seeds: ${seeds.length} registered`);
    }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch

    // 워크플로우 YAML 자동 로드
    import('../tools/workflow-engine.js').then(wf => {
      if (typeof (wf as any).loadWorkflowsFromYAML === 'function') {
        const count = (wf as any).loadWorkflowsFromYAML();
        logger.info(`📋 Workflows loaded: ${count} from YAML`);
      }
    }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch

    // 추상화 트리 초기화
    import("../tools/ontology-learning.js").then(onto => {
      if (typeof (onto as any).initRecordsAbstractionTree === "function") {
        const count = (onto as any).initRecordsAbstractionTree();
        logger.info(`🌳 Abstraction tree: ${count} nodes`);
      }
    }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch

    // Obsidian Vault 초기화
    import("../tools/ontology-learning.js").then(onto => {
      if (typeof (onto as any).initObsidianVault === "function") {
        const vault = (onto as any).initObsidianVault();
        logger.info(`📓 Obsidian Vault: ${vault.created} created, ${vault.existing} existing`);
      }
    }).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch
  });

  // Graceful shutdown
  const shutdown = () => {
    logger.info('Shutting down...');
    scheduler.stop();
    vs.save();
    db.close();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch(err => {
  logger.error('Failed to start', { error: err.message });
  process.exit(1);
});
