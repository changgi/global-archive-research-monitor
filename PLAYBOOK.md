# AI Agent Workspace — 실전 플레이북

## 🎯 이 시스템으로 할 수 있는 10가지

### Play 1: 웹에서 바로 쓰기 (코딩 0)
```
https://records-ai-workspace-changgis-projects-22902153.vercel.app

💬 채팅 버튼 → "기록물 보여줘" → 끝!
```

### Play 2: 기록물 관리
```
채팅: "기록물 보여줘"         → 37건 조회
채팅: "교육 기록물 검색"      → 교육 분류 필터
채팅: "'보고서' 기록물 추가"  → DB에 즉시 저장
웹:   📋 탭 → 클릭 → 상세보기
```

### Play 3: 분야 전환 (8개 도메인)
```
채팅: "의료 모드로 바꿔"    → 🏥 의료 용어/스킬 전환
채팅: "법률 모드"           → ⚖️ 법률 용어/스킬 전환
채팅: "기록 모드"           → 📋 기본 모드로 복귀
웹:   🌐 탭 → 카드 클릭 → 즉시 전환
```

### Play 4: AI 트렌드 파악
```
채팅: "트렌드"      → AI 도구 순위 (오타 "트랜드"도 OK)
채팅: "인기 도구"   → 같은 결과
채팅: "뭐슐랭"     → 같은 결과
웹:   📈 탭 → 차트 + 상승/하락 표시
```

### Play 5: 지식 조회/추가
```
채팅: "온톨로지 보여줘"           → 122건 지식
채팅: "ISAD(G)와 EAD 관계 추가"  → 지식 그래프에 저장
웹:   🧠 탭 → 태그 클릭 → 필터링
```

### Play 6: 컨텍스트 엔지니어링 (API)
```
GET  /hub/context/layers?domain=legal
  → 법률 분야 컨텍스트 레이어 조회

POST /hub/context/build
  → 도메인 + 프로젝트 + 사용자 맥락을 통합 프롬프트로 빌드
  → TurboQuant 영감 압축 (2~5x)
```

### Play 7: 멀티 프로바이더 (API)
```
GET /hub/providers
  → 9개 프리셋: claude-opus, gpt-4o, deepseek-v3,
    ollama-qwen, groq-llama, together-qwen 등
  → Fallback: Claude→GPT→DeepSeek→Ollama 자동 대체
```

### Play 8: 플러그인 (API)
```
GET /hub/plugins
  → 7개 내장: 기록물분류기, 법률자문, 뭐슐랭추적기,
    LexGuard MCP, Ollama, 컨텍스트엔진, 자동수집기
```

### Play 9: 자동 수집 (API)
```
POST /hub/collect/run
  → AI 뭐슐랭 CSV + HN 트렌드 + 공공데이터 자동 수집
  → 수집 → 정제 → Supabase 저장 → 시각화
```

### Play 10: Claude 대화에서 고급 기능
```
"보고서 만들어줘"        → PDF/HTML 보고서 생성
"PPT 만들어줘"          → Canva 프레젠테이션
"SNS 카드뉴스 만들어줘"  → 인스타 카루셀
"교육과정 설계해줘"      → 커리큘럼 자동 생성
"시스템 상태 보여줘"     → DB 현황 조회
```

## 📐 아키텍처 패턴 출처

| 패턴 | 출처 | 적용 |
|------|------|------|
| while(true) 에이전트 루프 | Claude Code (1354 TS) | agent-loop.ts |
| Provider Shim | OpenClaude (1942 files) | provider-shim.ts |
| Plugin Marketplace | OpenClaude | plugin-system.ts |
| Agent Memory 3계층 | OpenClaude | agent-memory.ts |
| Fallback Chain | OpenClaude | provider-shim.ts |
| 크라우드소싱→수집→시각화 | OpenGridWorks | auto-collector.ts |
| 우선순위 토큰 할당 | TurboQuant (ICLR 2026) | context-engineering.ts |
| 21 프롬프트 기법 | Claude Code 분석 | prompt-engineering.ts |
| 4단계 AI 코딩 진화 | 컨텍스트 엔지니어링 | context-engineering.ts |
| 보안 레벨별 도구 | Enterprise 현실 | smart-agent.ts |
