# /convert — 문서 파일을 Markdown으로 변환

Microsoft MarkItDown을 사용하여 다양한 파일 형식을 Markdown으로 변환합니다.
변환된 Markdown은 AI 분류, 법률 분석, 시맨틱 검색의 입력으로 사용됩니다.

## 사용법
```
/convert path/to/file.pdf
/convert path/to/file.docx --classify
/convert path/to/directory/ --batch
```

## 지원 형식
PDF, DOCX, PPTX, XLSX, HTML, CSV, JSON, XML, 이미지(OCR), 오디오, EPUB, ZIP, HWPX

## 옵션
- `--classify` — 변환 후 AI 자동 분류까지 실행
- `--batch` — 디렉토리 내 모든 파일 일괄 변환
- `--save` — 변환된 Markdown을 data/converted/에 저장

## 활용 예시
```
# PDF 보고서를 Markdown으로 변환 → AI 분류
/convert "교육과정 운영 보고서.pdf" --classify --save

# HWPX 한글 문서 변환
/convert "공문서.hwpx" --classify

# 디렉토리 일괄 변환
/convert ./uploads/ --batch --save
```
