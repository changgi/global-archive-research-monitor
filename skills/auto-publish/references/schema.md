# 발행 스키마

`publishAllSkills()`가 돌려주는 `PublishableSkill`의 필드 정의입니다.

| 필드 | 형식 | 설명 |
|------|------|------|
| `id` | kebab-case | 피드 경로의 마지막 조각 (`/feed/<id>`) |
| `name` | 문자열 | 사람이 읽는 이름 |
| `category` | `records-management` \| `ai-tools` … | 카탈로그 분류 |
| `description` | 문자열 | 한 줄 소개 |
| `dataCount` | 정수 | 포함한 레코드 수 |
| `lastUpdated` | ISO 8601 | 발행 시각 (호출 시점) |
| `skillMd` | 문자열 | SKILL.md 본문(마크다운) |
| `feedUrl` | 경로 | `/feed/<id>` |

## 배포 규칙
- 같은 `id`를 다시 발행하면 덮어씁니다(버전 대신 `lastUpdated`로 구분).
- `dataCount`가 0인 항목은 발행하지 않습니다(빈 피드 방지).
- 정적 호스팅에서는 `feedUrl`을 JSON 파일로 미리 렌더해 두고, `lastUpdated`를 ETag·Last-Modified에 씁니다.
