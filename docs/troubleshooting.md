# 문제 해결 가이드

## 서버 시작 문제

### 포트 3200 이미 사용 중
```bash
# Windows
netstat -ano | findstr 3200
taskkill /PID <PID> /F

# Linux/Mac
lsof -i :3200
kill -9 <PID>

# 다른 포트 사용
PORT=3300 npm run dev
```

### Node.js 버전 오류
```bash
node -v  # v20 이상 필요
# nvm 사용 시
nvm install 20 && nvm use 20
```

### npm install 실패
```bash
# 캐시 클리어 후 재설치
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

## 한글 깨짐 (Windows)

### 콘솔 출력 깨짐
```cmd
chcp 65001
:: 또는 setup.bat이 자동으로 처리합니다
```

### CSV 내보내기 깨짐
CSV 파일은 자동으로 BOM(\uFEFF)을 포함합니다.
Excel에서 열 때 "UTF-8" 인코딩을 선택하세요.

### PowerShell에서 깨짐
```powershell
.\setup-utf8.ps1
# 또는 수동으로:
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
```

## 스킬 관련

### 스킬 매칭 안됨
```bash
# 스킬 로딩 확인
cli.bat status

# 특정 스킬 확인
curl localhost:3200/api/skills

# 스킬 유효성 검증
npm run skills:validate
```

### 분류 결과가 부정확
- 제목과 설명을 더 구체적으로 입력
- confidence가 80% 미만이면 `check_classification_confidence` 미들웨어가 자동 재분류

### 법률 검색 결과 없음
- 쿼리에 "공공기록물법", "시행령" 등 법률 키워드 포함
- RAG 인덱스 초기화: `npm run db:seed`

## MarkItDown 관련

### MarkItDown 설치 실패
```bash
pip install markitdown[all] --break-system-packages
# 또는 가상환경 사용
python3 -m venv .venv && source .venv/bin/activate
pip install markitdown[all]
```

### HWPX 변환 실패
HWPX 파일은 MarkItDown이 ZIP 기반으로 추출합니다.
파일이 손상되지 않았는지 확인하세요.

## 데이터베이스

### SQLite 잠금 오류
```bash
# WAL 모드 확인 (기본 활성)
sqlite3 data/records-ai.db "PRAGMA journal_mode;"

# 잠금 해제
rm -f data/records-ai.db-wal data/records-ai.db-shm
```

### DB 초기화
```bash
npm run db:init   # 테이블 생성
npm run db:seed   # 시드 데이터 삽입
```

## 온톨로지

### 온톨로지 노트가 생성되지 않음
- `auto_ontology_accumulate` 미들웨어 활성 여부 확인
- `data/ontology/` 디렉토리 쓰기 권한 확인
- 온톨로지 성장 확인: `curl localhost:3200/api/hub/ontology/growth`

## 테스트

### 테스트 실행
```bash
npm test                # 단위+통합 (81 assertions)
npm run test:e2e        # E2E (서버 실행 필요)
npx vitest run --reporter=verbose  # 상세 출력
```

### 특정 테스트만 실행
```bash
npx vitest run tests/unit/skill-engine.test.ts
npx vitest run tests/integration/skill-hub.test.ts
```

## Telegram/Discord 채널

### Telegram 봇 설정
1. @BotFather에서 봇 생성
2. `.env`에 `TELEGRAM_BOT_TOKEN=your-token` 설정
3. 채팅방 ID 확인 후 `TELEGRAM_CHAT_ID=your-chat-id` 설정

### Discord Webhook 설정
1. 서버 설정 → 통합 → Webhook → 새 Webhook
2. URL 복사 후 `.env`에 `DISCORD_WEBHOOK_URL=your-url` 설정
