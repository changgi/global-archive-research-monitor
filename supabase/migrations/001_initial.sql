-- Records AI Agent Workspace — Supabase Schema
-- v3.2.1 | 85 tech | 180 API

-- 기록물
CREATE TABLE IF NOT EXISTS records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  category TEXT,
  retention_years INTEGER DEFAULT 5,
  status TEXT DEFAULT 'active',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 온톨로지 사실
CREATE TABLE IF NOT EXISTS ontology_facts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL,
  predicate TEXT NOT NULL,
  object TEXT NOT NULL,
  type TEXT DEFAULT 'entity',
  confidence REAL DEFAULT 0.5,
  layer TEXT DEFAULT 'INDEX',
  hit_count INTEGER DEFAULT 0,
  tags TEXT[] DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 복리 학습 라우트
CREATE TABLE IF NOT EXISTS learning_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query TEXT NOT NULL,
  matched_skill TEXT,
  success BOOLEAN DEFAULT FALSE,
  hit_count INTEGER DEFAULT 1,
  avg_duration REAL DEFAULT 0,
  last_used TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(query)
);

-- 활동 로그
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  user_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 자기진화 이력
CREATE TABLE IF NOT EXISTS evolution_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id TEXT NOT NULL,
  committed INTEGER DEFAULT 0,
  reverted INTEGER DEFAULT 0,
  quality_before REAL DEFAULT 0,
  quality_after REAL DEFAULT 0,
  metrics JSONB DEFAULT '{}',
  improvements JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 하네스 팀 이력
CREATE TABLE IF NOT EXISTS harness_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL,
  pattern TEXT NOT NULL,
  agents JSONB DEFAULT '[]',
  quality_score REAL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 기술 성능 기록
CREATE TABLE IF NOT EXISTS tech_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  task TEXT NOT NULL,
  quality_score REAL DEFAULT 0,
  latency_ms REAL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_records_category ON records(category);
CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
CREATE INDEX IF NOT EXISTS idx_facts_subject ON ontology_facts(subject);
CREATE INDEX IF NOT EXISTS idx_facts_type ON ontology_facts(type);
CREATE INDEX IF NOT EXISTS idx_facts_layer ON ontology_facts(layer);
CREATE INDEX IF NOT EXISTS idx_routes_query ON learning_routes(query);
CREATE INDEX IF NOT EXISTS idx_logs_action ON activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_evolution_cycle ON evolution_history(cycle_id);

-- RLS (Row Level Security)
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ontology_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_routes ENABLE ROW LEVEL SECURITY;

-- 공개 읽기 정책 (인증 없이 읽기 가능)
CREATE POLICY "Public read" ON records FOR SELECT USING (true);
CREATE POLICY "Public read" ON ontology_facts FOR SELECT USING (true);
CREATE POLICY "Public read" ON learning_routes FOR SELECT USING (true);
