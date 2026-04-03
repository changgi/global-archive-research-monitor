/**
 * Design System Engine — DESIGN.md 기반 UI 일관성 엔진
 *
 * awesome-design-md (VoltAgent, 55개 사이트) + Google Stitch DESIGN.md 표준
 *
 * 기능:
 * 1. DESIGN.md 파싱 → 디자인 토큰 추출
 * 2. 컴포넌트 코드 생성 (CSS/React)
 * 3. 디자인 검증 (Do/Don't 규칙 체크)
 * 4. 테마 전환 (dark/light)
 * 5. 다른 프로젝트 DESIGN.md 분석 + 비교
 */

// ─── 디자인 토큰 ────
export const TOKENS = {
  // Backgrounds
  bg: '#0a0a12', card: '#12121e', input: '#1e1e2e', elevated: '#0f0f1a',
  // Brand
  brand: '#818cf8', brandLight: '#a5b4fc', cyan: '#06b6d4', pink: '#ec4899',
  // Semantic
  green: '#10b981', amber: '#f59e0b', red: '#ef4444',
  // Text
  text: '#e2e8f0', text2: '#94a3b8', text3: '#64748b', textBrand: '#818cf8',
  // Border
  border: '#1e293b', borderHover: '#334155', borderActive: '#818cf8',
} as const;

// ─── 타이포그래피 ────
export const TYPOGRAPHY = {
  fontPrimary: "'Noto Sans KR', system-ui, sans-serif",
  fontCode: "'JetBrains Mono', Menlo, monospace",
  hierarchy: {
    hero:    { size: 'clamp(28px, 5vw, 48px)', weight: 900, lineHeight: 1.2 },
    section: { size: '20px', weight: 800, lineHeight: 1.3 },
    card:    { size: '14px', weight: 700, lineHeight: 1.4 },
    body:    { size: '13px', weight: 400, lineHeight: 1.7 },
    caption: { size: '11px', weight: 600, lineHeight: 1.5, letterSpacing: '0.3px' },
    stats:   { size: '28px', weight: 900, lineHeight: 1.0 },
    code:    { size: '12px', weight: 400, lineHeight: 1.5, letterSpacing: '-0.3px' },
  },
} as const;

// ─── 깊이 시스템 (Stripe 5-level) ────
export const DEPTH = {
  flat:     { shadow: 'none', transform: 'none' },
  surface:  { shadow: 'none', border: `1px solid ${TOKENS.border}` },
  raised:   { shadow: 'none', border: `1px solid ${TOKENS.borderHover}`, transform: 'translateY(-2px)' },
  floating: { shadow: `0 8px 30px rgba(129, 140, 248, 0.15)`, border: `1px solid ${TOKENS.borderHover}` },
  overlay:  { shadow: 'none', background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)' },
} as const;

// ─── 간격 시스템 (Linear 8px base) ────
export const SPACING = {
  sp1: '4px', sp2: '8px', sp3: '12px', sp4: '16px',
  sp5: '20px', sp6: '24px', sp8: '32px', sp10: '40px',
} as const;

// ─── 반경 시스템 ────
export const RADIUS = {
  sm: '6px', md: '10px', lg: '16px', pill: '20px', full: '50%',
} as const;

// ─── 그라데이션 시스템 ────
export const GRADIENTS = {
  heroText: 'linear-gradient(135deg, #818cf8, #06b6d4, #ec4899)',
  cta:      'linear-gradient(135deg, #818cf8, #06b6d4)',
  chatFab:  'linear-gradient(135deg, #6366f1, #ec4899)',
  cardBg:   'linear-gradient(135deg, #1e1e2e, #0f0f1a)',
} as const;

// ─── DESIGN.md 파서 ────
export interface DesignToken {
  name: string;
  value: string;
  role: string;
  section: string;
}

export function parseDesignMd(markdown: string): DesignToken[] {
  const tokens: DesignToken[] = [];
  let currentSection = '';

  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) currentSection = line.replace('## ', '').trim();
    const hexMatch = line.match(/`(#[0-9a-fA-F]{6})`/);
    const nameMatch = line.match(/\*\*(.+?)\*\*/);
    if (hexMatch && nameMatch) {
      const rolePart = line.split(':').slice(1).join(':').trim().replace(/[*`]/g, '').slice(0, 80);
      tokens.push({
        name: nameMatch[1],
        value: hexMatch[1],
        role: rolePart || nameMatch[1],
        section: currentSection,
      });
    }
  }
  return tokens;
}

// ─── 디자인 검증 (Do/Don't 규칙 체크) ────
export interface DesignViolation {
  rule: string;
  severity: 'error' | 'warning';
  description: string;
  fix: string;
}

export function validateDesign(css: string): DesignViolation[] {
  const violations: DesignViolation[] = [];

  // Don't rules
  if (css.includes('#000000') || css.includes('#000;')) {
    violations.push({ rule: 'no-pure-black', severity: 'error', description: '순수 검정(#000) 사용', fix: '#0a0a12 사용' });
  }
  if (css.includes('background: #fff') || css.includes('background: white') || css.includes('background-color: #ffffff')) {
    violations.push({ rule: 'no-pure-white-bg', severity: 'error', description: '순수 흰색 배경 사용', fix: 'dark-mode-native 유지' });
  }
  if (/border:\s*(\d+)px/.test(css)) {
    const match = css.match(/border:\s*(\d+)px/);
    if (match && parseInt(match[1]) > 3) {
      violations.push({ rule: 'no-thick-border', severity: 'warning', description: '3px 초과 border', fix: '1px solid #1e293b 사용' });
    }
  }
  if (/font-family.*Inter|font-family.*Roboto|font-family.*Arial/.test(css)) {
    violations.push({ rule: 'no-generic-font', severity: 'warning', description: 'AI slop 폰트 (Inter/Roboto/Arial)', fix: 'Noto Sans KR 사용' });
  }
  if (/transition.*(\d+\.?\d*)s/.test(css)) {
    const match = css.match(/transition.*?(\d+\.?\d*)s/);
    if (match && parseFloat(match[1]) > 0.5) {
      violations.push({ rule: 'no-slow-animation', severity: 'warning', description: '0.5s 초과 애니메이션', fix: '0.2-0.3s 사용' });
    }
  }

  return violations;
}

// ─── CSS 변수 생성 (Agent Prompt Guide용) ────
export function generateCSSVariables(): string {
  return `:root {
  /* Background */
  --bg: ${TOKENS.bg};
  --card: ${TOKENS.card};
  --input: ${TOKENS.input};
  --elevated: ${TOKENS.elevated};
  /* Brand */
  --brand: ${TOKENS.brand};
  --brand-light: ${TOKENS.brandLight};
  --cyan: ${TOKENS.cyan};
  --pink: ${TOKENS.pink};
  /* Semantic */
  --green: ${TOKENS.green};
  --amber: ${TOKENS.amber};
  --red: ${TOKENS.red};
  /* Text */
  --text: ${TOKENS.text};
  --text2: ${TOKENS.text2};
  --text3: ${TOKENS.text3};
  /* Border */
  --border: ${TOKENS.border};
  --border-hover: ${TOKENS.borderHover};
  /* Typography */
  --font: ${TYPOGRAPHY.fontPrimary};
  --font-code: ${TYPOGRAPHY.fontCode};
  /* Spacing */
  --sp-1: ${SPACING.sp1}; --sp-2: ${SPACING.sp2}; --sp-3: ${SPACING.sp3};
  --sp-4: ${SPACING.sp4}; --sp-5: ${SPACING.sp5}; --sp-6: ${SPACING.sp6};
  /* Radius */
  --r-sm: ${RADIUS.sm}; --r-md: ${RADIUS.md}; --r-lg: ${RADIUS.lg};
  --r-pill: ${RADIUS.pill}; --r-full: ${RADIUS.full};
}`;
}

// ─── 다른 DESIGN.md와 비교 ────
export function compareDesignSystems(ours: DesignToken[], theirs: DesignToken[]): {
  shared: string[];
  onlyOurs: string[];
  onlyTheirs: string[];
  conflicts: { token: string; ours: string; theirs: string }[];
} {
  const ourMap = new Map(ours.map(t => [t.name, t.value]));
  const theirMap = new Map(theirs.map(t => [t.name, t.value]));
  
  const shared: string[] = [];
  const conflicts: { token: string; ours: string; theirs: string }[] = [];
  
  for (const [name, value] of ourMap) {
    if (theirMap.has(name)) {
      if (theirMap.get(name) === value) shared.push(name);
      else conflicts.push({ token: name, ours: value, theirs: theirMap.get(name)! });
    }
  }
  
  return {
    shared,
    onlyOurs: ours.filter(t => !theirMap.has(t.name)).map(t => t.name),
    onlyTheirs: theirs.filter(t => !ourMap.has(t.name)).map(t => t.name),
    conflicts,
  };
}

export const DESIGN_SYSTEM_VERSION = '2.0';
