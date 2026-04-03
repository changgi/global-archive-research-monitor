# 미들웨어 참조 문서

> 7개 미들웨어 엔진. 4개 phase에서 모든 스킬 실행을 감시합니다.

## 실행 Phase

```
사용자 요청
  ↓
[before_model]  ← check_channel_messages
  ↓
Claude API 호출
  ↓
[after_tool]    ← check_classification_confidence, auto_legal_check
  ↓
[before_commit] ← retention_safety_net, verify_before_commit
  ↓
결과 저장
  ↓
[on_complete]   ← auto_activity_log, auto_ontology_accumulate
```

## 미들웨어 상세

### 1. check_channel_messages (before_model)
Telegram/Discord에서 대기 중인 메시지가 있으면 모델 호출 전에 컨텍스트에 주입합니다.
관련 채널 메시지가 없으면 통과(no-op).

### 2. check_classification_confidence (after_tool)
records-classifier 실행 후 신뢰도가 80% 미만이면 자동으로 재분류를 트리거합니다.
80% 이상이면 통과.

### 3. auto_legal_check (after_tool)
기록물이 생성/수정될 때 자동으로 legal-advisor를 호출하여 관련 법률을 확인합니다.
분류 결과에 법적 근거를 자동 첨부.

### 4. retention_safety_net (before_commit, 차단 가능)
**가장 중요한 안전망.** 기록물 폐기 시 평가심의회 심의 완료 여부를 확인합니다.
심의 미완료 시 커밋을 **차단**하고 사람에게 알림.

### 5. verify_before_commit (before_commit)
코드/데이터 커밋 전에 verification-loop 스킬을 호출하여 자동 검증합니다.
Build→Test→Lint→Security 중 하나라도 실패하면 경고.

### 6. auto_activity_log (on_complete)
모든 도구 실행 결과를 activity_logs 테이블에 자동 기록합니다.
감사 추적(audit trail)의 기반.

### 7. auto_ontology_accumulate (on_complete)
**모든 스킬 실행 결과를 온톨로지에 자동 축적합니다.**
19개 스킬 → 10개 레이어 매핑에 따라 적절한 위치에 YAML+Markdown 노트를 생성.
어떤 작업을 하든 지식이 자동으로 쌓이는 핵심 메커니즘.

## API

```bash
# 미들웨어 상태 확인
curl localhost:3200/api/monitor
```
