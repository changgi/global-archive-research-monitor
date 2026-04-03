# 📡 Channels — 원격 기록관리 AI 에이전트

Claude Code Channels(2026.3.20)를 기록관리 워크스페이스에 통합합니다.
Telegram/Discord에서 기록관리 업무를 지시하면 AI가 자동으로 처리합니다.

## 개념

```
교육센터 직원 (모바일)
    │ "이 기록물 분류해줘"
    ▼
Telegram/Discord Bot
    │ 메시지 수신
    ▼
Channel MCP Server (로컬)
    │ <channel> 이벤트 푸시
    ▼
Claude Code Session (records-ai-workspace)
    │ 스킬 매칭 → 실행
    ▼
결과를 같은 채널로 응답
    │ "분류: 일반문서, 보존기간: 10년"
    ▼
교육센터 직원 (모바일에서 확인)
```

## 동기 vs 비동기

| | 기존 (동기) | Channels (비동기) |
|--|-------------|-----------------|
| 접근 | 터미널/웹 대시보드 | Telegram/Discord 모바일 |
| 실행 | 사용자가 대기 | 백그라운드 실행, 완료 시 알림 |
| 위치 | 사무실 PC | 어디서든 (출장, 이동 중) |
| 용도 | 상세 작업 | 간단한 지시, 상태 확인, 긴급 처리 |

## 기록관리 활용 시나리오

### 1. 모바일에서 기록물 분류 지시
```
[Telegram] "2026년 교육과정 운영 보고서 분류해줘"
[Claude]   "🏷️ 분류: 일반문서 | 보존기간: 10년 | 신뢰도: 94.2%"
```

### 2. 법률 자문 즉시 답변
```
[Discord]  "비밀기록물 해제 절차가 어떻게 되지?"
[Claude]   "📖 공공기록물법 제32조 — 비밀 해제 시 일반 기록물에 준하여 관리.
            시행령 제40조 참조. 상세 자문은 /legal 커맨드 사용 권장."
```

### 3. CI/보존기간 스캔 결과 자동 알림
```
[Claude → Telegram] "📅 일일 보존기간 스캔 완료
  • 이관 대상: 3건
  • 폐기 대상: 2건
  • 긴급 검토: 1건 (2015 정보공개 처리대장)
  지시 사항이 있으시면 메시지를 보내주세요."
```

### 4. 팀 협업 (Discord 채널)
```
#records-ai 채널에서 팀원 모두가 AI에게 질문/지시 가능
팀원A: "NARA에서 RG 331 검색해줘"
Claude: "🔍 47건 발견. 주요 결과: ..."
팀원B: "그 중 1950년대 문서만 필터링해줘"
Claude: "📄 12건으로 필터링됨. ..."
```

## 설정 방법

### 요구사항
- Claude Code v2.1.80+
- Bun 런타임
- claude.ai 로그인 (API 키 인증 미지원)

### Telegram 설정

```bash
# 1. 플러그인 설치
/plugin marketplace add anthropics/claude-plugins-official
/plugin install telegram

# 2. BotFather에서 봇 생성 후 토큰 설정
/telegram:configure
# TELEGRAM_BOT_TOKEN 입력

# 3. 채널 모드로 시작
claude --channels

# 4. Telegram에서 봇에 메시지 → 페어링 코드 입력
/channel:pair <code>
```

### Discord 설정

```bash
# 1. 플러그인 설치
/plugin install discord

# 2. Discord Developer Portal에서 봇 생성 후 토큰 설정
/discord:configure
# DISCORD_BOT_TOKEN 입력
# Message Content Intent 활성화 필수

# 3. 채널 모드로 시작
claude --channels

# 4. Discord에서 봇 DM → 페어링 코드 입력
/channel:pair <code>
```

### Webhook 수신 (CI/모니터링)

```bash
# 보존기간 스캔 완료 시 Telegram으로 알림
POST http://localhost:9315/webhook
{
  "event": "retention.scan_completed",
  "data": { "transferDue": 3, "disposalDue": 2, "urgent": 1 }
}
```

## 상시 실행 설정

```bash
# tmux에서 실행 (세션 유지)
tmux new -s records-ai
claude --channels
# Ctrl+B, D로 분리

# 또는 PM2로 백그라운드 실행
pm2 start "claude --channels" --name records-ai-channel
```

## 보안

- **페어링 코드 인증** — 봇과 특정 사용자만 연결, 다른 사용자 메시지 무시
- **인바운드 연결 없음** — 플러그인이 Bot API를 폴링 (아웃바운드만)
- **허용 목록** — Anthropic 승인 플러그인만 사용 가능 (연구 미리보기)
- **민감 명령 차단** — rm -rf, sudo 등 위험 명령은 Hook에서 차단

## CLAUDE.md 추가 설정

```markdown
## Channels

이 프로젝트는 Claude Code Channels를 지원합니다.
Telegram/Discord에서 받은 메시지는 기록관리 스킬로 자동 라우팅됩니다.

### 메시지 라우팅 규칙
- "분류" 포함 → records-classifier 스킬
- "법률"/"법" 포함 → legal-advisor 스킬 (RAG)
- "보존"/"이관"/"폐기" → retention-scheduler 스킬
- "검색"/"NARA"/"TNA" → archive-researcher 스킬
- "평가"/"만족도" → training-evaluator 스킬
- 기타 → 일반 AI 채팅
```
