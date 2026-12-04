#!/usr/bin/env python3
"""Europeana 연구 동향 수집기 — 국가별·시대별·유형별 집계 (표준 라이브러리만 사용).

Europeana Search API v2의 facet과 필터 집계만 사용합니다(레코드 본문은 저장하지 않음).
결과는 JSON 한 파일로 떨어지고, `europeana_report.py`가 Markdown 보고서를 만듭니다.

사용:
    python scripts/europeana_collect.py                       # 데모 키(api2demo)로 실행
    EUROPEANA_KEY=xxxx python scripts/europeana_collect.py    # 발급 키 사용 (권장)
    python scripts/europeana_collect.py --out docs/data/europeana.json --countries 8
    python scripts/europeana_collect.py --no-countries        # 전체 집계만 (요청 31회)

발급: https://pro.europeana.eu/page/get-api  (무료, 비상업·연구 목적)
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ENDPOINT = "https://api.europeana.eu/record/v2/search.json"
UA = "global-archive-research-monitor/1.0 (academic research)"

# ── 집계 구간 정의 ────────────────────────────────────────────────
DECADES = [
    ("pre1500", "~1499", "YEAR:[* TO 1499]"),
    ("1500", "1500s", "YEAR:[1500 TO 1599]"),
    ("1600", "1600s", "YEAR:[1600 TO 1699]"),
    ("1700", "1700s", "YEAR:[1700 TO 1799]"),
    ("1800", "1800s", "YEAR:[1800 TO 1899]"),
    ("1900", "1900s", "YEAR:[1900 TO 1909]"),
    ("1910", "1910s", "YEAR:[1910 TO 1919]"),
    ("1920", "1920s", "YEAR:[1920 TO 1929]"),
    ("1930", "1930s", "YEAR:[1930 TO 1939]"),
    ("1940", "1940s", "YEAR:[1940 TO 1949]"),
    ("1950", "1950s", "YEAR:[1950 TO 1959]"),
    ("1960", "1960s", "YEAR:[1960 TO 1969]"),
    ("1970", "1970s", "YEAR:[1970 TO 1979]"),
    ("1980", "1980s", "YEAR:[1980 TO 1989]"),
    ("1990", "1990s", "YEAR:[1990 TO 1999]"),
    ("2000", "2000s", "YEAR:[2000 TO 2009]"),
    ("2010", "2010s", "YEAR:[2010 TO 2019]"),
    ("2020", "2020s", "YEAR:[2020 TO 2099]"),
]

ERAS = [
    ("pre1800", "~1799", "YEAR:[* TO 1799]"),
    ("1800", "1800–1899", "YEAR:[1800 TO 1899]"),
    ("1900", "1900–1949", "YEAR:[1900 TO 1949]"),
    ("1950", "1950–1999", "YEAR:[1950 TO 1999]"),
    ("2000", "2000~", "YEAR:[2000 TO 2099]"),
]

KEYWORDS = [
    ("manuscript", "고문서·필사본", "manuscript"),
    ("photograph", "사진", "photograph"),
    ("map", "지도", "map"),
    ("newspaper", "신문", "newspaper"),
    ("postcard", "엽서", "postcard"),
    ("painting", "회화", "painting"),
    ("sheetmusic", "악보", '"sheet music"'),
    ("film", "영화·영상", "film"),
    ("interview", "구술·인터뷰", "interview"),
    ("costume", "복식", "costume"),
    ("folklore", "민속", "folklore"),
    ("archives", "기록물·문서", "archives"),
]

FACETS = ["COUNTRY", "YEAR", "TYPE", "PROVIDER", "LANGUAGE", "REUSABILITY", "RIGHTS"]

# 주제별 시대 구성 — '요즘 연구되는 주제'를 가려내기 위한 3구간
TREND_ERAS = [
    ("pre1950", "~1949", "YEAR:[* TO 1949]"),
    ("1950", "1950–1999", "YEAR:[1950 TO 1999]"),
    ("2000", "2000~", "YEAR:[2000 TO 2099]"),
]


class Collector:
    def __init__(self, key: str, delay: float = 0.35):
        self.key = key
        self.delay = delay
        self.requests = 0
        self.retries = 0

    def search(self, query: str = "*:*", qf: list[str] | None = None,
               facets: list[str] | None = None) -> dict:
        params = [("wskey", self.key), ("query", query), ("rows", "0")]
        if facets:
            params.append(("profile", "facets"))
            params += [("facet", f) for f in facets]
        params += [("qf", q) for q in (qf or [])]
        url = f"{ENDPOINT}?{urllib.parse.urlencode(params)}"

        for attempt in range(4):
            self.requests += 1
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            try:
                with urllib.request.urlopen(req, timeout=40) as res:
                    data = json.loads(res.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503, 504):
                    self.retries += 1
                    wait = 3 * (attempt + 1)
                    print(f"  · HTTP {e.code} — {wait}s 후 재시도")
                    time.sleep(wait)
                    continue
                body = e.read().decode("utf-8", "replace")[:200]
                raise RuntimeError(f"Europeana {e.code}: {body}") from e
            except urllib.error.URLError as e:
                self.retries += 1
                print(f"  · 연결 실패({e.reason}) — 재시도")
                time.sleep(3 * (attempt + 1))
                continue
            if data.get("success") is False:
                raise RuntimeError(f"Europeana error: {str(data)[:200]}")
            return data
        raise RuntimeError(f"요청 실패(재시도 초과): {url}")


def facet_map(data: dict) -> dict:
    return {
        f["name"]: [{"label": x["label"], "count": x["count"]} for x in f.get("fields", [])]
        for f in data.get("facets", [])
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="Europeana 연구 동향 수집")
    ap.add_argument("--key", default=None, help="Europeana API 키 (기본: EUROPEANA_KEY 또는 데모 키)")
    ap.add_argument("--out", default="docs/data/europeana.json")
    ap.add_argument("--countries", type=int, default=8, help="국가별 프로필을 만들 상위 국가 수")
    ap.add_argument("--delay", type=float, default=0.35, help="요청 간 대기(초)")
    ap.add_argument("--no-countries", action="store_true", help="국가별 프로필 생략")
    args = ap.parse_args()

    import os
    key = args.key or os.environ.get("EUROPEANA_KEY") or "api2demo"
    key_kind = "demo" if key == "api2demo" else "issued"
    c = Collector(key, args.delay)
    t0 = time.time()

    print(f"Europeana 수집 시작 — key={key_kind}, 시대 {len(DECADES)}구간, 주제 {len(KEYWORDS)}종")

    overview = c.search(facets=FACETS)
    facets = facet_map(overview)
    total = overview["totalResults"]
    print(f"  전체 {total:,}건 · facet {', '.join(facets)}")
    time.sleep(args.delay)

    decades = []
    for k, label, qf in DECADES:
        n = c.search(qf=[qf])["totalResults"]
        decades.append({"key": k, "label": label, "count": n})
        print(f"  시대 {label}: {n:,}")
        time.sleep(args.delay)

    keywords = []
    for k, label, query in KEYWORDS:
        n = c.search(query=query)["totalResults"]
        eras = []
        for ek, elabel, eqf in TREND_ERAS:
            en = c.search(query=query, qf=[eqf])["totalResults"]
            eras.append({"key": ek, "label": elabel, "count": en})
            time.sleep(args.delay)
        keywords.append({"key": k, "label": label, "query": query, "count": n, "eras": eras})
        print(f"  주제 {label}: {n:,} / 시대 {[e['count'] for e in eras]}")

    countries = []
    if not args.no_countries:
        for entry in facets.get("COUNTRY", [])[: args.countries]:
            name = entry["label"]
            eras = []
            for k, label, qf in ERAS:
                n = c.search(qf=[f'COUNTRY:"{name}"', qf])["totalResults"]
                eras.append({"key": k, "label": label, "count": n})
                time.sleep(args.delay)
            countries.append({"name": name, "count": entry["count"], "eras": eras})
            print(f"  국가 {name}: {entry['count']:,} / 시대 {[e['count'] for e in eras]}")

    result = {
        "meta": {
            "generatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
            "source": "Europeana Search API v2",
            "endpoint": ENDPOINT,
            "query": "*:*",
            "keyKind": key_kind,
            "requests": c.requests,
            "retries": c.retries,
            "elapsedSec": round(time.time() - t0),
            "note": (
                "facet·필터 집계만 사용합니다(레코드 본문 미저장). 연도가 여러 개인 레코드는 여러 시대 구간에 "
                "중복 집계될 수 있고, COUNTRY/YEAR facet은 상위 50개까지만 반환되므로 시대별 합계가 전체와 다를 수 있습니다."
            ),
            "license": "Europeana 메타데이터는 대체로 CC0, 미디어(이미지·음원)는 레코드별 라이선스입니다.",
        },
        "totalResults": total,
        "facets": facets,
        "decades": decades,
        "keywords": keywords,
        "countries": countries,
    }

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n저장: {out} (요청 {c.requests}회, 재시도 {c.retries}회, {result['meta']['elapsedSec']}s)")


if __name__ == "__main__":
    main()
