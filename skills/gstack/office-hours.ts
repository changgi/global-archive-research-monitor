/**
 * /office-hours — YC Office Hours 패턴
 * 6 Forcing Questions으로 아이디어 검증
 * 기록관리 도메인 특화 질문 포함
 */

import { logger } from '../../src/utils/logger.js';

export interface OfficeHoursResult {
  idea: string;
  mode: 'startup' | 'builder' | 'records';
  answers: ForcingAnswer[];
  designDoc: string;
  capabilities: string[];
  challengedPremises: string[];
  approaches: string[];
}

export interface ForcingAnswer {
  question: string;
  answer: string;
  insight: string;
}

export const FORCING_QUESTIONS = {
  startup: [
    { id: 'demand', question: '이 아이디어가 해결하는 구체적 문제는 무엇인가? 누가 이 문제로 절박하게 고통받고 있는가?', category: 'demand-reality' },
    { id: 'status-quo', question: '현재 사람들은 이 문제를 어떻게 해결하고 있는가? 왜 기존 해결책이 불충분한가?', category: 'status-quo' },
    { id: 'specificity', question: '가장 좁은 진입점(narrowest wedge)은 무엇인가? 한 종류의 사용자, 한 가지 문제에 집중한다면?', category: 'desperate-specificity' },
    { id: 'timing', question: '왜 지금이 이 문제를 풀 최적의 시점인가? 1년 전이나 1년 후가 아닌 이유는?', category: 'timing' },
    { id: 'observation', question: '이 해결책이 작동한다는 것을 어떤 관찰로 확인할 수 있는가?', category: 'observation' },
    { id: 'future', question: '3년 후 이것은 어떻게 진화해 있을 것인가?', category: 'future-fit' },
  ],
  builder: [
    { id: 'user', question: '이것을 사용할 사람은 정확히 누구인가?', category: 'user' },
    { id: 'core', question: '핵심 기능 하나만 남긴다면 무엇인가?', category: 'core' },
    { id: 'delight', question: '사용자가 "와!" 할 순간은 언제인가?', category: 'delight' },
    { id: 'data', question: '어떤 데이터가 필요하고, 어디서 오는가?', category: 'data' },
    { id: 'mvp', question: '48시간 안에 만들 수 있는 MVP는 무엇인가?', category: 'mvp' },
    { id: 'metric', question: '성공을 측정하는 단 하나의 지표는?', category: 'metric' },
  ],
  // 기록관리 특화 질문
  records: [
    { id: 'law', question: '공공기록물법에 의거한 의무사항은 무엇인가?', category: 'legal' },
    { id: 'retention', question: '보존기간 책정 기준은 무엇인가?', category: 'retention' },
    { id: 'standard', question: 'ISAD(G) 또는 EAD 적용이 필요한 부분은?', category: 'standard' },
    { id: 'lifecycle', question: '기록물 생애주기(생산→등록→분류→보존→활용→폐기)의 어느 단계인가?', category: 'lifecycle' },
    { id: 'digital', question: '전자기록과 비전자기록을 어떻게 통합 관리할 것인가?', category: 'digital' },
    { id: 'access', question: '접근 권한과 공개/비공개 기준은 무엇인가?', category: 'access' },
  ],
};

export function runOfficeHours(idea: string, mode: 'startup' | 'builder' | 'records' = 'builder'): OfficeHoursResult {
  const questions = FORCING_QUESTIONS[mode];
  const answers: ForcingAnswer[] = questions.map(q => ({
    question: q.question,
    answer: `[${q.category}] "${idea}"에 대한 답변 필요`,
    insight: `이 질문은 ${q.category} 관점에서 아이디어를 검증합니다`,
  }));

  const designDoc = `# Design Doc: ${idea}\n\n## 개요\n${idea}\n\n## Forcing Questions\n${questions.map((q, i) => `### Q${i+1}: ${q.question}\n> 답변 필요\n`).join('\n')}\n\n## 도출된 Capabilities\n- TBD\n\n## 구현 접근법\n- TBD\n`;

  return {
    idea, mode,
    answers,
    designDoc,
    capabilities: [`${idea} 핵심 기능 1`, `${idea} 핵심 기능 2`, `${idea} 핵심 기능 3`],
    challengedPremises: [`전제 1: 이것이 정말 문제인가?`, `전제 2: 사용자가 정말 원하는가?`],
    approaches: [`접근법 A: 최소 MVP`, `접근법 B: 플랫폼 전략`, `접근법 C: API-first`],
  };
}
