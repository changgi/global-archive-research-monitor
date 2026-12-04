# 글로벌 아카이브 연구 동향 모니터 (Europeana)

유럽 디지털 문화유산 플랫폼 **Europeana**의 공개 메타데이터를 집계해
국가·시대·유형·주제별 동향을 한 장의 대시보드로 보여주는 모듈입니다.

- 대시보드: <https://changgi.github.io/global-archive-research-monitor/>
- 데이터 기준: Search API v2 `query=*:*` · **63,361,775건** · 47개국 · 수집 2026-12-05 00:02 KST

## 왜 집계인가

Europeana는 3,000개 이상 기관의 레코드를 모은 연합 카탈로그입니다. 개별 레코드를 내려받아
분석하면 약관·라이선스·전송량 문제가 생깁니다. 이 모듈은 **Search API의 facet과 필터 집계값
(`totalResults`)만** 사용합니다. 원문·썸네일은 저장하지 않고, "몇 건인가"만 기록합니다.
그래서 라이선스 부담 없이 규모·분포·시대 이동을 볼 수 있습니다.

## 구성

| 파일 | 역할 |
|---|---|
| `scripts/europeana_collect.py` | API 집계 수집 → `docs/data/europeana.json` (표준 라이브러리만) |
| `scripts/europeana_report.py` | 수집 JSON → Markdown 보고서 + 대시보드 데이터(`europeana-latest.js`) |
| `docs/index.html` | 대시보드 (차트는 인라인 SVG, 외부 라이브러리 없음) |
| `docs/data/` | 수집 스냅샷·보고서·최신본 |

## 실행

```bash
# 1) 수집 (키 발급: https://pro.europeana.eu/page/get-api)
EUROPEANA_KEY=발급키 python scripts/europeana_collect.py \
  --out docs/data/europeana.json

# 키 없이 구조만 확인 (데모 키, 호출 제한 있음)
python scripts/europeana_collect.py --out docs/data/europeana.json --countries 3

# 2) 보고서 + 대시보드 데이터
python scripts/europeana_report.py docs/data/europeana.json

# 3) 로컬 확인
python -m http.server 8000 --directory docs   # → http://localhost:8000
```

옵션

| 옵션 | 뜻 |
|---|---|
| `--countries N` | 국가별 시대 프로필을 만들 상위 국가 수 (기본 8) |
| `--delay 0.35` | 요청 간 대기(초). 429가 뜨면 늘리세요 |
| `--no-countries` | 전체 집계만 (요청 1+18+48 = 67회) |
| `--key` | 키를 인자로 직접 전달 |

수집량: 전체 집계 1회 + 시대 18구간 + 주제 12주제 × 4회(전체·3구간) + 국가 8 × 5구간
= **약 107회 요청, 50초**.

## 데이터 사전

```jsonc
{
  "meta": { "generatedAt": "...", "requests": 107, "keyKind": "issued", "note": "..." },
  "totalResults": 63361775,
  "facets": {
    "COUNTRY":   [{ "label": "Netherlands", "count": 9929463 }, ...],   // 상위 50
    "YEAR":      [...], "TYPE": [...], "PROVIDER": [...],
    "LANGUAGE":  [...], "REUSABILITY": [...], "RIGHTS": [...]
  },
  "decades":  [{ "key": "1800", "label": "1800s", "count": 3937617 }, ...],  // 18구간
  "keywords": [{ "key": "photograph", "label": "사진", "query": "photograph",
                 "count": 8287024,
                 "eras": [{ "key": "pre1950", "label": "~1949", "count": 633659 }, ...] }],
  "countries": [{ "name": "Germany", "count": 8950052,
                  "eras": [{ "key": "pre1800", "label": "~1799", "count": 1101228 }, ...] }]
}
```

## 읽는 법 — 이 데이터가 말하는 것

1. **연도가 비어 있는 기록이 4분의 3** — 6,336만 건 중 연도가 확인되는 것은 1,489만 건(23.5%).
   시대 비교를 할 때 분모를 전체로 잡으면 왜곡됩니다.
2. **국가별 편차가 크다** — 폴란드 41.8%, 독일 33.0% vs 네덜란드 6.6%. 컬렉션이 커도
   연도가 비면 시대 분석에서 통째로 빠집니다.
3. **19세기가 가장 두껍다** — 1800s 393만 건. 20세기는 10년 단위로 고르고, 2020년대는 9.2만 건.
4. **무게중심은 시각 자료** — 이미지 58.1%, 텍스트 39.3%, 음원 2.0%, 영상 0.6%.
5. **주제마다 시대가 다르다** — 구술·인터뷰는 2000년 이후가 39.5%로 가장 현대적,
   악보(0.1%)·신문(1.1%)·지도(1.4%)는 20세기 이전 자료가 대부분.
6. **재사용 조건** — open 53.6% / restricted 27.5% / permission 18.9%.
   콘텐츠 제작에는 `qf=REUSABILITY:open`을 먼저 거는 편이 안전합니다.

## 한계

- facet·필터 집계값이라 **레코드 단위 검증은 하지 않습니다**. 이상치가 보이면 해당 조건으로
  레코드를 직접 조회해 확인하세요.
- 연도가 여러 개인 레코드는 여러 구간에 중복 집계됩니다(시대 합계 ≠ 전체).
- `COUNTRY`·`YEAR` facet은 상위 50개까지만 반환됩니다.
- 데모 키(`api2demo`)는 호출 제한이 있습니다. 정기 수집은 발급 키로 실행하세요.
- Europeana 메타데이터는 대체로 CC0이지만 **미디어는 레코드별 라이선스**입니다.

## 확장 아이디어

- 같은 패턴을 **DPLA**(미국), **National Archives API**, **국가기록원 OpenAPI**에 적용해
  국가 간 비교 대시보드로 확장
- 주제별 `qf`를 추가해 "한국 관련 자료가 유럽 아카이브에 얼마나 있는가" 추적
- 수집 결과를 Supabase 테이블에 적재하면 시계열(월별 증감) 추이를 볼 수 있음
