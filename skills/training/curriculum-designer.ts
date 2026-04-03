/**
 * Curriculum Designer — AI 기록관리 교육과정 자동 설계
 */
export interface CourseModule {
  id: string; title: string; duration: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  objectives: string[]; topics: string[]; activities: string[]; assessment: string;
}

export interface Curriculum {
  title: string; targetAudience: string; totalDuration: string;
  modules: CourseModule[]; prerequisites: string[]; outcomes: string[];
}

export function designCurriculum(params: { topic: string; audience: string; duration: string; level: 'beginner'|'intermediate'|'advanced' }): Curriculum {
  const modules: CourseModule[] = [
    { id: 'M01', title: 'AI 기반 기록관리 개론', duration: '2시간', level: 'beginner',
      objectives: ['AI 기록관리의 개념과 필요성 이해','AI 도구 생태계 파악'],
      topics: ['AI 기록관리 현황','ChatGPT/Claude/Copilot 비교','컨텍스트 엔지니어링'],
      activities: ['AI 도구 체험','기록관리 사례 분석'], assessment: '퀴즈 10문항' },
    { id: 'M02', title: '프롬프트 엔지니어링 실습', duration: '3시간', level: 'intermediate',
      objectives: ['효과적 프롬프트 작성','기록관리 특화 프롬프트 설계'],
      topics: ['프롬프트 기본 구조','21가지 기법','기록관리 템플릿'],
      activities: ['프롬프트 작성 실습','기록물 분류 프롬프트 설계'], assessment: '포트폴리오' },
    { id: 'M03', title: '컨텍스트 엔지니어링', duration: '3시간', level: 'advanced',
      objectives: ['컨텍스트 엔지니어링 원리','도메인 맥락 설계'],
      topics: ['4단계 AI 코딩 진화','컨텍스트 레이어','TurboQuant 압축','보안 레벨'],
      activities: ['기록관리 컨텍스트 설계','BRM/ISAD(G) 맥락 주입 실습'], assessment: '설계 과제' },
    { id: 'M04', title: 'AI 에이전트 활용', duration: '4시간', level: 'advanced',
      objectives: ['AI 에이전트 개념','gstack 패턴 활용'],
      topics: ['에이전트 루프','Virtual Team','자동화 파이프라인','MCP 서버'],
      activities: ['에이전트 워크플로우 설계','자동 분류 시스템 구축'], assessment: '에이전트 프로젝트' },
    { id: 'R01', title: '공공기록물법 이해', duration: '2시간', level: 'beginner',
      objectives: ['공공기록물법 핵심 조항','기록관리 의무사항'],
      topics: ['법률 체계','시행령/시행규칙','보존기간 기준표','전자기록관리'],
      activities: ['법령 사례 분석','보존기간 책정 실습'], assessment: '법령 퀴즈' },
    { id: 'R02', title: 'ISAD(G) 기술규칙', duration: '3시간', level: 'intermediate',
      objectives: ['ISAD(G) 7개 영역','기록물 기술 작성'],
      topics: ['7개 기술영역','26개 기술요소','다계층 기술','EAD'],
      activities: ['기록물 기술 작성','ISAD(G) 검증 실습'], assessment: '기술 작성 과제' },
  ];
  const filtered = modules.filter(m => {
    if (params.level === 'beginner') return m.level === 'beginner';
    if (params.level === 'intermediate') return m.level !== 'advanced';
    return true;
  });
  return {
    title: `${params.topic} 교육과정`, targetAudience: params.audience,
    totalDuration: params.duration, modules: filtered,
    prerequisites: params.level === 'beginner' ? [] : ['기본 컴퓨터 활용 능력'],
    outcomes: filtered.flatMap(m => m.objectives),
  };
}
