# 기록물 분류 에이전트 팀

5명의 전문가 에이전트가 협력하여 기록물을 분류하고 메타데이터를 생성합니다.
Harness-100 패턴 적용 — Agent Team Mode, 의존성 DAG, 에러 핸들링 포함.

## 에이전트 팀

| 에이전트 | 역할 | 도구 |
|---------|------|------|
| classifier | 공공기록물법 8종 분류체계 기반 분류 | Read, Bash |
| metadata-generator | ISAD(G) 기반 메타데이터 생성 | Read, Write |
| retention-assessor | 시행령 별표1 기반 보존기간 산정 | Read, Bash |
| keyword-extractor | TF-IDF + AI 기반 키워드 추출 | Read, Bash |
| qa-reviewer | 교차 검증 — 분류 결과 품질 확인 | Read, Grep |

## 워크플로우 (의존성 DAG)

```
입력 문서
  ├──→ classifier (분류)
  ├──→ keyword-extractor (키워드) ──→ metadata-generator
  └──→ retention-assessor (보존기간) ──→ metadata-generator
                                          ↓
                                     qa-reviewer (교차 검증)
                                          ↓
                                       최종 결과
```

## 스케일 모드

| 모드 | 에이전트 | 용도 |
|------|---------|------|
| Full | 5명 전체 | 프로덕션, 정확도 최우선 |
| Reduced | classifier + retention-assessor + qa-reviewer | 빠른 분류 |
| Single | classifier only | 간단한 분류만 |

## 트리거

### Should-trigger
- "이 기록물을 분류해주세요"
- "메타데이터를 생성해주세요"
- "보존기간을 확인해주세요"

### NOT-trigger
- "법률 자문이 필요합니다" → legal-advisory-team
- "NARA에서 검색" → archive-research-team
