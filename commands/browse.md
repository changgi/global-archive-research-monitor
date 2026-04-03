# /browse — AI 브라우저 에이전트로 아카이브 웹 탐색

Cheliped Browser 패턴의 Agent DOM + observe-act 루프로 웹사이트를 탐색합니다.
NARA, TNA, 국가기록원 등 아카이브 사이트를 AI가 직접 브라우징합니다.

## 사용법
```
/browse "https://catalog.archives.gov" --search "Korean War"
/browse "https://archives.go.kr" --extract
/browse list-domains
```

## 허용 도메인
catalog.archives.gov, discovery.nationalarchives.gov.uk, archives.go.kr,
dl.nanet.go.kr, db.history.go.kr, dpla.org, jacar.go.jp, europeana.eu

## 워크플로우
```
goto(url) → observe() → fill(id, value) → click(id) → observe() → extract()
```

## 예시
```
# NARA에서 한국전쟁 기록물 탐색
/browse "https://catalog.archives.gov" --search "Korean War armistice"

# 국가기록원 검색
/browse "https://archives.go.kr" --search "교육과정"

# 페이지 데이터 추출
/browse "https://catalog.archives.gov/id/305270" --extract
```
