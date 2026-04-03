---
name: hwpx-parser
description: HWP/HWPX 한글 문서 파싱 스킬. OpenDataLoader(한컴공식) + MarkItDown 듀얼 엔진으로 텍스트, 표, 이미지, 메타데이터를 구조화 추출합니다. 추출 결과는 adaptive-extraction으로 자동 분석 후 온톨로지에 축적됩니다.
version: 2.0.0
triggers:
  - 한글
  - HWP
  - HWPX
  - 한컴
  - hwp
  - hwpx
  - 문서변환
---

# 한글 문서 파싱 (HWP/HWPX Parser v2.0)

OpenDataLoader(한컴 공식) + MarkItDown 듀얼 엔진 기반 한글 문서 파싱.

## 듀얼 엔진 아키텍처

```
HWP/HWPX 파일 입력
  ↓
[엔진 선택] (자동)
  ├── Engine A: OpenDataLoader (한컴 공식)
  │   → 30+ 요소 유형 추출 (표, 차트, 수식, 각주)
  │   → VLM 기반 이미지/차트 이해
  │   → 바운딩 박스 좌표 포함 JSON
  │   → 네이티브 HWP/HWPX 지원
  │
  └── Engine B: MarkItDown (폴백)
      → HWPX ZIP 기반 텍스트 추출
      → 25형식 범용 변환
  ↓
[통합 출력] Markdown + 구조화 JSON
  ↓
adaptive-extraction → 콘텐츠 유형 자동 감지 + 스키마 진화
  ↓
content-ingestion → 청크 분할 + 엔티티 추출
  ↓
ontology-learning → 사실 인덱스 + 핫패스 축적
```

## OpenDataLoader 연동 (한컴 공식)

### 설치
```bash
pip install opendataloader-pdf --break-system-packages
```

### 추출 요소 30+종
| 카테고리 | 요소 |
|---------|------|
| 텍스트 | heading, paragraph, list, caption, footnote |
| 표 | table (병합셀, 중첩테이블 지원) |
| 이미지 | figure, chart, diagram |
| 수식 | formula, equation |
| 메타 | page_header, page_footer, page_number |
| 구조 | section, column, sidebar |

### JSON 출력 (바운딩 박스 포함)
```json
{
  "type": "table",
  "id": 15,
  "page number": 3,
  "bounding box": [72.0, 400.0, 540.0, 550.0],
  "content": [
    ["항목", "금액", "비고"],
    ["교육비", "1,500,000", "3일과정"],
    ["교재비", "50,000", "PDF포함"]
  ]
}
```

### RAG 파이프라인 연동
OpenDataLoader의 구조화 JSON을 벡터DB에 직접 색인:
```python
# LangChain 연동
from langchain_opendataloader_pdf import OpenDataLoaderPDFLoader
loader = OpenDataLoaderPDFLoader("document.hwp")
docs = loader.load()

# 벡터 검색용 청킹
from langchain.text_splitter import RecursiveCharacterTextSplitter
splitter = RecursiveCharacterTextSplitter(chunk_size=1000)
chunks = splitter.split_documents(docs)
```

## MarkItDown 폴백 엔진

OpenDataLoader를 사용할 수 없는 환경에서 자동 폴백:
```bash
pip install markitdown[all] --break-system-packages
```

HWPX 파일을 ZIP으로 풀어서 XML에서 텍스트 추출.

## 복리 학습 연동

### 모든 추출 결과가 학습됨
```
1. 문서 텍스트 → content-ingestion (청크 축적)
2. 문서 유형 → adaptive-extraction (스키마 자동 진화)
3. 추출 엔티티 → ontology-learning (사실 인덱스)
4. 표 데이터 → 핫패스 (자주 참조되는 표 즉시 반환)
5. 엔진 성능 → tech-knowledge (OpenDataLoader vs MarkItDown 비교)
```

### 엔진 자동 선택 (tech-knowledge 연동)
사용할 때마다 두 엔진의 성능이 기록되어, 어떤 문서 유형에
어떤 엔진이 더 좋은지 자동으로 학습합니다:
- 표가 많은 문서 → OpenDataLoader 선호 (병합셀 지원)
- 텍스트만 있는 문서 → MarkItDown 선호 (더 빠름)

## 연동 스킬
- `records-classifier` ← **출력**: 추출된 텍스트로 자동 분류
- `receipt-extractor` ← **출력**: 세금계산서 HWP에서 금액 추출
- `legal-advisor` ← **출력**: 법률 문서 HWP에서 조항 추출
- `adaptive-extraction` ← **출력**: 모든 필드 자동 추출 + 스키마 진화
- `ontology-map` ← **저장**: 00_inbox (extracted-document)
