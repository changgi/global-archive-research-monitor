# 온톨로지 가이드

> 10레이어 지식 그래프. 모든 스킬 실행 결과가 자동으로 축적됩니다.

## 원칙

**"어떤 작업을 하든 지식이 자동으로 쌓인다."**

`auto_ontology_accumulate` 미들웨어가 모든 스킬의 on_complete에서 실행되어,
결과를 적절한 레이어에 자동 배치합니다.

## 10개 레이어

| 레이어 | 용도 | 대표 스킬 | 노트 타입 |
|--------|------|----------|----------|
| 00_inbox | 미분류 문서 대기 | hwpx-parser | extracted-document |
| 10_atlas | 기관/개념 참조 | marketing-context | brand-context |
| 20_framework | 법률/제도 분석 | legal-advisor | legal-analysis |
| 25_research | 연구 발견/실험 | archive-researcher, auto-research | research-finding, experiment-log |
| 30_ai-records | AI 기록관리 지식 | (수동) | knowledge-note |
| 40_education | 교육 평가/세션 | training-evaluator | evaluation-result |
| 50_project | 분류/보존 결과 | records-classifier, retention-scheduler | classification-result, retention-assessment |
| 60_publishing | 마케팅/미디어 | edu-copywriting, voice-narrator | marketing-copy, narration-audio |
| 70_tools | 학습/도구 인스턴트 | continuous-learning | instinct |
| 90_governance | 검증/감사 | verification-loop | verification-result |

## 노트 양식

모든 노트는 YAML frontmatter + Markdown 본문 + 양방향 링크 구조:

```markdown
---
type: classification-result
domain: records-classification
skill: records-classifier
layer: 50_project
related_ka: [[legal-analysis-2026-03-23]]
tags: [분류, 일반문서]
keywords: [교육, 보고서]
created: 2026-03-23T22:15:00.000Z
auto_generated: true
---

# 분류 결과: 2026년 교육과정 운영보고서

> 자동 생성: records-classifier 실행 결과

## 분류 정보
- 분류: 일반문서
- 보존기간: 10년
- 신뢰도: 94.2%

## 양방향 링크
- → [[legal-analysis-2026-03-23]] (법률 근거)
- → [[retention-assessment-2026-03-23]] (보존기간)
```

## 성장 통계

`data/ontology/stats.json`에 자동 추적:
- 총 노트 수, 레이어별/도메인별/스킬별 분포
- 일일 성장 (90일 추적)
- 건강 점수 (0~100)

```bash
# 온톨로지 성장 확인
curl localhost:3200/api/hub/ontology/growth
```

## 양방향 링크

```
20_framework (법률)
    ↓ related_ka
50_project (분류) ← 40_education (평가)
    ↓                     ↓
60_publishing (마케팅)   60_publishing (카피)
```

하나의 기록물이 여러 레이어에 걸쳐 노트를 생성하고,
시간이 지나면 수천 개의 노트가 촘촘한 지식 그래프를 형성합니다.
