---
name: voice-narrator
description: 한국어 음성 나레이션 스킬. Qwen3-TTS를 활용하여 교육 콘텐츠, 법률 안내, 브리핑을 음성으로 변환합니다. 교육용 비디오 나레이션, 모닝 브리핑 음성 발송, 법률 조항 음성 안내에 활용합니다.
version: 1.0.0
triggers:
  - 음성
  - 나레이션
  - TTS
  - 읽어줘
  - voice
  - narration
  - 오디오
---

# 음성 나레이터 (Voice Narrator)

Qwen3-TTS (Alibaba, 10개 언어 지원, 한국어 sohee 화자)를 활용한
교육 콘텐츠 음성 나레이션 스킬입니다.

## 사용 시나리오

### 1. 교육 콘텐츠 나레이션
교육 비디오의 나레이션을 자동 생성합니다.
```
"AI 기록관리 역량강화 과정 1일차 교재를 음성으로 만들어줘"
→ training-evaluator에서 교재 텍스트 추출
→ voice-narrator로 한국어 음성 생성 (sohee 화자)
→ media-generator에서 비디오와 결합
```

### 2. 모닝 브리핑 음성
매일 아침 브리핑을 Telegram 음성 메시지로 발송합니다.
```
morning-briefing 워크플로우
→ retention-scheduler 결과 텍스트
→ voice-narrator로 음성 변환
→ channels/Telegram으로 음성 메시지 발송
```

### 3. 법률 조항 음성 안내
법률 자문 결과를 음성으로 들을 수 있습니다.
```
"공공기록물법 제32조를 읽어줘"
→ legal-advisor에서 조항 텍스트
→ voice-narrator로 음성 생성
```

## 기술 스택

| 모델 | 용도 | 한국어 화자 |
|------|------|----------|
| Qwen3-TTS-12Hz-1.7B-CustomVoice | 프리셋 화자 | sohee (한국어 여성, 따뜻한 감성) |
| Qwen3-TTS-12Hz-1.7B-VoiceDesign | 커스텀 화자 | 자연어로 화자 설계 |
| Qwen3-TTS-12Hz-0.6B-Base | 음성 클론 | 3초 샘플로 빠른 클론 |

## 설치

```bash
pip install qwen-tts --break-system-packages
# 선택: GPU 가속
pip install flash-attn --no-build-isolation --break-system-packages
```

## Related Skills & Pipelines
- `training-evaluator` → **입력**: 교재/평가 텍스트를 음성으로 변환
- `legal-advisor` → **입력**: 법률 조항 텍스트를 음성으로 변환
- `media-generator` → **연동**: 생성된 음성을 비디오/슬라이드에 결합
- `ontology-map` ← **출력**: 음성 파일을 60_publishing 레이어에 저장
- `morning-briefing` 워크플로우 → 브리핑 텍스트를 음성으로 발송

## MimikaStudio 패턴 적용

### MCP 서버 통합
voice-narrator는 MCP 도구로 노출됩니다:
```json
// .mcp.json
{
  "voice-narrator": {
    "command": "python3",
    "args": ["skills/voice-narrator/scripts/mcp-server.py"]
  }
}
```

### Jobs Queue (비동기 파이프라인)
긴 나레이션 작업은 Jobs Queue를 통해 비동기 처리:
```
POST /api/voice/jobs
  → { jobId: "JOB-001", status: "queued" }
GET  /api/voice/jobs/JOB-001
  → { status: "completed", audioUrl: "/outputs/narration.wav" }
```

### 오디오북 변환 파이프라인
문서(PDF/HWPX) → MarkItDown → 챕터 분할 → TTS 배치 → 오디오북(MP3/M4B)
```
document-converter → voice-narrator (batch) → media-generator (챕터 마커) → ontology-map
```
