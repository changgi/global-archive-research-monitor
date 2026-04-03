/**
 * Skill Engine — Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SkillEngine } from '../../src/services/skill-engine.js';
import path from 'path';

describe('SkillEngine', () => {
  let engine: SkillEngine;

  beforeEach(async () => {
    engine = new SkillEngine(path.resolve('./skills'));
    await engine.loadSkills();
  });

  describe('loadSkills', () => {
    it('모든 스킬을 로딩해야 한다', () => {
      const skills = engine.listSkills();
      expect(skills.length).toBeGreaterThanOrEqual(4);
    });

    it('각 스킬에 필수 필드가 있어야 한다', () => {
      const skills = engine.listSkills();
      for (const skill of skills) {
        expect(skill.name).toBeTruthy();
        expect(skill.description).toBeTruthy();
        expect(skill.version).toBeTruthy();
      }
    });
  });

  describe('matchSkill', () => {
    it('"기록물 분류"는 records-classifier에 매칭되어야 한다', () => {
      const skill = engine.matchSkill('이 기록물을 분류해주세요');
      expect(skill).not.toBeNull();
      expect(skill!.definition.name).toBe('records-classifier');
    });

    it('"법률 자문"은 legal-advisor에 매칭되어야 한다', () => {
      const skill = engine.matchSkill('공공기록물법 관련 법률 자문 부탁합니다');
      expect(skill).not.toBeNull();
      expect(skill!.definition.name).toBe('legal-advisor');
    });

    it('"보존기간 산정"은 retention-scheduler에 매칭되어야 한다', () => {
      const skill = engine.matchSkill('보존기간 산정이 필요합니다');
      expect(skill).not.toBeNull();
      expect(skill!.definition.name).toBe('retention-scheduler');
    });

    it('"NARA 검색"은 archive-researcher에 매칭되어야 한다', () => {
      const skill = engine.matchSkill('NARA에서 한국전쟁 기록을 검색하고 싶습니다');
      expect(skill).not.toBeNull();
      expect(skill!.definition.name).toBe('archive-researcher');
    });

    it('무관한 입력에는 null을 반환해야 한다', () => {
      const skill = engine.matchSkill('오늘 날씨가 좋네요');
      expect(skill).toBeNull();
    });
  });

  describe('validateSkills', () => {
    it('유효한 스킬 목록을 반환해야 한다', () => {
      const result = engine.validateSkills();
      expect(result.valid.length).toBeGreaterThan(0);
    });
  });
});
