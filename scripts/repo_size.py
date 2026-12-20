#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""repo_size.py — 저장소 규모 실측 (README 「시스템 규모」의 '파일 · 줄' 수치 근거)

정의 (records-ai-workspace 가 2026-12-19 게이트에서 쓴 것과 같다)
  · 파일 수 = git 이 추적하는 파일 수 (git ls-files, 바이너리 포함)
  · 줄 수   = 추적 파일 중 UTF-8 로 읽히는 텍스트 파일의 전체 줄 수 (파일마다 splitlines() 합)

쓰는 법
  python3 scripts/repo_size.py            # 한 줄 요약
  python3 scripts/repo_size.py --json     # {"files": N, "lines": M, "text_files": .., "binary_files": ..}
문서 수치 게이트(scripts/doc_sync_facts.json)는 --json 의 files · lines 를 probe 로 읽는다.
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]


def measure() -> dict:
    probe = subprocess.run(["git", "ls-files", "-z"], cwd=str(ROOT), capture_output=True)
    if probe.returncode != 0:
        raise RuntimeError("git ls-files 실패 — git 저장소에서 실행해야 한다")
    files = [p for p in probe.stdout.decode("utf-8", "surrogateescape").split("\0") if p]
    lines = 0
    text_files = 0
    binary_files = 0
    for rel in files:
        try:
            data = (ROOT / rel).read_bytes()
        except OSError:
            binary_files += 1
            continue
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            binary_files += 1
            continue
        lines += len(text.splitlines())
        text_files += 1
    return {"files": len(files), "lines": lines, "text_files": text_files, "binary_files": binary_files}


def main() -> int:
    try:
        out = measure()
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    if "--json" in sys.argv:
        print(json.dumps(out, ensure_ascii=False))
    else:
        print(f"{out['files']} 파일 · {out['lines']:,} 줄 (텍스트 {out['text_files']} · 바이너리 {out['binary_files']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
