/**
 * Skill Discovery — Matrix (Hyperspace) 패턴 적용
 *
 * Matrix: 100,000+ AI 기능을 신경망 기반으로 검색하는 시스템
 *
 * 우리 구현:
 * - 18개 내부 스킬 + 외부 스킬 레지스트리를 통합 검색
 * - 자연어 쿼리 → 가장 적합한 스킬/워크플로우 추천
 * - 스킬 조합 제안 (단일 스킬로 불충분할 때)
 */

import { SKILL_GRAPH } from './skill-orchestrator.js';
import { PREBUILT_WORKFLOWS } from './workflow-engine.js';

interface SkillMatch {
  name: string;
  type: 'skill' | 'workflow' | 'pipeline' | 'harness';
  score: number;
  description: string;
  suggestedCombination?: string[];
}

/** 내부 스킬 메타데이터 */
const SKILL_METADATA: Record<string, { description: string; keywords: string[] }> = {
  'records-classifier': { description: '기록물 AI 자동 분류 (8종+ISAD(G))', keywords: ['분류', '기록물', 'classify', 'ISAD', '유형'] },
  'legal-advisor': { description: 'RAG 법률 자문 (12조항 벡터 검색)', keywords: ['법률', '법', '시행령', '조항', 'legal', '자문'] },
  'retention-scheduler': { description: '보존기간 산정 + 이관/폐기 스캔', keywords: ['보존', '기간', '이관', '폐기', 'retention'] },
  'archive-researcher': { description: 'NARA/TNA/NAK 멀티소스 아카이브 검색', keywords: ['연구', '검색', 'NARA', 'TNA', '아카이브', 'research'] },
  'hwpx-parser': { description: 'HWPX 한글 문서 텍스트 추출', keywords: ['한글', 'HWPX', '문서', '파싱'] },
  'training-evaluator': { description: '교육 만족도 통계 + AI 개선안', keywords: ['교육', '평가', '만족도', '설문'] },
  'continuous-learning': { description: '세션 관찰 → 인스턴트 → 스킬 진화', keywords: ['학습', '패턴', '진화', 'learning'] },
  'verification-loop': { description: 'Build→Test→Lint→Security 5단계 검증', keywords: ['검증', '테스트', '품질', 'verify'] },
  'strategic-compact': { description: '논리적 중단점에서 /compact 제안', keywords: ['컴팩트', '중단', 'compact'] },
  'browser-agent': { description: 'Agent DOM 웹 브라우징 (아카이브 사이트)', keywords: ['웹', '브라우저', '사이트', 'URL', 'browse'] },
  'marketing-context': { description: '교육센터 마케팅 기반 컨텍스트', keywords: ['마케팅', '브랜드', '톤앤매너'] },
  'edu-copywriting': { description: 'AIDA/PAS 카피라이팅', keywords: ['카피', '문구', '홍보', 'copywriting'] },
  'sns-content': { description: 'SNS 캐러셀/카드뉴스/콘텐츠', keywords: ['SNS', '인스타', '카드뉴스', '콘텐츠'] },
  'email-sequence': { description: '5단계 수강 모집 이메일', keywords: ['이메일', '수강', '모집', 'email'] },
  'edu-landing-page': { description: '랜딩페이지 CRO 최적화', keywords: ['랜딩', '페이지', 'CRO', '수강신청'] },
  'media-generator': { description: '인포그래픽/차트/슬라이드 자동 생성', keywords: ['인포그래픽', '차트', '시각화', '미디어', 'media'] },
  'ontology-map': { description: '10레이어 지식 아키텍처 + Personal RAG', keywords: ['온톨로지', '지식', '구조화', 'RAG', 'knowledge'] },
  'auto-research': { description: '자율 연구 루프 (밤새 100건 실험)', keywords: ['자율', '연구', '루프', 'overnight', 'autoresearch'] },
  'receipt-extractor': { description: '영수증/인보이스 AI 구조화 추출 (TaxHacker 패턴)', keywords: ['영수증', '인보이스', '세금계산서', 'receipt', 'invoice', '지출', '결제'] },
  'voice-narrator': { description: '한국어 TTS 음성 나레이션 (Qwen3-TTS)', keywords: ['음성', '나레이션', 'TTS', '읽어줘', 'voice', '오디오'] },
};

/**
 * 자연어 쿼리로 가장 적합한 스킬/워크플로우 검색 (Matrix 패턴)
 */
export function discoverCapabilities(query: string, topK: number = 5): SkillMatch[] {
  const results: SkillMatch[] = [];
  const q = query.toLowerCase();

  // 1. 내부 스킬 매칭
  for (const [name, meta] of Object.entries(SKILL_METADATA)) {
    let score = 0;
    for (const kw of meta.keywords) {
      if (q.includes(kw.toLowerCase())) score += 10;
    }
    if (q.includes(name)) score += 20;
    // 부분 매칭
    const words = q.split(/\s+/);
    for (const w of words) {
      for (const kw of meta.keywords) {
        if (kw.toLowerCase().includes(w) || w.includes(kw.toLowerCase())) score += 3;
      }
    }
    if (score > 0) {
      results.push({ name, type: 'skill', score, description: meta.description });
    }
  }

  // 2. 워크플로우 매칭
  for (const wf of PREBUILT_WORKFLOWS) {
    let score = 0;
    if (q.includes(wf.name.replace(/-/g, ' '))) score += 15;
    const descWords = wf.description.toLowerCase().split(/\s+/);
    for (const w of q.split(/\s+/)) {
      if (descWords.some(dw => dw.includes(w))) score += 5;
    }
    if (score > 0) {
      results.push({ name: wf.name, type: 'workflow', score, description: wf.description });
    }
  }

  // 3. 하네스 팀 매칭
  const harnesses = [
    { name: 'records-classification-team', desc: '5명 기록물 분류 팀', kw: ['분류', '팀', 'classify'] },
    { name: 'legal-advisory-team', desc: '4명 법률 자문 팀', kw: ['법률', '자문', 'legal'] },
    { name: 'archive-research-team', desc: '5명 아카이브 연구 팀', kw: ['연구', '아카이브', 'research'] },
    { name: 'records-decision-team', desc: '6명 의사결정 팀 (토론)', kw: ['폐기', '이관', '의사결정', '토론'] },
  ];
  for (const h of harnesses) {
    let score = 0;
    for (const kw of h.kw) {
      if (q.includes(kw)) score += 12;
    }
    if (score > 0) {
      results.push({ name: h.name, type: 'harness', score, description: h.desc });
    }
  }

  // 정렬 + 조합 제안
  results.sort((a, b) => b.score - a.score);
  const top = results.slice(0, topK);

  // 복리 학습: 온톨로지 학습된 지식에서 추가 매칭
  try {
    const { smartQuery } = require('./ontology-learning.js');
    const knowledgeResults = smartQuery(query, 3);
    if (knowledgeResults.results.length > 0 && knowledgeResults.source === 'hotpath') {
      // 핫패스에서 찾은 지식으로 점수 가중
      for (const t of top) {
        const relatedFact = knowledgeResults.results.find(
          (r: any) => r.subject.includes(t.name) || r.object.includes(t.name)
        );
        if (relatedFact) t.score += relatedFact.hitCount * 2; // 참조 빈도 가중
      }
      top.sort((a, b) => b.score - a.score);
    }
  } catch {}

  // 단일 스킬로 부족하면 조합 제안
  if (top.length >= 2 && top[0].type === 'skill') {
    const graph = SKILL_GRAPH[top[0].name];
    if (graph?.triggers.some(t => t === top[1]?.name)) {
      top[0].suggestedCombination = [top[0].name, ...graph.triggers.slice(0, 2)];
    }
  }

  return top;
}
