# /harness — 에이전트 팀 하네스 선택 및 실행

Harness-100 패턴의 프로덕션급 에이전트 팀을 선택하여 실행합니다.
각 하네스는 4~5명의 전문가 에이전트 + 오케스트레이터 + 의존성 DAG로 구성됩니다.

## 사용법
```
/harness classify "기록물 제목" --mode full
/harness legal "법률 질의" --mode reduced
/harness research "검색어" --sources NARA,TNA
/harness list
```

## 하네스 목록

| 하네스 | 에이전트 | 용도 |
|--------|---------|------|
| classify | 5명 (classifier, metadata, retention, keyword, qa) | 기록물 분류 |
| legal | 4명 (rag-searcher, analyst, precedent, reviewer) | 법률 자문 |
| research | 5명 (nara, tna, nak, synthesizer, bibliography) | 아카이브 연구 |
| decision | 6명 (law, context, precedent, data + preserve/dispose 토론) | 폐기/이관/재분류 의사결정 |

## 스케일 모드
- `--mode full` — 전체 에이전트 팀 (프로덕션)
- `--mode reduced` — 핵심 에이전트만 (빠른 응답)
- `--mode single` — 단일 에이전트 (간단한 작업)

## 예시
```
# 기록물 전체 분류 파이프라인
/harness classify "2026년 교육과정 운영 보고서" --mode full

# 빠른 법률 답변
/harness legal "비밀기록물 해제 절차" --mode reduced

# NARA+TNA 병렬 연구
/harness research "Korean War armistice" --sources NARA,TNA --mode full
```
