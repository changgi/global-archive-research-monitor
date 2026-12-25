# Design System: Records AI Agent Workspace

> Google Stitch DESIGN.md 표준. 55개 실제 사이트(Claude, Supabase, Vercel, Linear, Stripe, VoltAgent...) 분석 기반.
> AI 에이전트가 이 파일을 읽고 일관된 UI를 생성한다.

## 1. Visual Theme & Atmosphere

Records AI는 "디지털 아카이브" — 어둡고 깊은 배경 위에 지식이 빛나는 구조. 세 가지 디자인 언어의 교차점:
- **Claude의 따뜻함**: 차가운 테크 미감을 거부, 따뜻한 지적 분위기 (parchment `#f5f4ed` → 우리의 warm dark `#0a0a12`)
- **Supabase의 emerald-on-dark**: dark-mode-native, 브랜드 색상을 절제하여 아이덴티티 마커로만 사용
- **Vercel의 shadow-as-border**: 전통 border 대신 `box-shadow 0px 0px 0px 1px` 기법

**Key Characteristics:**
- Dark-mode-native: `#0a0a12` 배경 — 순수 검정이 아닌 극도로 어두운 남색 (Supabase `#0f0f0f`과 Linear `#08090a` 사이)
- Indigo-cyan gradient brand (`#818cf8` → `#06b6d4`) — Linear의 indigo(`#5e6ad2`)와 Supabase의 emerald(`#3ecf8e`) 중간
- Ring-based shadow — Vercel의 `0px 0px 0px 1px rgba(0,0,0,0.08)` 패턴
- Noto Sans KR — Claude의 Custom Anthropic Serif처럼, 한국어 최적화 전용 서체
- JetBrains Mono — Resend, VoltAgent 등 개발자 도구의 monospace 표준
- 카드 호버 시 `translateY(-2px)` — Stripe Level 2 elevation 패턴

## 2. Color Palette & Roles

### Background Surfaces (Linear 패턴)
| Token | Hex | Role |
|-------|-----|------|
| `--bg-page` | `#0a0a12` | 페이지 배경 — 극도의 어둠 |
| `--bg-card` | `#12121e` | 카드/컨테이너 — 한 단계 밝음 |
| `--bg-input` | `#1e1e2e` | 입력 필드, 내부 영역 |
| `--bg-elevated` | `#0f0f1a` | 호버 시 카드 배경 |

### Brand & Accent
| Token | Hex | Role |
|-------|-----|------|
| `--brand-primary` | `#818cf8` | 주 브랜드 — 버튼, 링크, 활성 탭 |
| `--brand-light` | `#a5b4fc` | 밝은 브랜드 — 호버, 뱃지 텍스트 |
| `--accent-cyan` | `#06b6d4` | 보조 — 지식/데이터 관련 요소 |
| `--accent-pink` | `#ec4899` | 경고, CTA, 채팅 FAB 그라데이션 |
| `--accent-green` | `#10b981` | 완료, 활성, 긍정 상태 |
| `--accent-amber` | `#f59e0b` | 주의, 보존기간 임박 |

### Text & Content (Claude 패턴 — 순수 흰색 대신 따뜻한 은색)
| Token | Hex | Role |
|-------|-----|------|
| `--text-primary` | `#e2e8f0` | 주 텍스트 — warm silver |
| `--text-secondary` | `#94a3b8` | 설명, 메타데이터 |
| `--text-tertiary` | `#64748b` | 비활성, 힌트 |
| `--text-brand` | `#818cf8` | 코드, API URL, 태그 |

### Border & Divider (Vercel ring 패턴)
| Token | Hex | Role |
|-------|-----|------|
| `--border-default` | `#1e293b` | 기본 테두리 |
| `--border-hover` | `#334155` | 호버 시 테두리 |
| `--border-active` | `#818cf8` | 포커스/활성 테두리 |

### Gradient System
- **Hero text**: `linear-gradient(135deg, #818cf8, #06b6d4, #ec4899)` — `-webkit-background-clip: text`
- **CTA button**: `linear-gradient(135deg, #818cf8, #06b6d4)`
- **Chat FAB**: `linear-gradient(135deg, #6366f1, #ec4899)`
- **Card hover glow**: `0 8px 30px rgba(129, 140, 248, 0.15)`

## 3. Typography Rules

### Font Family
- **Primary**: `'Noto Sans KR', system-ui, -apple-system, sans-serif`
- **Code**: `'JetBrains Mono', Menlo, Consolas, monospace`

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|------|------|------|--------|-------------|----------------|-------|
| Display Hero | Noto Sans KR | clamp(28px, 5vw, 48px) | 900 | 1.2 | normal | gradient text, 반응형 |
| Section Heading | Noto Sans KR | 20-22px | 800 | 1.3 | normal | 섹션 타이틀 |
| Card Title | Noto Sans KR | 14-16px | 700 | 1.4 | normal | 카드, 항목 제목 |
| Body | Noto Sans KR | 13-14px | 400 | 1.7 | normal | 본문 (Claude 1.60 참고) |
| Caption | Noto Sans KR | 11-12px | 400-600 | 1.5 | 0.3px | 태그, 배지 (Vercel 패턴) |
| Stats Number | Noto Sans KR | 28px | 900 | 1.0 | normal | gradient text |
| Code / API | JetBrains Mono | 11-13px | 400-600 | 1.5 | -0.3px | Negative tracking (Vercel) |
| Badge | JetBrains Mono | 12px | 600 | 1.0 | normal | Pill 안 텍스트 |

### Principles (Claude + Vercel 결합)
- 한국어 본문에 넉넉한 line-height 1.7 (Claude 1.60 참고)
- 코드/API URL에 negative letter-spacing (Vercel -2.4px 패턴의 경량 적용)
- 모든 heading은 단일 weight(800) — Claude의 "single weight for serifs" 원칙
- Caption/Label에 0.3px letter-spacing — 작은 텍스트 가독성 (Claude micro)

## 4. Component Stylings

### Buttons (Linear 4-tier 패턴)

**Primary**
- Background: `#818cf8`
- Text: `#ffffff`, weight 700
- Padding: `10px 20px`
- Radius: `10px`
- Hover: `#a5b4fc`, `translateY(-1px)`

**Ghost (Linear 패턴)**
- Background: `rgba(255,255,255,0.02)`
- Text: `#e2e8f0`
- Border: `1px solid #1e293b`
- Radius: `10px`
- Hover: background `rgba(255,255,255,0.05)`

**Danger**
- Background: `#ef4444`
- Text: `#ffffff`

**Icon Button (Linear Circle 패턴)**
- Size: `36px` × `36px`
- Radius: `50%`
- Background: `rgba(255,255,255,0.03)`
- Border: `1px solid rgba(255,255,255,0.08)`

### Cards (Stripe depth + Supabase border)

```css
.card {
  background: #12121e;
  border: 1px solid #1e293b;
  border-radius: 16px;
  padding: 20px;
  transition: all 0.3s;
}
.card:hover {
  transform: translateY(-2px);
  border-color: #334155;
  box-shadow: 0 8px 30px rgba(129, 140, 248, 0.15);
}
```

### Badges & Pills (Supabase pill 9999px + Vercel tinted bg)
- Background: `#1e293b`
- Border: `1px solid #334155`
- Radius: `20px` (pill)
- Padding: `3px 12px`
- Font: JetBrains Mono, 12px, `#818cf8`
- Semantic: green(`#dcfce7`/`#10b981`), red(`#fef2f2`/`#ef4444`)

### Input Fields
- Background: `#1e1e2e`
- Border: `1px solid #1e293b`
- Radius: `10px`
- Focus: `border-color: #818cf8`, `box-shadow: 0 0 0 3px rgba(129,140,248,0.15)`

### Navigation (7 tabs)
- Active: `background: #818cf8`, `color: #fff`, `radius: 20px`
- Inactive: `color: #94a3b8`, hover → `#e2e8f0`
- Scrollable: `overflow-x: auto`, `gap: 4px`

### Chat FAB (Superhuman floating 패턴)
- Position: fixed, bottom 20px, right 20px
- Size: 56px circle
- Background: `linear-gradient(135deg, #6366f1, #ec4899)`
- Box-shadow: `0 4px 20px rgba(99, 102, 241, 0.4)`

## 5. Layout Principles

### Spacing Scale (Linear 8px base)
| Token | Value | Use |
|-------|-------|-----|
| `--sp-1` | 4px | 인라인 미세 간격 |
| `--sp-2` | 8px | 요소 내부 |
| `--sp-3` | 12px | 카드 간 |
| `--sp-4` | 16px | 섹션 내부 패딩 |
| `--sp-5` | 20px | 카드 패딩 |
| `--sp-6` | 24px | 큰 카드 패딩 |
| `--sp-8` | 32px | 섹션 간 |
| `--sp-10` | 40px | 페이지 섹션 간 |

### Border Radius Scale
| Token | Value | Use |
|-------|-------|-----|
| `--r-sm` | 6px | 배지 내부 요소 |
| `--r-md` | 10px | 버튼, 입력 |
| `--r-lg` | 16px | 카드 |
| `--r-pill` | 20px | 배지, 탭 |
| `--r-full` | 50% | FAB, 아이콘 버튼 |

### Grid
- Container: `max-width: 900px`, `margin: 0 auto`
- Stats: `repeat(auto-fit, minmax(120px, 1fr))`
- Domains: `repeat(2, 1fr)`
- Cards: single column stack, `gap: 12px`

## 6. Depth & Elevation (Stripe 5-level 패턴)

| Level | Treatment | Use |
|-------|-----------|-----|
| 0 (Flat) | No shadow | 페이지 배경 |
| 1 (Surface) | `border: 1px solid #1e293b` | 카드 기본 |
| 2 (Raised) | `border-color: #334155` + `translateY(-2px)` | 카드 호버 |
| 3 (Floating) | `box-shadow: 0 8px 30px rgba(129,140,248,0.15)` | 카드 활성 |
| 4 (Overlay) | `background: rgba(0,0,0,0.4)` + blur | 모달/채팅 |

**Shadow Philosophy**: Vercel의 ring-based 접근. 전통 box-shadow 대신 `0px 0px 0px 1px` 사용. 깊이는 border-color 변화와 transform으로 표현. 이로써 border-box 계산 없이 부드러운 전환 가능.

## 7. Do's and Don'ts

### Do
- ✅ 모든 한국어에 Noto Sans KR, 코드에 JetBrains Mono
- ✅ 빈 상태(empty state)에 아이콘 + 안내 텍스트 (Airbnb 패턴)
- ✅ gradient text로 핵심 지표 강조 (Stripe hero 패턴)
- ✅ 카드 호버 시 미세 상승 + border-color 변화 (Stripe Level 2)
- ✅ API URL/코드는 JetBrains Mono cyan 색상 (`#06b6d4`)
- ✅ 시맨틱 배지: green=완료, amber=진행, red=오류, indigo=기본
- ✅ transition은 항상 `all 0.3s` (Supabase 패턴)
- ✅ 페이지 배경에 미세한 radial gradient glow (VoltAgent 패턴)

### Don't
- ❌ 순수 검정(`#000000`) 사용 금지 — 항상 `#0a0a12` 이상
- ❌ 순수 흰색(`#ffffff`) 배경 금지 — dark-mode-native
- ❌ 3px 이상 border 금지
- ❌ 과도한 box-shadow 금지 — ring 또는 border-color로 대체
- ❌ Inter, Roboto, Arial 사용 금지 — Noto Sans KR only
- ❌ 보라색 그라데이션+흰 배경 (AI slop 미감 금지)
- ❌ 0.5s 이상 애니메이션 금지
- ❌ 장식용 테이블 금지 (Vercel 패턴 — 테이블은 데이터용만)

## 8. Responsive Behavior

| Breakpoint | Layout | Navigation |
|------------|--------|------------|
| < 768px (Mobile) | 단일 컬럼, 통계 2×2 | 수평 스크롤 탭 |
| ≥ 768px (Desktop) | 통계 4×1, 도메인 3×2 | 고정 탭 바 |

- **Touch targets**: 최소 44px (Apple HIG)
- **Font scaling**: `clamp()` 사용 (hero 28-48px)
- **Chat FAB**: 항상 우하단 고정, 모바일에서 thumb zone

## 9. Agent Prompt Guide

### Quick Color Reference (복사하여 즉시 사용)
```css
:root {
  --bg: #0a0a12;      --card: #12121e;     --input: #1e1e2e;
  --brand: #818cf8;    --cyan: #06b6d4;     --pink: #ec4899;
  --green: #10b981;    --amber: #f59e0b;    --red: #ef4444;
  --text: #e2e8f0;     --text2: #94a3b8;    --text3: #64748b;
  --border: #1e293b;   --border2: #334155;
}
```

### Ready-to-use Prompts

**카드 생성:**
"Build a dark card: #12121e background, #1e293b border, 16px radius, 20px padding. Title: Noto Sans KR 700 14px #e2e8f0. Description: 13px #94a3b8. Badge: JetBrains Mono 12px #818cf8 on #1e293b pill 20px radius. Hover lifts 2px with #334155 border and rgba(129,140,248,0.15) glow."

**통계 카드:**
"Build a stats grid (auto-fit, minmax 120px). Each cell: #12121e bg, 16px radius. Number: 28px weight-900 gradient(#818cf8→#06b6d4) text. Label: 11px #94a3b8."

**채팅 버블:**
"Build chat bubbles. User: #1e1e2e bg, right-aligned, 14px radius. AI: #12121e bg with #1e293b border, left-aligned. Font: Noto Sans KR 13px #e2e8f0."

## 10. 접근성 (Accessibility)

워크스페이스 앱(위 1~9장)과 Europeana 모니터 대시보드(`docs/index.html`) 두 면 모두 WCAG AA 를 기준으로 한다.

- **명도 대비**: 본문 텍스트 4.5:1 이상. 대시보드 실측 450검사 전부 통과 — 보조 회색은 `--sub #a6aeba`·`--sub2 #8f99a9`, 코드 주석 `#8b95a6`, 배경 `--ink #07080b`. 앱은 `--text #e2e8f0` / `--text2 #94a3b8` / `--text3 #64748b` 를 카드 배경 `#12121e` 위에서 쓴다.
- **키보드 초점**: 대시보드는 `:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px }`, 앱 입력은 `:focus` 에서 브랜드 테두리와 `box-shadow 0 0 0 3px rgba(129,140,248,0.15)` 링을 쓴다. 언어 토글은 `aria-pressed` 로 현재 언어를 알린다.
- **터치 타겟**: 390px 폭에서 모든 링크·버튼·칩·입력이 최소 44×44px (`touch-action: manipulation`).
- **모션**: `transform`·`opacity` 만 0.3초 이하로 쓰고, `@media (prefers-reduced-motion: reduce)` 에서 애니메이션·트랜지션을 전부 끈다(156 → 0).
- **언어**: `<html lang>` 을 첫 페인트 전에 `ko`/`en` 으로 확정하고, 화면 낭독기·검색엔진이 같은 내용을 읽도록 KO/EN 문장을 대응시킨다. 대시보드의 접근성 속성은 `aria-label` 34곳 · `aria-live` 7 · `aria-pressed` 10 · `aria-labelledby` 7 · `aria-hidden` 4 · `role` 10곳이다.
- **타이포**: 본문 16px · `line-height 1.68`, H1 `clamp(30px, 4.4vw, 56px)`. 10~12px 은 라벨·표 머리·각주에만.
- **실측 기준**: 디자인 17선 자동 감사(`design_17_audit.py`, Playwright Chromium, 1920×1080·390×844) 7항목 합계 **100.0 / 100 (A+)** — 가로 넘침 0 · 콘솔 오류 0 · 타이포 위계 15/15 · 푸터 15/15 · 60fps·reduced-motion 15/15 · 터치 타겟 10/10 · 명도 대비 10/10.

## 11. 모니터 대시보드 토큰 (`docs/index.html`)

대시보드는 외부 라이브러리·CDN 없이 인라인 CSS·SVG 로 그린다. 토큰은 `:root` 에 있다.

| 토큰 | 값 | 역할 |
|---|---|---|
| `--ink` · `--ink2` · `--panel` · `--panel2` | `#07080b` · `#0a0c11` · `#0d1016` · `#11151d` | 배경·패널 |
| `--gold` · `--gold2` | `#e0b567` · `#f2d49b` | 주 강조·링크·초점 링 |
| `--teal` · `--crimson` · `--violet` | `#4fb8a8` · `#e0555f` · `#8d7bd8` | 보조 축·경고·분류 |
| `--cream` · `--sub` · `--sub2` | `#f2ede1` · `#a6aeba` · `#8f99a9` | 본문·보조·각주 |
| `--font` · `--mono` | Noto Sans KR 스택 · SFMono/Consolas 스택 | 본문·숫자·라벨 |
| `--max` | 1200px | 본문 폭 |

- **간격**: 8px 배수의 여백, 섹션 `clamp(44px, 6vw, 84px)` 세로 패딩, 브레이크포인트 360~980px 18종(360·380·420·430·470·520·560·600·620·640·720·760·820·860·880·900·920·980).
- **컴포넌트**: KPI 4칸 그리드, `.chip` 필터, `.tbl` 표(560px 이하에서 `data-label` 카드형), `.steps3` 절차 카드, `.code pre` 코드 블록, 언어 토글(`.lang-tog`), 바구니·인용 버튼.
- **모서리·테두리**: 1px `--line`/`--line2` 헤어라인, 모서리 8~14px, 그림자 대신 헤어라인(워크스페이스 앱의 Vercel ring-shadow 와 같은 결).
