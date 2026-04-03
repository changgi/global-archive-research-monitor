# 기록관리교육센터 활용 가이드

## 개요

이 시스템은 국가기록원 기록관리교육센터의 일상 업무를 AI로 지원하기 위해 설계되었습니다.
교육과정 운영, 기록물 관리, 법률 검토, 해외 아카이브 연구 등의 업무를 자동화합니다.

## 주요 활용 시나리오

### 시나리오 1: 교육과정 기록물 자동 분류

교육 관련 기록물이 생성되면, AI가 자동으로 분류하고 메타데이터를 생성합니다.

```
CLI 사용:
  npx tsx src/cli.ts classify \
    --title "2026년 AI 기록관리 역량강화 과정 결과보고서" \
    --desc "AI 기록관리 역량강화 과정의 운영 실적, 수강생 평가, 성과 분석" \
    --dept "기록관리교육센터" \
    --save

API 사용:
  POST /api/classify
  {
    "title": "2026년 AI 기록관리 역량강화 과정 결과보고서",
    "description": "AI 기록관리 역량강화 과정의 운영 실적...",
    "department": "기록관리교육센터",
    "autoSave": true
  }

결과:
  분류: 일반문서
  보존기간: 10년
  키워드: AI, 기록관리, 교육, 역량강화, 결과보고
  ISAD(G): { referenceCode: "NAK-EDU-2026-R01" }
```

### 시나리오 2: 수강생 만족도 분석 보고서 작성 지원

설문조사 결과를 기록물로 등록하고, 관련 법적 보존 요건을 확인합니다.

```
1단계 - 기록물 등록:
  POST /api/records
  { "title": "수강생 만족도 설문조사 (2026 하반기)", ... }

2단계 - 보존기간 확인:
  POST /api/legal
  { "query": "교육 관련 설문조사 결과의 보존기간 기준은?" }

3단계 - 유사 기록물 참조:
  GET /api/records/{id}/similar
  → 과거 설문조사 결과 보고서 추천
```

### 시나리오 3: 보존기간 만료 기록물 일괄 처리

연말 정기 점검 시, 전체 기록물의 보존기간을 스캔하여 이관/폐기 대상을 식별합니다.

```
CLI:
  npx tsx src/cli.ts retention --scan-all --dept "기록관리교육센터"

API:
  POST /api/skills/retention-scheduler/execute
  { "scanAll": true, "department": "기록관리교육센터" }

결과:
  총 847건 평가
  이관 대상: 5건 (30년 보존 만료 → 영구기록물관리기관)
  폐기 대상: 7건 (보존기간 경과, 평가심의회 심의 필요)
  검토 필요: 3건 (보존기간 재책정 권고)
```

### 시나리오 4: 해외 아카이브 한국 관련 기록물 조사

교육 콘텐츠 제작을 위해 NARA, TNA 등에서 한국 관련 기록물을 검색합니다.

```
CLI:
  npx tsx src/cli.ts research "Korean War education materials" \
    --source NARA,TNA --limit 20

API:
  POST /api/research
  {
    "query": "Korea independence movement 1919",
    "sources": ["NARA", "TNA", "NAK"],
    "limit": 20
  }
```

### 시나리오 5: 공공기록물법 관련 질의 응답

교육생 질문이나 업무 중 법률 확인이 필요할 때 즉시 자문을 받습니다.

```
CLI:
  npx tsx src/cli.ts legal "기록관리 전문요원의 법적 배치 의무는?"

자주 묻는 질문:
  - 비밀기록물의 보존기간 만료 시 처리 절차는?
  - 전자기록물의 장기보존포맷 변환 의무 기한은?
  - 기록물 공개 원칙과 30년 비공개 규정의 관계는?
  - 기록물평가심의회의 구성 및 운영 기준은?
```

### 시나리오 6: 대량 기록물 일괄 분류

신규 생산 기록물이 대량으로 발생했을 때 CSV 파일로 일괄 처리합니다.

```
1. CSV 파일 준비 (records.csv):
  제목,설명,부서,생성자
  "2026년 교육계획서","연간 교육과정 운영 계획","교육센터","교육기획팀"
  "강사 위촉 공문","외부 강사 위촉 의뢰","교육센터","교육운영팀"
  ...

2. 일괄 분류 실행:
  POST /api/batch/classify
  {
    "items": [...],
    "options": { "concurrency": 5, "autoSave": true }
  }
```

### 시나리오 7: 감사 로그 보고서 생성

분기별 또는 감사 시 활동 이력을 보고서로 내보냅니다.

```
POST /api/audit/export
{
  "format": "html",
  "dateRange": { "start": "2026-01-01", "end": "2026-03-31" },
  "actions": ["auto-classify", "retention-scan", "legal-advisory"]
}
→ data/exports/audit-2026-03-22.html 생성
```

## Claude Code에서 사용하기

Claude Code를 프로젝트 디렉토리에서 실행하면 CLAUDE.md를 자동으로 읽고,
등록된 스킬과 커맨드를 인식합니다.

```
$ cd records-ai-workspace
$ claude

> /classify "교육과정 운영 보고서" --desc "2026년 교육 운영 실적" --save
> /legal "비밀기록물 해제 절차는?"
> /research "Korean War" --source NARA
> /retention --scan-all
```

## 스킬 커스터마이징

교육센터 특화 스킬을 추가하려면:

```bash
# 1. 스킬 디렉토리 생성
mkdir -p skills/training-evaluator/{scripts,references}

# 2. SKILL.md 작성 (triggers에 교육 관련 키워드 추가)
# 3. scripts/evaluate.ts 작성
# 4. references/에 교육 평가 기준 JSON 추가
# 5. 서버 재시작 → 자동 로딩
```

## 연간 운영 사이클

| 시기 | 작업 | 사용 기능 |
|------|------|-----------|
| 1월 | 연간 교육계획 기록물 등록 | /classify + 일괄 분류 |
| 분기말 | 교육 평가 보고서 작성 | AI 채팅 + 시맨틱 검색 |
| 반기 | 수강생 만족도 분석 | 기록물 생성 + 유사 추천 |
| 연말 | 보존기간 만료 점검 | /retention --scan-all |
| 연말 | 감사 로그 보고서 | /audit-export --format html |
| 수시 | 법률 자문 | /legal |
| 수시 | 해외 아카이브 연구 | /research |
