import { describe, it, expect } from 'vitest';

describe('Learning Engines Integration', () => {
  it('ontology-learning exports and getLearningReport works', async () => {
    const ol = await import('../../tools/ontology-learning');
    expect(typeof ol.extractFactsFromNote).toBe('function');
    expect(typeof ol.smartQuery).toBe('function');
    expect(typeof ol.consolidateFacts).toBe('function');
    expect(typeof ol.exploreGraph).toBe('function');
    expect(typeof ol.traceFact).toBe('function');
    expect(typeof ol.addRelation).toBe('function');
    const report = ol.getLearningReport();
    expect(report).toHaveProperty('facts');
    expect(report).toHaveProperty('hotpaths');
  });

  it('compound-learning learnRoute + recallRoute roundtrip', async () => {
    const cl = await import('../../tools/compound-learning');
    expect(typeof cl.recallRoute).toBe('function');
    expect(typeof cl.learnRoute).toBe('function');
    expect(typeof cl.enrichPrompt).toBe('function');
    cl.learnRoute('test-learning-roundtrip', 'records-classifier', true, 50);
    cl.learnRoute('test-learning-roundtrip', 'records-classifier', true, 45);
    cl.learnRoute('test-learning-roundtrip', 'records-classifier', true, 40);
    const recalled = cl.recallRoute('test-learning-roundtrip');
    expect(recalled?.skill).toBe('records-classifier');
  });

  it('adaptive-extraction detects content types', async () => {
    const ae = await import('../../tools/adaptive-extraction');
    expect(ae.detectContentType('교육 과정 수강 만족도 평가')).toBe('교육보고서');
    expect(ae.detectContentType('합계 결제 카드 부가세 영수증')).toBe('영수증');
    expect(ae.detectContentType('법 조 항 시행령 규정 의무')).toBe('법률문서');
  });

  it('adaptive-extraction extracts fields from education report', async () => {
    const ae = await import('../../tools/adaptive-extraction');
    const result = ae.adaptiveExtract(
      '2026년 AI 역량강화 교육과정 보고서\n교육기간: 2026-03-10 ~ 2026-03-14\n수강인원: 24명',
      'test-src', 'test-report'
    );
    expect(result.contentType).toBe('교육보고서');
    expect(Object.keys(result.fields).length).toBeGreaterThan(0);
  });

  it('content-ingestion ingest + searchContent', async () => {
    const ci = await import('../../tools/content-ingestion');
    ci.ingest({
      type: 'other', id: 'learning-test', name: 'test-doc',
      content: '국가기록원 기록관리교육센터 2026년 AI 역량강화 과정 교육기간 2026-03-10',
    });
    const result = ci.searchContent('교육센터');
    expect(result).toHaveProperty('results');
    expect(result).toHaveProperty('responseTime');
  });

  it('self-evolution observe + getEvolutionReport', async () => {
    const se = await import('../../tools/self-evolution');
    expect(typeof se.observe).toBe('function');
    const report = se.getEvolutionReport();
    expect(report).toHaveProperty('instincts');
  });

  it('tech-knowledge autoCompareTech returns comparisons', async () => {
    const tk = await import('../../tools/tech-knowledge');
    expect(typeof tk.autoCompareTech).toBe('function');
    const result = tk.autoCompareTech();
    expect(result).toHaveProperty('comparisons');
  });
});
