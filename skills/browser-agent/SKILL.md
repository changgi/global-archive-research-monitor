---
name: browser-agent
description: AI 에이전트용 브라우저 자동화 스킬. Cheliped Browser 패턴의 Agent DOM + observe-act 루프로 NARA/TNA/국가기록원 웹사이트를 직접 탐색합니다. Chrome DevTools Protocol 기반.
version: 1.0.0
triggers:
  - 웹 검색
  - 브라우저
  - 웹사이트 접속
  - browse
  - 웹 스크래핑
  - 사이트 탐색
  - web scrape
---

# Browser Agent — 아카이브 웹 탐색 스킬

Cheliped Browser(tykimos/cheliped-browser) 패턴을 기록관리 도메인에 맞게 구현한 스킬입니다.
Chrome DevTools Protocol로 아카이브 웹사이트를 AI가 직접 탐색합니다.

## 핵심 개념: Agent DOM

웹페이지를 LLM이 이해할 수 있는 구조화된 JSON으로 변환합니다:

```json
{
  "buttons": [{"id": 3, "text": "검색"}],
  "inputs":  [{"id": 5, "placeholder": "검색어", "type": "text"}],
  "links":   [{"id": 8, "text": "한국전쟁 기록물", "href": "/details/..."}],
  "texts":   ["검색 결과: 47건"]
}
```

## Observe-Act 루프

```
1. goto(url)     → 페이지 이동
2. observe()     → Agent DOM 생성 (LLM이 페이지 구조 파악)
3. fill(id, val) → 입력 필드 채우기
4. click(id)     → 버튼/링크 클릭
5. observe()     → 새로운 상태 확인
6. extract()     → 데이터 추출
```

## 아카이브 브라우징 워크플로우

### NARA Catalog 검색
```
goto("https://catalog.archives.gov")
observe()
fill(5, "Korea War")
click(3)  # 검색 버튼
observe()
extract()  # 검색 결과 추출
```

### 국가기록원 검색
```
goto("https://archives.go.kr")
observe()
fill(searchInput, "교육과정")
click(searchBtn)
observe()
extract()
```

### TNA Discovery 검색
```
goto("https://discovery.nationalarchives.gov.uk")
observe()
fill(searchBox, "Korea")
click(submitBtn)
observe()
extract()
```

## 기존 스킬과의 차이

| | archive-researcher (API) | browser-agent (웹 브라우징) |
|--|--------------------------|---------------------------|
| 방식 | REST API 호출 | 실제 웹 브라우징 |
| 장점 | 빠르고 안정적 | API 없는 사이트도 접근 가능 |
| 단점 | API 키 필요, 형식 고정 | 느림, 사이트 구조 변경에 취약 |
| 용도 | 정형화된 대량 검색 | 탐색적 연구, 폼 작성, 스크린샷 |

## 보안

- 허용된 도메인만 접속 (화이트리스트)
- 로그인/결제 페이지 접근 차단
- 세션당 최대 페이지 전환 50회 제한
- 개인정보 입력 금지 (주민번호, 비밀번호 등)

## Related Skills & Pipelines
- `archive-researcher` ← **강화**: API 없는 사이트를 Agent DOM으로 직접 탐색
- `legal-advisor` ← **강화**: 법률 개정 뉴스를 웹에서 검색
- `document-converter` ← **연동**: 웹 페이지를 Markdown으로 변환

### 자동 파이프라인
`web-to-research-report`: **browser-agent** → document-converter → archive-researcher → ontology-map
`morning-briefing`: retention-scheduler → **browser-agent**(뉴스) → media-generator → channels
