---
name: records-classifier
description: 기록물 자동 분류 및 메타데이터 추출 스킬. 문서 제목, 내용, 맥락을 분석하여 공공기록물법 분류체계에 따라 자동 분류하고, ISAD(G) 메타데이터를 생성합니다.
version: 1.0.0
triggers:
  - 기록물 분류
  - 문서 분류
  - 메타데이터 추출
  - 자동 분류
  - classify record
  - extract metadata
---

## 스킬 개요

`records-classifier`는 기록물을 자동으로 분류하는 AI 스킬입니다.

### 분류 체계
- 일반문서, 대장·대장류, 도면류, 시청각기록물
- 전자기록물, 행정박물, 간행물, 카드류

### 입력
- `title` (필수): 기록물 제목
- `description` (필수): 기록물 설명
- `content` (선택): 기록물 본문 또는 요약

### 출력
- `classification`: 분류 결과
- `confidence`: 신뢰도 (0-1)
- `reasoning`: 분류 근거
- `suggestedKeywords`: 추천 키워드
- `suggestedRetention`: 추천 보존기간
- `metadata`: ISAD(G) 메타데이터

### 참조
- `references/classification-guide.json`: 분류 기준 참조 데이터
- `references/retention-table.json`: 보존기간 책정 기준표

## Related Skills & Pipelines
- `document-converter` → **입력**: 파일을 Markdown으로 변환하여 분류에 제공
- `hwpx-parser` → **입력**: HWPX 한글 문서에서 텍스트를 추출하여 분류에 제공
- `retention-scheduler` ← **출력**: 분류 결과를 받아 보존기간 산정
- `legal-advisor` ← **강화**: 분류 시 관련 법조항 자동 참조
- `ontology-map` ← **출력**: 분류 결과를 지식 노트로 저장
- `continuous-learning` ← **강화**: 분류 패턴을 인스턴트로 학습

### 자동 파이프라인
`file-to-classified-record`: document-converter → **records-classifier** → retention-scheduler → legal-advisor → ontology-map

## Document AI Extraction (TaxHacker 1.7K⭐ 패턴)

### 구조화 데이터 자동 추출
기록물 이미지/PDF 업로드 시 LLM이 자동으로 구조화 데이터를 추출합니다.
TaxHacker의 커스텀 프롬프트 패턴을 기록관리에 적용:

| 추출 필드 | 프롬프트 | 예시 |
|----------|---------|------|
| 제목 | "문서 제목을 추출하세요" | 2026년 교육과정 운영보고서 |
| 작성자 | "작성 기관/부서를 추출하세요" | 기록관리교육센터 |
| 작성일 | "문서 작성 날짜를 YYYY-MM-DD로" | 2026-03-15 |
| 분류 | "공공기록물법 8종 분류" | 일반문서 |
| 보존기간 | "시행령 별표1 근거" | 10년 |
| 키워드 | "핵심 키워드 5개" | 교육, AI, 역량강화, 기록관리, 보고서 |

### Unsorted Inbox 패턴
`data/inbox/` 폴더에 파일을 넣으면 미분류 상태로 대기합니다.
`overnight-classify` 워크플로우가 매일 22:00에 일괄 처리합니다.

### 커스텀 프롬프트
settings에서 추출 프롬프트를 커스터마이징할 수 있습니다:
```json
{
  "extractionPrompts": {
    "title": "이 기록물의 공식 제목을 추출하세요",
    "securityLevel": "비밀/대외비/일반 중 보안등급을 판단하세요",
    "relatedLaw": "관련 공공기록물법 조항을 식별하세요"
  }
}
```

## 기록물 생애선 (ARAM-ADK 이식)

### 전체 라이프사이클 추적
기록물의 생산→보존→이관→폐기 전 과정을 타임라인으로 추적합니다.
ARAM-ADK의 기록물 생애선 엔진(5여정, 11단계, 병목 감지) 패턴을 적용:

```
생산 → 등록 → 분류 → 편철 → 보존(N년) → 이관 또는 폐기
 │                              │           │
 └── 메타데이터 자동 생성       └── 만료 알림  └── 평가심의회
```

### 병목 자동 감지
- 이관 지연 (30일 초과) → 관리자 알림
- 디지털화 지연 (90일 초과) → 브리핑에 포함
- 생애선 데이터는 온톨로지 50_project에 축적
