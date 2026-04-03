# API 참조 문서

> 기본 URL: http://localhost:3200
> Swagger UI: http://localhost:3200/api/docs

## 기록물 관리

| Method | Endpoint | 설명 | 본문 |
|--------|----------|------|------|
| GET | /api/records | 기록물 목록/검색 | ?q=검색어&limit=20 |
| GET | /api/records/:id | 기록물 상세 | — |
| POST | /api/records | 기록물 생성 | {title, classification, retentionPeriod} |
| PATCH | /api/records/:id | 기록물 수정 | {title?, classification?} |
| DELETE | /api/records/:id | 기록물 삭제 | — |

## AI 분류 + 법률

| Method | Endpoint | 설명 | 본문 |
|--------|----------|------|------|
| POST | /api/classify | AI 자동 분류 | {title, description} |
| POST | /api/legal | RAG 법률 자문 | {query} |
| POST | /api/search/semantic | 시맨틱 검색 | {query, topK?} |

## 문서 변환 (MarkItDown)

| Method | Endpoint | 설명 | 본문 |
|--------|----------|------|------|
| POST | /api/convert | 문서→Markdown | {filePath} |
| POST | /api/convert-and-classify | 변환+분류 원스톱 | {filePath} |
| GET | /api/convert/formats | 지원 형식 목록 | — |

## Shell 환경 (OpenAI Shell Tool 패턴)

| Method | Endpoint | 설명 | 본문 |
|--------|----------|------|------|
| POST | /api/containers | 컨테이너 생성 | {name, memoryLimit?, skills?} |
| GET | /api/containers | 컨테이너 목록 | — |
| POST | /api/shell/execute | 명령 실행 | {containerId, command} |
| DELETE | /api/containers/:id | 컨테이너 삭제 | — |

## 데이터 입출력

| Method | Endpoint | 설명 | 본문 |
|--------|----------|------|------|
| POST | /api/import/csv | CSV 임포트 | {filePath} |
| POST | /api/export/csv | CSV 내보내기 | {filters?} |

## 시스템

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | /health | 서버 상태 |
| GET | /api/skills | 스킬 목록 |
| GET | /api/dashboard/stats | 대시보드 통계 |
| GET | /api/scheduler/status | 스케줄러 상태 |
| GET | /api/monitor | 시스템 모니터 |

## 인증

API 키 인증: `Authorization: Bearer <API_KEY>`
.env 파일에 `API_KEY=your-key`로 설정.
개발 모드에서는 인증 없이 접근 가능.

## 에러 응답

```json
{
  "error": "에러 메시지",
  "code": "ERROR_CODE",
  "details": {}
}
```

| 코드 | 설명 |
|------|------|
| 400 | 잘못된 요청 |
| 401 | 인증 실패 |
| 404 | 리소스 없음 |
| 500 | 서버 오류 |
