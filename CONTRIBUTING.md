# 기여 가이드 (Contributing Guide)

## 개발 환경 설정

```bash
git clone <repository-url>
cd records-ai-workspace
npm install
cp .env.example .env
# .env에 ANTHROPIC_API_KEY 설정
bash scripts/setup.sh
npm run dev
```

## 브랜치 전략

- `main` — 프로덕션 안정 버전
- `develop` — 개발 통합 브랜치
- `feature/*` — 기능 개발
- `fix/*` — 버그 수정
- `skill/*` — 새 스킬 추가

## 커밋 컨벤션

[Conventional Commits](https://www.conventionalcommits.org/) 형식을 따릅니다:

```
feat: 새 기능 추가
fix: 버그 수정
docs: 문서 변경
refactor: 리팩토링
test: 테스트 추가/수정
chore: 빌드/설정 변경
skill: 스킬 추가/수정
```

예시:
```
feat(records-classifier): ISAD(G) 메타데이터 자동 생성 추가
fix(database): FTS5 인덱스 갱신 트리거 수정
skill(archive-researcher): JACAR API 연동 구현
```

## 새 스킬 추가하기

### 1단계: 디렉토리 생성
```bash
mkdir -p skills/my-skill/{scripts,references,assets}
```

### 2단계: SKILL.md 작성
```yaml
---
name: my-skill
description: 스킬 설명 (최소 20자)
version: 1.0.0
triggers:
  - 트리거 키워드 1
  - 트리거 키워드 2
  - 트리거 키워드 3  # 최소 3개 권장
---

## 스킬 개요
(상세 설명)
```

### 3단계: 실행 스크립트 작성
```typescript
// skills/my-skill/scripts/main.ts
import type { SkillResult } from '../../src/types/index.js';

export async function execute(input: any): Promise<SkillResult> {
  // 구현
}
```

### 4단계: 유효성 검사
```bash
npx tsx scripts/validate-skills.ts
```

## 새 플러그인 추가하기

1. `plugins/` 아래에 디렉토리 생성
2. `index.ts` 작성
3. `plugins/manifest.json`에 등록
4. Hook 연결이 필요하면 `onPreToolUse`, `onPostToolUse` 등 핸들러 export

## 테스트

```bash
npm test                # 단위 테스트
npm run test:watch      # 와치 모드
npm run test:e2e        # E2E 테스트 (서버 필요)
```

모든 PR은 다음을 통과해야 합니다:
- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npx tsx scripts/validate-skills.ts`

## 코드 리뷰 체크리스트

- [ ] TypeScript strict mode 준수
- [ ] 모든 사용자 입력에 Zod 유효성 검사 적용
- [ ] 에러 처리 및 로깅 포함
- [ ] 민감정보(API 키 등) 하드코딩 없음
- [ ] 단위 테스트 포함
- [ ] SKILL.md 또는 문서 업데이트 (해당 시)
