---
name: auto-research
description: 자율 연구 루프 스킬. Karpathy/Nunchi autoresearch 패턴 + OpenAI Automated Researcher 비전을 기록관리 아카이브 연구에 적용. 가설 생성 → 실험(검색) → 검증 → 반복을 자율적으로 수행합니다. 사람이 잠자는 동안 100건 이상의 연구 실험을 자동 실행합니다.
version: 1.0.0
triggers:
  - 자율 연구
  - auto research
  - autoresearch
  - 밤새 연구
  - 연구 루프
  - 자동 검색
  - overnight research
---

# 자율 연구 루프 (Auto-Research)

Karpathy/Nunchi autoresearch 패턴 + OpenAI Automated Researcher 비전을
기록관리 아카이브 연구에 적용합니다.

## 핵심 개념

OpenAI Jakub Pachocki: "사람이 며칠 걸릴 작업을 위임할 수 있는 시스템"
Karpathy autoresearch: "수정 → 검증 → 유지/폐기 → 반복을 무한 실행"

이 두 가지를 결합하면:
**아카이브 연구 가설을 자동 생성하고, 검색 실험을 수행하고,
결과를 검증하고, 개선하는 것을 밤새 반복합니다.**

## 연구 루프 (Experiment Loop)

```
/autoresearch "Korean War armistice records" --sources NARA,TNA --hours 8

루프 1회 (~15분):
  1. 가설 생성: "한국전쟁 정전협정 관련 미공개 기록이 RG 333에 있을 수 있다"
  2. 실험 실행: archive-researcher → NARA RG 333 검색
  3. 결과 측정: 검색 결과 수, 관련도 점수
  4. 판정: 점수 향상 → KEEP (git commit) / 하락 → DISCARD (git reset)
  5. 다음 가설 생성: 이전 결과를 바탕으로 새 가설

8시간 실행 → ~32회 반복 → ~100건+ 발견
```

## 아키텍처 (Nunchi 패턴 적용)

```
research-hypothesis.md  ← AI가 수정하는 유일한 파일 (strategy.py 패턴)
research-engine.ts      ← 검색 실행 엔진 (backtest.py 패턴, 수정 금지)
program.md              ← 에이전트 지시문 (수정 금지)
RESEARCH_LOG.md         ← 실험 진화 로그 (STRATEGIES.md 패턴)
```

## 파이프라인 연동

```
auto-research
  ├── archive-researcher (NARA/TNA/NAK 검색)
  ├── browser-agent (웹 직접 탐색)
  ├── document-converter (발견 문서 → Markdown)
  ├── ontology-map (결과를 25_research 레이어에 자동 저장)
  └── continuous-learning (연구 패턴 학습)
```

## 스케일 모드

| 모드 | 시간 | 예상 실험 | 용도 |
|------|------|----------|------|
| Quick | 1시간 | ~4회 | 특정 RG 빠른 탐색 |
| Standard | 4시간 | ~16회 | 주제별 연구 |
| Overnight | 8시간 | ~32회 | 종합 연구 |

## Related Skills
- `archive-researcher` — 검색 엔진
- `browser-agent` — 웹 직접 탐색
- `ontology-map` — 결과 저장
- `continuous-learning` — 패턴 학습
