---
name: records-ai
description: 국가기록원 기록관리교육센터용 AI 에이전트 워크스페이스. 85개 외부기술, 20개 AI 스킬, 하네스 6패턴 지원.
version: 1.0.0
triggers:
  - 기록관리
  - 기록물
  - 보존기간
  - 공공기록물
  - records management
  - archives
  - /records-ai
---

# Records AI Agent Workspace

## Overview

국가기록원 기록관리교육센터용 AI 에이전트 워크스페이스.
85개 외부기술 통합, 20개 AI 스킬, 하네스 6패턴 지원.

## Trigger

다음 키워드가 포함된 요청 시 자동 활성화:
- "기록관리", "기록물", "보존기간", "공공기록물"
- "records management", "archives", "retention"
- "/records-ai", "기록 AI"

## Workflow

### Phase 1: Domain Analysis
사용자 요청을 분석하여 적절한 스킬과 에이전트 구성을 결정합니다.

### Phase 2: Harness Pattern Selection
작업 유형에 따라 6가지 아키텍처 패턴 중 최적 패턴을 선택합니다:
- **Pipeline**: 기록물 접수→분류→검증→등록 (순차)
- **Fan-out/Fan-in**: 법률/정책/기술 병렬 조사→통합 보고서
- **Expert Pool**: 기록관리법/정보공개법/개인정보보호법 전문가 선택
- **Producer-Reviewer**: 보고서 작성→검토→수정
- **Supervisor**: 교육과정 기획 총괄→팀원 동적 분배
- **Hierarchical Delegation**: 대규모 프로젝트 PM→팀장→팀원

### Phase 3: Agent Team Generation
선택된 패턴에 맞는 전문 에이전트 팀을 자동 구성합니다.

### Phase 4: Skill Execution
각 에이전트가 전문 스킬을 실행합니다:
1. records-classifier — 기록물 자동 분류
2. retention-calculator — 보존기간 자동 산정
3. legal-chatbot — 공공기록물법 법률 상담
4. metadata-generator — 메타데이터 자동 생성
5. archive-researcher — 아카이브 연구 지원
6. training-evaluator — 교육 평가 자동화
7. document-summarizer — 문서 요약
8. compliance-checker — 법규 준수 점검
9. report-generator — 보고서 자동 생성
10. auto-research — AI 자동 연구 (Feynman + RLCF)

### Phase 5: Compound Learning
실행 결과를 12곳 복리 학습 버스에 전달합니다:
- ontology 4계층 축적 (RAW→INDEX→HOTPATH + xMemory)
- RLCF Scientific Taste 점수 부여
- Memory Decay 감쇠 적용
- compound-learning 복리 사이클

### Phase 6: Validation
하네스 QA Agent 패턴으로 결과를 검증합니다.

## Skills Available

### Core Records Management
- `records-classifier`: 기록물 분류 체계(BRM) 기반 AI 자동 분류
- `retention-calculator`: 보존기간 자동 산정 (법적 근거 포함)
- `legal-chatbot`: 공공기록물법 RAG 기반 법률 상담
- `metadata-generator`: 15종 기록물 메타데이터 자동 생성
- `compliance-checker`: 기록관리 법규 준수 자동 점검

### Research & Analysis
- `archive-researcher`: 국내외 아카이브 연구 (NARA, TNA, JACAR)
- `auto-research`: Feynman + AI Scientist + RLCF 통합 연구 파이프라인
- `feedback-analyzer`: 수강생/이용자 피드백 분석
- `data-visualizer`: 연구 결과 시각화

### Education
- `training-evaluator`: JHU 16주 구조 기반 교육 평가
- `schedule-optimizer`: 교육 일정 최적화
- `meeting-summarizer`: 회의록 요약

### Document Processing
- `document-summarizer`: 문서 요약 (Marker PDF→MD)
- `report-generator`: 보고서 자동 생성 (Paper2Any 다형식)
- `email-drafter`: 이메일 초안 작성

## Usage Examples

```
/records-ai 보존기간 5년이 경과한 기록물의 폐기 절차를 알려주세요.

/records-ai 2027년 AI 기록관리 역량강화 교육과정을 기획해주세요.

/records-ai NARA에서 한국전쟁 관련 기록물을 검색해주세요.

/records-ai 이 프로젝트에 맞는 하네스를 구성해주세요.
```

## References

See `references/` directory for detailed documentation:
- `architecture.md` — 시스템 아키텍처 상세
- `85-technologies.md` — 85개 외부기술 전체 목록
- `harness-patterns.md` — 6가지 하네스 패턴 상세
- `api-reference.md` — 127 API 엔드포인트
- `install-guide.md` — 설치 가이드
