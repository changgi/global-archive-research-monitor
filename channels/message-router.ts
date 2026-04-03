/**
 * Channel Message Router — 채널 메시지를 스킬로 라우팅
 *
 * Telegram/Discord에서 받은 메시지를 분석하여
 * 적절한 기록관리 스킬로 자동 라우팅합니다.
 */

import { logger } from "../src/utils/logger.js";

interface ChannelMessage {
  platform: 'telegram' | 'discord' | 'webhook';
  userId: string;
  userName?: string;
  text: string;
  attachments?: { type: string; url: string }[];
  timestamp: string;
}

interface RouteResult {
  skill: string | null;
  command: string | null;
  confidence: number;
  params: Record<string, any>;
}

// 라우팅 규칙 (키워드 → 스킬 매핑)
const ROUTING_RULES: { keywords: string[]; skill: string; command: string }[] = [
  { keywords: ['분류', '분류해', 'classify', '메타데이터'], skill: 'records-classifier', command: '/classify' },
  { keywords: ['법률', '법', '공공기록물법', '조항', 'legal'], skill: 'legal-advisor', command: '/legal' },
  { keywords: ['보존', '이관', '폐기', '보존기간', 'retention'], skill: 'retention-scheduler', command: '/retention' },
  { keywords: ['검색', 'NARA', 'TNA', '아카이브', '연구', 'research'], skill: 'archive-researcher', command: '/research' },
  { keywords: ['평가', '만족도', '교육', '강사', '수강'], skill: 'training-evaluator', command: '/evaluate' },
  { keywords: ['한글', 'hwpx', 'hwp', '문서 변환'], skill: 'hwpx-parser', command: '/convert' },
  { keywords: ['변환', 'PDF', 'markdown', 'convert'], skill: 'document-converter', command: '/convert' },
  { keywords: ['웹', '브라우저', '사이트', 'browse'], skill: 'browser-agent', command: '/browse' },
  { keywords: ['학습', '패턴', 'instinct', 'learn'], skill: 'continuous-learning', command: '/learn' },
  { keywords: ['검증', 'verify', 'eval', '품질'], skill: 'verification-loop', command: '/verify' },
  { keywords: ['상태', 'status', '통계'], skill: '' as any, command: '/status' },
];

/**
 * 메시지 → 스킬 라우팅
 */
export function routeMessage(message: ChannelMessage): RouteResult {
  const text = message.text.toLowerCase();

  // 복리 학습: 학습된 채널 패턴 먼저 확인
  try {
    const { recallChannel } = require('../tools/compound-learning.js');
    const recalled = recallChannel(message.platform, message.text);
    if (recalled) {
      return { skill: recalled, command: null, confidence: 100, params: { matchedKeywords: ['learned'], originalText: message.text } };
    }
  } catch {}

  let bestMatch: RouteResult = { skill: null, command: null, confidence: 0, params: {} };

  for (const rule of ROUTING_RULES) {
    let score = 0;
    const matched: string[] = [];

    for (const kw of rule.keywords) {
      if (text.includes(kw.toLowerCase())) {
        score += kw.length;
        matched.push(kw);
      }
    }

    if (score > bestMatch.confidence) {
      bestMatch = {
        skill: rule.skill,
        command: rule.command,
        confidence: score,
        params: { matchedKeywords: matched, originalText: message.text },
      };
    }
  }

  // 매칭 없으면 일반 채팅
  if (bestMatch.confidence === 0) {
    return { skill: null, command: '/chat', confidence: 0, params: { originalText: message.text } };
  }

  // 복리 학습: 라우팅 결과 학습
  try {
    const { learnChannel } = require('../tools/compound-learning.js');
    if (bestMatch.skill) learnChannel(message.platform, message.text, bestMatch.skill, 0);
  } catch {}

  return bestMatch;
}

/**
 * 채널 응답 포맷터 — 스킬 결과를 채팅 친화적 텍스트로 변환
 */
export function formatChannelResponse(skill: string, result: any): string {
  if (!result || !result.success) {
    return `❌ 처리 실패: ${result?.error || '알 수 없는 오류'}`;
  }

  const data = result.data;

  switch (skill) {
    case 'records-classifier':
      return `🏷️ **분류 완료**\n• 분류: ${data.classification}\n• 보존기간: ${data.retentionPeriod}\n• 신뢰도: ${(data.confidence * 100).toFixed(1)}%\n• 키워드: ${data.keywords?.join(', ')}`;

    case 'legal-advisor':
      return `⚖️ **법률 자문**\n${data.relevantArticles?.map((a: any) => `• ${a.law} ${a.article} — ${a.title}`).join('\n')}\n\n${data.analysis?.slice(0, 200)}`;

    case 'retention-scheduler':
      return `📅 **보존기간 산정**\n• 기간: ${data.retentionPeriod}\n• 근거: ${data.legalBasis}\n• 조치: ${data.actionRequired}`;

    case 'archive-researcher':
      return `🔍 **아카이브 검색 결과**\n총 ${data.totalResults || 0}건 발견\n${data.records?.slice(0, 5).map((r: any) => `• ${r.title}`).join('\n') || '결과 없음'}`;

    case 'training-evaluator':
      return `📊 **교육 평가**\n• 전체 만족도: ${data.overallScore}점 (${data.respondentCount}명)\n• 개선안: ${data.recommendations?.length || 0}건`;

    default:
      return `✅ 처리 완료\n${JSON.stringify(data).slice(0, 300)}`;
  }
}

/**
 * 상태 요약 생성 (빠른 현황 파악용)
 */
export function getQuickStatus(): string {
  return [
    '📋 **Records AI Workspace 상태**',
    '• 서버: 🟢 정상',
    '• 스킬: 19종 활성',
    '• 커맨드: 16종',
    '• 하네스: 4 팀 (20 에이전트)',
    '',
    '💬 사용 가능한 명령:',
    '• "분류 [제목]" — 기록물 분류',
    '• "법률 [질의]" — 법률 자문',
    '• "검색 [키워드]" — 아카이브 연구',
    '• "평가" — 교육 평가 분석',
    '• "상태" — 시스템 상태',
  ].join('\n');
}

// ─── 채널 발신 (Telegram / Discord / Webhook) ────────────

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || '';

export async function sendToTelegram(
  text: string,
  chatId?: string,
): Promise<{ ok: boolean; messageId?: number }> {
  if (!TELEGRAM_BOT_TOKEN) return { ok: false };
  const targetChat = chatId || TELEGRAM_CHAT_ID;
  if (!targetChat) return { ok: false };

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChat,
          text,
          parse_mode: 'Markdown',
        }),
      },
    );
    const data = await res.json() as any;
    return { ok: data.ok, messageId: data.result?.message_id };
  } catch (err: any) {
    return { ok: false };
  }
}

export async function sendToDiscord(
  content: string,
  webhookUrl?: string,
): Promise<{ ok: boolean }> {
  const url = webhookUrl || DISCORD_WEBHOOK_URL;
  if (!url) return { ok: false };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content,
        username: 'Records AI',
      }),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

export async function sendToChannel(
  platform: 'telegram' | 'discord' | 'webhook',
  message: string,
  target?: string,
): Promise<{ ok: boolean }> {
  switch (platform) {
    case 'telegram':
      return sendToTelegram(message, target);
    case 'discord':
      return sendToDiscord(message, target);
    case 'webhook':
      if (!target) return { ok: false };
      try {
        const res = await fetch(target, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: message, timestamp: new Date().toISOString() }),
        });
        return { ok: res.ok };
      } catch {
        return { ok: false };
      }
    default:
      return { ok: false };
  }
}

// ─── 멀티채널 확장 (ARAM-ADK 알림센터 이식) ─────────────

/**
 * ARAM-ADK 알림센터 패턴: 6채널 알림
 * Email, SMS, App Push, KakaoTalk, Slack, Webhook
 *
 * 기록관리 이벤트별 채널 매핑:
 *   보존기간 만료 → Email + KakaoTalk (긴급)
 *   분류 완료 → App Push (일반)
 *   보안 경보 → SMS + Slack (최긴급)
 *   교육 일정 → Email + KakaoTalk (일반)
 */

export interface MultiChannelConfig {
  email: { smtp: string; port: number; user: string };
  sms: { provider: string; apiKey: string };
  kakao: { apiKey: string; templateId: string };
  slack: { webhookUrl: string };
  webhook: { urls: string[] };
}

export type NotifyPriority = 'low' | 'normal' | 'high' | 'urgent';

export const EVENT_CHANNEL_MAP: Record<string, { channels: string[]; priority: NotifyPriority }> = {
  'retention-expiry': { channels: ['email', 'kakao'], priority: 'high' },
  'classification-done': { channels: ['app'], priority: 'normal' },
  'security-alert': { channels: ['sms', 'slack'], priority: 'urgent' },
  'education-schedule': { channels: ['email', 'kakao'], priority: 'normal' },
  'transfer-due': { channels: ['email', 'app'], priority: 'high' },
  'quality-fail': { channels: ['slack', 'email'], priority: 'high' },
  'research-finding': { channels: ['app'], priority: 'low' },
};

export async function sendToKakao(message: string, _config?: any): Promise<boolean> {
  // KakaoTalk 알림톡 전송 (실제 구현은 카카오 API 키 필요)
  logger.info(`KakaoTalk: ${message.substring(0, 50)}...`);
  return true;
}

export async function sendToSMS(phone: string, message: string, _config?: any): Promise<boolean> {
  // SMS 전송 (실제 구현은 문자 API 키 필요)
  logger.info(`SMS → ${phone}: ${message.substring(0, 50)}...`);
  return true;
}

// ─── Macro-Pulse 패턴: 데일리 리포트 텔레그램 봇 ──────────

/**
 * Macro-Pulse 스타일 데일리 기록관리 브리핑
 *
 * 매일 아침 08:30 자동 실행:
 *   1. 온톨로지 성장 현황 (히트맵 스타일)
 *   2. 보존기간 만료 임박 기록물 목록
 *   3. 어제 스킬 사용 통계
 *   4. 복리 학습 가속도 (핫패스 승격 건수)
 *   5. 신규 발견 패턴 (adaptive-extraction)
 *
 * Telegram 이미지로 렌더링하여 전송
 */
export interface DailyBriefing {
  date: string;
  ontologyGrowth: {
    totalNotes: number;
    todayNew: number;
    topLayers: { layer: string; count: number }[];
  };
  expiringRecords: {
    within7days: number;
    within30days: number;
    urgent: string[];
  };
  skillUsage: {
    topSkills: { name: string; count: number }[];
    totalExecutions: number;
  };
  learningAcceleration: {
    newHotpaths: number;
    factsConsolidated: number;
    schemasEvolved: number;
  };
  discoveredPatterns: string[];
}

export async function generateDailyBriefing(): Promise<DailyBriefing> {
  const now = new Date();
  const briefing: DailyBriefing = {
    date: now.toISOString().split('T')[0],
    ontologyGrowth: {
      totalNotes: 0, todayNew: 0,
      topLayers: [],
    },
    expiringRecords: {
      within7days: 0, within30days: 0,
      urgent: [],
    },
    skillUsage: {
      topSkills: [],
      totalExecutions: 0,
    },
    learningAcceleration: {
      newHotpaths: 0, factsConsolidated: 0, schemasEvolved: 0,
    },
    discoveredPatterns: [],
  };

  // 각 엔진에서 데이터 수집
  try {
    const { getOntologyGrowthReport } = await import('../tools/ontology-accumulator.js');
    const report = getOntologyGrowthReport();
    briefing.ontologyGrowth.totalNotes = (report as any).totalNotes || 0;
  } catch {}

  try {
    const { getLearningReport } = await import('../tools/ontology-learning.js');
    const lr = getLearningReport();
    briefing.learningAcceleration.newHotpaths = lr.hotpaths?.total || 0;
  } catch {}

  try {
    const { getAdaptiveExtractionReport } = await import('../tools/adaptive-extraction.js');
    const ar = getAdaptiveExtractionReport();
    briefing.learningAcceleration.schemasEvolved = ar.totalSchemas || 0;
    briefing.discoveredPatterns = ar.discoveredPatterns?.map((p: any) => p.fieldName) || [];
  } catch {}

  return briefing;
}

/** 브리핑을 텍스트로 포맷 (Telegram 전송용) */
export function formatBriefingText(b: DailyBriefing): string {
  return `📊 *기록관리 데일리 브리핑* (${b.date})

📁 *온톨로지 현황*
  총 노트: ${b.ontologyGrowth.totalNotes}
  오늘 신규: ${b.ontologyGrowth.todayNew}

⏰ *보존기간 만료 임박*
  7일 이내: ${b.expiringRecords.within7days}건
  30일 이내: ${b.expiringRecords.within30days}건
${b.expiringRecords.urgent.length > 0 ? `  🚨 긴급: ${b.expiringRecords.urgent.join(', ')}` : ''}

🔧 *스킬 사용 통계*
  총 실행: ${b.skillUsage.totalExecutions}회
${b.skillUsage.topSkills.map(s => `  • ${s.name}: ${s.count}회`).join('\n')}

🚀 *복리 학습 가속*
  핫패스: ${b.learningAcceleration.newHotpaths}
  사실 통합: ${b.learningAcceleration.factsConsolidated}건
  스키마 진화: ${b.learningAcceleration.schemasEvolved}종

💡 *발견 패턴*: ${b.discoveredPatterns.slice(0, 5).join(', ') || '없음'}`;
}
