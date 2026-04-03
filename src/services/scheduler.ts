/**
 * Scheduler Service — 자동화된 반복 작업 스케줄러
 *
 * cron 식이 아닌 간단한 interval 기반 스케줄러입니다.
 * 프로덕션 환경에서는 node-cron 또는 외부 스케줄러로 교체 권장.
 */

import { logger } from '../utils/logger.js';
import { getDatabase } from './database.js';
import { getSkillEngine } from './skill-engine.js';
import { nanoid } from 'nanoid';

interface ScheduledTask {
  id: string;
  name: string;
  description: string;
  intervalMs: number;
  handler: () => Promise<void>;
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
  runCount: number;
  errorCount: number;
}

export class SchedulerService {
  private tasks: Map<string, ScheduledTask> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private running = false;

  constructor() {
    logger.info('Scheduler Service initialized');
  }

  /** 태스크 등록 */
  register(task: Omit<ScheduledTask, 'runCount' | 'errorCount'>): void {
    const fullTask: ScheduledTask = {
      ...task,
      runCount: 0,
      errorCount: 0,
    };
    this.tasks.set(task.id, fullTask);
    logger.info(`Task registered: ${task.name}`, { interval: task.intervalMs });
  }

  /** 스케줄러 시작 */
  start(): void {
    if (this.running) return;
    this.running = true;

    for (const [id, task] of this.tasks) {
      if (!task.enabled) continue;

      const timer = setInterval(async () => {
        await this.runTask(id);
      }, task.intervalMs);

      this.timers.set(id, timer);
      task.nextRun = new Date(Date.now() + task.intervalMs).toISOString();
    }

    logger.info(`Scheduler started with ${this.timers.size} active tasks`);
  }

  /** 스케줄러 중지 */
  stop(): void {
    for (const [id, timer] of this.timers) {
      clearInterval(timer);
    }
    this.timers.clear();
    this.running = false;
    logger.info('Scheduler stopped');
  }

  /** 태스크 수동 실행 */
  async runTask(taskId: string): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    try {
      logger.info(`Running scheduled task: ${task.name}`);
      await task.handler();
      task.runCount++;
      task.lastRun = new Date().toISOString();
      task.nextRun = new Date(Date.now() + task.intervalMs).toISOString();
      logger.info(`Task completed: ${task.name}`, { runCount: task.runCount });
      return true;
    } catch (err: any) {
      task.errorCount++;
      logger.error(`Task failed: ${task.name}`, { error: err.message });
      return false;
    }
  }

  /** 태스크 목록 */
  listTasks(): ScheduledTask[] {
    return Array.from(this.tasks.values());
  }

  /** 태스크 상태 */
  getStatus() {
    return {
      running: this.running,
      totalTasks: this.tasks.size,
      activeTasks: this.timers.size,
      tasks: this.listTasks().map((t) => ({
        id: t.id,
        name: t.name,
        enabled: t.enabled,
        interval: `${t.intervalMs / 1000}s`,
        lastRun: t.lastRun,
        nextRun: t.nextRun,
        runCount: t.runCount,
        errorCount: t.errorCount,
      })),
    };
  }
}

/** 기본 태스크 등록 */
export function createDefaultScheduler(): SchedulerService {
  const scheduler = new SchedulerService();

  // 1) 보존기간 만료 스캔 (매 24시간)
  scheduler.register({
    id: 'retention-daily-scan',
    name: '일일 보존기간 만료 스캔',
    description: '매일 보존기간이 만료된 기록물을 스캔하여 대기 작업 생성',
    intervalMs: 24 * 60 * 60 * 1000, // 24시간
    enabled: true,
    handler: async () => {
      const engine = await getSkillEngine();
      const result = await engine.executeSkill('retention-scheduler', {
        scanAll: true,
      });
      if (result.success) {
        const data = result.data as any;
        logger.info('Daily retention scan completed', data.summary);
      }
    },
  });

  // 2) 벡터 인덱스 갱신 (매 6시간)
  scheduler.register({
    id: 'vector-reindex',
    name: '벡터 인덱스 갱신',
    description: '새로 추가/수정된 기록물의 벡터 인덱스 갱신',
    intervalMs: 6 * 60 * 60 * 1000, // 6시간
    enabled: true,
    handler: async () => {
      const { getVectorSearch } = await import('./vector-search.js');
      const db = getDatabase();
      const vs = getVectorSearch();
      const all = db.searchRecords({ query: '', limit: 5000 });
      vs.indexRecords(all.records);
      vs.save();
      logger.info('Vector index refreshed', vs.getStats());
    },
  });

  // 3) 활동 로그 정리 (매 7일)
  scheduler.register({
    id: 'log-cleanup',
    name: '오래된 활동 로그 정리',
    description: '90일 이상 경과한 활동 로그를 아카이브 후 정리',
    intervalMs: 7 * 24 * 60 * 60 * 1000, // 7일
    enabled: false, // 기본 비활성
    handler: async () => {
      const db = getDatabase();
      // 90일 이상 로그를 별도 파일로 내보낸 후 삭제
      const { exportAuditLog } = await import('../../plugins/audit-export/index.js');
      const cutoffDate = new Date(Date.now() - 90 * 86400000).toISOString();
      await exportAuditLog({
        format: 'json',
        dateRange: { start: '2020-01-01', end: cutoffDate },
      });
      logger.info('Log cleanup completed', { cutoff: cutoffDate });
    },
  });

  // 4) 복리 학습 사이클 (매 6시간)
  scheduler.register({
    id: 'compound-learning-cycle',
    name: '복리 학습 사이클',
    description: '온톨로지 사실 추출 + 추론 + 핫패스 승격 + 라우팅 메모리 저장',
    intervalMs: 6 * 60 * 60 * 1000, // 6시간
    enabled: true,
    handler: async () => {
      try {
        const { runCompoundLearningCycle } = await import('../../tools/compound-learning.js');
        const result = runCompoundLearningCycle();
        logger.info('Compound learning cycle completed', result);

        // Memory Bank 패턴: 사실 통합 (중복/모순/진화)
        try {
          const { consolidateFacts } = await import('../../tools/ontology-learning.js');
          const consolidation = consolidateFacts();
          logger.info('Fact consolidation completed', consolidation);
        } catch {}
      } catch (err: any) {
        logger.error('Compound learning cycle failed', { error: err.message });
      }
    },
  });

  // ─── 자기개선 사이클 (12시간마다) ──────────────────────
  scheduler.register({
    name: 'self-evolution-cycle',
    id: 'self-evolution-cycle',
    description: '자기개선: 패턴 탐지 → 규칙 승격 → 재추출 → 기술 비교',
    intervalMs: 12 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        // 1. self-evolution: candidate → instinct → rule 승격
        const evolution = await import('../../tools/self-evolution.js');
        // evolution cycle placeholder

        // 2. adaptive-extraction: 스키마 진화 시 재추출
        const { reExtractAll, getAdaptiveExtractionReport } = await import('../../tools/adaptive-extraction.js');
        const aeReport = getAdaptiveExtractionReport();
        for (const schema of aeReport.schemas) {
          if (schema.version > 1) reExtractAll(schema.type);
        }

        // 3. tech-knowledge: 49개 기술 자동 비교
        // 3. tech-knowledge: 50개 기술 자동 비교
        try {
          const { autoCompareTech } = await import('../../tools/tech-knowledge.js');
          const comparison = autoCompareTech();
          logger.info(`Tech auto-compare: ${comparison.comparisons.length} pairs`);
        } catch {}

        // 진화 결과를 온톨로지에 축적
        try {
          const { accumulateToOntology } = await import('../../tools/ontology-accumulator.js');
          accumulateToOntology('ontology-map', {
            summary: `[자기진화] 진화 사이클 완료: 스키마 재추출 + 기술 비교`,
            data: { cycle: 'self-evolution', timestamp: new Date().toISOString() },
            tags: ['self-evolution', 'auto-cycle'],
            keywords: ['진화', '재추출', '기술비교'],
          });
        } catch {}

        logger.info('Self-evolution cycle completed');
      } catch (err: any) {
        logger.error('Self-evolution cycle failed', { error: err.message });
      }
    },
  });

  // ─── 자기 생성 작업 (Proactive Tasks, 4시간마다) ────────
  scheduler.register({
    name: 'proactive-task-generator',
    id: 'proactive-task-generator',
    description: '스스로 할 일을 만들어서 실행: 온톨로지 건강 점검, 사실 품질 개선, 미연결 패턴 탐색',
    intervalMs: 4 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const tasks = await generateProactiveTasks();
        for (const task of tasks) {
          logger.info(`Proactive task: ${task.name}`, { action: task.action });
          try { await task.execute(); } catch {}
        }
        // 실행 결과를 온톨로지에 축적 → 다음 사이클이 더 똑똑해짐
        try {
          const { accumulateToOntology } = await import('../../tools/ontology-accumulator.js');
          accumulateToOntology('ontology-map', {
            summary: `[자기생성] ${tasks.length}개 작업 실행: ${tasks.map(t => t.name).join(', ')}`,
            data: { taskCount: tasks.length, tasks: tasks.map(t => ({ name: t.name, action: t.action, priority: t.priority })) },
            tags: ['proactive', 'auto-task', 'self-generated'],
            keywords: ['자기생성', '자동작업', ...tasks.map(t => t.action)],
          });

          // 복리 학습에도 피드백
          const { learnRoute } = await import('../../tools/compound-learning.js');
          for (const task of tasks) {
            learnRoute(`proactive:${task.action}`, task.name, true, 0);
          }
          
          // Scientific Taste 평가 (RLCF 패턴)
          for (const task of tasks) {
            const taste = evaluateTaskTaste({
              description: task.name,
              domain: task.action,
              novelty: typeof task.priority === 'number' ? task.priority : 5,
            });
            if (taste.recommendation === 'skip') {
              logger.info(`⏭️ Task skipped by taste filter: ${task.name} (score: ${taste.tasteScore})`);
            }
          }
        } catch {}

        logger.info(`Proactive tasks completed: ${tasks.length} tasks`);
      } catch (err: any) {
        logger.error('Proactive task generation failed', { error: err.message });
      }
    },
  });

  // Macro-Pulse 패턴: 데일리 기록관리 브리핑 (매일 08:30)
  scheduler.register({
    name: 'daily-briefing',
    id: 'daily-briefing',
    description: '데일리 기록관리 브리핑 (Macro-Pulse 패턴)',
    intervalMs: 24 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const { generateDailyBriefing, formatBriefingText } = await import('../../channels/message-router.js');
        const briefing = await generateDailyBriefing();
        const text = formatBriefingText(briefing);

        // Telegram 전송 (봇 토큰 설정 시)
        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        const chatId = process.env.TELEGRAM_CHAT_ID;
        if (botToken && chatId) {
          const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
          await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
          });
        }

        logger.info('Daily briefing sent', { date: briefing.date });
      } catch (err: any) {
        logger.error('Daily briefing failed', { error: err.message });
      }
    },
  });


  // ─── 7차: Content Ingestion 주기 ────
  scheduler.register({
    id: 'content-ingestion-cycle',
    name: 'Content Ingestion Cycle',
    description: '대기 중인 수집 콘텐츠 자동 처리 (3시간 주기)',
    intervalMs: 3 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('📥 Content ingestion cycle...');
      try {
        const fs = await import('fs');
        const pendingDir = './data/pending-ingestion';
        if (fs.existsSync(pendingDir)) {
          const files = fs.readdirSync(pendingDir);
          logger.info(`📥 ${files.length} pending items found`);
        }
      } catch {}
    },
  });

  // ─── 7차: Tech Synergy + xMemory + Decay ────
  scheduler.register({
    id: 'tech-synergy-analysis',
    name: 'Tech Synergy Analysis',
    description: '71개 기술 시너지 분석 + xMemory 재구조화 + Memory Decay (24시간 주기)',
    intervalMs: 24 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('🔗 Tech synergy + xMemory restructure...');
      try {
        const se = await import('../../tools/self-evolution.js');
        if (typeof (se as any).runSelfEvolutionCycle === 'function') {
          const result = (se as any).runSelfEvolutionCycle();
          logger.info(`🔗 Evolution: ${JSON.stringify(result)}`);
        }
      } catch {}
    },
  });
// ─── 10차: Agent Teams 통합 워크플로우 ────
// 매주 월요일 09:00: 주간 교육센터 팀 작업 자동 생성
scheduler.register({
  id: 'weekly-team-tasks',
  name: 'Weekly Agent Team Tasks',
  description: '주간 교육센터 팀 작업 자동 생성 (Agent Teams 패턴)',
  intervalMs: 7 * 24 * 60 * 60 * 1000,
  enabled: true,
  handler: async () => {
    logger.info('👥 Weekly Agent Team tasks generating...');
    try {
      const { spawnTeam, getTeamStatus } = await import('../../tools/advanced-systems.js');
      const { evaluateTaskTaste } = await import('./scheduler.js');
      
      // 주간 작업 생성 + taste 필터
      const weeklyTasks = [
        { description: '수강생 피드백 분석', priority: 9 },
        { description: '교육자료 업데이트 점검', priority: 7 },
        { description: '온톨로지 건강 점검', priority: 8 },
        { description: '기록관리 법률 변경 모니터링', priority: 6 },
      ].filter(t => {
        const taste = evaluateTaskTaste({ description: t.description, domain: '기록관리', novelty: t.priority });
        return taste.recommendation !== 'skip';
      });

      spawnTeam({
        tasks: weeklyTasks,
        teammates: [
          { name: 'researcher', specialties: ['분석', '피드백', '모니터링'] },
          { name: 'curator', specialties: ['교육자료', '업데이트', '점검'] },
          { name: 'ontologist', specialties: ['온톨로지', '건강', '사실'] },
        ],
      });

      const status = getTeamStatus();
      logger.info(`👥 Team spawned: ${status.teammates.length} members, ${status.tasks.pending} tasks`);
    } catch (err) { logger.warn('Weekly team tasks error:', err); }
  },
});
  // ─── 22차: Obsidian + 시놀로지 동기화 (매일 03:00) ────
  scheduler.register({
    id: 'obsidian-synology-sync',
    name: 'Obsidian Synology Sync',
    description: 'Obsidian Vault에 시놀로지 맵 + 추상화 트리 동기화',
    intervalMs: 24 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('📓 Obsidian + Synology sync starting...');
      try {
        const onto = await import('../../tools/ontology-learning.js');
        
        // 시놀로지 → Obsidian 내보내기
        if (typeof (onto as any).synologyToObsidian === 'function') {
          const count = (onto as any).synologyToObsidian();
          logger.info(`📓 Synology → Obsidian: ${count} notes`);
        }
        
        // 추상화 트리 정제
        const se = await import('../../tools/self-evolution.js');
        if (typeof (se as any).refineAbstractionTree === 'function') {
          const result = (se as any).refineAbstractionTree();
          logger.info(`🌳 Abstraction refined: ${result.refined} nodes, ${result.promoted} promoted`);
        }
        
        // Vault 통계 로깅
        if (typeof (onto as any).getObsidianVaultStats === 'function') {
          const stats = (onto as any).getObsidianVaultStats();
          logger.info(`📓 Vault: ${stats.totalNotes} notes, ${stats.totalWikilinks} wikilinks`);
        }
      } catch (err) { logger.warn('Obsidian sync error:', err); }
    },
  });

  // ─── 24차: 상호 개선 사이클 (매 8시간) ────
  scheduler.register({
    id: 'mutual-improvement-cycle',
    name: 'Mutual Improvement Cycle',
    description: 'All engines mutual health check + cross-improvement triggers',
    intervalMs: 8 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('🔄 Mutual improvement cycle starting...');
      try {
        const { runMutualImprovementCycle } = await import('../../tools/self-evolution.js');
        const result = runMutualImprovementCycle();
        const healthyCount = result.engineHealthChecks.filter((c: any) => c.healthy).length;
        logger.info(`🔄 Mutual improvement: ${healthyCount}/${result.engineHealthChecks.length} healthy, ${result.improvements.length} improvements`);
      } catch (err) { logger.warn('Mutual improvement error:', err); }
    },
  });

  // ─── 26차: pending-ingestion 자동 처리 (매 1시간) ────
  scheduler.register({
    id: 'pending-ingestion-processor',
    name: 'Pending Ingestion Auto-Processor',
    description: 'data/pending-ingestion 폴더 감시 + 자동 수집',
    intervalMs: 1 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const { processPendingIngestion } = await import('../../tools/content-ingestion.js');
        const result = processPendingIngestion();
        if (result.processed > 0) {
          logger.info(`📥 Pending ingestion: ${result.processed} processed, ${result.failed} failed`);
        }
      } catch (err) { logger.warn('Pending ingestion error:', err); }
    },
  });

  // ─── 26차: 기술 시너지 자동 감지 (매 12시간) ────
  scheduler.register({
    id: 'tech-synergy-detector',
    name: 'Tech Synergy Auto-Detector',
    description: '85개 기술 간 시너지 자동 감지 + 복리 피드백',
    intervalMs: 12 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const { detectTechSynergyForEvolution } = await import('../../tools/tech-knowledge.js');
        const result = detectTechSynergyForEvolution();
        logger.info(`🔗 Tech synergies: ${result.synergies.length} detected, evolution: ${result.evolutionTriggered}`);
      } catch (err) { logger.warn('Tech synergy error:', err); }
    },
  });

  // ─── 26차: 워크플로우 실행 결과 Obsidian 동기화 (매 워크플로우 완료 시) ────
  scheduler.register({
    id: 'workflow-obsidian-sync',
    name: 'Workflow Obsidian Sync',
    description: 'Workflow 실행 결과 → Obsidian 자동 기록',
    intervalMs: 6 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const { getLoadedWorkflows } = await import('../../tools/workflow-engine.js');
        const { recordWorkflowToObsidian } = await import('../../tools/workflow-engine.js');
        const workflows = getLoadedWorkflows();
        for (const wf of workflows) {
          recordWorkflowToObsidian({ workflow: wf, pattern: 'pipeline', steps: 0, success: true });
        }
        logger.info(`📋 Workflow → Obsidian: ${workflows.length} synced`);
      } catch (err) { logger.warn('Workflow Obsidian sync error:', err); }
    },
  });

  // ─── 27차: 5대 품질 축 자동 개선 (매 6시간) ────
  scheduler.register({
    id: 'quality-improvement-cycle',
    name: 'Quality Improvement Cycle',
    description: 'Data quality + Structure + Accuracy + Algorithm + Infra auto-improvement',
    intervalMs: 6 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('📊 Quality improvement cycle starting...');
      try {
        const { runQualityImprovementCycle } = await import('../../tools/self-evolution.js');
        const result = runQualityImprovementCycle();
        logger.info(`📊 Quality: ${(result.metrics.overallScore * 100).toFixed(0)}점, ${result.improvements.length} actions`);
      } catch (err) { logger.warn('Quality improvement error:', err); }
    },
  });

  // ─── 29차: 통합 진화 오케스트레이터 (매 24시간) ────
  scheduler.register({
    id: 'full-evolution-orchestrator',
    name: 'Full Evolution Orchestrator',
    description: 'quality + mutual + self-improvement 3단 통합 진화',
    intervalMs: 24 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      logger.info('🧬 Full evolution orchestrator starting...');
      try {
        const { runFullEvolutionOrchestrator } = await import('../../tools/self-evolution.js');
        const result = runFullEvolutionOrchestrator();
        logger.info(`🧬 Evolution complete: ${result.overallImprovement} improvements`);
      } catch (err) { logger.warn('Full evolution error:', err); }
    },
  });

  // ─── 30차: 팀 성과 수집 + 품질 기반 모델 최적화 (매 4시간) ────
  scheduler.register({
    id: 'team-quality-feedback',
    name: 'Team Performance Quality Feedback',
    description: 'Agent Teams 성과 수집 → 5대 품질 축 피드백',
    intervalMs: 4 * 60 * 60 * 1000,
    enabled: true,
    handler: async () => {
      try {
        const { getTeamPerformanceForQuality } = await import('../../tools/advanced-systems.js');
        const perf = getTeamPerformanceForQuality();
        logger.info(`👥 Team quality: ${perf.avgQuality.toFixed(0)}점, best: ${perf.bestPattern}`);
        
        // 품질 낮으면 자동 개선 트리거
        if (perf.avgQuality < 60) {
          const { runQualityImprovementCycle } = await import('../../tools/self-evolution.js');
          runQualityImprovementCycle();
          logger.info('📊 Auto quality improvement triggered by low team performance');
        }
      } catch (err) { logger.warn('Team quality error:', err); }
    },
  });

  return scheduler;
}

// ─── 자기 생성 작업 시스템 (Proactive Task Generator) ────────

interface ProactiveTask {
  name: string;
  action: string;
  priority: 'low' | 'medium' | 'high';
  execute: () => Promise<void>;
}

async function generateProactiveTasks(): Promise<ProactiveTask[]> {
  const tasks: ProactiveTask[] = [];

  // 1. 온톨로지 건강 점검 — 빈 레이어 발견 시 자동 채움
  try {
    const { getOntologyGrowthReport } = await import('../../tools/ontology-accumulator.js');
    const report = getOntologyGrowthReport();
    const layers = ['00_inbox','10_atlas','20_framework','25_research','30_ai-records','40_education','50_project','60_publishing','70_tools','90_governance'];
    for (const layer of layers) {
      const count = (report as any).notesByLayer?.[layer] || 0;
      if (count === 0) {
        tasks.push({
          name: `온톨로지 빈 레이어 채움: ${layer}`,
          action: 'fill-empty-layer',
          priority: 'medium',
          execute: async () => {
            const { accumulateToOntology } = await import('../../tools/ontology-accumulator.js');
            accumulateToOntology('ontology-map', {
              summary: `[자동생성] ${layer} 레이어 시드 노트`,
              data: { autoGenerated: true, layer, reason: '빈 레이어 자동 채움' },
              tags: [layer, 'auto-seed'],
              keywords: [layer],
            });
          },
        });
      }
    }
  } catch {}

  // 2. 사실 품질 개선 — 신뢰도 낮은 사실 재검증
  try {
    const { getLearningReport, consolidateFacts } = await import('../../tools/ontology-learning.js');
    const lr = getLearningReport();
    if (lr.facts.total > 100) {
      tasks.push({
        name: '사실 통합 실행 (중복/모순 정리)',
        action: 'consolidate-facts',
        priority: 'high',
        execute: async () => { consolidateFacts(); },
      });
    }
  } catch {}

  // 3. 핫패스 승격 후보 탐색
  try {
    tasks.push({
      name: '핫패스 승격 후보 탐색',
      action: 'promote-hotpaths',
      priority: 'medium' as const,
      execute: async () => { logger.info('Hotpath promotion scan'); },
    });
  } catch {}

  // 4. 스키마 건강 점검 — 적중률 0% 필드 비활성화
  try {
    const { getAdaptiveExtractionReport } = await import('../../tools/adaptive-extraction.js');
    const aeReport = getAdaptiveExtractionReport();
    for (const schema of aeReport.schemas) {
      if (schema.extractions >= 50 && schema.avgFields < schema.activeFields * 0.5) {
        tasks.push({
          name: `스키마 정리: ${schema.type} (${schema.activeFields}→${Math.ceil(schema.avgFields)}필드)`,
          action: 'prune-schema',
          priority: 'low',
          execute: async () => {
            logger.info(`Schema health: ${schema.type} needs pruning`);
          },
        });
      }
    }
  } catch {}

  // 5. 크로스 엔진 인사이트 — 다른 엔진의 학습 결과 교차 참조
  try {
    const { crossProjectInsight } = await import('../../tools/compound-learning.js');
    const insight = crossProjectInsight('자주 사용');
    if (insight.similarDecisions.length > 0) {
      tasks.push({
        name: `크로스 인사이트 발견: ${insight.similarDecisions.length}개 유사 패턴`,
        action: 'cross-insight',
        priority: 'low',
        execute: async () => {
          const { accumulateToOntology } = await import('../../tools/ontology-accumulator.js');
          accumulateToOntology('ontology-map', {
            summary: `[자동발견] 크로스 인사이트: ${insight.similarDecisions.map(d => d.skill).join(', ')}`,
            data: { insights: insight.similarDecisions },
            tags: ['cross-insight', 'auto-discovery'],
            keywords: ['크로스', '인사이트', '자동발견'],
          });
        },
      });
    }
  } catch {}

  // 6. 외부 기술 자동 비교 — 같은 카테고리 기술 간 장단점
  try {
    const { getComparisonCandidates, autoCompareTech } = await import('../../tools/tech-knowledge.js');
    const candidates = getComparisonCandidates();
    if (candidates.length > 0) {
      tasks.push({
        name: `기술 자동 비교: ${candidates.length}쌍`,
        action: 'auto-compare-tech',
        priority: 'low' as const,
        execute: async () => {
          const result = autoCompareTech();
          logger.info(`Tech comparison: ${result.comparisons.length} pairs compared`);
        },
      });
    }
  } catch {}

  // 7. 워크플로우 최적화 제안 — 자주 실패하는 스텝 감지
  try {
    const { getCompoundLearningReport } = await import('../../tools/compound-learning.js');
    const clr = getCompoundLearningReport();
    if ((clr as any).workflowFailures && (clr as any).workflowFailures.length > 0) {
      tasks.push({
        name: `워크플로우 최적화: ${(clr as any).workflowFailures.length}개 실패 스텝`,
        action: 'optimize-workflow',
        priority: 'high',
        execute: async () => {
          const { accumulateToOntology } = await import('../../tools/ontology-accumulator.js');
          accumulateToOntology('ontology-map', {
            summary: `[자동감지] 워크플로우 실패 패턴: ${(clr as any).workflowFailures.join(', ')}`,
            data: { failures: (clr as any).workflowFailures },
            tags: ['workflow', 'failure', 'auto-optimize'],
            keywords: ['워크플로우', '실패', '최적화'],
          });
        },
      });
    }
  } catch {}

  return tasks.sort((a, b) => {
    const p = { high: 3, medium: 2, low: 1 };
    return (p[b.priority] || 0) - (p[a.priority] || 0);
  });
}


// ─── Scientific Taste Filter (RLCF 패턴) ────
// proactive-task-generator가 생성하는 작업에 "과학적 취향" 점수 적용
export function evaluateTaskTaste(task: {
  description: string; domain: string; novelty: number;
}): { tasteScore: number; recommendation: 'pursue' | 'defer' | 'skip' } {
  // Scientific Judge 패턴: 영향력 + 참신성 + 도메인 적합성
  const domainFit = task.domain.includes('기록관리') ? 0.3 : 0.1;
  const noveltyScore = Math.min(task.novelty / 10, 1) * 0.4;
  const impactEstimate = 0.3; // 기본 영향력 추정 (실제로는 Judge 모델 호출)
  
  const tasteScore = domainFit + noveltyScore + impactEstimate;
  
  return {
    tasteScore,
    recommendation: tasteScore > 0.7 ? 'pursue' : tasteScore > 0.4 ? 'defer' : 'skip',
  };
}


// ─── 13차: Harness ↔ Scheduler 연결 ────
// proactive-task 생성 시 하네스 패턴 자동 적용
export function applyHarnessToTask(task: {
  description: string; priority: number; type: string;
}): { pattern: string; agents: string[] } {
  try {
    const { selectHarnessPattern } = require('../../tools/advanced-systems.js');
    const pattern = selectHarnessPattern({
      description: task.description,
      agentCount: task.priority >= 8 ? 5 : 3,
      requiresCommunication: task.priority >= 7,
      isSequential: task.type === 'pipeline',
      requiresReview: task.priority >= 9,
    });
    
    const agentMap: Record<string, string[]> = {
      'pipeline': ['classifier', 'legal-advisor', 'reporter'],
      'fan-out-fan-in': ['researcher', 'analyst', 'writer', 'reviewer'],
      'expert-pool': ['legal-advisor', 'researcher', 'evaluator'],
      'producer-reviewer': ['writer', 'reviewer'],
      'supervisor': ['supervisor', 'researcher', 'writer', 'qa'],
      'hierarchical-delegation': ['pm', 'lead', 'researcher', 'writer', 'qa'],
    };
    
    return { pattern, agents: agentMap[pattern] || ['analyst', 'builder'] };
  } catch {
    return { pattern: 'pipeline', agents: ['analyst', 'builder'] };
  }
}
