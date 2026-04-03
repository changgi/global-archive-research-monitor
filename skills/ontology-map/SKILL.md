---
name: ontology-map
description: 기록관리교육센터의 온톨로지맵 스킬. 교육 경험, 법률 지식, 프로젝트 이력, 수강생 데이터를 10개 레이어 지식 아키텍처로 구조화하고, AI가 검색·재조합할 수 있는 Personal RAG를 구축합니다. Agentic PM 온톨로지맵 패턴 적용.
version: 1.0.0
triggers:
  - 온톨로지
  - 지식맵
  - knowledge graph
  - 지식 구조화
  - 온톨로지맵
  - 경험 RAG
  - personal RAG
---

# 온톨로지맵 — 기록관리교육센터 지식 아키텍처

Agentic PM 온톨로지맵 패턴을 기록관리 교육센터에 맞게 적용합니다.
"교육센터의 모든 경험과 지식이 어떻게 연결되어 있는가"를 구조화한 지도입니다.

## 핵심 개념

**Digital Asset ≠ Agentic Asset**

파일이 있는 것과, AI가 그 파일을 읽고·연결하고·재조합할 수 있는 것은 완전히 다릅니다.

```
OneDrive에 잠든 PPT 120개  →  Digital Asset (죽은 자산)
메타데이터+링크로 연결된 노트  →  Agentic Asset (살아있는 자산)
```

## 세 가지 축 (기록관리 버전)

```
법률·표준(Framework)  ←→  교육·운영(Execution)  ←→  연구·발행(Publishing)
```

- **법률·표준**: 공공기록물법, 시행령, ISAD(G), NARA 표준, KS X ISO 15489
- **교육·운영**: 교육과정 세션, 수강생 평가, 교재, 실습 자료
- **연구·발행**: 아카이브 연구 결과, 블로그, 논문, 보고서

이 세 축이 **양방향 링크**로 연결됩니다.

## 10개 레이어 지식 아키텍처

| 레이어 | 역할 | 예시 규모 | 핵심 |
|--------|------|----------|------|
| **00 Inbox** | 미분류 수집함 | 유동적 | data/inbox/ (야간 자동 분류 연동) |
| **10 Atlas** | 기관·인물·개념 참조 | 50+ | 교육기관, 강사, 기록관리 개념 |
| **20 Framework** | 법률·표준 프레임워크 | 50+ | 공공기록물법 조항, ISAD(G), KS 표준 |
| **25 Research** | 아카이브 연구 | 50+ | NARA/TNA 검색 결과, 연구 노트 |
| **30 AI-Records** | AI 기록관리 프로그램 | 30+ | AI 역량강화 과정, NARA-CLAW, 도구 |
| **40 Education** | 교육과정 자산 (핵심) | 500+ | 세션 인덱스, 교재, 실습, 평가 |
| **50 Project** | 프로젝트 실행 기록 | 200+ | 교육과정별 운영 기록, 산출물 |
| **60 Publishing** | 발행 허브 | 100+ | 블로그, 보고서, 논문, SNS |
| **70 Tools** | 도구·프롬프트·자동화 | 30+ | AI 스킬, MCP 서버, BAT 스크립트 |
| **90 Governance** | 정책·템플릿 | 20+ | 분류 기준, 메타데이터 스키마, 규칙 |

## 4계층 지식 활용 구조

```
Layer 0: MOC (전체 진입점)
  └── Layer 1: 교육과정 인덱스 (세션별 목록)
       └── Layer 2: 원자적 지식 노트 (교재·실습·평가)
            └── Layer 3: 법률·표준 레퍼런스 (20_Framework/)
```

예: `KA-전자기록-장기보존`(법률) 노트를 열면:
- 이 법률이 적용된 **교육 세션** 3건이 자동 표시
- 관련 **실습 자료** 연결
- 이 주제로 작성한 **블로그 포스트** 링크
- **NARA 연구 결과**에서 해외 사례 참조

## Digital → Agentic 전환 4단계

### Step 1: 원소 단위 분해 (Atomization)
```
교육과정_운영보고서.pdf (100페이지)
  ↓ 분해
  ├── SESSION-2026-AI-D1.md  (1일차 세션 인덱스)
  ├── SESSION-2026-AI-D2.md  (2일차 세션 인덱스)
  ├── KN-AI-분류자동화.md     (지식 노트: AI 분류)
  ├── KN-RAG-법률자문.md      (지식 노트: RAG)
  ├── EVAL-2026-AI.md         (평가 결과)
  └── LL-2026-AI.md           (교훈: Lessons Learned)
```

### Step 2: 메타데이터 부여 (Contextualization)
```yaml
---
type: knowledge-note
domain: records-classification
course: AI-역량강화-2026
framework: [공공기록물법-제19조, ISAD(G)]
related_ka: [[KA-기록물분류]]
tags: [AI, 분류, 자동화, 교육]
created: 2026-03-15
---
```

### Step 3: 관계 연결 (Relation Building)
```
KA-기록물분류 (법률/표준)
  ↕ related_ka
KN-AI-분류자동화 (교육 지식)
  ↕ course_ref
SESSION-2026-AI-D1 (세션 인덱스)
  ↕ project_ref
PRJ-2026-AI역량강화 (프로젝트)
```

### Step 4: 검색·재조합 (Searchability)
- 벡터 검색: vector-search 서비스 연동
- FTS5: SQLite 전문검색
- 메타데이터 쿼리: domain, course, framework 기반 필터
- AI 재조합: "2024년 교육에서 분류 관련 교훈을 정리해줘" → 관련 노트 자동 수집

## 기존 스킬과의 연동

| 스킬 | 온톨로지맵 연동 |
|------|---------------|
| records-classifier | 분류 결과를 지식 노트로 자동 생성 |
| legal-advisor | 법률 조항을 20_Framework 레이어에 연결 |
| training-evaluator | 평가 결과를 40_Education 레이어에 저장 |
| archive-researcher | 연구 결과를 25_Research 레이어에 추가 |
| continuous-learning | 학습된 인스턴트를 70_Tools 레이어에 저장 |
| document-converter | PDF/HWPX를 원소화하여 적절한 레이어에 배치 |

## 구현 방법

### 방법 A: 프로젝트 내장 (기본)
```
data/ontology/
├── 00_inbox/
├── 10_atlas/
├── 20_framework/    ← legal-advisor의 12조항 자동 연결
├── 25_research/     ← archive-researcher 결과 저장
├── 30_ai-records/
├── 40_education/    ← training-evaluator 평가 저장
├── 50_project/
├── 60_publishing/
├── 70_tools/        ← continuous-learning 인스턴트 저장
└── 90_governance/   ← rules/ 디렉토리와 동기화
```

### 방법 B: Obsidian Vault 연동 (고급)
- Obsidian 볼트를 MCP filesystem 서버로 연결
- 양방향 동기화: 프로젝트 DB ↔ Obsidian 노트
- Dataview 쿼리로 대시보드 자동 생성

## 설계 원칙

1. **"모든 파일은 3차 분류 이하에 배치"** — 깊은 중첩 금지
2. **하나의 노트에 하나의 개념** — 원자적 지식 단위
3. **반드시 메타데이터** — type, domain, related_ka 필수
4. **번호 체계 = 지식 흐름** — 수집(00)→이론(20)→교육(40)→프로젝트(50)→발행(60)

## Related Skills
- `continuous-learning` — 세션에서 패턴 자동 학습
- `legal-advisor` — 법률 프레임워크 레이어 연동
- `training-evaluator` — 교육 레이어 데이터 공급
- `archive-researcher` — 연구 레이어 데이터 공급
