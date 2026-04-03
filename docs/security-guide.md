# 보안 가이드

## 7중 보안 방어

### 1. Docker 네트워크 격리
```yaml
# docker-compose.yml
network_mode: "none"  # shell-environment 기본값
```
컨테이너 내 스킬 실행 시 외부 네트워크 차단.

### 2. 아카이브 도메인 화이트리스트
browser-agent가 접근 가능한 도메인 8개만 허용:
- catalog.archives.gov, discovery.nationalarchives.gov.uk
- archives.go.kr, search.archives.go.kr
- naa.gov.au, jacar.archives.go.jp, dp.la, europeana.eu

### 3. 위험 명령어 블랙리스트
Hook (PreToolUse Bash)에서 차단:
`rm -rf /`, `sudo`, `chmod 777`, `curl | sh`, `eval`, `exec`

### 4. JWT 인증
```
Authorization: Bearer <API_KEY>
```
.env 파일에서 API_KEY 설정. 개발 모드에서는 선택적.

### 5. retention_safety_net 미들웨어
**가장 중요한 안전망.** 기록물 폐기 시 평가심의회 심의 완료 여부를 확인.
심의 미완료 시 커밋 **차단** + 관리자 알림.

### 6. 시크릿 보호
- PreCommit Hook: 소스코드에 API 키, 비밀번호 탐지 → 커밋 차단
- .env.example만 Git에 포함, .env는 .gitignore
- ANTHROPIC_API_KEY는 환경변수로만 전달

### 7. 스킬 읽기 전용 마운트
Docker에서 skills/ 디렉토리를 `:ro` (read-only)로 마운트.
스킬이 자신의 SKILL.md를 수정할 수 없음.

## Hook Profiles

| 프로필 | 적용 Hook | 용도 |
|--------|----------|------|
| minimal | Bash 차단 + PreCommit 시크릿 | 개발 환경 |
| standard | + Write 보호 + CL 관찰 + 린트 | 일반 운영 |
| strict | + 모든 도구 관찰 + 감사 로그 | 프로덕션 |

## 데이터 보호

- SQLite WAL 모드 (동시 읽기 지원)
- 온톨로지 노트는 로컬 파일시스템에만 저장 (클라우드 전송 없음)
- Telegram/Discord 발신 시 민감 정보 마스킹
- 영수증 데이터(카드번호 등)는 뒤 4자리만 저장

## 취약점 보고

보안 이슈 발견 시 GitHub Issues에 `[SECURITY]` 태그로 보고해주세요.

## OpenClaw 보안 위기 교훈 (2026.02)

### 배경
OpenClaw은 180K⭐ AI 에이전트 프레임워크로, 3주 만에 다중 벡터 보안 위기를 겪었습니다:
- CVE-2026-25253 (CVSS 8.8): 원클릭 RCE
- 800+ 악성 스킬 (레지스트리의 20%)
- 135,000+ 인터넷 노출 인스턴스
- 크레덴셜 평문 저장, WebSocket 원본 미검증

### 우리 시스템의 대응 (12중 방어)

**1. 네트워크 격리 (0.0.0.0 금지)**
```
HOST=127.0.0.1  ← 기본값 (절대 0.0.0.0 사용 금지)
```
OpenClaw은 Docker에서 0.0.0.0:18789로 바인딩하여 40,000+ 인스턴스가 노출됨.

**2. API 인증 필수**
```
API_KEY=your-secure-key
```
모든 API 엔드포인트에 Bearer 토큰 인증 적용.

**3. CORS 제한**
```
ALLOWED_ORIGINS=http://localhost:3200
```
와일드카드(*) 금지. 명시적 오리진만 허용.

**4. 스킬 해시 검증**
스킬 설치 시 SKILL.md + scripts/ 파일의 SHA-256 해시를 검증.
ClawHub에서 800+ 악성 스킬이 발견된 교훈.

**5. 크레덴셜 암호화**
ANTHROPIC_API_KEY는 환경변수로만 전달. .env 파일은 .gitignore.
OpenClaw은 평문 JSON에 API 키를 저장하여 노출됨.

**6. WebSocket 원본 검증**
WebSocket 연결 시 Origin 헤더를 검증하여 CSRF 방지.
CVE-2026-25253는 gatewayUrl 파라미터 미검증으로 토큰 탈취.

**7. Rate Limiting**
분당 60회 API 호출 제한. DDoS 및 봇넷 악용 방지.

**8. Docker 네트워크 격리**
```yaml
network_mode: "bridge"  # none 또는 internal 권장
```

**9. Hook 기반 위험 명령어 차단**
rm -rf, sudo, chmod 777, curl|sh 등 블랙리스트.

**10. retention_safety_net 미들웨어**
기록물 폐기 시 평가심의회 심의 완료 확인.

**11. 스킬 읽기 전용 마운트**
Docker에서 skills/ 디렉토리를 :ro 마운트.

**12. 감사 로그**
모든 API 호출과 스킬 실행을 activity_logs에 기록.

### Zero Trust 원칙
SecurityScorecard 권고 사항 적용:
- "에이전트를 특권 ID처럼 취급하라"
- "절대 신뢰하지 말고, 항상 검증하라"
- "접근 권한은 최소한만, 자주 검토하라"
- "모든 에이전트, 도구, 통합을 의심하라"
