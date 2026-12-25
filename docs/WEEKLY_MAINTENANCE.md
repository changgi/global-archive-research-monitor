# 주간 유지보수 (WEEKLY_MAINTENANCE.md)

> 매주 한 번, 사람이 아니라 **에이전트가 돌려도 되는** 점검 목록. 결과는 숫자로 적는다(예: "110 → 110").
> 규칙: 읽고 재는 것만 자동으로 한다. **커밋 · 푸시 · 배포 · 삭제는 사람의 승인 뒤에** 한다.
> 최종 갱신: 2026-12-25

## 체크리스트

- [ ] **죽은 코드(dead code)** — 아무도 부르지 않는 `tools/` · `src/` 함수·파일·내보내기 목록과 줄 수 (기준선: 2026-12-25, 미측정 — 이번 주에 처음 잰다)
- [ ] **안 쓰는 의존성** — `package.json` 의 dependencies·devDependencies 중 `src/`·`tools/`·`scripts/`·`tests/` 에서 import 되지 않는 패키지 수
- [ ] **불안정 테스트(flaky)** — `npm test -- --api.host 127.0.0.1` 을 3번 돌려 결과가 바뀌는 시험 수와 원인 한 줄 (기준: 110 passed / 110)
- [ ] **CI 시간** — `gh run list -R changgi/global-archive-research-monitor -L 5` 로 최근 `CI/CD` 실행 길이와 가장 느린 작업 3개 (기준: 7작업 · 158초 · run 50630153131)
- [ ] **번들 · 저장소 용량** — `python3 scripts/repo_size.py --json` 의 추적 파일 수·줄 수와 `dist/` 크기, 큰 파일 TOP 5 (기준: 404 파일 · 70,231 줄)
- [ ] **문서 최신화** — `python3 scripts/verify_doc_sync.py --gate` 5/5 와 README·`docs/PRODUCT.md`·`DESIGN.md`·`docs/SECURITY.md`의 숫자·명령이 코드와 맞나 (기준: 시험 110 · API 273 · 기법 21 · 404 파일 · 70,231 줄)
- [ ] **의존성 · 보안** — `npm audit --audit-level=high` 의 high 이상 개수, `node tests/security-gate.mjs`(기준 통과 16 · 실패 0), `node scripts/hooks/secret-detection.js`(시크릿 0), 새로 낡은 메이저 패키지
- [ ] **게이트 자기시험** — `python3 scripts/gate_selftest.py` 4/4(통과 4 · 실패 0 · 건너뜀 0)와 `verify.recipe.json` 의 `run` 통과(`ready_ms` 5,000 이내)
- [ ] **남겨 둔 표시** — `src/`·`tools/`·`scripts/` 의 TODO · FIXME · 임시 주석 개수와 지난주 대비 증감 (`grep -rnE "TODO|FIXME|HACK|XXX" src tools scripts | wc -l`)
- [ ] **크래시 · 오류 로그** — `data/logs/` 에서 지난주 반복된 오류 상위 3개와 첫 발생 시각

## 보고 형식

| 항목 | 지난주 | 이번 주 | 조치(했나 / 사람이 정할 것) |
|---|---|---|---|
| 예: 시험 통과 수 | 110 | 110 | 유지 |
| 예: CI 실행 길이 | 158초 | — | 측정 |

## 재현 명령 (기준선 2026-12-25)

```bash
export PATH=/workspace/.node/node-v22.23.5-linux-x64/bin:$PATH   # 로컬 node 가 PATH 에 없을 때
python3 scripts/repo_size.py --json
node tests/security-gate.mjs
python3 scripts/gate_selftest.py
python3 scripts/verify_doc_sync.py --gate
npm test -- --api.host 127.0.0.1
```
