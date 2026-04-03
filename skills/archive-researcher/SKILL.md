---
name: archive-researcher
description: NARA, TNA, NAK 등 국내외 주요 아카이브의 한국 관련 기록물을 검색하고 연구합니다. AI가 검색 쿼리를 자동 생성하고, 멀티소스 결과를 통합 분석하여 연구 발견 보고서를 작성합니다.
version: 1.0.0
triggers:
  - 연구
  - 검색
  - NARA
  - TNA
  - NAK
  - 아카이브
  - research
  - 기록물검색
---

# 아카이브 연구 (Archive Researcher)

NARA/TNA/NAK 멀티소스 아카이브 연구 스킬.

## 지원 아카이브

| 아카이브 | 국가 | 주요 기록군 | URL |
|---------|------|-----------|-----|
| NARA | 미국 | RG 331 (USAFIK), RG 338 (USFK), RG 554 | catalog.archives.gov |
| TNA | 영국 | FO 371 (외교부), WO 203 (전쟁) | discovery.nationalarchives.gov.uk |
| NAK | 한국 | 독립운동, 6.25, 정부수립 | archives.go.kr |
| NAA | 호주 | A1838 (외교), A6119 (이민) | naa.gov.au |
| JACAR | 일본 | 아시아역사자료센터 | jacar.archives.go.jp |
| DPLA | 미국 | 디지털 공공 도서관 | dp.la |

## AI 쿼리 생성
주제와 소스를 입력하면 AI가 각 아카이브에 최적화된 검색 쿼리를 자동 생성합니다.
```
입력: "Korean War armistice" + sources: [NARA, TNA]
→ NARA: "Korean War armistice declassified RG331"
→ TNA: "Korea armistice FO371 1953"
```

## 출력 형식
```json
{
  "searched": true,
  "generatedQueries": ["query1", "query2", ...],
  "sources": ["NARA", "TNA", "NAK"],
  "resultCount": 47,
  "findings": [
    { "source": "NARA", "recordGroup": "RG 331", "box": "247", "title": "..." }
  ]
}
```

## 연동 스킬
- `browser-agent` → **입력**: 웹 브라우저로 실제 아카이브 사이트 검색
- `auto-research` → **보강**: 자율 연구 루프에서 반복 호출
- `ontology-map` ← **출력**: 연구 발견을 25_research 레이어에 저장
- `media-generator` → **출력**: 연구 결과를 인포그래픽/보고서로 변환
