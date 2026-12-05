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
| `scripts/europeana_live_presets.py` | 실시간 검색용 프리셋 스냅샷 → `docs/data/europeana-live-presets.{json,js}` |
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

## 실시간 키워드 검색 (브라우저에서 직접 호출)

대시보드 첫 섹션은 정적 집계가 아니라 **방문자의 브라우저가 Europeana Search API v2를 직접 호출**해
그 자리에서 결과를 그립니다. 서버도, 우리 쪽 프록시도 없습니다.

| 단계 | 요청 | 쓰는 값 |
|---|---|---|
| 1 | `query=<키워드>&rows=0&profile=facets&facet=COUNTRY&facet=LANGUAGE&facet=TYPE&facet=YEAR` | `totalResults`, 네 facet |
| 2 | `query=<키워드>&rows=9&profile=standard&media=true` | 대표 유물 9건(제목·연도·소장국·썸네일·원문 링크) |

- 결과 상단의 **분포 요약 바**가 국가·언어·연대·유형 네 축을 상위 5개 + 기타의 누적 막대로 보여 줍니다.
  비율의 분모는 화면에 들어온 facet 상위값의 합이라, 전체 대비가 아니라 **보이는 범위 안의 구성비**입니다.
- 같은 결과를 **CSV(UTF-8 BOM)**·**BibTeX**·**RIS**로 내려받고, **해외 아카이브 조사 보고서(.doc)**를
  Word 호환 A4 공문서(개요·분포 요약표·항목별 서지·이용 안내)로 생성합니다. 모두 브라우저 로컬 Blob이라
  서버로 아무것도 보내지 않습니다.
- 대표 유물 카드의 **📋 인용 1클릭**은 카드 한 장의 서지를 **KCI · BibTeX · RIS** 세 형식으로 바로 복사합니다.
  모두 소장국·연도·출처(데이터 제공기관)와 **Europeana 레코드 URL**을 담고, KCI는 등재지 참고문헌 관행
  (`저자명 (발행연도). 자료명 [자료유형]. 발행지: 발행처. 출처. 검색일. URL`)을 따르며, 카드에 줄여 보인
  120자 제목 대신 원제를 그대로 옮깁니다. 복사하면 버튼이 `✓`로 잠깐 바뀌고 화면 아래 토스트로 알려 줍니다.

- 시대 분포는 `YEAR` facet 상위 50개 연도를 5구간(~1799 / 1800–1899 / 1900–1949 / 1950–1999 / 2000~)으로 묶어 그립니다.
  상위 50개 연도만 반영되므로 **전체의 시대 구성비가 아니라 대표 연도의 분포**로 읽어야 합니다.
- 언어는 `LANGUAGE` facet의 ISO 639 코드를 한글 이름으로 풀어 표기합니다(모르는 코드는 코드 그대로).
- API가 429(한도)·오프라인·차단으로 응답하지 않으면 같은 질의의 **실측 스냅샷**으로 자동 폴백합니다.
  스냅샷은 프리셋 9종(Korea·Joseon·Corea·Seoul·printing·map·manuscript·photograph·newspaper)이며,
  `python scripts/europeana_live_presets.py`(요청 18회, 약 25초)로 다시 만들 수 있습니다.
- 호출 키는 기본이 데모 키(`api2demo`)이고, 화면의 `＋ API 키`에서 발급 키를 넣으면
  **그 브라우저의 localStorage에만** 저장되어 한도가 늘어납니다.
- 재현: `python scripts/europeana_live_presets.py --out docs/data/europeana-live-presets.json`

## 두 검색어 나란히 비교 (⚖️ 비교 모드)

같은 섹션 아래의 **비교 카드**는 두 키워드를 각각 별도 질의로 조회해 나란히 놓습니다.
`Joseon` vs `Corea`처럼 한 대상을 부르던 두 이름의 유통을 비교할 때 씁니다.

| 단계 | 요청 (A·B 각각) | 쓰는 값 |
|---|---|---|
| 1 | `query=<A>&rows=0&profile=facets&facet=COUNTRY&facet=LANGUAGE&facet=TYPE&facet=YEAR` | `totalResults`, 네 facet |
| 2 | `query=<A>&rows=6&profile=standard&media=true` | 대표 자료 6건 |

- **비교표**: 총 건수·이미지 보유·소장국 수·최대 소장국·주 언어·핵심 연대·주 자료유형을 A/B 열로 놓고
  건수 항목에는 배수(`B ×7.3`)를 붙입니다.
- **분포 비교**: 소장국·언어·연대·자료 유형 네 블록에서 A는 금색, B는 청록색 막대로 위아래로 견줍니다.
- **대표 자료**: 각 키워드의 대표 4건(썸네일·제목·소장국·연도·데이터 제공기관)을 나란히 보여 주고,
  각 자료마다 **📋 인용 1클릭**(KCI·BibTeX·RIS)을 붙입니다.
- **비교표 CSV(UTF-8 BOM)**: 비교 요약 7행(총 건수·이미지 보유·소장국 수·최대 소장국·주 언어·핵심 연대·
  주 자료유형, 배수 포함)과 소장국·언어·연대·자료 유형 네 표를 순위·건수·비율 열로 담아 내려받습니다.
  `1. 비교 요약` 부터 `5. 자료 유형 비교` 까지 구역으로 나뉘고, 건수와 비율은 쉼표 없는 숫자라
  엑셀에서 그대로 정렬·계산됩니다. 첫 바이트에 UTF-8 BOM(EF BB BF)을 넣고 줄바꿈은 CRLF라
  엑셀·넘버스에서 한글이 깨지지 않습니다.
- **비교 조사 보고서(.doc)**: 개요·비교 요약표·항목별(소장국·언어·연대·유형) 7열 대조표·
  각 키워드 대표 자료 서지·이용 안내를 담은 Word 호환 A4 문서를 브라우저 로컬 Blob(UTF-8 BOM)으로 만듭니다.
- 한쪽이라도 결과가 0건이면 그 열은 `—`로 두고, 두 질의 중 하나가 실패하면 비교표 대신 실패 사유와
  `다시 시도`를 보여 줍니다. 스냅샷이 있는 프리셋끼리는 API가 막혀도 비교가 됩니다.

## 접근성·디자인 기준 (디자인 17선 실측)

디자인 17선 자동 감사 하네스(`design_17_audit.py`, Playwright Chromium)로 1920×1080·390×844에서
7개 항목을 실측 채점했습니다. 이 페이지의 현재 상태입니다.

| 항목 | 기준 | 이전 | 현재 |
|---|---|---|---|
| ① 가로 넘침 0 | Mobbin / BeUI | 20/20 | 20/20 |
| ② 콘솔·페이지 오류 0 | 안정성 | 15/15 | 15/15 |
| ③ 타이포 위계 | Font in Logo / Recent Design | 12.0/15 | 15/15 |
| ④ 푸터 구조 | Footer Design | 15/15 | 15/15 |
| ⑤ 60fps·reduced-motion | 60FPS / Motion in Design | 4.0/15 | 15/15 |
| ⑥ 터치 타겟 | BeUI / Mobbin | 2.1/10 | 10/10 |
| ⑦ 명도 대비 | WCAG AA | 0/10 | 10/10 |
| **합계** | | **68.1 (D)** | **100 (A+)** |

지키는 규칙

- **타이포**: 본문 16px·`line-height 1.68`, 섹션 설명 15px, H1 `clamp(30px,4.4vw,56px)`. 10~12px은
  라벨·표 머리·각주에만.
- **명도 대비**: 모든 텍스트 4.5:1 이상(WCAG AA). 보조 회색은 `--sub #a6aeba`·`--sub2 #8f99a9`,
  코드 주석 `#8b95a6`. 검사 450개 전부 통과.
- **터치 타겟**: 390px에서 모든 링크·버튼·칩·입력이 44×44px 이상(칩 44px, 인용 버튼 44×44).
- **모션**: 트랜지션은 `transform`·`opacity`만 쓰고 0.3초 이하. 막대는 `scaleX`로 자라며 레이아웃을
  건드리지 않습니다. `prefers-reduced-motion: reduce`에서는 애니메이션·트랜지션을 전부 끕니다(156 → 0).
- **푸터**: 3열 — 브랜드·설명 / 문서·링크 / 출처·판본(© 2026 · 버전 · 최종 갱신).

재현

```bash
python scripts/design_17_audit.py https://changgi.github.io/global-archive-research-monitor/ \
  --out-dir reports/design-17 --shots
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
  실시간 검색 화면도 데모 키를 쓰므로, 방문이 많으면 429가 나고 그때는 스냅샷으로 표시됩니다.
- Europeana 메타데이터는 대체로 CC0이지만 **미디어는 레코드별 라이선스**입니다.

## 확장 아이디어

- 같은 패턴을 **DPLA**(미국), **National Archives API**, **국가기록원 OpenAPI**에 적용해
  국가 간 비교 대시보드로 확장
- 주제별 `qf`를 추가해 "한국 관련 자료가 유럽 아카이브에 얼마나 있는가" 추적
- 수집 결과를 Supabase 테이블에 적재하면 시계열(월별 증감) 추이를 볼 수 있음
