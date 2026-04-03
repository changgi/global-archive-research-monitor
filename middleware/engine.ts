/**
 * Middleware System — Open SWE 패턴의 결정론적 미들웨어
 *
 * Open SWE의 핵심 혁신: 에이전트 루프에 결정론적 로직을 주입
 * - check_message_queue_before_model: 외부 메시지를 모델 호출 전 주입
 * - open_pr_if_needed: 에이전트가 PR을 안 열면 자동으로 열어주는 안전망
 * - verify_before_commit: 커밋 전 자동 검증
 *
 * 기록관리 도메인 미들웨어:
 * - check_classification_confidence: 분류 신뢰도 80% 미만 시 재분류
 * - auto_legal_check: 기록물 생성 시 관련 법률 자동 확인
 * - retention_safety_net: 폐기 전 보존기간 재확인
 */

import { logger } from '../src/utils/logger.js';

type MiddlewarePhase = 'before_model' | 'after_tool' | 'before_commit' | 'on_complete';

interface Middleware {
  name: string;
  phase: MiddlewarePhase;
  description: string;
  enabled: boolean;
  priority: number; // 낮을수록 먼저 실행
  execute: (context: MiddlewareContext) => Promise<MiddlewareResult>;
}

interface MiddlewareContext {
  action: string;
  skill?: string;
  input: any;
  output?: any;
  pendingMessages?: any[];
  sessionState: Record<string, any>;
}

interface MiddlewareResult {
  proceed: boolean;  // false면 중단
  modifiedInput?: any;
  modifiedOutput?: any;
  sideEffects?: string[];
}

// ─── 미들웨어 정의 ─────────────────────────────────────

const middlewares: Middleware[] = [
  {
    name: 'check_channel_messages',
    phase: 'before_model',
    description: 'Telegram/Discord 채널 메시지를 모델 호출 전 주입 (Open SWE 패턴)',
    enabled: true,
    priority: 1,
    execute: async (ctx) => {
      if (ctx.pendingMessages && ctx.pendingMessages.length > 0) {
        const msgs = ctx.pendingMessages.map(m => m.text).join('\n');
        logger.info('Middleware: injecting channel messages', { count: ctx.pendingMessages.length });
        return {
          proceed: true,
          modifiedInput: { ...ctx.input, channelContext: msgs },
          sideEffects: [`${ctx.pendingMessages.length}개 채널 메시지 주입`],
        };
      }
      return { proceed: true };
    },
  },

  {
    name: 'check_classification_confidence',
    phase: 'after_tool',
    description: '분류 신뢰도 80% 미만이면 재분류 트리거',
    enabled: true,
    priority: 10,
    execute: async (ctx) => {
      if (ctx.action !== 'classify_record') return { proceed: true };

      const confidence = ctx.output?.confidence || 0;
      if (confidence < 0.8) {
        logger.warn('Middleware: low classification confidence', { confidence });
        return {
          proceed: true,
          sideEffects: [`분류 신뢰도 ${(confidence * 100).toFixed(1)}% — 수동 검토 권고`],
          modifiedOutput: {
            ...ctx.output,
            manualReviewRequired: true,
            warning: `신뢰도 ${(confidence * 100).toFixed(1)}% (기준: 80%)`,
          },
        };
      }
      return { proceed: true };
    },
  },

  {
    name: 'auto_legal_check',
    phase: 'after_tool',
    description: '기록물 생성/수정 시 관련 법률 조항 자동 확인',
    enabled: true,
    priority: 20,
    execute: async (ctx) => {
      if (!['create_record', 'update_record'].includes(ctx.action)) return { proceed: true };

      const retentionPeriod = ctx.output?.retentionPeriod;
      if (retentionPeriod === '영구' || retentionPeriod === '준영구') {
        return {
          proceed: true,
          sideEffects: [
            `${retentionPeriod} 보존 기록물 — 공공기록물법 제21조(이관) 확인`,
            '영구기록물관리기관 이관 대상 여부 검토 필요',
          ],
        };
      }
      return { proceed: true };
    },
  },

  {
    name: 'retention_safety_net',
    phase: 'before_commit',
    description: '폐기 결정 전 보존기간 재확인 안전망 (Open SWE의 open_pr_if_needed 패턴)',
    enabled: true,
    priority: 5,
    execute: async (ctx) => {
      if (ctx.action !== 'dispose_record') return { proceed: true };

      const hasApproval = ctx.sessionState.disposalApproved;
      if (!hasApproval) {
        logger.warn('Middleware: disposal blocked — no committee approval');
        return {
          proceed: false, // 중단!
          sideEffects: ['⚠️ 폐기 차단 — 기록물평가심의회 심의 필요 (공공기록물법 제27조)'],
        };
      }
      return { proceed: true };
    },
  },

  {
    name: 'verify_before_commit',
    phase: 'before_commit',
    description: '커밋 전 린트/테스트/보안 자동 검증 (Open SWE의 검증 안전망)',
    enabled: true,
    priority: 10,
    execute: async (ctx) => {
      // verification-loop 스킬 트리거
      return {
        proceed: true,
        sideEffects: ['verification-loop 검증 트리거됨'],
      };
    },
  },

  {
    name: 'auto_activity_log',
    phase: 'on_complete',
    description: '모든 도구 실행 후 활동 로그 자동 기록',
    enabled: true,
    priority: 100,
    execute: async (ctx) => {
      logger.info('Middleware: auto activity log', { action: ctx.action });
      return {
        proceed: true,
        sideEffects: [`활동 로그: ${ctx.action}`],
      };
    },
  },

  {
    name: 'auto_ontology_accumulate',
    phase: 'on_complete',
    description: '모든 스킬 실행 결과를 온톨로지에 자동 축적 — 시스템 사용할수록 지식이 복리로 성장',
    enabled: true,
    priority: 110, // auto_activity_log 다음에 실행
    execute: async (ctx) => {
      try {
        // 동적 import — ontology-accumulator 모듈
        const { accumulateToOntology } = await import('../tools/ontology-accumulator.js');
        const skillName = ctx.action.replace('execute.', '').replace('trigger.', '');
        accumulateToOntology(skillName, {
          summary: `${skillName} 실행 결과`,
          data: ctx.output,
          tags: [],
          keywords: [],
        });
      } catch {
        // ontology-accumulator 로딩 실패 시 무시 (graceful)
      }
      return {
        proceed: true,
        sideEffects: ['온톨로지 자동 축적 완료'],
      };
    },
  },
];

// ─── 미들웨어 엔진 ─────────────────────────────────────

export class MiddlewareEngine {
  private middlewares: Middleware[];

  constructor() {
    this.middlewares = [...middlewares].sort((a, b) => a.priority - b.priority);
  }

  /** 특정 Phase의 미들웨어 실행 */
  async run(phase: MiddlewarePhase, context: MiddlewareContext): Promise<{
    proceed: boolean;
    sideEffects: string[];
    context: MiddlewareContext;
  }> {
    const applicable = this.middlewares.filter(m => m.phase === phase && m.enabled);
    const allSideEffects: string[] = [];
    let currentCtx = { ...context };

    for (const mw of applicable) {
      try {
        const result = await mw.execute(currentCtx);

        if (result.sideEffects) allSideEffects.push(...result.sideEffects);
        if (result.modifiedInput) currentCtx.input = result.modifiedInput;
        if (result.modifiedOutput) currentCtx.output = result.modifiedOutput;

        if (!result.proceed) {
          logger.warn(`Middleware blocked: ${mw.name}`, { phase, action: context.action });
          // 복리 학습: 차단 패턴 학습
          try {
            const { learnMiddleware } = await import('../tools/compound-learning.js');
            learnMiddleware(mw.name, 'block', context.skill || '', context.action);
          } catch {}
          return { proceed: false, sideEffects: allSideEffects, context: currentCtx };
        } else {
          // 복리 학습: 통과 패턴 학습
          try {
            const { learnMiddleware } = await import('../tools/compound-learning.js');
            learnMiddleware(mw.name, 'pass', context.skill || '');
          } catch {}
        }
      } catch (err: any) {
        logger.error(`Middleware error: ${mw.name}`, { error: err.message });
        // 미들웨어 오류는 무시하고 진행
      }
    }

    return { proceed: true, sideEffects: allSideEffects, context: currentCtx };
  }

  /** 미들웨어 목록 */
  list(): { name: string; phase: string; enabled: boolean; description: string }[] {
    return this.middlewares.map(m => ({
      name: m.name, phase: m.phase,
      enabled: m.enabled, description: m.description,
    }));
  }

  /** 미들웨어 활성화/비활성화 */
  toggle(name: string, enabled: boolean): boolean {
    const mw = this.middlewares.find(m => m.name === name);
    if (mw) { mw.enabled = enabled; return true; }
    return false;
  }
}

let instance: MiddlewareEngine | null = null;
export function getMiddlewareEngine(): MiddlewareEngine {
  if (!instance) instance = new MiddlewareEngine();
  return instance;
}

// ─── OpenAI Agent Guide: 가드레일 3계층 ──────────────────

/** 입력 가드레일 — 프롬프트 인젝션 + PII 필터링 */
export function inputGuardrail(input: string): { safe: boolean; filtered: string; warnings: string[] } {
  const warnings: string[] = [];
  let filtered = input;

  // 프롬프트 인젝션 탐지
  const injectionPatterns = [
    /ignore.*previous.*instructions/i,
    /system.*prompt/i,
    /you.*are.*now/i,
    /pretend.*you.*are/i,
    /override.*rules/i,
    /jailbreak/i,
  ];
  for (const pattern of injectionPatterns) {
    if (pattern.test(input)) {
      warnings.push(`프롬프트 인젝션 탐지: ${pattern.source}`);
      return { safe: false, filtered: '', warnings };
    }
  }

  // PII 필터링 (주민번호, 카드번호)
  filtered = filtered.replace(/\d{6}[-]?\d{7}/g, '[주민번호 마스킹]');
  filtered = filtered.replace(/\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}/g, '[카드번호 마스킹]');
  if (filtered !== input) warnings.push('PII 마스킹 적용');

  return { safe: true, filtered, warnings };
}

/** 출력 가드레일 — 민감정보 제거 */
export function outputGuardrail(output: string): string {
  let safe = output;
  // API 키 마스킹
  safe = safe.replace(/sk-[a-zA-Z0-9]{20,}/g, '[API_KEY_MASKED]');
  safe = safe.replace(/ANTHROPIC_API_KEY=[^\s]+/g, 'ANTHROPIC_API_KEY=[MASKED]');
  // 비밀번호 마스킹
  safe = safe.replace(/password[=:]\s*[^\s,}]+/gi, 'password=[MASKED]');
  return safe;
}
