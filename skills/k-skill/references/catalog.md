# k-skill 카탈로그 (15종)

| id | 이름 | 카테고리 | 계정 필요 |
|----|------|----------|:---------:|
| `srt-booking` | SRT 예매 | transport | ✅ |
| `ktx-booking` | KTX 예매 | transport | ✅ |
| `seoul-subway-arrival` | 서울 지하철 도착 | transport | — |
| `delivery-tracking` | 택배 조회 | logistics | — |
| `fine-dust-location` | 미세먼지 (위치 기준) | weather | — |
| `kbo-results` | KBO 경기 결과 | sports | — |
| `kleague-results` | K리그 경기 결과 | sports | — |
| `toss-securities` | 토스증권 시세 | finance | ✅ |
| `lotto-results` | 로또 당첨번호 | utility | — |
| `hwp` | HWP 문서 읽기 | documents | — |
| `blue-ribbon-nearby` | 블루리본 주변 맛집 | food | — |
| `kakao-bar-nearby` | 카카오 술집 검색 | food | — |
| `zipcode-search` | 우편번호 검색 | utility | — |
| `daiso-product-search` | 다이소 상품 검색 | utility | — |
| `kakaotalk-mac` | 카카오톡 (macOS) | utility | ✅ |

## 트리거 매칭
- `matchSkill(문장)`은 `triggerPhrases`를 소문자 부분일치로 검사해 첫 번째 일치 스킬을 돌려줍니다.
- 우선순위는 배열 순서이며, 여러 스킬이 걸리면 앞선 스킬이 이깁니다.
- 계정이 필요한 스킬(`requiresAuth: true`)은 실행 전에 `browser-agent`로 인증 상태를 확인합니다.
