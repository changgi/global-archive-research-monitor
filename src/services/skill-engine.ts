/**
 * Skill Engine — 스킬 로딩, 매칭, 실행 오케스트레이터
 *
 * Claude Code의 skills/ 디렉토리를 스캔하여 SKILL.md 메타데이터를 파싱하고
 * 사용자 입력에 맞는 스킬을 자동으로 매칭하여 실행합니다.
 */

import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { glob } from 'glob';
import { skillLogger as log } from '../utils/logger.js';
import type { SkillDefinition, SkillResult } from '../types/index.js';

interface LoadedSkill {
  definition: SkillDefinition;
  skillPath: string;
  scriptPath: string;
}

export class SkillEngine {
  private skills: Map<string, LoadedSkill> = new Map();
  private skillsDir: string;

  constructor(skillsDir = './skills') {
    this.skillsDir = path.resolve(skillsDir);
  }

  /** 모든 스킬 로딩 */
  async loadSkills(): Promise<void> {
    const skillMdFiles = await glob(`${this.skillsDir}/*/SKILL.md`);

    for (const mdPath of skillMdFiles) {
      try {
        const content = fs.readFileSync(mdPath, 'utf-8');
        const { data } = matter(content);
        const skillDir = path.dirname(mdPath);
        const skillName = path.basename(skillDir);

        // scripts/ 디렉토리에서 메인 스크립트 탐색
        const scriptsDir = path.join(skillDir, 'scripts');
        const scriptFiles = fs.existsSync(scriptsDir)
          ? fs.readdirSync(scriptsDir).filter(f => f.endsWith('.ts') || f.endsWith('.js'))
          : [];

        const mainScript = scriptFiles[0]; // 첫 번째 스크립트를 메인으로

        const definition: SkillDefinition = {
          name: data.name || skillName,
          description: data.description || '',
          version: data.version || '1.0.0',
          triggers: data.triggers || [],
          inputSchema: data.inputSchema || {},
          outputSchema: data.outputSchema || {},
        };

        this.skills.set(skillName, {
          definition,
          skillPath: skillDir,
          scriptPath: mainScript ? path.join(scriptsDir, mainScript) : '',
        });

        log.info(`Skill loaded: ${skillName}`, {
          version: definition.version,
          triggers: definition.triggers.length,
        });
      } catch (err: any) {
        log.error(`Failed to load skill: ${mdPath}`, { error: err.message });
      }
    }

    log.info(`Total skills loaded: ${this.skills.size}`);
  }

  /** 사용자 입력 → 최적 스킬 매칭 */
  matchSkill(userInput: string): LoadedSkill | null {
    const input = userInput.toLowerCase();
    const inputTokens = input.split(/\s+/).filter(t => t.length > 1);
    let bestMatch: LoadedSkill | null = null;
    let bestScore = 0;

    for (const [, skill] of this.skills) {
      let score = 0;

      for (const trigger of skill.definition.triggers) {
        const t = trigger.toLowerCase();
        // 완전 포함 매칭 (높은 점수)
        if (input.includes(t)) {
          score += t.length * 2;
        } else {
          // 토큰 기반 부분 매칭
          const triggerTokens = t.split(/\s+/).filter(tk => tk.length > 1);
          for (const tt of triggerTokens) {
            if (inputTokens.some(it => it.includes(tt) || tt.includes(it))) {
              score += tt.length;
            }
          }
        }
      }

      // 스킬 이름 매치
      if (input.includes(skill.definition.name.toLowerCase())) {
        score += 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = skill;
      }
    }

    if (bestMatch) {
      log.info(`Skill matched: ${bestMatch.definition.name}`, { score: bestScore });
    }

    return bestMatch;
  }

  /** 스킬 실행 */
  async executeSkill(skillName: string, input: any): Promise<SkillResult> {
    const skill = this.skills.get(skillName);
    if (!skill) {
      return {
        success: false,
        error: `Skill not found: ${skillName}`,
        executionTime: 0,
        skillName,
        timestamp: new Date().toISOString(),
      };
    }

    if (!skill.scriptPath) {
      return {
        success: false,
        error: `No script found for skill: ${skillName}`,
        executionTime: 0,
        skillName,
        timestamp: new Date().toISOString(),
      };
    }

    try {
      log.info(`Executing skill: ${skillName}`);
      const module = await import(skill.scriptPath);
      const result = await module.execute(input);
      return result;
    } catch (err: any) {
      log.error(`Skill execution failed: ${skillName}`, { error: err.message });
      return {
        success: false,
        error: err.message,
        executionTime: 0,
        skillName,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /** 자동 매칭 + 실행 */
  async autoExecute(userInput: string, params: any = {}): Promise<SkillResult | null> {
    const skill = this.matchSkill(userInput);
    if (!skill) {
      log.info('No skill matched for input', { input: userInput.slice(0, 80) });
      return null;
    }

    return this.executeSkill(skill.definition.name, {
      ...params,
      _userInput: userInput,
    });
  }

  /** 등록된 스킬 목록 */
  listSkills(): SkillDefinition[] {
    return Array.from(this.skills.values()).map(s => s.definition);
  }

  /** 스킬 유효성 검사 */
  validateSkills(): { valid: string[]; invalid: { name: string; reason: string }[] } {
    const valid: string[] = [];
    const invalid: { name: string; reason: string }[] = [];

    for (const [name, skill] of this.skills) {
      const issues: string[] = [];

      if (!skill.definition.name) issues.push('name 누락');
      if (!skill.definition.description) issues.push('description 누락');
      if (skill.definition.triggers.length === 0) issues.push('triggers 없음');
      if (!skill.scriptPath) issues.push('실행 스크립트 없음');

      if (issues.length === 0) {
        valid.push(name);
      } else {
        invalid.push({ name, reason: issues.join(', ') });
      }
    }

    return { valid, invalid };
  }
}

let instance: SkillEngine | null = null;

export async function getSkillEngine(skillsDir?: string): Promise<SkillEngine> {
  if (!instance) {
    instance = new SkillEngine(skillsDir);
    await instance.loadSkills();
  }
  return instance;
}
