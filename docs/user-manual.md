# 📖 Records AI Workspace — 사용법 & 활용법 종합 매뉴얼

> 버전: 1.0.0 | 최종 업데이트: 2026-03-22
> 172파일 · 21,199줄 · 15 AI 스킬 · 8개 오픈소스 통합

---

## 목차

1. [빠른 시작 (5분)](#1-빠른-시작)
2. [기본 사용법](#2-기본-사용법)
3. [스킬별 활용 가이드](#3-스킬별-활용-가이드)
4. [하네스 팀 사용법](#4-하네스-팀-사용법)
5. [채널 (원격 제어)](#5-채널-원격-제어)
6. [유스케이스 시나리오](#6-유스케이스-시나리오)
7. [마케팅 스킬 활용](#7-마케팅-스킬-활용)
8. [고급 설정](#8-고급-설정)
9. [트러블슈팅](#9-트러블슈팅)

---

## 1. 빠른 시작

### Windows (권장)
```
1. 프로젝트 압축 해제
2. setup.bat 더블클릭 (npm install + DB 초기화)
3. start.bat 더블클릭 (서버 시작)
4. 브라우저에서 http://localhost:3200/api/docs 열기
```

### Linux / Mac
```bash
npm install
bash scripts/setup.sh
npm run dev
```

### Docker
```bash
docker-compose up -d
```

### 문서 변환 기능 사용 시
```bash
pip install markitdown    # MarkItDown 설치 (선택)
```

### 서버 시작 확인
```
http://localhost:3200          → API 서버
http://localhost:3200/health   → 서버 상태
http://localhost:3200/api/docs → Swagger UI
```

---

## 2. 기본 사용법

### 2.1 CLI 사용 (Windows)

```cmd
REM 기록물 분류
cli.bat classify --title "교육과정 운영 보고서" --desc "2026년 교육 운영 실적" --save

REM 법률 자문
cli.bat legal "비밀기록물 해제 절차는?"

REM 아카이브 연구
cli.bat research "Korean War" --source NARA,TNA

REM 보존기간 점검
cli.bat retention --scan-all

REM 시스템 상태
cli.bat status

REM AI 채팅
cli.bat chat "기록관리 전문요원의 역할은?"
```

### 2.2 API 사용

모든 API는 `http://localhost:3200/api/` 기준입니다.
Swagger UI(`/api/docs`)에서 직접 테스트할 수 있습니다.

```bash
# 기록물 검색
curl http://localhost:3200/api/records?q=교육

# 기록물 생성
curl -X POST http://localhost:3200/api/records \
  -H "Content-Type: application/json" \
  -d '{"title":"테스트","classification":"일반문서","retentionPeriod":"5년"}'

# AI 분류
curl -X POST http://localhost:3200/api/classify \
  -H "Content-Type: application/json" \
  -d '{"title":"교육과정 보고서","description":"2026년 운영 실적"}'

# 법률 자문
curl -X POST http://localhost:3200/api/legal \
  -H "Content-Type: application/json" \
  -d '{"query":"전자기록물 장기보존포맷 변환 의무"}'

# 시맨틱 검색
curl -X POST http://localhost:3200/api/search/semantic \
  -H "Content-Type: application/json" \
  -d '{"query":"AI 교육과정 역량강화","topK":5}'

# 문서 변환 (MarkItDown)
curl -X POST http://localhost:3200/api/convert \
  -H "Content-Type: application/json" \
  -d '{"filePath":"path/to/report.pdf"}'

# 변환 + 자동 분류
curl -X POST http://localhost:3200/api/convert-and-classify \
  -H "Content-Type: application/json" \
  -d '{"filePath":"path/to/document.docx"}'

# 시스템 모니터
curl http://localhost:3200/api/monitor

# CSV 내보내기
curl -X POST http://localhost:3200/api/export/csv \
  -H "Content-Type: application/json" \
  -d '{"filters":{}}'
```

### 2.3 데모 실행

```cmd
demo.bat      REM 9단계 라이브 데모 (Windows)
npx tsx scripts/demo.ts   REM Linux/Mac
```

### 2.4 Postman 테스트

1. `docs/records-ai-postman-collection.json`을 Postman에서 Import
2. `baseUrl` 변수가 `http://localhost:3200`인지 확인
3. 각 폴더별 요청 실행

---

## 3. 스킬별 활용 가이드

### 3.1 🏷️ records-classifier — 기록물 자동 분류

**용도**: 기록물 제목/설명으로 공공기록물법 8종 분류 + ISAD(G) 메타데이터 자동 생성

```
cli.bat classify --title "2026년 교육과정 운영 보고서" --desc "교육 운영 실적 분석" --save

결과:
  분류: 일반문서
  보존기간: 10년
  신뢰도: 94.2%
  키워드: 교육, 운영, 보고서, 2026
  ISAD(G): {referenceCode: "NAK-EDU-2026-R01"}
```

**팁**: `--save` 옵션을 붙이면 DB에 자동 저장됩니다.

### 3.2 ⚖️ legal-advisor — RAG 법률 자문

**용도**: 공공기록물법 12개 조항을 벡터 검색하여 관련 법조항을 즉시 인용

```
cli.bat legal "비밀기록물의 보존기간 만료 시 처리 절차는?"

결과:
  📖 공공기록물법 제32조 — 비밀 기록물 관리 [0.15]
  📖 공공기록물법 제27조 — 기록물의 폐기 [0.12]
  분석: 비밀이 해제된 기록물은 일반 기록물에 준하여 관리...
```

**팁**: RAG가 관련 조항을 자동으로 찾아주므로 정확한 조항 번호를 몰라도 됩니다.

### 3.3 📅 retention-scheduler — 보존기간 산정

**용도**: 시행령 별표1 기준 보존기간 산정 + 이관/폐기 대상 자동 식별

```
cli.bat retention --scan-all --dept "기록관리교육센터"

결과:
  총 12건 평가
  이관 대상: 2건 (30년 보존 만료)
  폐기 대상: 1건 (보존기간 경과)
  검토 필요: 3건
```

### 3.4 🔍 archive-researcher — 아카이브 연구

**용도**: NARA(미국), TNA(영국), NAK(한국) 동시 검색

```
cli.bat research "Korean War armistice" --source NARA,TNA --limit 20

결과:
  [NARA] 47건 — RG 331 한국 관련 기록물
  [TNA]  12건 — FO 371 외교 문서
```

### 3.5 📄 hwpx-parser — 한글 문서 파싱

**용도**: HWPX(한글) 파일에서 텍스트 추출 + 자동 분류 연동

```
API: POST /api/convert
{"filePath": "path/to/공문서.hwpx"}

→ Markdown 텍스트 추출 → records-classifier 연동 가능
```

### 3.6 📊 training-evaluator — 교육 평가

**용도**: 수강생 만족도 통계 + 카테고리별 분석 + AI 개선안

```
API: POST /api/skills/training-evaluator/execute
{"courseId": "COURSE-2026-AI", "courseName": "AI 역량강화 과정"}

결과:
  전체 만족도: 4.18점 (25명)
  교육내용: 4.25 | 강사: 4.42 | 시설: 3.78 | 운영: 4.12
  개선안 2건: 시설 환경 개선, 운영 프로세스 개선
```

### 3.7 🌐 browser-agent — 웹 브라우징

**용도**: NARA/TNA/국가기록원 웹사이트를 AI가 직접 탐색 (Agent DOM)

```bash
node skills/browser-agent/scripts/browser-cli.mjs \
  '[{"cmd":"goto","args":["https://catalog.archives.gov"]},{"cmd":"observe"},{"cmd":"extract"}]'
```

**허용 도메인**: catalog.archives.gov, discovery.nationalarchives.gov.uk, archives.go.kr 등 8개

### 3.8 📝 document-converter — 문서 변환 (MarkItDown)

**용도**: PDF/DOCX/PPTX/XLSX/HTML/이미지/오디오 등 25개 형식 → Markdown 변환

```
cli.bat convert "보고서.pdf" --classify --save

또는 API:
POST /api/convert {"filePath": "report.docx"}
POST /api/convert-and-classify {"filePath": "공문.pdf"}
GET  /api/convert/formats  → 지원 형식 목록
```

### 3.9 🧠 continuous-learning — 지속적 학습

**용도**: 세션에서 반복 패턴을 자동 감지 → 인스턴트 생성 → 스킬 진화

```
/learn               — 현재 세션 패턴 추출
/instinct-status     — 학습된 인스턴트 목록+신뢰도
/evolve              — 인스턴트 → 스킬 진화
```

### 3.10 ✅ verification-loop — 검증 루프

**용도**: Build→Test→Lint→Security→Skills 5단계 검증 + A~F 등급 판정

```
/checkpoint    — 현재 상태 저장
/verify        — 5단계 검증 실행
/eval          — A~F 등급 판정
```

### 3.11 💡 strategic-compact — 전략적 컴팩트

**용도**: 자동 95% 컴팩트 대신 논리적 중단점에서 /compact 제안

```
✅ 해야 할 때: 연구 완료 후, 마일스톤 후, 디버깅 후
❌ 하지 말 때: 구현 도중, 복잡한 디버깅 중
```

---

## 4. 하네스 팀 사용법

하네스는 4~5명의 전문가 에이전트가 팀으로 협력하는 Harness-100 패턴입니다.

### 4.1 기록물 분류 팀 (5명)

```
/harness classify "2026년 교육과정 운영 보고서" --mode full

실행 순서 (의존성 DAG):
  Phase 1 (병렬): classifier + keyword-extractor + retention-assessor
  Phase 2 (의존): metadata-generator ← Phase 1 결과
  Phase 3 (검증): qa-reviewer ← Phase 2 결과
```

| 모드 | 에이전트 | 용도 |
|------|---------|------|
| full | 5명 전체 | 프로덕션 (정확도 최우선) |
| reduced | 3명 | 빠른 분류 |
| single | 1명 | 간단한 분류 |

### 4.2 법률 자문 팀 (4명)

```
/harness legal "비밀기록물 해제 절차" --mode full

Phase 1 (병렬): rag-searcher + precedent-finder
Phase 2: legal-analyst (IRAC 분석)
Phase 3: legal-reviewer (교차 검증)
```

### 4.3 아카이브 연구 팀 (5명)

```
/harness research "Korean War armistice" --sources NARA,TNA --mode full

Phase 1 (병렬): nara-specialist + tna-specialist + nak-specialist
Phase 2: synthesizer (결과 통합)
Phase 3: bibliography-writer (참고문헌 생성)
```

---

## 5. 채널 (원격 제어)

Claude Code Channels로 Telegram/Discord에서 기록관리 업무를 지시합니다.

### 5.1 Telegram 설정

```bash
# 1. BotFather에서 봇 생성 → 토큰 복사
# 2. 플러그인 설치
/plugin install telegram
/telegram:configure   # 토큰 입력

# 3. 채널 모드 시작
claude --channels

# 4. Telegram에서 봇에 메시지 → 페어링 코드 입력
/channel:pair <code>
```

### 5.2 사용 예시

```
[Telegram] "교육과정 보고서 분류해줘"
[Claude]   "🏷️ 분류: 일반문서 | 보존기간: 10년 | 신뢰도: 94.2%"

[Telegram] "법률 자문: 전자기록물 보존 의무"
[Claude]   "📖 시행령 제40조 — 보존포맷(PDF/A)으로 변환 의무"

[Telegram] "상태"
[Claude]   "📋 서버: 🟢 | 스킬: 15 | 기록물: 12건 | 미처리: 3건"
```

### 5.3 메시지 라우팅 규칙

| 키워드 | 연결 스킬 |
|--------|---------|
| 분류 | records-classifier |
| 법률, 법 | legal-advisor (RAG) |
| 보존, 이관, 폐기 | retention-scheduler |
| 검색, NARA, TNA | archive-researcher |
| 평가, 만족도 | training-evaluator |
| 상태 | 시스템 현황 요약 |

---

## 6. 유스케이스 시나리오

### 6.1 📰 모닝 브리핑 (매일 자동)

매일 아침 Telegram으로 보존기간 만료 기록물, 활동 로그 요약, 법률 뉴스를 자동 발송합니다.

**설정**: `usecases/README.md`의 모닝 브리핑 프롬프트를 Claude Code에 입력

### 6.2 🔄 야간 자동 분류 파이프라인

`data/inbox/`에 파일을 넣어두면 밤사이 AI가 MarkItDown으로 변환 → 자동 분류 → 아침에 결과 보고합니다.

### 6.3 📊 동적 대시보드

15분마다 기록물 현황, 스킬 통계, 시스템 상태를 수집하여 HTML 대시보드를 생성하고 Discord에 요약을 전송합니다.

### 6.4 📚 주간 아카이브 연구 자동화

매주 설정된 키워드로 NARA/TNA/NAK를 자동 검색하고, 벡터 유사도로 중복을 제거한 후 주간 연구 보고서를 생성합니다.

### 6.5 🎓 교육과정 자동 운영

교육 전(안내 메일) → 교육 중(Q&A 즉답) → 교육 후(만족도 분석+후기 카드뉴스) 전체 사이클을 AI가 지원합니다.

### 6.6 🧠 세컨드 브레인

Telegram으로 메모를 보내면 AI가 자동 분류 + 벡터 인덱싱. 나중에 "검색 키워드"로 시맨틱 검색 가능합니다.

---

## 7. 마케팅 스킬 활용

### 7.1 교육과정 홍보 카피 생성

```
"AI 기록관리 역량강화 과정 홍보 문구를 인스타그램용으로 작성해줘"

→ sns-content 스킬 + edu-copywriting 스킬 + marketing-context 참조
→ AIDA 프레임워크 기반 캡션 + 해시태그 자동 생성
```

### 7.2 수강 모집 이메일 시퀀스

```
"수강 모집 5단계 이메일을 만들어줘"

→ email-sequence 스킬 → D-30, D-21, D-7, D-3, D-1 자동 생성
```

### 7.3 랜딩페이지 CRO

```
"수강 신청 페이지를 최적화해줘"

→ edu-landing-page 스킬 → 7섹션 구조 + CRO 체크리스트
```

---

## 8. 고급 설정

### 8.1 Hook 프로필

```bash
# 엄격도 조절
set RECORDS_HOOK_PROFILE=strict     REM minimal | standard | strict

# 개별 Hook 비활성화
set RECORDS_DISABLED_HOOKS=post:write:typecheck
```

### 8.2 컨텍스트 모드

| 모드 | 파일 | 활성 스킬 우선순위 |
|------|------|-----------------|
| dev | contexts/dev.md | 기능 구현 > 테스트 > 문서 |
| review | contexts/review.md | 보안 > 성능 > 코드 품질 |
| research | contexts/research.md | 정확성 > 포괄성 > 속도 |
| training | contexts/training.md | 교육 품질 > 데이터 정확성 |

### 8.3 PM2 프로세스 관리

```cmd
pm2.bat start     REM 백그라운드 실행
pm2.bat status    REM 상태 확인
pm2.bat logs      REM 로그 보기
pm2.bat restart   REM 재시작
```

### 8.4 미들웨어

```
check_channel_messages      — 채널 메시지 모델 호출 전 주입
check_classification_confidence — 분류 신뢰도 80% 미만 시 재분류
auto_legal_check            — 기록물 생성 시 관련 법률 자동 확인
retention_safety_net        — 폐기 전 평가심의회 심의 확인 (차단)
verify_before_commit        — 커밋 전 자동 검증
auto_activity_log           — 모든 도구 실행 후 활동 로그
```

---

## 9. 트러블슈팅

### 서버가 시작되지 않음
```cmd
node -v              REM v20+ 확인
netstat -ano | findstr 3200   REM 포트 충돌 확인
reset-db.bat         REM DB 재초기화
```

### 한글 깨짐
```cmd
chcp 65001           REM UTF-8 코드페이지
REM 모든 BAT 파일에 이미 포함되어 있음
```

### better-sqlite3 빌드 오류 (Windows)
```cmd
npm install --global windows-build-tools
npm rebuild better-sqlite3
```

### MarkItDown 변환 실패
```bash
pip install 'markitdown[all]' --break-system-packages
```

### 스킬 매칭이 안 됨
```cmd
cli.bat status       REM 스킬 로딩 상태 확인
npx tsx scripts/validate-skills.ts   REM 스킬 유효성 검사
```
