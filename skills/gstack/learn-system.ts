/**
 * /learn — 세션 간 학습 영속 저장
 * learnings.jsonl에 패턴/실수/해결책 축적
 */

export interface Learning {
  id: string;
  timestamp: string;
  category: 'pattern' | 'mistake' | 'solution' | 'insight' | 'tool-tip';
  title: string;
  description: string;
  context: string;
  tags: string[];
  confidence: number;
}

export class LearningManager {
  private learnings: Learning[] = [];

  add(learning: Omit<Learning, 'id' | 'timestamp'>): Learning {
    const entry: Learning = {
      ...learning,
      id: `LEARN-${String(this.learnings.length + 1).padStart(4, '0')}`,
      timestamp: new Date().toISOString(),
    };
    this.learnings.push(entry);
    return entry;
  }

  search(query: string): Learning[] {
    const q = query.toLowerCase();
    return this.learnings.filter(l => 
      l.title.toLowerCase().includes(q) || 
      l.description.toLowerCase().includes(q) ||
      l.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  getByCategory(category: Learning['category']): Learning[] {
    return this.learnings.filter(l => l.category === category);
  }

  prune(olderThanDays: number = 90): number {
    const cutoff = Date.now() - olderThanDays * 86400000;
    const before = this.learnings.length;
    this.learnings = this.learnings.filter(l => new Date(l.timestamp).getTime() > cutoff || l.confidence > 0.9);
    return before - this.learnings.length;
  }

  export(): string {
    return this.learnings.map(l => JSON.stringify(l)).join('\n');
  }

  size(): number { return this.learnings.length; }
}

// 초기 학습 데이터
export const INITIAL_LEARNINGS: Omit<Learning, 'id' | 'timestamp'>[] = [
  { category: 'pattern', title: 'Windows CMD 한글 인코딩', description: 'bat 파일에서 한글 사용 시 chcp 65001 또는 ASCII-only 파일명 사용', context: 'Windows 11 + CMD', tags: ['windows', 'encoding', 'korean'], confidence: 0.95 },
  { category: 'pattern', title: 'Supabase RLS 정책', description: 'anon 키로 INSERT/UPDATE 시 반드시 RLS 정책에 anon role 허용 필요', context: 'Supabase REST API', tags: ['supabase', 'rls', 'security'], confidence: 0.95 },
  { category: 'solution', title: '퍼지 매칭으로 오타 처리', description: '채팅에서 has() 함수로 복수 키워드 매칭 — 트랜드/트렌드/인기 전부 인식', context: 'chat.ts fuzzy matching', tags: ['fuzzy', 'typo', 'korean', 'chat'], confidence: 0.90 },
  { category: 'insight', title: 'gstack 핵심', description: '한 사람이 20명 팀처럼 움직인다 — 전통적 팀 구조를 AI 에이전트로 재구현', context: 'Garry Tan gstack', tags: ['gstack', 'virtual-team', 'productivity'], confidence: 0.95 },
  { category: 'insight', title: '컨텍스트 엔지니어링 > 프롬프트 엔지니어링', description: '프로젝트 구조·코딩 규칙·맥락을 AI에 미리 심는 기술 — 어떤 도구든 적용 가능', context: 'AI coding evolution', tags: ['context-engineering', 'prompt-engineering'], confidence: 0.95 },
  { category: 'tool-tip', title: 'Vercel 배포 확인', description: 'list_deployments → state: READY 확인 후 web_fetch_vercel_url로 테스트', context: 'Vercel deployment', tags: ['vercel', 'deploy', 'ci-cd'], confidence: 0.90 },
  { category: 'mistake', title: 'Supabase PATCH 헤더 누락', description: 'REST API PATCH 시 Prefer: return=representation 헤더 없으면 빈 응답', context: 'domain_config update', tags: ['supabase', 'patch', 'header'], confidence: 0.90 },
];
