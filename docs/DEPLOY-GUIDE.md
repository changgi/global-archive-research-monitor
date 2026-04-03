# Records AI — GitHub + Vercel + Supabase 배포 가이드

## 1. Supabase 설정

### 1-1. 프로젝트 생성
Supabase Dashboard → New Project → 이름/비밀번호 설정

### 1-2. 스키마 생성
SQL Editor에서 `supabase/migrations/001_initial.sql` 실행:
- 7개 테이블 (records, ontology_facts, learning_routes 등)
- 인덱스 + RLS 정책 자동 생성

### 1-3. API 키 복사
Settings → API → `URL`, `anon key`, `service_role key`

## 2. GitHub 배포

```bash
cd records-ai-workspace
git init
git add .
git commit -m "v3.2.1: 85 tech, 180 API, Supabase + Vercel"
git remote add origin https://github.com/kyle-nara/records-ai-workspace.git
git push -u origin main
```

## 3. Vercel 배포

### 3-1. Vercel 연결
[vercel.com](https://vercel.com) → Import Git Repository → `kyle-nara/records-ai-workspace`

### 3-2. 환경변수 설정
Vercel Dashboard → Settings → Environment Variables:

| Key | Value |
|-----|-------|
| `SUPABASE_URL` | `https://xxxxx.supabase.co` |
| `SUPABASE_ANON_KEY` | `eyJ...` |
| `ANTHROPIC_API_KEY` | `sk-ant-...` |

### 3-3. 배포
`git push` 하면 자동 배포됩니다.

### 3-4. 확인
```bash
curl https://records-ai.vercel.app/health
# → {"status":"ok","version":"3.2.1","platform":"vercel","db":"supabase"}
```

## 4. 로컬 개발 (Supabase 연결)

```bash
cp .env.example .env
# SUPABASE_URL, SUPABASE_ANON_KEY 설정

npm run dev
# → http://localhost:3200 (Supabase 연결)
```

## 5. Claude Code Plugin

```bash
/plugin marketplace add kyle-nara/records-ai-workspace
/plugin install records-ai-workspace@records-ai
```

## 아키텍처

```
GitHub (소스코드)
  ↓ git push
Vercel (서버리스 배포)
  ↓ API 호출
Supabase (PostgreSQL + Auth + Storage)
  ↓ 데이터 저장/조회
사용자 / Claude Code Plugin
```
