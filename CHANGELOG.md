# 변경 이력 (Changelog)

이 프로젝트의 모든 주요 변경사항은 이 파일에 기록됩니다.
[Semantic Versioning](https://semver.org/) 규칙을 따릅니다.

## [Unreleased] — 2026-12-05

### ♿ 대시보드 접근성·디자인 17선 실측 개선 (`docs/index.html`)

디자인 17선 자동 감사(1920×1080 · 390×844) **68.1점(D) → 100점(A+)**.

- 명도 대비: 보조 회색 `--sub #a6aeba` / `--sub2 #8f99a9` / 코드 주석 `#8b95a6` — 텍스트 450개 전부 WCAG AA(4.5:1) 통과
- 타이포: 본문 11.5~13px → **16px**(섹션 설명 15px), H1 `clamp(30px,4.4vw,56px)`, 10~12px은 라벨·표 머리로 한정
- 터치 타겟: 390px에서 링크·버튼·칩·입력 **44×44px 이상**(프리셋 칩 31→44px, 인용 버튼 33×19→44×44)
- 모션: 막대 성장을 `width` → `transform: scaleX()`로 교체(레이아웃 트랜지션 42→0), 트랜지션 0.6s→0.28s,
  `prefers-reduced-motion: reduce`에서 애니메이션·트랜지션 전면 차단(156→0)
- 푸터: 1줄 → **3열**(브랜드·설명 / 문서·링크 / 출처·판본 — © 2026 · v3.2.1 · 최종 갱신)
- 기존 기능 유지: 실시간 검색·자료유형 필터·분포 요약 바·CSV/BibTeX/RIS·인용 1클릭·조사 보고서(.doc)·
  두 검색어 비교와 비교표 CSV/보고서(.doc) 모두 회귀 검증 완료

## [1.0.0] - 2026-03-22

### 🎉 최초 릴리스

#### Core Architecture
- Claude Code Project Structure 기반 프로젝트 구조 구현
- `CLAUDE.md` 프로젝트 메모리 (컨벤션, 아키텍처, 보안, 컨텍스트 관리)
- `.claude/settings.json` 권한/Hook/환경 변수 설정
- `.mcp.json` 5개 MCP 서버 정의 (GitHub, Postgres, Filesystem, Archives API, NARA Catalog)

#### Skills (4종)
- `records-classifier` — 기록물 자동 분류 + ISAD(G) 메타데이터
- `legal-advisor` — 공공기록물법 법률 자문
- `retention-scheduler` — 보존기간 산정 + 이관/폐기 스케줄링
- `archive-researcher` — NARA/TNA/NAK 멀티소스 아카이브 연구

#### Agents (3종)
- `records-analyst` — 기록물 종합 분석 멀티에이전트
- `training-assistant` — 교육과정 지원 에이전트
- `code-reviewer` — 코드 리뷰 자동화

#### Commands (5종)
- `/classify`, `/legal`, `/research`, `/retention`, `/review`

#### Services
- Express.js REST API (20+ 엔드포인트)
- SQLite + FTS5 전문검색 데이터베이스
- Claude API 연동 (분류, 법률 자문, 보존기간 평가, 채팅)
- Skill Engine (자동 매칭/실행 오케스트레이터)
- Vector Search Service (TF-IDF 시맨틱 검색)
- JWT 인증 미들웨어 (역할 기반 접근 제어)
- Scheduler Service (자동화 반복 작업)
- Plugin Loader (매니페스트 기반 동적 로딩)
- CLI 도구 (6개 서브커맨드)

#### Plugins (3종)
- `notification-hook` — Slack/이메일 알림
- `batch-processor` — 대량 기록물 일괄 처리
- `audit-export` — 감사 로그 내보내기 (JSON/CSV/HTML)

#### MCP Servers (2종 커스텀)
- `archives-api-server` — 국가기록원 OpenAPI 래핑
- `nara-catalog-server` — NARA Catalog API v2 래핑

#### Hooks (3종)
- `pre-tool-security-check` — 위험 명령어 차단
- `secret-detection` — 민감정보 탐지 (PreCommit)
- `validate-file-write` — 보호 경로 쓰기 차단

#### Infrastructure
- Dockerfile + docker-compose.yml
- GitHub Actions CI/CD (lint → test → validate → e2e → build)
- OpenAPI 3.1 스펙 + Swagger UI
- DB 마이그레이션 시스템
- 샘플 데이터 시드 (기록물 10건 + 법률 참조 12건)
- Graceful shutdown (스케줄러, 벡터 인덱스, DB)

#### Testing
- Vitest 단위 테스트 (database, skill-engine, validators, vector-search)
- Playwright E2E 테스트
- 스킬 유효성 검사 CLI

#### Reference Data
- 공공기록물법 분류체계 가이드
- 보존기간별 책정 기준표 (시행령 별표1)
- 공공기록물법 주요 조항 12건
