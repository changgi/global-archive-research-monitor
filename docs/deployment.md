# 배포 가이드 (Deployment Guide)

## 배포 방법 3가지

### 방법 1: PM2 (Windows/Linux 직접 배포) — 권장

```bash
# 1. 의존성 설치
npm ci --omit=dev

# 2. 환경 변수 설정
cp .env.example .env
# .env 파일 편집: ANTHROPIC_API_KEY, JWT_SECRET 등

# 3. DB 초기화
npx tsx scripts/db-init.ts

# 4. PM2로 시작
npm install -g pm2
pm2 start ecosystem.config.cjs

# 환경별 시작
pm2 start ecosystem.config.cjs --env staging
pm2 start ecosystem.config.cjs --env production

# 상태 확인
pm2 status
pm2 logs records-ai-api

# 자동 시작 등록 (서버 재부팅 시)
pm2 startup
pm2 save
```

#### Windows 특화 설정

```cmd
REM Windows CMD에서 PM2 실행
npm install -g pm2
pm2 start ecosystem.config.cjs

REM Windows 서비스 등록 (pm2-installer 사용)
npm install -g pm2-windows-startup
pm2-startup install
pm2 save
```

### 방법 2: Docker

```bash
# 빌드
docker build -t records-ai-workspace .

# 실행
docker run -d \
  --name records-ai \
  -p 3200:3200 \
  -v $(pwd)/data:/app/data \
  -e ANTHROPIC_API_KEY=sk-ant-xxx \
  -e JWT_SECRET=your-secret \
  -e NODE_ENV=production \
  records-ai-workspace

# docker-compose (PostgreSQL 포함)
docker-compose --profile production up -d
```

### 방법 3: Node.js 직접 실행

```bash
npm ci
cp .env.example .env
npx tsx scripts/db-init.ts
node --import tsx src/index.ts
```

## 프로덕션 체크리스트

### 필수 설정

- [ ] `ANTHROPIC_API_KEY` 설정
- [ ] `JWT_SECRET`을 강력한 랜덤 문자열로 변경
- [ ] `NODE_ENV=production` 설정
- [ ] `ALLOWED_ORIGINS`에 허용 도메인 설정
- [ ] 방화벽에서 포트 3200 개방

### 보안

- [ ] `.env` 파일 권한 제한 (`chmod 600 .env`)
- [ ] HTTPS 리버스 프록시 설정 (nginx/Caddy)
- [ ] 레이트 리미터 활성화 확인
- [ ] JWT 만료 시간 적절히 설정 (프로덕션: 12시간)
- [ ] 민감정보 탐지 Hook 활성화 확인

### 모니터링

- [ ] PM2 로그 로테이션 설정 (`pm2 install pm2-logrotate`)
- [ ] `/health` 엔드포인트 외부 모니터링 연결
- [ ] 감사 로그 주기적 백업 설정
- [ ] 디스크 용량 모니터링 (data/ 디렉토리)

### 백업

```bash
# SQLite DB 백업 (매일 cron)
0 2 * * * cp /app/data/records.db /backup/records-$(date +%Y%m%d).db

# 감사 로그 백업 + 정리 (매월)
0 3 1 * * node --import tsx -e "
  import { exportAuditLog } from './plugins/audit-export/index.js';
  exportAuditLog({ format: 'json', outputDir: '/backup/audit' });
"
```

## HTTPS 설정 (nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name records-ai.example.kr;

    ssl_certificate /etc/letsencrypt/live/records-ai.example.kr/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/records-ai.example.kr/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3200;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/docs {
        # Swagger UI 접근 제한 (내부망만)
        allow 10.0.0.0/8;
        allow 172.16.0.0/12;
        allow 192.168.0.0/16;
        deny all;
        proxy_pass http://127.0.0.1:3200;
    }
}
```

## 트러블슈팅

### 서버가 시작되지 않는 경우
```bash
# Node.js 버전 확인 (20+ 필요)
node -v

# 포트 충돌 확인
lsof -i :3200  # Linux/Mac
netstat -ano | findstr 3200  # Windows

# DB 재초기화
rm -f data/records.db
npx tsx scripts/db-init.ts
```

### better-sqlite3 빌드 오류 (Windows)
```bash
# Visual Studio Build Tools 필요
npm install --global windows-build-tools
# 또는
npm install --global node-gyp
npm rebuild better-sqlite3
```

### PM2 메모리 이슈
```bash
# 메모리 제한 조정
pm2 start ecosystem.config.cjs --max-memory-restart 1G

# 가비지 컬렉션 강제
pm2 start ecosystem.config.cjs --node-args="--max-old-space-size=512"
```

## 방법 4: Rustunnel 보안 터널 (NAT/방화벽 뒤 배포) — Rust 기반

교육센터 서버가 NAT/방화벽 뒤에 있을 때, Rustunnel로 안전하게 외부 접근을 허용합니다.

### 아키텍처
```
인터넷 사용자 (수강생/관리자)
    │
    ▼ HTTPS
┌──────────────────────────────┐
│ Rustunnel Edge Server        │
│ (edge.rustunnel.com 또는     │
│  자체 호스팅 서버)            │
│  :443 HTTPS → yamux stream   │
└──────────┬───────────────────┘
           │ 암호화 WebSocket
           ▼
┌──────────────────────────────┐
│ 교육센터 서버 (NAT 뒤)        │
│ Rustunnel Client              │
│  → localhost:3200 (API 서버)  │
│  → localhost:8443 (대시보드)  │
└──────────────────────────────┘
```

### 설치 + 설정
```bash
# 1. Rustunnel 클라이언트 설치
curl -L https://github.com/joaoh82/rustunnel/releases/latest/download/rustunnel-aarch64-apple-darwin.tar.gz | tar xz
sudo install -Dm755 rustunnel /usr/local/bin/rustunnel

# 2. 초기 설정
rustunnel setup
# Server address: edge.rustunnel.com:4040 (또는 자체 서버)
# Auth token: rt_live_xxx (발급받은 토큰)

# 3. API 서버 터널
rustunnel http 3200 --subdomain records-ai
# → https://records-ai.rustunnel.com

# 4. 시각화 대시보드 터널
rustunnel http 8443 --subdomain records-dashboard
# → https://records-dashboard.rustunnel.com
```

### 자체 호스팅 (보안 강화)
교육센터 자체 서버에 Rustunnel Edge Server를 운영:
```bash
# Edge Server 실행
docker run -d \
  -p 443:443 -p 4040:4040 -p 8443:8443 \
  rustunnel/server \
  --domain records.nak.go.kr \
  --tls-cert /certs/cert.pem \
  --tls-key /certs/key.pem
```

### 보안 설정 (OpenClaw 교훈 적용)
- 인증 토큰 필수 (무인증 접근 차단)
- TLS 암호화 (모든 트래픽 종단간 암호화)
- Prometheus 메트릭 (접근 패턴 모니터링)
- 감사 로깅 (모든 터널 접근 기록)
- 서브도메인 제한 (허용된 서브도메인만)

### 활용 시나리오
| 시나리오 | 터널 설정 | 접근 URL |
|---------|---------|---------|
| 수강생 API 실습 | `rustunnel http 3200` | https://records-ai.rustunnel.com/api |
| 시각화 대시보드 공유 | `rustunnel http 8443` | https://dashboard.rustunnel.com |
| Telegram 봇 웹훅 | `rustunnel http 3200` | 웹훅 URL로 설정 |
| 원격 관리 | `rustunnel tcp 22` | SSH 터널 |
| 교육 데모 | `rustunnel http 3200 --subdomain demo` | 데모 URL |

## 터널링 도구 비교 (awesome-tunneling 기반)

교육센터 NAT/방화벽 환경에 적합한 터널링 도구 비교:

| 도구 | 언어 | 자체호스팅 | HTTPS | TCP | 비용 | 권장 용도 |
|------|------|----------|-------|-----|------|---------|
| **Rustunnel** ★ | Rust | ✅ | ✅ | ✅ | 무료 | **API/대시보드 (메인)** |
| Cloudflare Tunnel | Go | ✅ | ✅ | ❌ | 무료 | 웹 서비스 (대안) |
| bore | Rust | ✅ | ❌ | ✅ | 무료 | 임시 TCP (400줄 경량) |
| rathole | Rust | ✅ | ❌ | ✅ | 무료 | IoT/임베디드 |
| frp | Go | ✅ | ✅ | ✅ | 무료 | 범용 (중국 인기) |
| ngrok | Go | ❌ | ✅ | ✅ | $8/mo | 개발/테스트 |
| Tailscale | Go | △ | ✅ | ✅ | 무료/유료 | VPN 메시 |

### 교육센터 권장 조합
```
메인:    Rustunnel (API + 대시보드 + Telegram 웹훅)
백업:    Cloudflare Tunnel (무료 HTTPS, 도메인 연동)
임시:    bore (수강생 실습용 임시 터널, 400줄 초경량)
VPN:     Tailscale (관리자 원격 접근)
```

### 보안 체크리스트 (awesome-tunneling 공통)
- ✅ 인증 토큰 필수 설정
- ✅ TLS/HTTPS 암호화
- ✅ 허용 IP/도메인 화이트리스트
- ✅ 접근 로그 기록
- ✅ 터널 자동 만료 설정
- ❌ 0.0.0.0 바인딩 금지 (OpenClaw 교훈)

## Google Workspace 연동 (gws CLI)

교육센터 Google Workspace와 기록관리 시스템 연동:

### 설치
```bash
npm install -g @anthropic-ai/gws
# 또는
cargo install gws
```

### 인증
```bash
gws auth login           # 브라우저 OAuth
gws auth setup            # 필요한 API 자동 활성화
```

### 교육센터 활용 시나리오

| 시나리오 | gws 명령 | 연동 스킬 |
|---------|---------|---------|
| 기록물 Drive 업로드 | `gws drive files create --name "보고서.hwpx"` | hwpx-parser |
| 교육 안내 메일 | `gws gmail messages send --to student@...` | edu-copywriting |
| 교육 일정 등록 | `gws calendar events create --summary "AI 과정"` | training-evaluator |
| 수강생 데이터 수집 | `gws sheets values get --range "A1:Z100"` | adaptive-extraction |
| 수료증 일괄 발송 | `gws gmail messages send --batch` | email-sequence |

### MCP 서버 연동
```bash
# skill-hub에서 직접 Google Workspace API 호출
gws mcp -s drive,gmail,calendar,sheets
# → Claude Desktop / skill-hub에서 도구로 사용
```

### Model Armor (보안)
```bash
export GOOGLE_WORKSPACE_CLI_SANITIZE_MODE=block
# API 응답에서 프롬프트 인젝션 자동 차단
```
