# Git 워크플로우 규칙

## 커밋 형식

Conventional Commits 필수:
```
feat(scope): 새 기능 추가
fix(scope): 버그 수정
docs: 문서 변경
refactor: 리팩토링 (기능 변경 없음)
test: 테스트 추가/수정
chore: 빌드/설정 변경
skill: 스킬 추가/수정
perf: 성능 개선
```

## 브랜치 전략

- `main` — 프로덕션 (직접 커밋 금지)
- `develop` — 통합 브랜치
- `feature/*` — 기능 개발
- `fix/*` — 버그 수정
- `skill/*` — 스킬 추가

## PR 규칙

- PR 제목은 커밋 형식과 동일
- 최소 1명 리뷰 승인
- CI 통과 필수 (lint + test + typecheck)
- 민감정보 스캔 통과 필수
