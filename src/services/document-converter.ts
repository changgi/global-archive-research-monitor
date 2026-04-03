/**
 * Document Converter Service — MarkItDown 통합
 *
 * Microsoft MarkItDown(87K⭐)을 활용하여 다양한 파일 형식을
 * Markdown으로 변환한 후, AI 분류/분석에 활용합니다.
 *
 * 지원 형식: PDF, DOCX, PPTX, XLSX, HTML, 이미지(OCR), 오디오, CSV, JSON, XML, ZIP, EPUB
 *
 * 사용 흐름:
 *   파일 업로드 → MarkItDown 변환 → Markdown 텍스트 → AI 분류/법률 분석
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

interface ConversionResult {
  success: boolean;
  filePath: string;
  fileName: string;
  fileType: string;
  markdown: string;
  markdownLength: number;
  conversionTime: number;
  error?: string;
}

interface ConvertAndClassifyResult extends ConversionResult {
  classification?: {
    type: string;
    confidence: number;
    retentionPeriod: string;
    keywords: string[];
  };
}

// MarkItDown 지원 확장자
const SUPPORTED_EXTENSIONS = new Set([
  '.pdf', '.docx', '.doc', '.pptx', '.ppt', '.xlsx', '.xls',
  '.html', '.htm', '.csv', '.json', '.xml',
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff',
  '.mp3', '.wav', '.epub', '.zip', '.txt', '.md',
  '.hwpx', // HWPX는 별도 처리 (ZIP 기반)
]);

/**
 * MarkItDown CLI를 사용하여 파일을 Markdown으로 변환
 */
export function convertToMarkdown(filePath: string): ConversionResult {
  const start = performance.now();
  const absPath = path.resolve(filePath);
  const fileName = path.basename(absPath);
  const ext = path.extname(absPath).toLowerCase();

  if (!fs.existsSync(absPath)) {
    return {
      success: false, filePath: absPath, fileName, fileType: ext,
      markdown: '', markdownLength: 0, conversionTime: 0,
      error: `파일을 찾을 수 없습니다: ${absPath}`,
    };
  }

  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    return {
      success: false, filePath: absPath, fileName, fileType: ext,
      markdown: '', markdownLength: 0, conversionTime: 0,
      error: `지원하지 않는 파일 형식입니다: ${ext}`,
    };
  }

  try {
    // HWPX는 별도 처리 (MarkItDown에 네이티브 지원 없음)
    let markdown: string;
    if (ext === '.hwpx') {
      markdown = convertHWPX(absPath);
    } else {
      // MarkItDown CLI 호출
      markdown = execSync(
        `python3 -c "from markitdown import MarkItDown; md = MarkItDown(); result = md.convert('${absPath.replace(/'/g, "\\'")}'); print(result.text_content)"`,
        { encoding: 'utf-8', timeout: 60000, maxBuffer: 10 * 1024 * 1024 }
      );
    }

    const conversionTime = performance.now() - start;

    logger.info('Document converted to Markdown', {
      fileName, fileType: ext,
      markdownLength: markdown.length,
      conversionTime: `${conversionTime.toFixed(0)}ms`,
    });

    return {
      success: true, filePath: absPath, fileName, fileType: ext,
      markdown: markdown.trim(),
      markdownLength: markdown.trim().length,
      conversionTime,
    };
  } catch (err: any) {
    return {
      success: false, filePath: absPath, fileName, fileType: ext,
      markdown: '', markdownLength: 0,
      conversionTime: performance.now() - start,
      error: err.message?.slice(0, 500),
    };
  }
}

/**
 * HWPX 별도 변환 (ZIP → XML → 텍스트)
 */
function convertHWPX(filePath: string): string {
  const tmpDir = `/tmp/hwpx-${Date.now()}`;
  try {
    execSync(`mkdir -p "${tmpDir}" && unzip -o -q "${filePath}" -d "${tmpDir}"`, { timeout: 10000 });

    let text = '';

    // PrvText.txt 우선
    const prvPath = path.join(tmpDir, 'Preview', 'PrvText.txt');
    if (fs.existsSync(prvPath)) {
      text = fs.readFileSync(prvPath, 'utf-8');
    }

    // section*.xml에서 텍스트 추출
    const contentsDir = path.join(tmpDir, 'Contents');
    if (fs.existsSync(contentsDir)) {
      const sections = fs.readdirSync(contentsDir)
        .filter(f => f.startsWith('section') && f.endsWith('.xml'))
        .sort();

      for (const sf of sections) {
        const xml = fs.readFileSync(path.join(contentsDir, sf), 'utf-8');
        const sectionText = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (sectionText && !text) text = sectionText;
        else if (sectionText) text += '\n\n' + sectionText;
      }
    }

    return text || '(한글 문서에서 텍스트를 추출할 수 없습니다)';
  } finally {
    try { execSync(`rm -rf "${tmpDir}"`); } catch { /* ignore */ }
  }
}

/**
 * 파일 변환 후 AI 분류까지 원스톱 실행
 */
export async function convertAndClassify(
  filePath: string,
  options?: { department?: string; autoSave?: boolean }
): Promise<ConvertAndClassifyResult> {
  const conversion = convertToMarkdown(filePath);

  if (!conversion.success) {
    return { ...conversion };
  }

  try {
    // 변환된 Markdown에서 제목/설명 추출
    const lines = conversion.markdown.split('\n').filter(l => l.trim());
    const title = lines[0]?.replace(/^#+\s*/, '').trim().slice(0, 100)
      || path.basename(filePath, path.extname(filePath));
    const description = lines.slice(0, 5).join(' ').slice(0, 500);

    // AI 분류 호출
    const { getAIService } = await import('./ai.js');
    const ai = getAIService();
    const classifyResult = await ai.classifyRecord({ title, description });

    return {
      ...conversion,
      classification: {
        type: classifyResult.classification,
        confidence: classifyResult.confidence,
        retentionPeriod: classifyResult.suggestedRetention,
        keywords: classifyResult.suggestedKeywords,
      },
    };
  } catch {
    // AI 미설정 시 변환 결과만 반환
    return { ...conversion };
  }
}

/**
 * 디렉토리 내 모든 파일 일괄 변환
 */
export function convertDirectory(dirPath: string): ConversionResult[] {
  const absDir = path.resolve(dirPath);
  if (!fs.existsSync(absDir)) return [];

  const files = fs.readdirSync(absDir).filter(f => {
    const ext = path.extname(f).toLowerCase();
    return SUPPORTED_EXTENSIONS.has(ext);
  });

  return files.map(f => convertToMarkdown(path.join(absDir, f)));
}

/**
 * 변환된 Markdown을 파일로 저장
 */
export function saveMarkdown(conversion: ConversionResult, outputDir?: string): string | null {
  if (!conversion.success) return null;

  const dir = outputDir || './data/converted';
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const mdName = path.basename(conversion.fileName, path.extname(conversion.fileName)) + '.md';
  const outputPath = path.join(dir, mdName);
  fs.writeFileSync(outputPath, conversion.markdown);
  return outputPath;
}

/**
 * 지원 파일 형식 목록
 */
export function getSupportedFormats(): string[] {
  return Array.from(SUPPORTED_EXTENSIONS).sort();
}
