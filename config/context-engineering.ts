/**
 * Context Engineering Engine
 * 
 * 프롬프트 엔지니어링의 상위 개념:
 * "잘 물어보는 것"을 넘어 "AI에게 맥락을 미리 심는 기술"
 * 
 * Copilot, Cursor, Claude Code 어디서든 적용 가능한 범용 원리
 * 
 * 4단계 진화:
 * 1. 자동완성 (2021~) → 인라인 제안
 * 2. 프롬프트 엔지니어링 (2023~) → 잘 물어보기
 * 3. 컨텍스트 엔지니어링 (2025~) → 맥락 미리 심기 ← 여기
 * 4. 에이전틱 코딩 (2026~) → 자율 관찰→판단→행동
 */

import { logger } from '../src/utils/logger.js';

// ─── 컨텍스트 레이어 정의 ────
export interface ContextLayer {
  name: string;
  priority: number;        // 1(highest) ~ 10(lowest)
  content: string;
  source: 'project' | 'domain' | 'user' | 'session' | 'external';
  ttl?: number;            // seconds, undefined = permanent
}

// ─── 도메인별 컨텍스트 프리셋 ────
export const DOMAIN_CONTEXTS: Record<string, ContextLayer[]> = {
  'records-management': [
    { name: 'legal-framework', priority: 1, content: '공공기록물 관리에 관한 법률 (법률 제19012호), 시행령 (대통령령 제34056호), 시행규칙 (행정안전부령 제446호)을 준수해야 합니다.', source: 'domain' },
    { name: 'classification', priority: 2, content: 'BRM 정부기능분류체계를 사용합니다. 보존기간: 1년/3년/5년/10년/30년/영구. 기록물 생애주기: 생산→등록→분류→보존→활용→폐기.', source: 'domain' },
    { name: 'terminology', priority: 3, content: '처리과=기록물 생산 부서, 기록관=기록물 관리 기관, 영구기록물관리기관=국가기록원. 기록물관리전문요원=기록관리 전문인력.', source: 'domain' },
    { name: 'standards', priority: 4, content: 'ISAD(G): 기록물 기술규칙, ISAAR(CPF): 전거레코드, EAD: 검색도구 인코딩, Dublin Core: 메타데이터, OAIS: 장기보존 참조모형.', source: 'domain' },
  ],
  'healthcare': [
    { name: 'regulations', priority: 1, content: '의료법, 개인정보보호법, HIPAA, HL7 FHIR 표준을 준수합니다.', source: 'domain' },
    { name: 'terminology', priority: 2, content: 'EMR=전자의무기록, EHR=전자건강기록, PACS=의료영상, LIS=검사정보시스템.', source: 'domain' },
  ],
  'legal': [
    { name: 'framework', priority: 1, content: '법률 해석 시 대법원 판례, 헌법재판소 결정, 법제처 유권해석을 참조합니다.', source: 'domain' },
    { name: 'tools', priority: 2, content: 'LexGuard MCP 서버로 한국 법전 전체 조회 가능. 법률용어 표준화 사전 사용.', source: 'domain' },
  ],
};

// ─── 컨텍스트 빌더 ────
export class ContextBuilder {
  private layers: ContextLayer[] = [];
  
  addDomain(domain: string): this {
    const ctx = DOMAIN_CONTEXTS[domain];
    if (ctx) this.layers.push(...ctx);
    return this;
  }
  
  addProject(info: { name: string; stack: string; structure: string }): this {
    this.layers.push({
      name: 'project-info',
      priority: 1,
      content: `프로젝트: ${info.name}\n기술스택: ${info.stack}\n구조: ${info.structure}`,
      source: 'project',
    });
    return this;
  }
  
  addUser(prefs: { expertise: string; language: string; style: string }): this {
    this.layers.push({
      name: 'user-prefs',
      priority: 5,
      content: `전문분야: ${prefs.expertise}\n언어: ${prefs.language}\n스타일: ${prefs.style}`,
      source: 'user',
    });
    return this;
  }
  
  addExternal(name: string, data: string, ttl?: number): this {
    this.layers.push({ name, priority: 7, content: data, source: 'external', ttl });
    return this;
  }
  
  addSession(history: string): this {
    this.layers.push({ name: 'session-history', priority: 8, content: history, source: 'session', ttl: 3600 });
    return this;
  }
  
  build(): string {
    const sorted = [...this.layers].sort((a, b) => a.priority - b.priority);
    // TurboQuant 패턴: 중요도 높은 레이어에 더 많은 토큰 할당
    const sections = sorted.map(l => `<context name="${l.name}" source="${l.source}" priority="${l.priority}">\n${l.content}\n</context>`);
    return sections.join('\n\n');
  }
  
  // 토큰 예산 내에서 압축 (TurboQuant의 KV캐시 압축 아이디어 적용)
  buildCompressed(maxTokens: number): string {
    const sorted = [...this.layers].sort((a, b) => a.priority - b.priority);
    let totalChars = 0;
    const maxChars = maxTokens * 4; // ~4 chars per token
    const included: ContextLayer[] = [];
    
    for (const layer of sorted) {
      if (totalChars + layer.content.length > maxChars) {
        // 우선순위 낮은 레이어는 요약
        included.push({ ...layer, content: layer.content.slice(0, 100) + '...(compressed)' });
      } else {
        included.push(layer);
      }
      totalChars += layer.content.length;
    }
    
    return included.map(l => `<context name="${l.name}">\n${l.content}\n</context>`).join('\n\n');
  }
  
  getLayerCount(): number { return this.layers.length; }
}

// ─── 프롬프트 + 컨텍스트 통합 빌더 ────
export function buildContextualPrompt(opts: {
  domain: string;
  task: string;
  userExpertise?: string;
  sessionHistory?: string;
  externalData?: Record<string, string>;
  maxTokens?: number;
}): string {
  const builder = new ContextBuilder();
  
  // 1. 도메인 컨텍스트 (가장 중요)
  builder.addDomain(opts.domain);
  
  // 2. 프로젝트 컨텍스트
  builder.addProject({
    name: 'AI Agent Workspace',
    stack: 'TypeScript, Node.js, Supabase, Vercel',
    structure: 'src/ (서비스), tools/ (AI스킬), config/ (설정), api/ (Vercel)',
  });
  
  // 3. 사용자 컨텍스트
  if (opts.userExpertise) {
    builder.addUser({ expertise: opts.userExpertise, language: 'ko', style: 'professional' });
  }
  
  // 4. 외부 데이터 컨텍스트
  if (opts.externalData) {
    for (const [name, data] of Object.entries(opts.externalData)) {
      builder.addExternal(name, data, 3600);
    }
  }
  
  // 5. 세션 히스토리
  if (opts.sessionHistory) {
    builder.addSession(opts.sessionHistory);
  }
  
  // 컨텍스트 빌드
  const context = opts.maxTokens ? builder.buildCompressed(opts.maxTokens) : builder.build();
  
  return `${context}\n\n# Task\n${opts.task}`;
}

export const CONTEXT_ENGINEERING_VERSION = '1.0';
