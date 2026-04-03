---
name: isadg
description: ISAD(G) 국제 기록물 기술규칙 기반 메타데이터 자동 생성. "ISAD(G)", "기술규칙", "메타데이터 생성"
license: MIT
metadata:
  category: records-management
  locale: ko-KR
allowed-tools: [Bash, Read, Write]
---

# /isadg — ISAD(G) 기술 생성

## What this skill does
7개 기술영역, 26개 기술요소를 자동으로 채워 ISAD(G) 기술 레코드를 생성합니다.

## When to use
- "ISAD(G) 생성해줘: 2026년 교육 보고서"
- "이 기록물 메타데이터 만들어줘"

## Output
- 참조코드, 제목, 일자, 기술계층, 규모, 생산자, 범위와 내용, 접근조건
- 필수항목 8개 자동 검증 (100%)
