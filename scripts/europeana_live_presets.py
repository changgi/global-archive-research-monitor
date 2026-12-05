#!/usr/bin/env python3
"""Europeana 실시간 검색 체험용 내장 스냅샷 생성기 (표준 라이브러리만 사용).

대시보드(docs/index.html)의 「실시간 키워드 검색」이 API 한도·오프라인에서도
동작하도록, 프리셋 키워드의 실측 결과(건수·국가/유형/연도 facet·대표 유물)를
JSON으로 떠서 index.html 의 PRESET_DATA 블록에 넣습니다.

사용:
    python scripts/europeana_live_presets.py                 # 데모 키
    EUROPEANA_KEY=xxxx python scripts/europeana_live_presets.py
    python scripts/europeana_live_presets.py --out docs/data/europeana-live-presets.json
"""
from __future__ import annotations

import argparse
import json
import os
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

# (키, 화면 라벨, 질의, 설명)
PRESETS = [
    ("korea", "Korea", "Korea", "한반도 관련 유럽 소장 자료"),
    ("joseon", "Joseon", "Joseon", "조선 왕조 관련 기록"),
    ("corea", "Corea", "Corea", "조선을 부르던 또 다른 이름 — 개화기·대한제국 유럽 표기"),
    ("seoul", "Seoul", "Seoul", "서울(경성) 사진·지도"),
    ("printing", "printing", "printing", "인쇄·활자 문화"),
    ("map", "map", "map", "지도"),
    ("manuscript", "manuscript", "manuscript", "고문서·필사본"),
    ("photograph", "photograph", "photograph", "사진"),
    ("newspaper", "newspaper", "newspaper", "신문"),
]

FACETS = ["COUNTRY", "LANGUAGE", "TYPE", "YEAR"]
ITEM_FIELDS = [
    "title", "year", "country", "type", "dataProvider", "provider",
    "edmPreview", "edmIsShownAt", "guid", "rights", "previewNoDistribute",
]


def call(key: str, params: list[tuple[str, str]]) -> dict:
    url = f"{ENDPOINT}?{urllib.parse.urlencode([('wskey', key)] + params)}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=40) as res:
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (429, 500, 502, 503, 504):
                wait = 3 * (attempt + 1)
                print(f"    · HTTP {e.code} — {wait}s 후 재시도")
                time.sleep(wait)
                continue
            raise
        except urllib.error.URLError as e:
            last = e
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"Europeana 요청 실패: {last}")


def facet_map(data: dict) -> dict:
    out: dict[str, list[dict]] = {}
    for block in data.get("facets") or []:
        out[block.get("name")] = [{"label": f["label"], "count": f["count"]}
                                  for f in block.get("fields", [])]
    return out


RIGHTS = [
    ("open", ("publicdomain", "zero/1.0", "/by/", "/by-sa/", "/by-nc/", "/by-nc-sa/", "/by-nc-nd/")),
]


def rights_class(url: str) -> str:
    """라이선스 URL을 세 갈래로만 요약한다(카드 배지용)."""
    u = (url or "").lower()
    if not u:
        return ""
    if "publicdomain" in u or "zero" in u:
        return "open"
    if "/by" in u or "/by-sa" in u:
        return "cc-by"
    if "inc" in u:
        return "restricted"
    return "other"


def first(v):
    if isinstance(v, list):
        return v[0] if v else None
    return v


def pick_items(data: dict, limit: int = 12) -> list[dict]:
    items = []
    for it in data.get("items") or []:
        if it.get("previewNoDistribute"):
            continue
        title = first(it.get("title")) or ""
        title = " ".join(str(title).split())
        if len(title) > 110:
            title = title[:107] + "…"
        preview = first(it.get("edmPreview")) or ""
        if not preview:
            continue
        items.append({
            "title": title or "(제목 없음)",
            "year": first(it.get("year")) or "",
            "country": first(it.get("country")) or "",
            "type": it.get("type") or "",
            "provider": first(it.get("dataProvider")) or first(it.get("provider")) or "",
            "img": preview,
            "link": first(it.get("edmIsShownAt")) or it.get("guid") or "",
            "guid": it.get("guid") or "",
            "rights": rights_class(first(it.get("rights")) or ""),
        })
        if len(items) >= limit:
            break
    return items


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="docs/data/europeana-live-presets.json")
    ap.add_argument("--rows", type=int, default=9)
    ap.add_argument("--delay", type=float, default=1.0)
    args = ap.parse_args()

    key = os.environ.get("EUROPEANA_KEY", "api2demo")
    presets, requests = {}, 0

    for pid, label, query, blurb in PRESETS:
        print(f"· {label} ({query})")
        facets_raw = call(key, [("query", query), ("rows", "0"), ("profile", "facets")] +
                          [("facet", f) for f in FACETS])
        requests += 1
        time.sleep(args.delay)
        items_raw = call(key, [("query", query), ("rows", str(args.rows)),
                               ("profile", "standard"), ("media", "true")])
        requests += 1
        time.sleep(args.delay)

        fm = facet_map(facets_raw)
        presets[pid] = {
            "id": pid,
            "label": label,
            "query": query,
            "blurb": blurb,
            "total": facets_raw.get("totalResults", 0),
            "matched": items_raw.get("totalResults", 0),
            "country": (fm.get("COUNTRY") or [])[:10],
            "language": (fm.get("LANGUAGE") or [])[:10],
            "type": (fm.get("TYPE") or [])[:6],
            "year": (fm.get("YEAR") or [])[:50],
            "items": pick_items(items_raw, args.rows),
        }
        print(f"    total={presets[pid]['total']:,}  items={len(presets[pid]['items'])}")

    payload = {
        "meta": {
            "generatedAt": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
            "source": "Europeana Search API v2",
            "endpoint": ENDPOINT,
            "keyKind": "custom" if os.environ.get("EUROPEANA_KEY") else "demo",
            "requests": requests,
            "note": "프리셋 키워드의 실측 스냅샷입니다. 연도 분포는 YEAR facet 상위 50개 연도 기준이며, "
                    "유물 카드는 media=true(이미지 보유) 결과에서 가져옵니다. 국가·언어 facet은 상위 10개까지 담습니다.",
        },
        "presets": presets,
    }

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"저장: {out} ({out.stat().st_size:,} bytes, 요청 {requests}회)")

    # 대시보드가 <script src>로 그대로 읽는 파일 (주석 한 줄 + 압축 JSON)
    js = out.with_suffix(".js")
    stamp = payload["meta"]["generatedAt"][:10]
    js.write_text(
        "/* Europeana 실시간 검색 프리셋 스냅샷 · " + stamp + " 실측 · "
        "scripts/europeana_live_presets.py 로 재생성 */\n"
        "window.EUROPEANA_LIVE_PRESETS = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"저장: {js} ({js.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
