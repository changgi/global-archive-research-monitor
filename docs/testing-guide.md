# 테스트 가이드

> 10+ 파일, 90+ assertions, 100% pass 목표

## 테스트 실행

```bash
npm test                           # 전체 (단위+통합)
npx vitest run --reporter=verbose  # 상세 출력
npx vitest --watch                 # 감시 모드
npm run test:e2e                   # E2E (서버 실행 필요)
```

## 테스트 구조

```
tests/
├── unit/                          # 개별 모듈 단위 테스트
│   ├── database.test.ts           # DB CRUD, 마이그레이션
│   ├── skill-engine.test.ts       # 스킬 로딩, 매칭
│   ├── vector-search.test.ts      # TF-IDF, 코사인 유사도
│   ├── scheduler.test.ts          # 스케줄러 등록, 실행
│   ├── validators.test.ts         # Zod 유효성 검사
│   ├── plugin-loader.test.ts      # 플러그인 로딩
│   ├── middleware.test.ts         # 7개 미들웨어 실행
│   └── channels.test.ts          # 메시지 라우팅, 포맷
├── integration/                   # 모듈 간 통합 테스트
│   ├── api.test.ts                # Express 라우터 실제 호출
│   └── skill-hub.test.ts         # 스킬엔진+라우팅+디스커버리+온톨로지+워크플로우
└── e2e/                           # 엔드투엔드 (서버 필요)
    └── api.spec.ts                # Playwright 기반 API 테스트
```

## 테스트 작성 규칙

1. 새 스킬 추가 시 반드시 skill-hub.test.ts에 매칭 테스트 추가
2. 새 API 엔드포인트 추가 시 api.test.ts에 테스트 추가
3. 새 미들웨어 추가 시 middleware.test.ts에 phase 실행 테스트 추가
4. DB 스키마 변경 시 database.test.ts 업데이트

## 커버리지 확인

```bash
npx vitest run --coverage
```

## TypeScript 컴파일 체크

```bash
npx tsc --noEmit   # 0 errors 유지
```

## Emulate 패턴: 오프라인 API 에뮬레이션

교육센터 Windows 환경에서 외부 API 없이 전체 테스트 가능:

### NARA Catalog API 에뮬레이터
수강생 실습 시 실제 NARA API 대신 로컬 에뮬레이터 사용:
```yaml
# seed-nara.yaml
tokens:
  student_token:
    login: student
    scopes: [read]
nara:
  records:
    - naId: "595094"
      title: "Korean War Records"
      recordGroup: "RG 331"
      description: "Records relating to Korean conflict"
    - naId: "7578510"
      title: "Education Records Korea"
      recordGroup: "RG 407"
```

### Claude API 에뮬레이터
CI 테스트 시 실제 Claude API 호출 없이 응답 시뮬레이션:
```yaml
claude:
  responses:
    - prompt_pattern: "분류"
      response: '{"classification":"일반문서","confidence":0.95}'
    - prompt_pattern: "법률"
      response: '{"articles":["제26조","시행령 제32조"]}'
```

### 장점
- 네트워크 없는 환경에서 전체 테스트 가능
- API 비용 $0 (Claude API 호출 없음)
- 결정적(deterministic) 테스트 결과
- 수강생 실습 시 실수로 실제 API 호출 방지
