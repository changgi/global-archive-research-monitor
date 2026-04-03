# 스킬 참조 문서

> 19개 AI 스킬 전체 참조. 각 스킬의 입출력, 연동, 온톨로지 레이어를 정리합니다.

## 기록관리 핵심 (6종)

### records-classifier
기록물 AI 자동 분류. 공공기록물법 8종 분류 + ISAD(G) 메타데이터.
- 입력: title, description, content
- 출력: classification, confidence, suggestedKeywords, suggestedRetention
- 온톨로지: 50_project (classification-result)
- 의존: 없음 (독립 실행 가능)
- 트리거: retention-scheduler, legal-advisor, ontology-map

### legal-advisor
RAG 법률 자문. 공공기록물법 12조항 TF-IDF 벡터 검색.
- 입력: query (법률 질의)
- 출력: relevantArticles[{law, article, title, score}], analysis
- 온톨로지: 20_framework (legal-analysis)
- 의존: rag-legal 서비스 (TF-IDF 인덱스)

### retention-scheduler
시행령 별표1 보존기간 산정 + 90일 만료 스캔.
- 입력: classification, title (분류 결과)
- 출력: retentionPeriod, legalBasis, expiringRecords[]
- 온톨로지: 50_project (retention-assessment)
- 의존: database (SQLite 만료 쿼리)

### archive-researcher
NARA/TNA/NAK 멀티소스 아카이브 연구.
- 입력: query, sources[]
- 출력: generatedQueries[], resultCount, findings[]
- 온톨로지: 25_research (research-finding)
- 의존: AI 서비스 (쿼리 생성)

### hwpx-parser
HWPX 한글 문서 텍스트 추출 (MarkItDown 연동).
- 입력: filePath
- 출력: markdown, metadata, pageCount
- 온톨로지: 00_inbox (extracted-document)
- 의존: document-converter 서비스

### training-evaluator
교육 만족도 통계 + AI 개선안.
- 입력: courseId, surveyData
- 출력: overallScore, categories{}, recommendations[], participantCount
- 온톨로지: 40_education (evaluation-result)
- 의존: AI 서비스 (분석)

## 자율 연구 (2종)

### auto-research
가설→검색→검증→반복 자율 연구 루프. 밤새 100건+ 실험 가능.
- 입력: topic, hours?, sources[]
- 출력: hypotheses, started, mode
- 온톨로지: 25_research (experiment-log)
- 의존: AI, archive-researcher, browser-agent

### browser-agent
Playwright 기반 Agent DOM 아카이브 웹 브라우징.
- 입력: url 또는 query
- 출력: allowedDomains[], status
- 온톨로지: 25_research
- 허용 도메인: catalog.archives.gov, discovery.nationalarchives.gov.uk, archives.go.kr 등 8개

## ECC 패턴 (3종)

### continuous-learning
세션 관찰 → 패턴 발견 → 인스턴트 → 스킬 진화.
- 입력: 자동 (activity_logs 분석)
- 출력: patterns[], observed
- 온톨로지: 70_tools (instinct)

### verification-loop
Build→Test→Lint→Security→Skills 5단계 검증.
- 입력: 없음 (시스템 헬스체크)
- 출력: grade(A~F), score, checks{}
- 온톨로지: 90_governance (verification-result)

### strategic-compact
논리적 중단점에서 /compact 제안.
- 입력: 자동 (컨텍스트 사용량 모니터링)
- 출력: recommendation, reason
- 온톨로지: 70_tools (compact-log)

## 마케팅 (5종)

### marketing-context
교육센터 브랜드/톤앤매너/타겟 정보 제공.
- 온톨로지: 10_atlas (brand-context)

### edu-copywriting
AIDA/PAS 프레임워크 카피라이팅.
- 온톨로지: 60_publishing (marketing-copy)

### sns-content
인스타그램 캐러셀/카드뉴스 기획.
- 온톨로지: 60_publishing (sns-plan)

### email-sequence
5단계 수강 모집 이메일 시퀀스.
- 온톨로지: 60_publishing (email-draft)

### edu-landing-page
랜딩페이지 CRO 최적화 와이어프레임.
- 온톨로지: 60_publishing (landing-page)

## 미디어/지식/음성 (3종)

### media-generator
인포그래픽/차트/슬라이드 자동 생성.
- 온톨로지: 60_publishing (media-asset)

### ontology-map
10레이어 지식 아키텍처. 모든 스킬 결과의 최종 저장소.
- 입력: summary, data, tags
- 출력: noteId, layer, domain
- 온톨로지: 모든 레이어 (자동 분배)

### voice-narrator
Qwen3-TTS 한국어 TTS 나레이션 (sohee 화자).
- 입력: text, speaker?
- 출력: status, engine, estimatedDuration
- 온톨로지: 60_publishing (narration-audio)
- MCP: voice-narrator MCP 서버 (.mcp.json에 등록)
