---
name: receipt-extractor
description: 영수증/인보이스/거래명세서를 AI로 자동 인식하여 금액, 날짜, 판매자, 품목, 세금을 구조화 데이터로 추출합니다. TaxHacker 패턴 적용. 추출 후 records-classifier로 자동 전달하여 기록물 분류를 수행합니다.
version: 1.0.0
triggers:
  - 영수증
  - 인보이스
  - 거래명세서
  - receipt
  - invoice
  - 세금계산서
  - 결제
  - 지출
  - 구매
---

# 영수증 추출기 (Receipt Extractor)

TaxHacker(1.7K⭐) 패턴을 기록관리에 적용한 영수증/인보이스 AI 추출 스킬.

## 처리 흐름

```
파일 업로드 (이미지/PDF)
  ↓ ① 문서 유형 감지
  ├── 영수증/인보이스/세금계산서 → receipt-extractor (이 스킬)
  └── 일반 기록물 → records-classifier (기존 분류)
  ↓ ② AI 구조화 추출 (TaxHacker 패턴)
  금액, 날짜, 판매자, 품목, VAT, 통화
  ↓ ③ 자동 환율 변환 (거래일 기준)
  USD/EUR/JPY → KRW (한국은행 기준환율)
  ↓ ④ records-classifier 자동 전달
  분류: 세출증빙 / 세입증빙 / 계약서
  ↓ ⑤ 온톨로지 저장
  50_project (receipt-extraction) + 20_framework (법률근거)
```

## 추출 필드

| 필드 | 프롬프트 | 예시 |
|------|---------|------|
| vendor | "판매자/공급자 상호를 추출" | (주)한국문구 |
| date | "거래 날짜를 YYYY-MM-DD로" | 2026-03-15 |
| totalAmount | "합계 금액 (숫자만)" | 154000 |
| currency | "통화 코드 (KRW/USD/EUR)" | KRW |
| vat | "부가세 금액" | 14000 |
| items | "품목 목록 [{name, qty, unitPrice, amount}]" | [{name:"A4용지",qty:10,unitPrice:5000,amount:50000}] |
| paymentMethod | "결제수단 (카드/현금/계좌이체)" | 카드 |
| cardLast4 | "카드번호 뒤 4자리" | 1234 |
| businessNumber | "사업자등록번호" | 123-45-67890 |
| receiptType | "영수증/세금계산서/거래명세서" | 세금계산서 |

## 커스텀 프롬프트

교육센터 특화 추출 프롬프트:
```json
{
  "extractionPrompts": {
    "budgetCode": "이 지출이 해당하는 예산과목 코드를 추정하세요 (교육훈련비/여비/업무추진비/소모품비)",
    "approvalRequired": "이 금액이 전결 기준(50만원)을 초과하는지 판단하세요 (true/false)",
    "fiscalYear": "회계연도를 추출하세요 (YYYY)"
  }
}
```

## 자동 환율 변환

해외 구매 영수증의 경우 거래일 기준 한국은행 기준환율로 자동 변환:
```
입력: $150.00 (2026-03-15)
→ 한국은행 API: 2026-03-15 USD/KRW = 1,320.50
→ 출력: ₩198,075
```

## records-classifier 연계

추출 결과에 따른 자동 분류:

| 추출 결과 | 자동 분류 | 보존기간 |
|----------|---------|---------|
| receiptType: 세금계산서 | 세출증빙 | 5년 (국세기본법) |
| receiptType: 영수증 | 세출증빙 | 5년 |
| totalAmount > 500만원 | 계약서 관련 | 10년 |
| items에 "교육" 포함 | 교육훈련비 | 5년 |

## 연동 스킬
- `hwpx-parser` / `document-converter` → **입력**: 파일 변환 후 유형 감지
- `records-classifier` ← **출력**: 추출 데이터로 정확한 분류
- `legal-advisor` ← **출력**: 세법/회계 관련 법률 근거
- `retention-scheduler` ← **출력**: 증빙 보존기간 자동 산정
- `training-evaluator` ← **보강**: 교육비 영수증 교육과정별 집계
- `ontology-map` ← **저장**: 50_project (receipt-extraction)

## 배치 처리

`data/inbox/receipts/` 폴더에 영수증 사진을 모아두면
overnight-classify 워크플로우에서 일괄 추출+분류:
```bash
# 수동 배치
/batch-receipt data/inbox/receipts/

# 자동 (매일 22:00)
overnight-classify → 영수증 감지 → receipt-extractor → records-classifier
```
