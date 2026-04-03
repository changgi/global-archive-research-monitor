/**
 * archive-researcher — 국내외 아카이브 연구 스킬
 *
 * NARA, TNA, 국가기록원 등 다양한 아카이브 API 연동
 */

import { skillLogger as log } from '../../../src/utils/logger.js';
import { getDatabase } from '../../../src/services/database.js';
import { nanoid } from 'nanoid';
import type { SkillResult, ArchiveResearchResult, ArchiveRecord } from '../../../src/types/index.js';

type ArchiveSource = 'NARA' | 'TNA' | 'NAK' | 'JACAR' | 'DPLA' | 'Europeana';

interface ResearchInput {
  query: string;
  sources?: ArchiveSource[];
  dateRange?: { start: string; end: string };
  limit?: number;
}

interface ResearchOutput {
  results: ArchiveResearchResult[];
  totalFound: number;
  searchTerms: string[];
}

/** NARA Catalog API 검색 */
async function searchNARA(query: string, limit: number): Promise<ArchiveResearchResult> {
  const baseUrl = process.env.NARA_BASE_URL || 'https://catalog.archives.gov/api/v2';
  const apiKey = process.env.NARA_API_KEY || '';

  try {
    const url = new URL(`${baseUrl}/search`);
    url.searchParams.set('q', query);
    url.searchParams.set('limit', String(limit));
    if (apiKey) url.searchParams.set('api_key', apiKey);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`NARA API error: ${res.status}`);

    const data = await res.json();
    const records: ArchiveRecord[] = (data.body?.hits?.hits || []).map((hit: any) => ({
      id: hit._id || nanoid(),
      title: hit._source?.title || 'Untitled',
      source: 'NARA',
      date: hit._source?.date?.qualifiedDateString,
      description: hit._source?.scopeAndContentNote || '',
      url: `https://catalog.archives.gov/id/${hit._id}`,
      recordGroup: hit._source?.recordGroupNumber,
      series: hit._source?.seriesTitle,
    }));

    return {
      source: 'NARA',
      results: records,
      totalFound: data.body?.hits?.total?.value || 0,
      searchTerms: [query],
    };
  } catch (err: any) {
    log.warn('NARA search failed', { error: err.message });
    return { source: 'NARA', results: [], totalFound: 0, searchTerms: [query] };
  }
}

/** TNA Discovery API 검색 */
async function searchTNA(query: string, limit: number): Promise<ArchiveResearchResult> {
  try {
    const url = new URL('https://discovery.nationalarchives.gov.uk/API/search/v1/records');
    url.searchParams.set('sps.searchQuery', query);
    url.searchParams.set('sps.resultsPageSize', String(limit));

    const res = await fetch(url.toString(), {
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) throw new Error(`TNA API error: ${res.status}`);

    const data = await res.json();
    const records: ArchiveRecord[] = (data.records || []).map((rec: any) => ({
      id: rec.id || nanoid(),
      title: rec.title || 'Untitled',
      source: 'TNA',
      date: rec.coveringDates,
      description: rec.description || '',
      url: `https://discovery.nationalarchives.gov.uk/details/r/${rec.id}`,
      recordGroup: rec.departmentCode,
      series: rec.seriesCode,
    }));

    return {
      source: 'TNA',
      results: records,
      totalFound: data.count || 0,
      searchTerms: [query],
    };
  } catch (err: any) {
    log.warn('TNA search failed', { error: err.message });
    return { source: 'TNA', results: [], totalFound: 0, searchTerms: [query] };
  }
}

/** 국가기록원 API 검색 */
async function searchNAK(query: string, limit: number): Promise<ArchiveResearchResult> {
  const baseUrl = process.env.ARCHIVES_BASE_URL || 'https://www.archives.go.kr/next/OpenAPI';
  const apiKey = process.env.ARCHIVES_API_KEY || '';

  try {
    const url = new URL(`${baseUrl}/search`);
    url.searchParams.set('query', query);
    url.searchParams.set('pageSize', String(limit));
    if (apiKey) url.searchParams.set('serviceKey', apiKey);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`NAK API error: ${res.status}`);

    const data = await res.json();
    const records: ArchiveRecord[] = (data.response?.body?.items || []).map((item: any) => ({
      id: item.managementNumber || nanoid(),
      title: item.title || 'Untitled',
      source: 'NAK',
      date: item.productionDate,
      description: item.description || '',
      url: item.detailUrl,
    }));

    return {
      source: 'NAK',
      results: records,
      totalFound: data.response?.body?.totalCount || 0,
      searchTerms: [query],
    };
  } catch (err: any) {
    log.warn('NAK search failed', { error: err.message });
    return { source: 'NAK', results: [], totalFound: 0, searchTerms: [query] };
  }
}

const sourceHandlers: Record<ArchiveSource, (q: string, l: number) => Promise<ArchiveResearchResult>> = {
  NARA: searchNARA,
  TNA: searchTNA,
  NAK: searchNAK,
  JACAR: async (q, l) => ({ source: 'JACAR' as const, results: [], totalFound: 0, searchTerms: [q] }),
  DPLA: async (q, l) => ({ source: 'OTHER' as const, results: [], totalFound: 0, searchTerms: [q] }),
  Europeana: async (q, l) => ({ source: 'OTHER' as const, results: [], totalFound: 0, searchTerms: [q] }),
};

export async function execute(input: ResearchInput): Promise<SkillResult<ResearchOutput>> {
  const start = performance.now();
  const sources = input.sources || ['NARA', 'TNA', 'NAK'];
  const limit = input.limit || 10;

  try {
    log.info('Archive research started', { query: input.query, sources });

    const searchPromises = sources.map(source => {
      const handler = sourceHandlers[source];
      return handler ? handler(input.query, limit) : Promise.resolve(null);
    });

    const rawResults = await Promise.allSettled(searchPromises);
    const results: ArchiveResearchResult[] = rawResults
      .filter((r): r is PromiseFulfilledResult<ArchiveResearchResult | null> => r.status === 'fulfilled')
      .map(r => r.value)
      .filter((r): r is ArchiveResearchResult => r !== null);

    const totalFound = results.reduce((sum, r) => sum + r.totalFound, 0);

    const db = getDatabase();
    db.logActivity({
      id: nanoid(),
      action: 'archive-research',
      userId: 'skill:archive-researcher',
      details: `아카이브 연구: "${input.query}" → ${totalFound}건 발견 (${sources.join(', ')})`,
    });

    log.info('Archive research completed', { totalFound, sources: sources.length });

    return {
      success: true,
      data: {
        results,
        totalFound,
        searchTerms: [input.query],
      },
      executionTime: performance.now() - start,
      skillName: 'archive-researcher',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('Archive research failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName: 'archive-researcher',
      timestamp: new Date().toISOString(),
    };
  }
}
