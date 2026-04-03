# 아카이브 연구 에이전트 팀

5명의 전문가 에이전트가 NARA, TNA, NAK 등 다중 아카이브에서 한국 관련 기록물을 연구합니다.

## 에이전트 팀

| 에이전트 | 역할 |
|---------|------|
| nara-specialist | NARA Catalog API v2 검색 전문가 (RG 그룹 지식) |
| tna-specialist | TNA Discovery API 검색 전문가 (FO 시리즈 지식) |
| nak-specialist | 국가기록원 API 검색 전문가 |
| synthesizer | 다중 소스 결과 통합 + 교차 참조 분석 |
| bibliography-writer | 학술 인용 형식(APA/Chicago) 참고문헌 생성 |

## 워크플로우 (의존성 DAG)

```
검색어
  ├──→ nara-specialist (병렬) ─┐
  ├──→ tna-specialist (병렬)  ─┤
  └──→ nak-specialist (병렬)  ─┤
                                └──→ synthesizer (통합)
                                        ↓
                                  bibliography-writer
                                        ↓
                                     연구 보고서
```

## 내장 프레임워크
- NARA Record Group 매핑 (RG 242, 331, 338, 407, 554)
- TNA Foreign Office 시리즈 (FO 371, FO 676)
- IMRaD 연구 보고서 구조
