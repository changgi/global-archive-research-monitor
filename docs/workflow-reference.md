# 워크플로우 참조 문서

> 6개 자동화 워크플로우 전체 참조.

## 1. morning-briefing (매일 07:00)

매일 아침 보존만료·활동로그·법률뉴스를 종합하여 Telegram으로 자동 발송합니다.

```
retention-scheduler.scan-expiring
  → browser-agent.fetch-legal-news
  → media-generator.create-briefing-chart
  → ontology-map.store-briefing
  → [Telegram 발송]
```

| 스텝 | 스킬 | 역할 |
|------|------|------|
| 1 | retention-scheduler | 90일 내 만료 기록물 DB 스캔 |
| 2 | browser-agent | 기록관리 관련 법률 뉴스 수집 |
| 3 | media-generator | 브리핑 차트/인포그래픽 생성 |
| 4 | ontology-map | 브리핑 결과를 온톨로지에 저장 |

## 2. overnight-classify (매일 22:00)

data/inbox/ 폴더의 미분류 파일을 밤사이 자동 처리합니다.

```
document-converter.batch-convert
  → records-classifier.batch-classify
  → retention-scheduler.assess-batch
  → ontology-map.store-classifications
  → continuous-learning.observe
```

| 스텝 | 스킬 | 역할 |
|------|------|------|
| 1 | document-converter | 문서→Markdown 일괄 변환 |
| 2 | records-classifier | AI 자동 분류 (8종) |
| 3 | retention-scheduler | 보존기간 일괄 산정 |
| 4 | ontology-map | 분류 결과 온톨로지 저장 |
| 5 | continuous-learning | 분류 패턴 학습 |

## 3. weekly-archive-research (매주 월 02:00)

NARA/TNA/NAK를 밤새 자율 검색하여 한국 관련 신규 기록물을 발견합니다.

```
archive-researcher.weekly-scan
  → auto-research.overnight-loop
  → ontology-map.store-research
```

| 스텝 | 스킬 | 역할 |
|------|------|------|
| 1 | archive-researcher | 주간 멀티소스 검색 |
| 2 | auto-research | 가설→검색→검증 자율 루프 (8시간) |
| 3 | ontology-map | 연구 발견 온톨로지 저장 |

## 4. course-marketing-pipeline (수동)

교육 평가 결과를 받아 마케팅 자산(카피, SNS, 이메일, 랜딩)을 일괄 생성합니다.

```
training-evaluator.analyze
  → marketing-context.load
  → edu-copywriting.generate-aida
  → sns-content.plan-carousel
  → media-generator.create-assets
  → email-sequence.draft
  → edu-landing-page.wireframe
  → ontology-map.store-marketing-assets
```

| 스텝 | 스킬 | 역할 |
|------|------|------|
| 1 | training-evaluator | 교육 평가 통계 분석 |
| 2 | marketing-context | 브랜드/톤앤매너 로딩 |
| 3 | edu-copywriting | AIDA 카피 생성 |
| 4 | sns-content | 캐러셀 10장 기획 |
| 5 | media-generator | 인포그래픽/이미지 생성 |
| 6 | email-sequence | 5단계 이메일 시퀀스 |
| 7 | edu-landing-page | 랜딩페이지 와이어프레임 |
| 8 | ontology-map | 마케팅 자산 온톨로지 저장 |

## 5. decision-review (수동, 체크포인트 포함)

기록물 폐기/이관 의사결정을 4명 분석 → 토론(2라운드) → 리스크 평가 → 사람 승인으로 처리합니다.

```
records-classifier.classify
  → legal-advisor.assess-legal-risk
  → retention-scheduler.evaluate
  → archive-researcher.check-precedent
  → ontology-map.store-decision  [✋ 체크포인트: 사람 확인]
```

하네스: `records-decision-team` (6명)
- Phase 1 (병렬): law-analyst + context-analyst + precedent-analyst + data-analyst
- Phase 2 (토론 2라운드): preserve-advocate ↔ dispose-advocate
- Phase 3: 리스크 평가 (HIGH면 자동 보존)
- Phase 4: 최종 보고서 → 체크포인트 (사람 승인)

## 6. meeting-prep (30분 간격, 비활성 기본)

캘린더 이벤트를 감지하여 회의 30분 전에 관련 기록물과 법률을 자동 수집합니다.

```
browser-agent.check-calendar
  → archive-researcher.gather-related
  → ontology-map.gather-and-store-context
```

## 워크플로우 관리

```bash
# 워크플로우 목록
cli.bat workflow list

# 워크플로우 실행
cli.bat workflow run morning-briefing

# 워크플로우 활성/비활성
cli.bat workflow toggle meeting-prep

# API로 실행
curl -X POST localhost:3200/api/hub/workflows/overnight-classify/run
```

## Spec-Driven Workflow (claude-code-spec-workflow 3.3K⭐)

새 스킬이나 기능을 추가할 때 4단계 스펙 기반 개발:

```
/spec-create records-ocr "기록물 OCR 스킬 추가"
  → .spec-workflow/specs/records-ocr/requirements.md 생성

/spec-design records-ocr
  → .spec-workflow/specs/records-ocr/design.md 생성 (Mermaid 포함)

/spec-tasks records-ocr
  → .spec-workflow/specs/records-ocr/tasks.md 생성 (원자적 태스크)

/spec-implement records-ocr
  → TDD 기반 순차 구현 (태스크별 검증)
```

### 컨텍스트 최적화
Main Agent가 Steering+Spec을 로딩한 후 Sub-Agent에게 전달:
- Sub-Agent는 Requirements+Design만 선택적 수신 (60-80% 토큰 절감)
- "Do NOT reload context" 지시로 중복 로딩 방지
