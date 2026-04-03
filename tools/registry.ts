/**
 * Tool Registry — Open SWE 패턴의 큐레이션된 도구 레지스트리
 *
 * Open SWE: "도구의 양보다 품질이 중요" (Stripe는 500개 중 핵심만 사용)
 * 우리 프로젝트: 기록관리 도메인에 맞춘 18개 핵심 도구
 *
 * 에이전트가 사용 가능한 모든 도구를 한 곳에서 관리합니다.
 * 각 도구는 이름, 설명, 카테고리, 권한 수준을 가집니다.
 */

export interface Tool {
  name: string;
  description: string;
  category: 'core' | 'records' | 'research' | 'integration' | 'system';
  permission: 'read' | 'write' | 'admin';
  handler: string; // 실행할 서비스/함수 경로
}

export const TOOL_REGISTRY: Tool[] = [
  // ─── Core (6개) ─────────────────────────────────────
  {
    name: 'execute',
    description: '샌드박스 내 셸 명령 실행 (안전 체크 후)',
    category: 'core', permission: 'write',
    handler: 'services/sandbox.execute',
  },
  {
    name: 'read_file',
    description: '파일 내용 읽기',
    category: 'core', permission: 'read',
    handler: 'fs.readFile',
  },
  {
    name: 'write_file',
    description: '파일 쓰기 (Hook 검증 후)',
    category: 'core', permission: 'write',
    handler: 'fs.writeFile',
  },
  {
    name: 'search_code',
    description: '코드베이스 전문검색 (grep + FTS5)',
    category: 'core', permission: 'read',
    handler: 'services/database.searchRecords',
  },
  {
    name: 'fetch_url',
    description: '웹 페이지를 MarkItDown으로 마크다운 변환',
    category: 'core', permission: 'read',
    handler: 'services/document-converter.convertToMarkdown',
  },
  {
    name: 'semantic_search',
    description: 'TF-IDF 벡터 기반 시맨틱 검색',
    category: 'core', permission: 'read',
    handler: 'services/vector-search.search',
  },

  // ─── Records (5개) ──────────────────────────────────
  {
    name: 'classify_record',
    description: '기록물 자동 분류 (8종 체계 + ISAD(G))',
    category: 'records', permission: 'write',
    handler: 'skills/records-classifier',
  },
  {
    name: 'legal_advisory',
    description: '공공기록물법 RAG 법률 자문',
    category: 'records', permission: 'read',
    handler: 'services/rag-legal.advise',
  },
  {
    name: 'retention_assess',
    description: '보존기간 산정 + 이관/폐기 판정',
    category: 'records', permission: 'write',
    handler: 'skills/retention-scheduler',
  },
  {
    name: 'convert_document',
    description: '문서 파일 → Markdown 변환 (25개 형식)',
    category: 'records', permission: 'read',
    handler: 'services/document-converter.convertToMarkdown',
  },
  {
    name: 'evaluate_training',
    description: '교육과정 평가 분석 + 개선안 도출',
    category: 'records', permission: 'read',
    handler: 'skills/training-evaluator',
  },

  // ─── Research (3개) ─────────────────────────────────
  {
    name: 'archive_search',
    description: 'NARA/TNA/NAK 멀티소스 아카이브 검색',
    category: 'research', permission: 'read',
    handler: 'skills/archive-researcher',
  },
  {
    name: 'browse_web',
    description: 'Agent DOM 기반 아카이브 웹 브라우징',
    category: 'research', permission: 'read',
    handler: 'skills/browser-agent',
  },
  {
    name: 'similar_records',
    description: '유사 기록물 추천 (벡터 유사도)',
    category: 'research', permission: 'read',
    handler: 'services/vector-search.findSimilar',
  },

  // ─── Integration (2개) ──────────────────────────────
  {
    name: 'channel_reply',
    description: 'Telegram/Discord 채널로 결과 응답',
    category: 'integration', permission: 'write',
    handler: 'channels/message-router.formatChannelResponse',
  },
  {
    name: 'webhook_emit',
    description: '외부 시스템에 웹훅 이벤트 발송',
    category: 'integration', permission: 'write',
    handler: 'services/webhooks.emitEvent',
  },

  // ─── System (2개) ───────────────────────────────────
  {
    name: 'delegate_task',
    description: '서브에이전트에게 작업 위임 (하네스 팀)',
    category: 'system', permission: 'admin',
    handler: 'harnesses/orchestrator',
  },
  {
    name: 'verify_quality',
    description: 'Build→Test→Lint→Security 검증 루프',
    category: 'system', permission: 'read',
    handler: 'skills/verification-loop',
  },
];

/** 카테고리별 도구 조회 */
export function getToolsByCategory(category: Tool['category']): Tool[] {
  return TOOL_REGISTRY.filter(t => t.category === category);
}

/** 권한 수준별 도구 조회 */
export function getToolsByPermission(permission: Tool['permission']): Tool[] {
  return TOOL_REGISTRY.filter(t => t.permission === permission);
}

/** 도구 이름으로 조회 */
export function getTool(name: string): Tool | undefined {
  return TOOL_REGISTRY.find(t => t.name === name);
}

/** 도구 요약 */
export function getToolSummary(): { total: number; byCategory: Record<string, number> } {
  const byCategory: Record<string, number> = {};
  for (const t of TOOL_REGISTRY) {
    byCategory[t.category] = (byCategory[t.category] || 0) + 1;
  }
  return { total: TOOL_REGISTRY.length, byCategory };
}
