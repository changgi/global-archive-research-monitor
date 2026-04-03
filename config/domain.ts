export type DomainMode = 'records-management' | 'healthcare' | 'legal' | 'education' | 'finance' | 'manufacturing' | 'research' | 'government' | 'logistics' | 'it-development' | 'marketing' | 'hr' | 'universal' | 'custom';

export interface DomainConfig {
  mode: DomainMode;
  name: string;
  nameEn: string;
  description: string;
  icon: string;
  terminology: Record<string, string[]>;
  categories: string[];
  regulations: string[];
  skills: string[];
  abstractionLevels: { principle: string[]; concept: string[]; category: string[]; concrete: string[] };
  defaultHarnessPattern: string;
  agentRoles: { name: string; role: string; skills: string[] }[];
}

const PRESETS: Record<string, DomainConfig> = {
  'records-management': {
    mode: 'records-management', name: '기록관리', nameEn: 'Records Management', icon: '📋',
    description: '공공기록물 생산·분류·보존·폐기·활용 전 생애주기 관리',
    terminology: { 'records': ['기록관리','RM','기록물관리'], 'preservation': ['보존','보관','장기보존'], 'classification': ['분류','BRM','기능분류'], 'disposal': ['폐기','폐기심의'] },
    categories: ['생산','분류','보존','활용','폐기','이관'],
    regulations: ['공공기록물법','시행령','ISAD(G)','EAD'],
    skills: ['records-classifier','legal-advisor','retention-scheduler','archive-researcher','hwpx-parser'],
    abstractionLevels: { principle: ['기록관리 원칙','정보 거버넌스'], concept: ['생산','분류','보존','활용'], category: ['BRM 분류','보존기간','폐기','공공기록물법'], concrete: ['5년 보존','10년 보존','영구 보존'] },
    defaultHarnessPattern: 'pipeline',
    agentRoles: [{ name: 'classifier', role: 'Record Classifier', skills: ['records-classifier'] }, { name: 'legal', role: 'Legal Advisor', skills: ['legal-advisor'] }, { name: 'researcher', role: 'Archive Researcher', skills: ['archive-researcher'] }],
  },
  'healthcare': {
    mode: 'healthcare', name: '의료/보건', nameEn: 'Healthcare', icon: '🏥',
    description: '환자 기록, 의료 데이터, 임상 연구, 보건 정책',
    terminology: { 'patient': ['환자기록','EMR','EHR'], 'diagnosis': ['진단','소견'], 'treatment': ['치료','처방','시술'] },
    categories: ['진단','치료','처방','입퇴원','검사','수술'],
    regulations: ['의료법','개인정보보호법','HIPAA','HL7 FHIR'],
    skills: ['auto-research','legal-advisor','training-evaluator'],
    abstractionLevels: { principle: ['의료 윤리','환자 안전'], concept: ['진단','치료','예방','재활'], category: ['내과','외과','소아과','응급'], concrete: ['혈액검사','CT촬영','항생제 처방'] },
    defaultHarnessPattern: 'expert-pool',
    agentRoles: [{ name: 'diagnostician', role: 'Diagnosis AI', skills: ['auto-research'] }, { name: 'compliance', role: 'Medical Compliance', skills: ['legal-advisor'] }],
  },
  'legal': {
    mode: 'legal', name: '법률/법무', nameEn: 'Legal', icon: '⚖️',
    description: '법률 문서 분석, 계약 검토, 판례 연구',
    terminology: { 'contract': ['계약','약정','협약'], 'litigation': ['소송','재판','분쟁'], 'compliance': ['규정준수','컴플라이언스'] },
    categories: ['계약','소송','자문','규정','지적재산','노동'],
    regulations: ['민법','상법','형법','행정법'],
    skills: ['legal-advisor','verification-loop','auto-research'],
    abstractionLevels: { principle: ['법치주의','적법절차'], concept: ['계약법','형사법','행정법'], category: ['매매계약','임대차','고용계약'], concrete: ['계약서 검토','내용증명','소장 작성'] },
    defaultHarnessPattern: 'producer-reviewer',
    agentRoles: [{ name: 'analyst', role: 'Legal Analyst', skills: ['legal-advisor'] }, { name: 'researcher', role: 'Case Researcher', skills: ['auto-research'] }],
  },
  'finance': {
    mode: 'finance', name: '금융/재무', nameEn: 'Finance', icon: '💰',
    description: '재무 분석, 투자, 리스크 관리, 회계',
    terminology: { 'investment': ['투자','포트폴리오'], 'risk': ['리스크','위험관리'], 'audit': ['감사','회계감사'] },
    categories: ['투자','리스크','회계','감사','세무','보험'],
    regulations: ['자본시장법','금융실명법','IFRS','Basel III'],
    skills: ['auto-research','legal-advisor','verification-loop'],
    abstractionLevels: { principle: ['건전성 원칙','투자자 보호'], concept: ['자산운용','리스크관리'], category: ['주식','채권','파생상품'], concrete: ['PER 분석','VaR 계산'] },
    defaultHarnessPattern: 'fan-out-fan-in',
    agentRoles: [{ name: 'analyst', role: 'Financial Analyst', skills: ['auto-research'] }, { name: 'auditor', role: 'Auditor', skills: ['verification-loop'] }],
  },
  'education': {
    mode: 'education', name: '교육', nameEn: 'Education', icon: '📚',
    description: '교육과정 설계, 학습 관리, 평가, 콘텐츠 제작',
    terminology: { 'curriculum': ['교육과정','커리큘럼'], 'assessment': ['평가','시험','수행평가'], 'learning': ['학습','e-러닝'] },
    categories: ['교육과정','교수법','평가','교재','연수','수료'],
    regulations: ['교육기본법','평생교육법'],
    skills: ['training-evaluator','edu-copywriting','edu-landing-page','media-generator'],
    abstractionLevels: { principle: ['교육 철학','평생학습'], concept: ['교육과정설계','교수학습','교육평가'], category: ['온라인교육','집합교육','블렌디드'], concrete: ['강의안 작성','퀴즈 출제'] },
    defaultHarnessPattern: 'supervisor',
    agentRoles: [{ name: 'designer', role: 'Instructional Designer', skills: ['edu-copywriting'] }, { name: 'evaluator', role: 'Assessment Expert', skills: ['training-evaluator'] }],
  },
  'it-development': {
    mode: 'it-development', name: 'IT/소프트웨어', nameEn: 'IT Development', icon: '💻',
    description: '소프트웨어 개발, DevOps, 보안, 아키텍처',
    terminology: { 'development': ['개발','소프트웨어 개발'], 'deployment': ['배포','CI/CD'], 'security': ['보안','Cybersecurity'] },
    categories: ['프론트엔드','백엔드','인프라','보안','QA','DevOps'],
    regulations: ['개인정보보호법','ISMS','ISO 27001'],
    skills: ['auto-research','verification-loop','browser-agent'],
    abstractionLevels: { principle: ['소프트웨어 공학','보안 원칙'], concept: ['설계패턴','마이크로서비스','클라우드'], category: ['React','Node.js','Python','Kubernetes'], concrete: ['API 설계','코드 리뷰'] },
    defaultHarnessPattern: 'hierarchical-delegation',
    agentRoles: [{ name: 'architect', role: 'System Architect', skills: ['auto-research'] }, { name: 'qa', role: 'QA Engineer', skills: ['verification-loop'] }],
  },
  'marketing': {
    mode: 'marketing', name: '마케팅/홍보', nameEn: 'Marketing', icon: '📢',
    description: '마케팅 전략, 콘텐츠 마케팅, SNS, 브랜딩',
    terminology: { 'campaign': ['캠페인','프로모션'], 'content': ['콘텐츠','콘텐츠 마케팅'], 'branding': ['브랜딩','브랜드'] },
    categories: ['전략','콘텐츠','SNS','광고','PR','이벤트'],
    regulations: ['표시광고법','전자상거래법'],
    skills: ['sns-content','media-generator','marketing-context','email-sequence'],
    abstractionLevels: { principle: ['마케팅 원칙','고객 중심'], concept: ['STP','4P','디지털마케팅'], category: ['SEO','SNS','이메일','광고'], concrete: ['카드뉴스 제작','A/B 테스트'] },
    defaultHarnessPattern: 'fan-out-fan-in',
    agentRoles: [{ name: 'strategist', role: 'Marketing Strategist', skills: ['marketing-context'] }, { name: 'creator', role: 'Content Creator', skills: ['sns-content'] }],
  },
  'universal': {
    mode: 'universal', name: '범용 (모든 분야)', nameEn: 'Universal', icon: '🌐',
    description: '특정 분야에 제한 없이 모든 도메인에서 사용 가능',
    terminology: { 'general': ['범용','Universal','전분야'] },
    categories: ['분석','기획','실행','검증','보고','개선'],
    regulations: [],
    skills: ['auto-research','legal-advisor','verification-loop','training-evaluator','sns-content','media-generator','records-classifier','archive-researcher'],
    abstractionLevels: { principle: ['문제 해결','지속 개선'], concept: ['분석','설계','구현','검증'], category: ['데이터','프로세스','조직','기술'], concrete: ['보고서 작성','데이터 분석'] },
    defaultHarnessPattern: 'supervisor',
    agentRoles: [{ name: 'analyst', role: 'General Analyst', skills: ['auto-research'] }, { name: 'writer', role: 'Content Writer', skills: ['sns-content'] }, { name: 'reviewer', role: 'Quality Reviewer', skills: ['verification-loop'] }],
  },
};

let currentDomain: DomainConfig | undefined;

export function getDomainConfig(): DomainConfig {
  if (currentDomain) return currentDomain;
  const mode = (process.env.DOMAIN_MODE || 'records-management') as DomainMode;
  if (mode === 'custom') {
    try { currentDomain = { ...PRESETS['universal'], ...JSON.parse(process.env.DOMAIN_CONFIG || '{}'), mode: 'custom' }; }
    catch { currentDomain = PRESETS['universal']; }
  } else { currentDomain = PRESETS[mode] || PRESETS['universal']; }
  return currentDomain!;
}

export function setDomainMode(mode: DomainMode): DomainConfig { currentDomain = undefined; process.env.DOMAIN_MODE = mode; return getDomainConfig(); }
export function listDomainModes() { return Object.values(PRESETS).map(d => ({ mode: d.mode, name: d.name, icon: d.icon, description: d.description })); }
export function getDomainTerminology() { return getDomainConfig().terminology; }
export function getDomainSkills() { return getDomainConfig().skills; }
export function getDomainAbstraction() { return getDomainConfig().abstractionLevels; }
export function getDomainAgents() { return getDomainConfig().agentRoles; }
export { PRESETS as DOMAIN_PRESETS };
