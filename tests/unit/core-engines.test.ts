/**
 * Core Engines — Unit Tests (34차 추가)
 */
import { describe, it, expect } from 'vitest';

describe('Core Engines', () => {
  describe('compound-learning', () => {
    it('learnRoute should exist', async () => {
      const mod = await import('../../tools/compound-learning.js');
      expect(typeof mod.learnRoute).toBe('function');
    });

    it('getCompoundLearningReport should return report', async () => {
      const mod = await import('../../tools/compound-learning.js');
      const report = mod.getCompoundLearningReport();
      expect(report).toHaveProperty('routeMemory');
      expect(report).toHaveProperty('acceleration');
    });

    it('detectEvolutionTriggers should return triggers', async () => {
      const mod = await import('../../tools/compound-learning.js');
      const result = mod.detectEvolutionTriggers();
      expect(result).toHaveProperty('triggers');
      expect(result).toHaveProperty('shouldEvolve');
    });
  });

  describe('ontology-learning', () => {
    it('getLearningReport should return report', async () => {
      const mod = await import('../../tools/ontology-learning.js');
      const report = mod.getLearningReport();
      expect(report).toHaveProperty('facts');
      expect(report).toHaveProperty('hotpaths');
    });

    it('initRecordsAbstractionTree should create nodes', async () => {
      const mod = await import('../../tools/ontology-learning.js');
      const count = mod.initRecordsAbstractionTree();
      expect(count).toBeGreaterThan(0);
    });

    it('discretize should classify values', async () => {
      const mod = await import('../../tools/ontology-learning.js');
      expect(mod.discretize('confidence', 0.9)).toBe('높음');
      expect(mod.discretize('confidence', 0.2)).toBe('매우낮음');
    });

    it('buildSynologyMap should return nodes and edges', async () => {
      const mod = await import('../../tools/ontology-learning.js');
      const map = mod.buildSynologyMap();
      expect(map.nodes.length).toBeGreaterThan(0);
      expect(map.edges.length).toBeGreaterThan(0);
    });

    it('getAbstractionTree should return levels', async () => {
      const mod = await import('../../tools/ontology-learning.js');
      mod.initRecordsAbstractionTree();
      const tree = mod.getAbstractionTree();
      expect(tree.total).toBeGreaterThan(0);
      expect(tree.byLevel).toHaveProperty('principle');
    });
  });

  describe('self-evolution', () => {
    it('measureQualityMetrics should return 5 axes', async () => {
      const mod = await import('../../tools/self-evolution.js');
      const metrics = mod.measureQualityMetrics();
      expect(metrics).toHaveProperty('dataQuality');
      expect(metrics).toHaveProperty('structureHealth');
      expect(metrics).toHaveProperty('accuracy');
      expect(metrics).toHaveProperty('algorithmEfficiency');
      expect(metrics).toHaveProperty('infraResilience');
      expect(metrics).toHaveProperty('overallScore');
    });

    it('getSelfImprovementHistory should return history', async () => {
      const mod = await import('../../tools/self-evolution.js');
      const history = mod.getSelfImprovementHistory();
      expect(history).toHaveProperty('totalCycles');
      expect(history).toHaveProperty('successRate');
    });
  });

  describe('tech-knowledge', () => {
    it('getTechKnowledgeReport should return report', async () => {
      const mod = await import('../../tools/tech-knowledge.js');
      const report = mod.getTechKnowledgeReport();
      expect(report).toHaveProperty('total');
    });

    it('detectTechSynergyForEvolution should return synergies', async () => {
      const mod = await import('../../tools/tech-knowledge.js');
      const result = mod.detectTechSynergyForEvolution();
      expect(result).toHaveProperty('synergies');
      expect(result).toHaveProperty('evolutionTriggered');
    });
  });

  describe('advanced-systems', () => {
    it('selectHarnessPattern should return valid pattern', async () => {
      const mod = await import('../../tools/advanced-systems.js');
      const pattern = mod.selectHarnessPattern({
        description: 'test', agentCount: 3,
        requiresCommunication: true, isSequential: false, requiresReview: true,
      });
      expect(['pipeline','fan-out-fan-in','expert-pool','producer-reviewer','supervisor','hierarchical-delegation']).toContain(pattern);
    });

    it('assembleMultiModelTeam should return team', async () => {
      const mod = await import('../../tools/advanced-systems.js');
      const result = mod.assembleMultiModelTeam({
        type: 'test', complexity: 'complex',
        requiresSecurity: false, requiresResearch: true, requiresUI: false,
      });
      expect(result.team.length).toBeGreaterThan(0);
      expect(result).toHaveProperty('pattern');
    });

    it('getProviderStatuses should return 3 providers', async () => {
      const mod = await import('../../tools/advanced-systems.js');
      const statuses = mod.getProviderStatuses();
      expect(statuses.length).toBe(3);
    });
  });

  describe('workflow-engine', () => {
    it('listWorkflows should return workflows', async () => {
      const mod = await import('../../tools/workflow-engine.js');
      const workflows = mod.listWorkflows();
      expect(Array.isArray(workflows)).toBe(true);
    });
  });
});
