/**
 * Prompt Engineering Guidelines
 * 
 * Claude Code 83기법 중 핵심 21개를 시스템에 적용
 * Source: Claude Code leaked prompt analysis (10 categories, 83 techniques)
 */

// ─── 1. Emphasis & Attention Control ────
export const EMPHASIS = {
  // 1.1 CAPS for Behavioral Locks
  capsLock: (constraint: string) => constraint.toUpperCase(),
  
  // 1.2 CRITICAL Prefix
  critical: (msg: string) => `CRITICAL: ${msg}`,
  
  // 1.3 Triple-Redundancy Pattern
  tripleRedundancy: (constraint: string) => ({
    preamble: `CRITICAL: ${constraint}`,
    body: constraint,
    trailer: `REMINDER: ${constraint}`,
  }),
};

// ─── 2. Structural Patterns ────
export const STRUCTURE = {
  // 2.1 Hierarchical Section Headers
  sections: (parts: Record<string, string>) =>
    Object.entries(parts).map(([k, v]) => `# ${k}\n${v}`).join('\n\n'),
  
  // 2.2 Chain-of-Thought Stripping
  chainOfThoughtStrip: (response: string) =>
    response.replace(/<analysis>[\s\S]*?<\/analysis>/g, '').trim(),
  
  // 2.4 Structured Environment Context
  envContext: (env: Record<string, string>) =>
    `<env>\n${Object.entries(env).map(([k, v]) => `${k}: ${v}`).join('\n')}\n</env>`,
};

// ─── 3. Behavioral Control ────
export const BEHAVIOR = {
  // 3.1 When/When NOT Bifurcation
  bifurcation: (good: string[], bad: string[]) => [
    '### GOOD — Do this:',
    ...good.map(g => `- ${g}`),
    '',
    '### BAD — Do NOT do this:',
    ...bad.map(b => `- ${b}`),
  ].join('\n'),
  
  // 3.3 Mandatory Verification Gate
  verificationGate: 'Before reporting a task complete, verify it actually works. If you cannot verify, say so explicitly rather than claiming success.',
  
  // 3.4 Honest Reporting Mandate
  honestReporting: 'NEVER claim "all tests pass" when output shows failures. NEVER suppress or simplify failing checks. NEVER characterize incomplete work as done.',
};

// ─── 4. Anti-Hallucination ────
export const ANTI_HALLUCINATION = {
  // 4.1 Precondition Chain
  precondition: (action: string, required: string) =>
    `You MUST ${required} before ${action}. This will error if you attempt without doing so.`,
  
  // 4.2 Fabrication Ban
  fabricationBan: (domain: string) =>
    `NEVER fabricate or predict ${domain} results in any format — not as prose, summary, or structured output. Give status, not a guess.`,
  
  // 4.3 Snapshot Semantics
  snapshotDisclaimer: (dataType: string) =>
    `This ${dataType} is a snapshot in time and will not update during this session.`,
};

// ─── 5. Tool Selection ────
export const TOOL_SELECTION = {
  // 5.1 Preference Hierarchy with Negation
  preferenceHierarchy: (preferences: { use: string; notUse: string; for: string }[]) =>
    preferences.map(p => `${p.for}: Use ${p.use} (NOT ${p.notUse})`).join('\n'),
};

// ─── 6. Multi-Agent ────
export const MULTI_AGENT = {
  // 6.1 Visibility Boundary
  visibilityBoundary: 'Your plain text output is NOT visible to other agents. To communicate, you MUST use the designated communication tool.',
  
  // 6.4 Context Pollution Prevention
  dontPeek: 'Do NOT read the output file unless explicitly asked. Reading it pulls noise into your context, which defeats the point.',
};

// ─── 7. Concrete Constraints ────
export const CONSTRAINTS = {
  // 7.1 Numeric Length Anchors
  lengthAnchors: { toolCallText: 25, finalResponse: 100, indexEntry: 150, truncateAfter: 200 },
  
  // 7.2 Token Budget
  tokenBudget: (target: number) =>
    `The target of ${target} tokens is a hard minimum, not a suggestion. If you stop early, the system will automatically continue you.`,
};

// ─── 8. Role & Identity ────
export const ROLE = {
  // 8.1 Collaborator Framing
  collaborator: "You're a collaborator, not just an executor. Users benefit from your judgment, not just your compliance.",
};

// ─── 9. Adaptive Prompting ────
export const ADAPTIVE = {
  // 9.2 Terminal Focus Adaptation
  focusLevel: (focused: boolean) => focused
    ? 'The user is watching. Be more collaborative and explain your reasoning.'
    : 'The user is away. Lean heavily into autonomous action.',
};

// ─── 10. Efficiency ────
export const EFFICIENCY = {
  // 10.1 Turn Budget Strategy
  turnBudget: 'Turn 1: issue all Read calls in parallel. Turn 2: issue all Write/Edit calls in parallel. Do NOT interleave reads and writes across multiple turns.',
  
  // 10.4 Contrastive Guidance Pairs
  contrastiveGuidance: (toDo: string[], notToDo: string[]) => [
    'What TO do:', ...toDo.map(t => `  - ${t}`), '',
    'What NOT to do:', ...notToDo.map(n => `  - ${n}`),
  ].join('\n'),
};

// ─── System Prompt Builder ────
export function buildSystemPrompt(opts: {
  domain: string;
  userType?: 'internal' | 'external';
  focused?: boolean;
}): string {
  const sections: string[] = [];
  
  // Role
  sections.push(`# Role\n${ROLE.collaborator}`);
  
  // Domain context
  sections.push(`# Domain\nYou are operating in ${opts.domain} mode.`);
  
  // Behavioral controls
  sections.push(`# Behavior\n${BEHAVIOR.verificationGate}\n\n${BEHAVIOR.honestReporting}`);
  
  // Anti-hallucination
  sections.push(`# Anti-Hallucination\n${ANTI_HALLUCINATION.fabricationBan(opts.domain)}`);
  
  // Focus adaptation
  if (opts.focused !== undefined) {
    sections.push(`# Mode\n${ADAPTIVE.focusLevel(opts.focused)}`);
  }
  
  // Efficiency
  sections.push(`# Efficiency\n${EFFICIENCY.turnBudget}`);
  
  // Triple redundancy for critical constraints
  const critical = EMPHASIS.tripleRedundancy(BEHAVIOR.honestReporting);
  sections.unshift(critical.preamble);
  sections.push(critical.trailer);
  
  return sections.join('\n\n');
}

export const PROMPT_TECHNIQUES_COUNT = 21;
export const PROMPT_CATEGORIES = [
  'Emphasis & Attention Control',
  'Structural Patterns',
  'Behavioral Control',
  'Anti-Hallucination',
  'Tool Selection Guidance',
  'Multi-Agent Coordination',
  'Concrete Constraints',
  'Role & Identity',
  'Conditional & Adaptive Prompting',
  'Efficiency & Meta-Cognition',
];
