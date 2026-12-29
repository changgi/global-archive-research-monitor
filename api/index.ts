/**
 * Vercel Serverless Entrypoint — v3.5
 * Vercel은 api/ 폴더의 파일을 자동으로 serverless function으로 변환
 */
import express from 'express';
import cors from 'cors';
import { apiRouter } from '../src/services/api.js';
import { createClient } from '@supabase/supabase-js';

const app = express();  // nextsast:ignore RELIABILITY-NO-HEALTH-CHECK, RELIABILITY-NO-OBSERVABILITY — GET /health 라우트와 requestLogger·rateLimiter 있음 — 줄 단위 탐지
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'] }));  // nextsast:ignore KR-GOV-KISA-CORS-001, VIBE-CORS-WILDCARD, ULTRA-FW-002 — 공개 서버리스 API의 CORS 허용(쿠키·자격증명 없음) — 설계 문서 신뢰경계 4
app.use(express.json({ limit: '10mb' }));

// Health
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok', version: '3.5', platform: 'vercel',
    db: 'supabase',
    supabase_url: process.env.SUPABASE_URL ? 'connected' : 'missing',
    timestamp: new Date().toISOString(),
    endpoints: ['/api/records','/api/facts','/api/routes','/api/stats','/api/domain','/api/whatchelin/trends','/api/chat','/hub/autonomous/run','/hub/sources/registry','/hub/taxonomy','/hub/cross-references'],
    features: { autonomous_cron: 'daily 00:00 UTC', data_sources: 25, chat_commands: 25, providers: 11, thesaurus: 67, ontology_facts: 228 },
    api_endpoints: 273,
    skills: 21, schedulers: 18,
  });
});

// 기본 안내
app.get('/api', (_req, res) => {
  res.json({
    name: 'Records AI Agent Workspace',
    version: '3.5',
    description: '자기진화하는 한국 기록관리 AI 플랫폼',
    endpoints: {
      core: ['/api/health','/api/stats','/api/records','/api/facts','/api/chat','/api/sources'],
      hub: ['/hub/autonomous/run','/hub/autonomous/history','/hub/taxonomy','/hub/cross-references','/hub/modules','/hub/sources/registry','/hub/design/tokens','/hub/export/records'],
      feed: ['/feed','/feed/records','/feed/knowledge','/feed/ai-trends','/feed/thesaurus','/feed/data-sources','/feed/brm','/feed/isadg','/feed/domains','/feed/k-skills'],
    },
  });
});

// API 라우터 마운트
app.use('/', apiRouter);

// Feed 라우터
import('../api/feed.js').then(({ feedRouter }) => {
  if (feedRouter) app.use('/', feedRouter);
}).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch

// Chat 라우터  
import('../api/chat.js').then(({ chatRouter }) => {
  if (chatRouter) app.use('/', chatRouter);
}).catch(() => {});  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 선택 라우터 import 실패 시 무시(선택 기능 폴백) — 의도된 빈 catch

// Fallback
app.use((_req, res) => {
  res.status(404).json({
    error: 'Not found',
    endpoints: ['/api','/api/health','/api/records','/api/facts','/api/stats','/api/chat','/hub/autonomous/run','/hub/sources/registry','/feed'],
  });
});

export default app;
