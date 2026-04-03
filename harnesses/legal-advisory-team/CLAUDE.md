# 법률 자문 에이전트 팀

4명의 전문가 에이전트가 공공기록물법 기반 법률 자문을 수행합니다.
IRAC 프레임워크 (Issue-Rule-Application-Conclusion) 적용.

## 에이전트 팀

| 에이전트 | 역할 |
|---------|------|
| rag-searcher | RAG 벡터 검색으로 관련 법조항 검색 |
| legal-analyst | IRAC 프레임워크 기반 법률 분석 |
| precedent-finder | 유사 사례/판례/행정해석 검색 |
| legal-reviewer | 교차 검증 — 법률 해석 정확성 확인 |

## 워크플로우

```
법률 질의
  ├──→ rag-searcher (관련 조항 검색) ─┐
  └──→ precedent-finder (유사 사례) ──┤
                                       └──→ legal-analyst (IRAC 분석)
                                                    ↓
                                              legal-reviewer (검증)
                                                    ↓
                                                 최종 자문
```

## 내장 프레임워크
- IRAC: Issue → Rule → Application → Conclusion
- 공공기록물법 12조항 벡터 인덱스
- 시행령 별표1 보존기간 기준표

## 스케일 모드
- Full: 4명 전체 (정밀 자문)
- Reduced: rag-searcher + legal-analyst (빠른 답변)
- Single: rag-searcher only (조항 검색만)
