/**
 * Browser Agent CLI — Chrome DevTools Protocol 기반 웹 브라우징
 *
 * Cheliped Browser 패턴 — Agent DOM + observe-act 루프
 *
 * 사용법:
 *   node scripts/browser-cli.mjs '[{"cmd":"goto","args":["https://example.com"]},{"cmd":"observe"}]'
 *
 * 출력: JSON (Agent DOM 또는 에러)
 */

import { execSync } from 'child_process';

// 허용 도메인 화이트리스트
const ALLOWED_DOMAINS = [
  'catalog.archives.gov',      // NARA
  'discovery.nationalarchives.gov.uk', // TNA
  'archives.go.kr',            // 국가기록원
  'www.archives.go.kr',
  'dl.nanet.go.kr',            // 국회도서관
  'db.history.go.kr',          // 한국사DB
  'dpla.org',                  // DPLA
  'www.jacar.go.jp',           // JACAR
  'europeana.eu',              // Europeana
  'search.europeana.eu',
  'example.com',               // 테스트용
  'news.ycombinator.com',      // 테스트용
];

const MAX_NAVIGATIONS = 50;
let navigationCount = 0;

/**
 * 도메인 화이트리스트 체크
 */
function isAllowedUrl(url) {
  try {
    const hostname = new URL(url).hostname;
    return ALLOWED_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

/**
 * Agent DOM 생성 — 웹페이지를 LLM 친화적 JSON으로 변환
 *
 * Cheliped의 핵심: 모든 인터랙티브 요소에 숫자 ID를 부여하여
 * LLM이 "click 3" 같은 간단한 명령으로 조작 가능하게 함
 */
function buildAgentDOM(rawHtml, url) {
  // 간이 파서 — 실제 CDP 사용 시 DOM 직접 접근
  const buttons = [];
  const inputs = [];
  const links = [];
  const texts = [];
  let idCounter = 1;

  // 버튼 추출
  const btnRegex = /<button[^>]*>(.*?)<\/button>/gi;
  let match;
  while ((match = btnRegex.exec(rawHtml)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').trim();
    if (text) buttons.push({ id: idCounter++, text: text.slice(0, 50) });
  }

  // 입력 필드 추출
  const inputRegex = /<input([^>]*)>/gi;
  while ((match = inputRegex.exec(rawHtml)) !== null) {
    const attrs = match[1];
    const type = attrs.match(/type="([^"]+)"/)?.[1] || 'text';
    const placeholder = attrs.match(/placeholder="([^"]+)"/)?.[1] || '';
    const name = attrs.match(/name="([^"]+)"/)?.[1] || '';
    if (type !== 'hidden') {
      inputs.push({ id: idCounter++, type, placeholder, name });
    }
  }

  // 링크 추출 (상위 20개)
  const linkRegex = /<a\s+[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi;
  let linkCount = 0;
  while ((match = linkRegex.exec(rawHtml)) !== null && linkCount < 20) {
    const href = match[1];
    const text = match[2].replace(/<[^>]+>/g, '').trim();
    if (text && text.length > 1 && href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      links.push({ id: idCounter++, text: text.slice(0, 80), href });
      linkCount++;
    }
  }

  // 주요 텍스트 추출 (제목, 단락)
  const textRegex = /<(?:h[1-6]|p|title)[^>]*>(.*?)<\/(?:h[1-6]|p|title)>/gi;
  while ((match = textRegex.exec(rawHtml)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').trim();
    if (text && text.length > 5) texts.push(text.slice(0, 200));
  }

  return {
    url,
    title: rawHtml.match(/<title[^>]*>(.*?)<\/title>/i)?.[1]?.trim() || '',
    agentDom: {
      buttons: buttons.slice(0, 10),
      inputs: inputs.slice(0, 10),
      links: links.slice(0, 20),
      texts: texts.slice(0, 15),
    },
    stats: {
      totalElements: idCounter - 1,
      buttons: buttons.length,
      inputs: inputs.length,
      links: Math.min(links.length, 20),
      texts: Math.min(texts.length, 15),
    },
  };
}

/**
 * 명령 실행기
 */
async function executeCommands(commands) {
  const results = [];

  for (const cmd of commands) {
    try {
      switch (cmd.cmd) {
        case 'goto': {
          const url = cmd.args?.[0];
          if (!url) throw new Error('URL이 필요합니다');
          if (!isAllowedUrl(url)) throw new Error(`허용되지 않은 도메인: ${new URL(url).hostname}`);
          if (++navigationCount > MAX_NAVIGATIONS) throw new Error('최대 페이지 전환 횟수 초과 (50)');

          // curl로 페이지 가져오기 (CDP 대신 간이 방법)
          const html = execSync(
            `curl -sL -H "User-Agent: Records-AI-Browser/1.0" --max-time 15 "${url}"`,
            { encoding: 'utf-8', maxBuffer: 5 * 1024 * 1024 }
          );

          const agentDom = buildAgentDOM(html, url);
          results.push({ cmd: 'goto', success: true, ...agentDom });
          break;
        }

        case 'observe': {
          // 마지막 goto 결과에서 Agent DOM 반환
          const last = results.filter(r => r.cmd === 'goto').pop();
          if (!last) throw new Error('먼저 goto로 페이지를 열어주세요');
          results.push({ cmd: 'observe', success: true, agentDom: last.agentDom, stats: last.stats });
          break;
        }

        case 'extract': {
          // 마지막 페이지에서 데이터 추출
          const lastPage = results.filter(r => r.cmd === 'goto').pop();
          if (!lastPage) throw new Error('먼저 goto로 페이지를 열어주세요');
          results.push({
            cmd: 'extract',
            success: true,
            data: {
              title: lastPage.title,
              url: lastPage.url,
              texts: lastPage.agentDom.texts,
              links: lastPage.agentDom.links,
            },
          });
          break;
        }

        case 'screenshot': {
          results.push({ cmd: 'screenshot', success: false, error: 'CDP 미연결 — Playwright 사용 권장' });
          break;
        }

        default:
          results.push({ cmd: cmd.cmd, success: false, error: `알 수 없는 명령: ${cmd.cmd}` });
      }
    } catch (err) {
      results.push({ cmd: cmd.cmd, success: false, error: err.message?.slice(0, 200) });
    }
  }

  return results;
}

// CLI 엔트리
const args = process.argv[2];
if (!args) {
  console.log(JSON.stringify({ error: '사용법: node browser-cli.mjs \'[{"cmd":"goto","args":["URL"]},{"cmd":"observe"}]\'' }));
  process.exit(1);
}

try {
  const commands = JSON.parse(args);
  const results = await executeCommands(commands);
  console.log(JSON.stringify(results, null, 2));
} catch (err) {
  console.log(JSON.stringify({ error: err.message }));
  process.exit(1);
}
