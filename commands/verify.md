# /verify — 5단계 검증 루프 실행

Build → Test → Lint → Security → Skills 순서로 검증을 실행합니다.

## 사용법
```
/verify
```

## 검증 단계
1. **Build** (필수) — TypeScript 컴파일 체크
2. **Test** (필수) — Vitest 전체 테스트 실행
3. **Lint** (권고) — ESLint 검사
4. **Security** (필수) — 민감정보 탐지
5. **Skills** (권고) — 스킬 유효성 검사

## 결과 형식
```
✅ build (1200ms)
✅ test (3400ms)
⚠️ lint (800ms) — 경고 3건
✅ security (200ms)
✅ skills (500ms)

전체: PASS (5/5)
```
