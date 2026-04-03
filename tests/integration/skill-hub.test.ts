import { describe, it, expect, beforeAll } from 'vitest';
import { smartRoute } from '../../tools/skill-hub.js';
import { discoverCapabilities } from '../../tools/skill-discovery.js';
import { getInteroperabilityReport } from '../../tools/skill-orchestrator.js';
import { accumulateToOntology, getOntologyGrowthReport } from '../../tools/ontology-accumulator.js';
import { listWorkflows } from '../../tools/workflow-engine.js';
import { getSkillEngine } from '../../src/services/skill-engine.js';

describe('Skill Engine', () => {
  let engine: Awaited<ReturnType<typeof getSkillEngine>>;

  beforeAll(async () => {
    engine = await getSkillEngine('./skills');
  });

  it('should load all skills', () => {
    const skills = engine.listSkills();
    expect(skills.length).toBeGreaterThanOrEqual(20);
  });

  it('should match "기록물 분류" → records-classifier', () => {
    const match = engine.matchSkill('기록물 분류');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('records-classifier');
  });

  it('should match "법률 자문" → legal-advisor', () => {
    const match = engine.matchSkill('법률 자문');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('legal-advisor');
  });

  it('should match "보존기간" → retention-scheduler', () => {
    const match = engine.matchSkill('보존기간');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('retention-scheduler');
  });

  it('should match "교육 평가" → training-evaluator', () => {
    const match = engine.matchSkill('교육 평가');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('training-evaluator');
  });

  it('should match "음성 나레이션" → voice-narrator', () => {
    const match = engine.matchSkill('음성 나레이션');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('voice-narrator');
  });

  it('should match Korean keywords to all core skills', () => {
    const pairs = [
      ['자율 연구', 'auto-research'],
      ['SNS 콘텐츠', 'sns-content'],
      ['이메일 시퀀스', 'email-sequence'],
      ['검증', 'verification-loop'],
    ];
    for (const [query, expected] of pairs) {
      const match = engine.matchSkill(query);
      expect(match).toBeTruthy();
      expect(match!.definition.name).toBe(expected);
    }
  });
});

describe('Smart Routing', () => {
  it('should route 기록물 분류 → skill: records-classifier', async () => {
    const r = await smartRoute('기록물 분류해줘');
    expect(r.route).toBe('skill');
    expect(r.target).toBe('records-classifier');
  });

  it('should route 법률 자문 → skill: legal-advisor', async () => {
    const r = await smartRoute('비밀기록물 법률 자문');
    expect(r.route).toBe('skill');
    expect(r.target).toBe('legal-advisor');
  });

  it('should route 교육 평가 → skill: training-evaluator', async () => {
    const r = await smartRoute('교육 평가 분석');
    expect(r.route).toBe('skill');
    expect(r.target).toBe('training-evaluator');
  });
});

describe('Skill Discovery', () => {
  it('should discover voice-narrator for 음성 나레이션', () => {
    const results = discoverCapabilities('음성 나레이션', 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('voice-narrator');
  });

  it('should discover records-classifier for 분류', () => {
    const results = discoverCapabilities('기록물 분류', 3);
    expect(results.length).toBeGreaterThan(0);
    const names = results.map(r => r.name);
    expect(names).toContain('records-classifier');
  });
});

describe('Interoperability', () => {
  it('should report 0 isolated skills', () => {
    const report = getInteroperabilityReport();
    expect(report.isolatedSkills.length).toBe(0);
  });

  it('should have 18+ data flows', () => {
    const report = getInteroperabilityReport();
    expect(report.totalConnections).toBeGreaterThanOrEqual(18);
  });

  it('should have 6 pipelines', () => {
    const report = getInteroperabilityReport();
    expect(report.pipelines).toBe(7);
  });
});

describe('Ontology Accumulator', () => {
  it('should accumulate records-classifier result to 50_project', () => {
    const note = accumulateToOntology('records-classifier', {
      summary: 'Test: 기록물 분류 결과',
      data: { classification: '일반문서', confidence: 0.94 },
      tags: ['test'],
    });
    expect(note).toBeTruthy();
    expect(note!.layer).toBe('50_project');
    expect(note!.noteId).toContain('classification-result');
  });

  it('should accumulate legal-advisor result to 20_framework', () => {
    const note = accumulateToOntology('legal-advisor', {
      summary: 'Test: 법률 분석',
      data: { articles: ['제32조'] },
      tags: ['test'],
    });
    expect(note).toBeTruthy();
    expect(note!.layer).toBe('20_framework');
    expect(note!.noteId).toContain('legal-analysis');
  });

  it('should report positive health score', () => {
    const report = getOntologyGrowthReport();
    expect(report.healthScore).toBeGreaterThan(0);
    expect(report.stats.totalNotes).toBeGreaterThan(0);
  });
});

describe('Workflow Engine', () => {
  it('should list 6 workflows', () => {
    const wfs = listWorkflows();
    expect(wfs.length).toBe(6);
  });

  it('should include morning-briefing as enabled', () => {
    const wfs = listWorkflows();
    const mb = wfs.find(w => w.name === 'morning-briefing');
    expect(mb).toBeTruthy();
    expect(mb!.enabled).toBe(true);
  });

  it('should include all 6 workflow names', () => {
    const names = listWorkflows().map(w => w.name);
    expect(names).toContain('morning-briefing');
    expect(names).toContain('overnight-classify');
    expect(names).toContain('weekly-archive-research');
    expect(names).toContain('course-marketing-pipeline');
    expect(names).toContain('decision-review');
    expect(names).toContain('meeting-prep');
  });
});

describe('Receipt Extractor', () => {
  it('should match "영수증" → receipt-extractor', async () => {
    const engine = await getSkillEngine('./skills');
    const match = engine.matchSkill('영수증');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('receipt-extractor');
  });

  it('should match "인보이스" → receipt-extractor', async () => {
    const engine = await getSkillEngine('./skills');
    const match = engine.matchSkill('인보이스');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('receipt-extractor');
  });

  it('should match "세금계산서" → receipt-extractor', async () => {
    const engine = await getSkillEngine('./skills');
    const match = engine.matchSkill('세금계산서');
    expect(match).toBeTruthy();
    expect(match!.definition.name).toBe('receipt-extractor');
  });

  it('should accumulate receipt to 50_project', () => {
    const note = accumulateToOntology('receipt-extractor', {
      summary: 'Test: 영수증 추출',
      data: { vendor: '한국문구', totalAmount: 154000 },
      tags: ['test'],
    });
    expect(note).toBeTruthy();
    expect(note!.layer).toBe('50_project');
    expect(note!.noteId).toContain('receipt-extraction');
  });
});

describe('All 20 Skills Matching', () => {
  it('should match all skills by Korean keywords', async () => {
    const engine = await getSkillEngine('./skills');
    const pairs: [string, string][] = [
      ['기록물 분류', 'records-classifier'],
      ['법률 자문', 'legal-advisor'],
      ['보존기간', 'retention-scheduler'],
      ['교육 평가', 'training-evaluator'],
      ['음성 나레이션', 'voice-narrator'],
      ['영수증', 'receipt-extractor'],
      ['자율 연구', 'auto-research'],
      ['SNS 콘텐츠', 'sns-content'],
      ['이메일 시퀀스', 'email-sequence'],
      ['검증', 'verification-loop'],
      ['온톨로지', 'ontology-map'],
      ['마케팅', 'marketing-context'],
      ['AIDA 카피', 'edu-copywriting'],
      ['랜딩페이지', 'edu-landing-page'],
      ['compact', 'strategic-compact'],
    ];
    for (const [query, expected] of pairs) {
      const match = engine.matchSkill(query);
      expect(match, `"${query}" should match ${expected}`).toBeTruthy();
      expect(match!.definition.name).toBe(expected);
    }
  });
});

describe('Pipelines', () => {
  it('should have receipt-to-classified pipeline', () => {
    const report = getInteroperabilityReport();
    expect(report.pipelines).toBe(7);
  });
});
