---
name: training-evaluator
description: 교육과정 평가 분석 스킬. 수강생 만족도 설문, 강사 평가, 교육 성과 데이터를 분석하여 종합 평가 보고서를 생성합니다. 교육과정 개선안도 AI로 도출합니다.
version: 1.0.0
triggers:
  - 교육 평가
  - 만족도 분석
  - 수강생 평가
  - 강사 평가
  - 교육 성과
  - 교육과정 분석
  - training evaluation
---

## 스킬 개요

`training-evaluator`는 기록관리교육센터의 교육과정 평가 데이터를 분석합니다.

### 기능
- 수강생 만족도 설문 데이터 통계 분석
- 강사별 평가 점수 분석 및 순위
- 교육과정별 성과 비교
- AI 기반 교육과정 개선안 도출
- 평가 결과 시각화 데이터 생성

### 입력
- `courseId`: 교육과정 ID
- `surveyData`: 설문 응답 데이터 (JSON/CSV)
- `instructorScores`: 강사 평가 점수
- `analysisType`: 분석 유형 (summary|detailed|comparison)

### 출력
- 종합 만족도 점수
- 항목별 분석 (교육내용, 강사, 시설, 운영)
- 개선 권고사항
- 시각화 데이터 (차트용)

## Related Skills & Pipelines
- `media-generator` ← **출력**: 평가 통계를 차트/인포그래픽으로 시각화
- `ontology-map` ← **출력**: 평가 결과를 40_education 레이어에 저장
- `continuous-learning` ← **강화**: 교육 패턴을 인스턴트로 학습
- `edu-copywriting` ← **출력**: 만족도 수치를 마케팅 카피에 활용
- `sns-content` ← **출력**: 수강 후기를 SNS 콘텐츠 소재로 활용

### 자동 파이프라인
`course-to-marketing`: **training-evaluator** → marketing-context → edu-copywriting → sns-content → media-generator → email-sequence

## Anthropic Academy 교육 연동

### 교육과정 커리큘럼 매핑
Anthropic 공식 교육 과정을 교육센터 AI 역량강화 과정에 통합:

| 교육센터 모듈 | Anthropic Academy 과정 | 실습 내용 |
|-------------|---------------------|---------|
| AI 기초 | Claude 101 / AI Fluency | AI 개념 이해 + 프롬프트 작성 |
| API 활용 | Building with Claude API | Claude API 실습 (8시간+) |
| 프롬프트 | Prompt Engineering Tutorial | 9장 실습 + 기록관리 프롬프트 |
| MCP 서버 | Intro to MCP / Advanced MCP | MCP 서버 구축 실습 |
| 스킬 개발 | Agent Skills in Claude Code | 기록관리 스킬 직접 개발 |
| 서브에이전트 | Sub-Agents in Claude Code | 분류 팀 하네스 체험 |

### 수강 진도 추적
training-evaluator가 각 모듈의 완료 상태를 추적하여
개인별 학습 리포트를 생성합니다.

## 감성 분석 엔진 (ARAM-ADK 이식)

### 교육 만족도 감성 분석
수강생 서술형 응답에서 감성을 자동 분석합니다.
ARAM-ADK의 감성분석 엔진(5언어 모델, F1=0.925) 패턴을 적용:

| 감성 | 키워드 | 예시 |
|------|--------|------|
| 긍정 | 유익, 도움, 감사, 추천, 좋았다 | "매우 유익한 과정이었습니다" |
| 부정 | 어려움, 부족, 아쉬움, 불편 | "시간이 부족했습니다" |
| 중립 | 보통, 괜찮, 그럭저럭 | "전반적으로 괜찮았습니다" |
| 건의 | 바랍니다, 했으면, 필요 | "실습 시간이 더 있었으면 합니다" |

### 감성 트렌드
기수별/강사별/모듈별 감성 변화를 추적하여 온톨로지 40_education에 축적.
시간이 지나면 "이 강사는 실습 모듈에서 긍정률 90%+"라는 사실이
핫패스로 승격되어 다음 평가 분석 시 즉시 참조됩니다.
