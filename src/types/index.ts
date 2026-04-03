// ============================================
// Records AI Agent Workspace — Core Types
// ============================================

/** 기록물 분류 체계 */
export type RecordClassification =
  | '일반문서' | '대장·대장류' | '도면류' | '시청각기록물'
  | '전자기록물' | '행정박물' | '간행물' | '카드류';

/** 보존기간 */
export type RetentionPeriod =
  | '영구' | '준영구' | '30년' | '10년' | '5년' | '3년' | '1년';

/** 기록물 상태 */
export type RecordStatus =
  | 'active' | 'semi-active' | 'inactive'
  | 'transferred' | 'disposed' | 'preserved';

/** 기록물 엔터티 */
export interface RecordEntry {
  id: string;
  title: string;
  classification: RecordClassification;
  retentionPeriod: RetentionPeriod;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
  creator: string;
  department: string;
  description: string;
  keywords: string[];
  fileCount: number;
  metadata: RecordMetadata;
}

/** 기록물 메타데이터 (ISAD(G) 기반) */
export interface RecordMetadata {
  referenceCode?: string;        // 참조코드
  levelOfDescription?: string;   // 기술계층
  extentAndMedium?: string;      // 규모와 매체
  scopeAndContent?: string;      // 범위와 내용
  accessConditions?: string;     // 접근조건
  languageOfMaterial?: string;   // 자료의 언어
  physicalCharacteristics?: string;
  findingAids?: string;
  relatedUnits?: string[];
  notes?: string;
}

/** 스킬 정의 */
export interface SkillDefinition {
  name: string;
  description: string;
  version: string;
  triggers: string[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
}

/** 스킬 실행 결과 */
export interface SkillResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  executionTime: number;
  skillName: string;
  timestamp: string;
}

/** 에이전트 설정 */
export interface AgentConfig {
  name: string;
  description: string;
  model: string;
  systemPrompt: string;
  skills: string[];
  mcpServers: string[];
  maxTurns: number;
  temperature: number;
}

/** MCP 서버 설정 */
export interface MCPServerConfig {
  type: 'stdio' | 'http';
  command: string;
  args: string[];
  env: Record<string, string>;
}

/** Hook 이벤트 타입 */
export type HookEvent =
  | 'PreToolUse' | 'PostToolUse'
  | 'SessionStart' | 'SessionEnd'
  | 'PreCommit' | 'Notification';

/** Hook 정의 */
export interface HookDefinition {
  event: HookEvent;
  matcher?: string;
  command: string;
  timeout?: number;
}

/** 검색 쿼리 */
export interface SearchQuery {
  query: string;
  filters?: {
    classification?: RecordClassification;
    retentionPeriod?: RetentionPeriod;
    status?: RecordStatus;
    dateRange?: { start: string; end: string };
    department?: string;
  };
  limit?: number;
  offset?: number;
}

/** 검색 결과 */
export interface SearchResult {
  records: RecordEntry[];
  total: number;
  query: SearchQuery;
  executionTime: number;
}

/** 법률 자문 결과 */
export interface LegalAdvisoryResult {
  query: string;
  relevantArticles: LegalArticle[];
  analysis: string;
  recommendations: string[];
  confidence: number;
}

/** 법률 조항 */
export interface LegalArticle {
  law: string;
  article: string;
  title: string;
  content: string;
  effectiveDate: string;
}

/** 보존기간 산정 결과 */
export interface RetentionAssessment {
  recordId: string;
  currentPeriod: RetentionPeriod;
  recommendedPeriod: RetentionPeriod;
  reasoning: string;
  legalBasis: string[];
  actionRequired: 'transfer' | 'dispose' | 'extend' | 'none';
  dueDate?: string;
}

/** 아카이브 연구 결과 */
export interface ArchiveResearchResult {
  source: 'NARA' | 'TNA' | 'NAK' | 'JACAR' | 'OTHER';
  results: ArchiveRecord[];
  totalFound: number;
  searchTerms: string[];
}

export interface ArchiveRecord {
  id: string;
  title: string;
  source: string;
  date?: string;
  description: string;
  url?: string;
  thumbnailUrl?: string;
  recordGroup?: string;
  series?: string;
}

/** 대시보드 통계 */
export interface DashboardStats {
  totalRecords: number;
  byClassification: { type: RecordClassification; count: number }[];
  byRetention: { period: RetentionPeriod; count: number }[];
  byStatus: { status: RecordStatus; count: number }[];
  recentActivity: ActivityLog[];
  pendingActions: PendingAction[];
}

export interface ActivityLog {
  id: string;
  action: string;
  recordId?: string;
  userId: string;
  timestamp: string;
  details: string;
}

export interface PendingAction {
  id: string;
  type: 'transfer' | 'dispose' | 'review' | 'classify';
  recordId: string;
  recordTitle: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
}
