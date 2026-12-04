#!/usr/bin/env python3
"""수집 JSON → Markdown 연구 동향 보고서 + 대시보드용 데이터 파일.

사용:
    python scripts/europeana_report.py docs/data/europeana-2026-12-04.json
    # → docs/data/europeana-report-2026-12-04.md
    # → docs/data/europeana-latest.json  (대시보드가 읽는 최신본)
    # → docs/data/europeana-latest.js    (file://·오프라인에서도 열리도록 window에 주입)
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def pct(n: int, d: int) -> float:
    return (n / d * 100) if d else 0.0


def nfmt(n: int) -> str:
    return f"{n:,}"


def bar(n: int, top: int, width: int = 22) -> str:
    filled = round(width * n / top) if top else 0
    return "█" * max(filled, 0) + "·" * (width - max(filled, 0))


def derive(d: dict) -> dict:
    total = d["totalResults"]
    decades = d["decades"]
    dated = sum(x["count"] for x in decades)
    peak = max(decades, key=lambda x: x["count"])
    types = {x["label"]: x["count"] for x in d["facets"].get("TYPE", [])}
    reuse = {x["label"]: x["count"] for x in d["facets"].get("REUSABILITY", [])}
    reuse_total = sum(reuse.values()) or 1
    countries = d["facets"].get("COUNTRY", [])
    top5 = sum(c["count"] for c in countries[:5])

    profiles = []
    for c in d.get("countries", []):
        eras = c["eras"]
        era_sum = sum(e["count"] for e in eras)
        profiles.append({
            "name": c["name"],
            "count": c["count"],
            "eras": eras,
            "dated": era_sum,
            "datedShare": pct(era_sum, c["count"]),
            "modern": pct(eras[-1]["count"], c["count"]),
        })

    return {
        "total": total,
        "dated": dated,
        "datedShare": pct(dated, total),
        "peak": peak,
        "types": types,
        "imageShare": pct(types.get("IMAGE", 0), total),
        "reuse": reuse,
        "openShare": pct(reuse.get("open", 0), reuse_total),
        "countries": countries,
        "top5Share": pct(top5, total),
        "profiles": profiles,
        "keywords": sorted(d["keywords"], key=lambda x: -x["count"]),
    }


def render(d: dict, m: dict) -> str:
    total = m["total"]
    gen = d["meta"]["generatedAt"][:10]
    lines = []
    a = lines.append

    a(f"# Europeana 글로벌 아카이브 연구 동향 — {gen}")
    a("")
    a(f"> 데이터: [Europeana Search API v2]({d['meta']['endpoint']}) · 질의 `{d['meta']['query']}` · "
      f"{nfmt(total)}건 · 수집 {d['meta']['requests']}회 요청 · "
      f"키 `{d['meta']['keyKind']}` · 생성 {d['meta']['generatedAt']}")
    a("")
    a("## 한눈에")
    a("")
    a(f"- **집계 대상**: {nfmt(total)}건 (유럽 전역 디지털 문화유산 메타데이터)")
    a(f"- **연도가 확인되는 레코드**: {nfmt(m['dated'])}건 ({m['datedShare']:.1f}%) — "
      f"나머지는 생산연도 메타데이터가 비어 있음")
    a(f"- **가장 두터운 시대**: {m['peak']['label']} ({nfmt(m['peak']['count'])}건, "
      f"{pct(m['peak']['count'], m['dated']):.1f}% of dated)")
    a(f"- **가장 큰 국가**: {m['countries'][0]['label']} {nfmt(m['countries'][0]['count'])}건 "
      f"(상위 5개국 합계 {m['top5Share']:.1f}%)")
    a(f"- **유형**: 이미지 {m['imageShare']:.1f}% — 컬렉션이 사실상 '사진·스캔' 중심")
    a(f"- **재사용**: open {m['openShare']:.1f}% · restricted "
      f"{pct(m['reuse'].get('restricted', 0), sum(m['reuse'].values())):.1f}% · permission "
      f"{pct(m['reuse'].get('permission', 0), sum(m['reuse'].values())):.1f}%")
    a("")

    a("## 1. 국가별 규모 — 상위 15개국")
    a("")
    a("| # | 국가 | 건수 | 비중 |")
    a("|---:|---|---:|---:|")
    for i, c in enumerate(m["countries"][:15], 1):
        a(f"| {i} | {c['label']} | {nfmt(c['count'])} | {pct(c['count'], total):.1f}% |")
    a("")
    a(f"상위 5개국이 전체의 **{m['top5Share']:.1f}%**를 차지합니다. 집계 국가 수: {len(m['countries'])}개.")
    a("")

    a("## 2. 시대 분포")
    a("")
    a("| 구간 | 건수 | 비중(연도 확인분) | 분포 |")
    a("|---|---:|---:|---|")
    top = max(x["count"] for x in d["decades"])
    for x in d["decades"]:
        a(f"| {x['label']} | {nfmt(x['count'])} | {pct(x['count'], m['dated']):.1f}% | {bar(x['count'], top)} |")
    a("")
    a("19세기(1800s)가 가장 두껍고 20세기 전반이 고르게 깔려 있습니다. "
      "2020년대가 얇은 것은 최근 자료의 디지털화·공개 지연으로 읽을 수 있습니다.")
    a("")

    a("## 3. 유형 · 재사용 조건")
    a("")
    a("| 유형 | 건수 | 비중 |")
    a("|---|---:|---:|")
    for k, v in sorted(m["types"].items(), key=lambda kv: -kv[1]):
        a(f"| {k} | {nfmt(v)} | {pct(v, total):.1f}% |")
    a("")
    a("| 재사용 | 건수 | 비중 |")
    a("|---|---:|---:|")
    rsum = sum(m["reuse"].values()) or 1
    for k, v in sorted(m["reuse"].items(), key=lambda kv: -kv[1]):
        a(f"| {k} | {nfmt(v)} | {pct(v, rsum):.1f}% |")
    a("")
    a("`open`은 자유 재사용 가능, `restricted`·`permission`은 조건 확인이 필요합니다. "
      "카드뉴스·전시에 쓰려면 `REUSABILITY:open` 필터를 먼저 거는 편이 안전합니다.")
    a("")

    a("## 4. 주제 키워드 규모")
    a("")
    a("| 주제 | 질의 | 건수 | 전체 대비 |")
    a("|---|---|---:|---:|")
    for k in m["keywords"]:
        a(f"| {k['label']} | `{k['query']}` | {nfmt(k['count'])} | {pct(k['count'], total):.1f}% |")
    a("")
    a("사진·신문·영상이 상위권입니다. 즉 Europeana의 무게중심은 '기록물 원문'보다 "
      "'시각 자료'에 있습니다.")
    a("")

    trend = [k for k in m["keywords"] if k.get("eras")]
    if trend:
        a("## 4-1. 주제별 시대 구성 — 지금 다뤄지는 주제는 무엇인가")
        a("")
        a("| 주제 | ~1949 | 1950–1999 | 2000~ | 현대(2000~) 비중 |")
        a("|---|---:|---:|---:|---:|")
        rows = []
        for k in trend:
            e = {x["key"]: x["count"] for x in k["eras"]}
            ssum = e.get("pre1950", 0) + e.get("1950", 0) + e.get("2000", 0)
            rows.append((k, e, pct(e.get("2000", 0), ssum)))
        for k, e, modern in sorted(rows, key=lambda r: -r[2]):
            a(f"| {k['label']} | {nfmt(e.get('pre1950', 0))} | {nfmt(e.get('1950', 0))} | "
              f"{nfmt(e.get('2000', 0))} | **{modern:.1f}%** |")
        a("")
        top_mod = max(rows, key=lambda r: r[2])
        top_old = min(rows, key=lambda r: r[2])
        a(f"- 2000년 이후 자료 비중이 가장 높은 주제: **{top_mod[0]['label']} {top_mod[2]:.1f}%**")
        a(f"- 가장 역사 자료에 치우친 주제: **{top_old[0]['label']} {top_old[2]:.1f}%**")
        a("- 시대 구간 합계는 연도가 채워진 레코드만 대상으로 합니다(연도 확인분의 약 "
          f"{pct(sum(x['count'] for k in trend for x in k['eras']), total):.1f}%가 이 3구간에 걸림).")
        a("")

    if m["profiles"]:
        a("## 5. 국가별 시대 프로필 — 그리고 '연도 메타데이터 보유율'")
        a("")
        names = [p["name"] for p in m["profiles"]]
        eras = [e["label"] for e in m["profiles"][0]["eras"]]
        a("| 국가 | 전체 | " + " | ".join(eras) + " | 연도 확인율 |")
        a("|---|---:|" + "---:|" * len(eras) + "---:|")
        for p in m["profiles"]:
            cells = " | ".join(nfmt(e["count"]) for e in p["eras"])
            a(f"| {p['name']} | {nfmt(p['count'])} | {cells} | {p['datedShare']:.1f}% |")
        a("")
        best = max(m["profiles"], key=lambda p: p["datedShare"])
        worst = min(m["profiles"], key=lambda p: p["datedShare"])
        a(f"- 연도 메타데이터가 가장 잘 채워진 국가: **{best['name']} {best['datedShare']:.1f}%**, "
          f"가장 비어 있는 국가: **{worst['name']} {worst['datedShare']:.1f}%**")
        a("- 이 격차는 '그 나라에 자료가 적다'가 아니라 '연도 필드가 비어 있다'는 뜻입니다. "
          "국가 간 비교를 할 때는 분모를 전체가 아니라 **연도 확인분**으로 잡아야 왜곡이 줄어듭니다.")
        a("")

    a("## 6. 방법과 한계")
    a("")
    a("- 모든 수치는 Europeana Search API의 `totalResults`(facet·필터 집계)입니다. 레코드 본문은 저장하지 않습니다.")
    a("- 연도가 여러 개인 레코드는 여러 시대 구간에 중복 집계될 수 있어, 시대 합계는 전체와 일치하지 않습니다.")
    a(f"- `COUNTRY`·`YEAR` facet은 상위 50개까지만 반환됩니다. 국가 {len(m['countries'])}개는 facet 상위 목록에서 가져왔습니다.")
    a("- 데모 키(`api2demo`)는 호출이 제한됩니다. 반복 수집에는 [발급 키](https://pro.europeana.eu/page/get-api)를 쓰세요.")
    a("- 라이선스: 메타데이터는 대체로 CC0, 미디어는 레코드별 조건입니다.")
    a("")
    a("---")
    a("")
    a("*재현*: `python scripts/europeana_collect.py --out docs/data/europeana.json` → "
      "`python scripts/europeana_report.py docs/data/europeana.json`")
    return "\n".join(lines) + "\n"


def main() -> None:
    ap = argparse.ArgumentParser(description="Europeana 수집 JSON → Markdown 보고서")
    ap.add_argument("input")
    ap.add_argument("--outdir", default="docs/data")
    args = ap.parse_args()

    src = Path(args.input)
    d = json.loads(src.read_text(encoding="utf-8"))
    m = derive(d)
    md = render(d, m)

    outdir = Path(args.outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    stamp = (d["meta"]["generatedAt"] or datetime.now().isoformat())[:10]
    report = outdir / f"europeana-report-{stamp}.md"
    report.write_text(md, encoding="utf-8")

    latest_json = outdir / "europeana-latest.json"
    latest_json.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
    (outdir / "europeana-latest.js").write_text(
        "window.EUROPEANA_DATA = " + json.dumps(d, ensure_ascii=False) + ";\n", encoding="utf-8")

    print(f"보고서: {report}")
    print(f"최신본: {latest_json} · europeana-latest.js")


if __name__ == "__main__":
    main()
