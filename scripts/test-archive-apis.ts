/**
 * NARA / 국가기록원 API 연동 테스트
 *
 * 실제 공개 API를 호출하여 연동 상태를 확인합니다.
 * API 키 없이도 기본 검색이 가능한 공개 엔드포인트를 테스트합니다.
 */

import chalk from 'chalk';

interface TestResult {
  name: string;
  success: boolean;
  statusCode?: number;
  resultCount?: number;
  sampleTitle?: string;
  error?: string;
  durationMs: number;
}

const results: TestResult[] = [];

async function testEndpoint(
  name: string,
  url: string,
  parser: (data: any) => { count: number; sample?: string },
): Promise<void> {
  const start = Date.now();
  try {
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'Records-AI-Workspace/1.0' },
      signal: AbortSignal.timeout(15000),
    });

    const duration = Date.now() - start;

    if (!res.ok) {
      results.push({ name, success: false, statusCode: res.status, error: `HTTP ${res.status}`, durationMs: duration });
      return;
    }

    const contentType = res.headers.get('content-type') || '';
    let data: any;

    if (contentType.includes('json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      try { data = JSON.parse(text); } catch { data = text; }
    }

    const parsed = parser(data);
    results.push({
      name,
      success: true,
      statusCode: res.status,
      resultCount: parsed.count,
      sampleTitle: parsed.sample,
      durationMs: duration,
    });
  } catch (err: any) {
    results.push({
      name,
      success: false,
      error: err.message,
      durationMs: Date.now() - start,
    });
  }
}

async function main() {
  console.log(chalk.bold('\n🔗 아카이브 API 연동 테스트\n'));
  console.log(chalk.dim('실제 공개 API를 호출하여 연동 상태를 확인합니다.\n'));

  // ─── 1. NARA Catalog API v2 ───────────────────────────
  console.log(chalk.cyan('📡 NARA Catalog API (미국 국립기록관리청)'));

  await testEndpoint(
    'NARA - Korea 검색',
    'https://catalog.archives.gov/api/v2/?q=Korea&limit=5',
    (data) => {
      const hits = data?.body?.hits?.hits || data?.opaResponse?.results?.result || [];
      const total = data?.body?.hits?.total?.value || data?.opaResponse?.results?.total || 0;
      const sample = Array.isArray(hits) && hits[0]
        ? (hits[0]._source?.title || hits[0].description?.item?.title || 'N/A')
        : undefined;
      return { count: typeof total === 'number' ? total : parseInt(total) || hits.length, sample };
    },
  );

  await testEndpoint(
    'NARA - Korean War RG331',
    'https://catalog.archives.gov/api/v2/?q=Korean+War&recordGroupNumber=331&limit=3',
    (data) => {
      const hits = data?.body?.hits?.hits || [];
      return { count: hits.length, sample: hits[0]?._source?.title };
    },
  );

  // ─── 2. TNA Discovery API ────────────────────────────
  console.log(chalk.cyan('\n📡 TNA Discovery API (영국 국립문서보관소)'));

  await testEndpoint(
    'TNA - Korea 검색',
    'https://discovery.nationalarchives.gov.uk/API/search/v1/records?sps.searchQuery=Korea&sps.resultsPageSize=5',
    (data) => {
      const records = data?.records || [];
      const count = data?.count || records.length;
      return { count, sample: records[0]?.title };
    },
  );

  // ─── 3. 국가기록원 API ───────────────────────────────
  console.log(chalk.cyan('\n📡 국가기록원 API (대한민국)'));

  await testEndpoint(
    'NAK - 검색 API (공개)',
    'https://www.archives.go.kr/next/OpenAPI/search?query=%EA%B5%90%EC%9C%A1&pageSize=5',
    (data) => {
      if (typeof data === 'string' && data.includes('error')) {
        return { count: 0, sample: 'API 키 필요' };
      }
      const items = data?.response?.body?.items || [];
      return { count: items.length, sample: items[0]?.title };
    },
  );

  // ─── 4. DPLA (Digital Public Library of America) ──────
  console.log(chalk.cyan('\n📡 DPLA API (미국 디지털공공도서관)'));

  await testEndpoint(
    'DPLA - Korea 검색',
    'https://api.dp.la/v2/items?q=Korea&page_size=5&api_key=DEMO_KEY',
    (data) => {
      const docs = data?.docs || [];
      const count = data?.count || docs.length;
      return { count, sample: docs[0]?.sourceResource?.title?.[0] || docs[0]?.sourceResource?.title };
    },
  );

  // ─── 결과 출력 ────────────────────────────────────────
  console.log(chalk.bold('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  테스트 결과'));
  console.log(chalk.bold('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));

  let passed = 0, failed = 0;

  for (const r of results) {
    const icon = r.success ? chalk.green('✅') : chalk.red('❌');
    const time = chalk.dim(`(${r.durationMs}ms)`);

    console.log(`${icon} ${r.name} ${time}`);

    if (r.success) {
      passed++;
      if (r.resultCount !== undefined) {
        console.log(chalk.dim(`   결과: ${r.resultCount}건`));
      }
      if (r.sampleTitle) {
        console.log(chalk.dim(`   샘플: "${r.sampleTitle.slice(0, 80)}"`));
      }
    } else {
      failed++;
      console.log(chalk.red(`   오류: ${r.error}`));
      if (r.statusCode) console.log(chalk.dim(`   HTTP: ${r.statusCode}`));
    }
  }

  console.log(chalk.bold(`\n결과: ${passed} 통과, ${failed} 실패 / ${results.length} 전체`));

  if (failed > 0) {
    console.log(chalk.yellow('\n⚠️  일부 API는 키가 필요하거나 네트워크 제한이 있을 수 있습니다.'));
    console.log(chalk.dim('   .env 파일에 API 키를 설정하면 더 많은 기능을 사용할 수 있습니다.'));
  }

  console.log('');
}

main().catch(e => console.error(chalk.red(`오류: ${e.message}`)));
