---
name: continuous-learning
description: 세션에서 패턴을 자동 학습하여 인스턴트(instinct)로 저장하는 지속적 학습 시스템. PreToolUse/PostToolUse 훅으로 도구 사용을 100% 관찰하고, 반복 패턴을 감지하여 재사용 가능한 인스턴트를 생성합니다.
version: 1.0.0
triggers:
  - 학습
  - 패턴 추출
  - instinct
  - learn
  - 인스턴트
  - 지속적 학습
  - continuous learning
---

# Continuous Learning — 인스턴트 기반 학습 시스템

ECC(Everything Claude Code)의 Continuous Learning v2를 기록관리 도메인에 맞게 구현한 시스템입니다.

## 아키텍처

```
세션 활동
  ↓ (Hooks: 100% 관찰)
observations.jsonl (도구 호출, 결과, 사용자 수정)
  ↓ (패턴 감지)
인스턴트 생성 (confidence 0.3~0.9)
  ↓ (/evolve)
스킬/커맨드/에이전트로 진화
```

## 커맨드

| 커맨드 | 설명 |
|--------|------|
| `/learn` | 현재 세션에서 패턴 추출 |
| `/instinct-status` | 학습된 인스턴트 목록 + 신뢰도 |
| `/evolve` | 관련 인스턴트를 스킬로 클러스터링 |

## 인스턴트 구조

```yaml
---
id: prefer-rag-legal
domain: records-management
confidence: 0.7
evidence_count: 3
source: session-observation
---
# 법률 자문 시 RAG 검색 우선
Action: 법률 관련 질의 시 항상 RAG 벡터 검색을 먼저 수행
Evidence: 3회 세션에서 RAG 사용 시 정확도 향상 관찰
```

## 설정

```json
{
  "observation": { "enabled": true, "store_path": "./data/homunculus/observations.jsonl" },
  "instincts": { "min_confidence": 0.3, "auto_approve_threshold": 0.7 },
  "domains": ["records-management", "legal", "archives", "education", "code-style"]
}
```

## Related Skills & Pipelines
- `records-classifier` ← **강화**: 분류 패턴을 학습하여 정확도 향상
- `training-evaluator` ← **강화**: 교육 피드백 패턴을 학습
- `ontology-map` ← **출력**: 학습된 인스턴트를 70_tools 레이어에 저장
- **모든 스킬** → **입력**: PreToolUse/PostToolUse Hook으로 전체 도구 사용을 관찰

## HuggingFace Jobs 파인튜닝 (parameter-golf 패턴)

### 기록관리 도메인 모델 자동 파인튜닝
축적된 온톨로지 데이터로 기록관리 특화 모델을 자동 파인튜닝합니다.
HF Skills + Jobs 패턴을 적용하여 데이터 준비→학습→배포 전 과정을 자동화:

```
1. 축적된 온톨로지 → SFT 데이터셋 자동 생성
   - 분류 결과 → {input: "제목+설명", output: "분류+근거"}
   - 법률 자문 → {input: "질의", output: "관련 조항+분석"}
   - 영수증 추출 → {input: "영수증 텍스트", output: "구조화 JSON"}

2. HF Jobs 제출
   hf jobs uv run train_records_classifier.py \
     --flavor t4-small \
     --dataset records-ai/classification-data \
     --num-epochs 3

3. 모니터링 (Trackio)
   실시간 loss/accuracy 대시보드

4. 모델 배포
   HuggingFace Hub → records-ai/classifier-v2
```

### 파인튜닝 대상 3가지

| 모델 | 용도 | 데이터 소스 | GPU |
|------|------|-----------|-----|
| Qwen3-0.6B | 기록물 분류 | 온톨로지 50_project | t4-small |
| Qwen3-0.6B | 법률 자문 | 온톨로지 20_framework | t4-small |
| Qwen3-1.7B | 영수증 추출 | 온톨로지 50_project | a10g-small |

### 복리 학습 연동
데이터가 축적될수록 파인튜닝 데이터셋이 풍부해지고,
파인튜닝된 모델이 더 정확한 결과를 내고,
더 정확한 결과가 다시 데이터셋에 축적되는 무한 복리 구조.

### MCP 연동
```bash
claude mcp add --transport http hf-skills \
  https://huggingface.co/mcp?bouquet=skills \
  --header "Authorization: Bearer $HF_TOKEN"
```
