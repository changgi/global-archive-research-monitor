/**
 * hwpx-parser — HWPX(한글) 문서 파싱 및 자동 분류 스킬
 *
 * HWPX는 ZIP 기반 OXML 형식입니다.
 * section*.xml에서 텍스트를 추출하고 records-classifier로 분류합니다.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { skillLogger as log } from '../../../src/utils/logger.js';
import type { SkillResult } from '../../../src/types/index.js';

interface HWPXParseInput {
  filePath: string;
  autoClassify?: boolean;
  autoSave?: boolean;
  department?: string;
}

interface HWPXParseResult {
  title: string;
  creator: string;
  createdDate: string;
  textContent: string;
  textLength: number;
  pageCount: number;
  classification?: any;
}

/** HWPX ZIP 해제 및 텍스트 추출 */
function extractHWPX(filePath: string): {
  text: string;
  title: string;
  creator: string;
  createdDate: string;
  pageCount: number;
} {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`파일을 찾을 수 없습니다: ${absPath}`);
  }

  const tmpDir = path.join('/tmp', `hwpx-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    // ZIP 해제
    execSync(`unzip -o -q "${absPath}" -d "${tmpDir}"`, { timeout: 10000 });

    let text = '';
    let title = '';
    let creator = '';
    let createdDate = '';
    let pageCount = 0;

    // 1) PrvText.txt에서 미리보기 텍스트 추출 (가장 간단)
    const prvTextPath = path.join(tmpDir, 'Preview', 'PrvText.txt');
    if (fs.existsSync(prvTextPath)) {
      text = fs.readFileSync(prvTextPath, 'utf-8');
    }

    // 2) Contents/section*.xml에서 텍스트 추출
    const contentsDir = path.join(tmpDir, 'Contents');
    if (fs.existsSync(contentsDir)) {
      const sectionFiles = fs.readdirSync(contentsDir)
        .filter(f => f.startsWith('section') && f.endsWith('.xml'))
        .sort();

      pageCount = sectionFiles.length;

      for (const sFile of sectionFiles) {
        const xml = fs.readFileSync(path.join(contentsDir, sFile), 'utf-8');
        // XML 태그 제거하여 텍스트만 추출
        const sectionText = xml
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        if (sectionText && !text) {
          text = sectionText;
        } else if (sectionText) {
          text += '\n\n' + sectionText;
        }
      }
    }

    // 3) header.xml에서 메타데이터 추출
    const headerPath = path.join(tmpDir, 'Contents', 'header.xml');
    if (fs.existsSync(headerPath)) {
      const headerXml = fs.readFileSync(headerPath, 'utf-8');

      const titleMatch = headerXml.match(/<hh:title>([^<]+)<\/hh:title>/);
      if (titleMatch) title = titleMatch[1];

      const creatorMatch = headerXml.match(/<hh:creator>([^<]+)<\/hh:creator>/);
      if (creatorMatch) creator = creatorMatch[1];

      const dateMatch = headerXml.match(/<hh:date>([^<]+)<\/hh:date>/);
      if (dateMatch) createdDate = dateMatch[1];
    }

    // 4) META-INF/container.xml 백업
    if (!title) {
      const containerPath = path.join(tmpDir, 'META-INF', 'container.xml');
      if (fs.existsSync(containerPath)) {
        const containerXml = fs.readFileSync(containerPath, 'utf-8');
        const rootMatch = containerXml.match(/full-path="([^"]+)"/);
        if (rootMatch) title = path.basename(filePath, '.hwpx');
      }
    }

    // 제목이 없으면 파일명에서 추출
    if (!title) {
      title = path.basename(filePath, '.hwpx');
    }

    return { text: text.trim(), title, creator, createdDate, pageCount };
  } finally {
    // 임시 디렉토리 정리
    try { execSync(`rm -rf "${tmpDir}"`); } catch { /* ignore */ }
  }
}

/** 메인 실행 함수 */
export async function execute(input: HWPXParseInput): Promise<SkillResult<HWPXParseResult>> {
  const start = performance.now();

  try {
    log.info('Parsing HWPX file', { path: input.filePath });

    const extracted = extractHWPX(input.filePath);

    const result: HWPXParseResult = {
      title: extracted.title,
      creator: extracted.creator,
      createdDate: extracted.createdDate,
      textContent: extracted.text.slice(0, 5000), // 최대 5000자
      textLength: extracted.text.length,
      pageCount: extracted.pageCount,
    };

    // 자동 분류 연동
    if (input.autoClassify) {
      try {
        const classifierModule = await import('../records-classifier/scripts/classify.js');
        const classifyResult = await classifierModule.execute({
          title: extracted.title,
          description: extracted.text.slice(0, 500),
          content: extracted.text.slice(0, 2000),
          creator: extracted.creator || undefined,
          department: input.department,
          autoSave: input.autoSave,
        });

        if (classifyResult.success) {
          result.classification = classifyResult.data;
        }
      } catch (err: any) {
        log.warn('Auto-classification failed', { error: err.message });
      }
    }

    log.info('HWPX parsed', {
      title: result.title,
      textLength: result.textLength,
      pages: result.pageCount,
    });

    return {
      success: true,
      data: result,
      executionTime: performance.now() - start,
      skillName: 'hwpx-parser',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('HWPX parsing failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName: 'hwpx-parser',
      timestamp: new Date().toISOString(),
    };
  }
}
