---
name: classify
description: BRM 정부기능분류체계 기반 기록물 자동 분류 + 보존기간 추천. "분류해줘", "BRM", "카테고리", "어떤 분류"
license: MIT
metadata:
  category: records-management
  locale: ko-KR
allowed-tools: [Bash, Read, Write]
---

# /classify — BRM 자동분류

## What this skill does
기록물 제목/설명을 입력하면 BRM 16개 대분류 중 최적을 자동 매칭하고 보존기간을 추천합니다.

## When to use
- "이 기록물 분류해줘: AI 교육 결과보고서"
- "BRM 코드 뭐야?"
- "보존기간 몇 년이야?"

## Workflow
1. 제목에서 키워드 추출
2. BRM 대분류 16개 + 세부분류 매칭
3. 보존기간 규칙 14개 적용
4. 신뢰도 + 근거 법령 출력
