/**
 * Instinct Manager — 인스턴트 생성, 관리, 진화
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../../../src/utils/logger.js';

const STORE_DIR = process.env.LEARNING_STORE || './data/homunculus';

interface Instinct {
  id: string;
  domain: string;
  title: string;
  action: string;
  evidence: string[];
  confidence: number;
  evidenceCount: number;
  createdAt: string;
  updatedAt: string;
  source: 'session-observation' | 'manual' | 'imported';
}

/** 인스턴트 목록 조회 */
export function listInstincts(): Instinct[] {
  const instinctsDir = path.join(STORE_DIR, 'instincts', 'personal');
  if (!fs.existsSync(instinctsDir)) return [];

  return fs.readdirSync(instinctsDir)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      try {
        return JSON.parse(fs.readFileSync(path.join(instinctsDir, f), 'utf-8'));
      } catch { return null; }
    })
    .filter((i): i is Instinct => i !== null)
    .sort((a, b) => b.confidence - a.confidence);
}

/** 인스턴트 생성/업데이트 */
export function upsertInstinct(instinct: Omit<Instinct, 'createdAt' | 'updatedAt'>): Instinct {
  const instinctsDir = path.join(STORE_DIR, 'instincts', 'personal');
  if (!fs.existsSync(instinctsDir)) fs.mkdirSync(instinctsDir, { recursive: true });

  const filePath = path.join(instinctsDir, `${instinct.id}.json`);
  const existing = fs.existsSync(filePath)
    ? JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    : null;

  const result: Instinct = {
    ...instinct,
    confidence: existing
      ? Math.min(0.95, existing.confidence + 0.05) // 반복 관찰 시 신뢰도 상승
      : instinct.confidence,
    evidenceCount: existing
      ? existing.evidenceCount + 1
      : instinct.evidenceCount,
    evidence: existing
      ? [...new Set([...existing.evidence, ...instinct.evidence])].slice(-10)
      : instinct.evidence,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(filePath, JSON.stringify(result, null, 2));
  logger.info(`Instinct upserted: ${result.id} (confidence: ${result.confidence})`);
  return result;
}

/** 인스턴트 내보내기 */
export function exportInstincts(outputPath: string): number {
  const instincts = listInstincts();
  const exportData = {
    exportedAt: new Date().toISOString(),
    source: 'records-ai-workspace',
    instincts: instincts.map(({ evidence, ...rest }) => rest), // 증거 제외 (프라이버시)
  };
  fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2));
  return instincts.length;
}

/** 인스턴트 가져오기 */
export function importInstincts(filePath: string): number {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  const instincts = data.instincts || [];
  const inheritedDir = path.join(STORE_DIR, 'instincts', 'inherited');
  if (!fs.existsSync(inheritedDir)) fs.mkdirSync(inheritedDir, { recursive: true });

  let count = 0;
  for (const inst of instincts) {
    const fp = path.join(inheritedDir, `${inst.id}.json`);
    fs.writeFileSync(fp, JSON.stringify({ ...inst, source: 'imported', importedAt: new Date().toISOString() }, null, 2));
    count++;
  }
  return count;
}

/** 인스턴트 클러스터링 → 스킬 진화 */
export function evolveInstincts(): { evolved: string[]; clusters: { domain: string; count: number }[] } {
  const instincts = listInstincts();
  const domainMap = new Map<string, Instinct[]>();

  for (const inst of instincts) {
    if (inst.confidence < 0.5) continue; // 낮은 신뢰도 제외
    const list = domainMap.get(inst.domain) || [];
    list.push(inst);
    domainMap.set(inst.domain, list);
  }

  const evolved: string[] = [];
  const clusters: { domain: string; count: number }[] = [];

  const evolvedDir = path.join(STORE_DIR, 'evolved', 'skills');
  if (!fs.existsSync(evolvedDir)) fs.mkdirSync(evolvedDir, { recursive: true });

  for (const [domain, domainInstincts] of domainMap) {
    if (domainInstincts.length < 2) continue; // 최소 2개 이상

    const skillName = `learned-${domain}`;
    const skillContent = `---
name: ${skillName}
description: ${domain} 도메인에서 학습된 패턴 (${domainInstincts.length}개 인스턴트 기반)
version: auto
source: evolved
---

# ${domain} 학습 패턴

자동 진화된 스킬 — ${domainInstincts.length}개 인스턴트에서 생성

## 패턴

${domainInstincts.map(i => `### ${i.title} (신뢰도: ${(i.confidence * 100).toFixed(0)}%)
${i.action}
`).join('\n')}
`;

    fs.writeFileSync(path.join(evolvedDir, `${skillName}.md`), skillContent);
    evolved.push(skillName);
    clusters.push({ domain, count: domainInstincts.length });
  }

  return { evolved, clusters };
}
