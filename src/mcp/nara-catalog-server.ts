/**
 * NARA Catalog MCP Server
 *
 * 미국 국립기록관리청(NARA) Catalog API v2를 래핑하는 MCP 서버.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const BASE_URL = process.env.NARA_BASE_URL || 'https://catalog.archives.gov/api/v2';
const API_KEY = process.env.NARA_API_KEY || '';

const server = new Server(
  { name: 'nara-catalog', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler('tools/list', async () => ({
  tools: [
    {
      name: 'search_nara',
      description: 'NARA 카탈로그 검색 — 미국 국립기록관리청 소장 기록물 검색',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '검색어 (영어)' },
          recordGroup: { type: 'string', description: 'Record Group 번호 (예: 331, 242, 554)' },
          dateRange: { type: 'string', description: '날짜 범위 (예: 1950-1953)' },
          limit: { type: 'number', description: '결과 수 (기본: 20)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'get_nara_record',
      description: 'NARA 기록물 상세 조회',
      inputSchema: {
        type: 'object',
        properties: {
          naId: { type: 'string', description: 'NARA ID' },
        },
        required: ['naId'],
      },
    },
    {
      name: 'search_record_group',
      description: 'Record Group 정보 조회',
      inputSchema: {
        type: 'object',
        properties: {
          recordGroupNumber: { type: 'string', description: 'RG 번호' },
        },
        required: ['recordGroupNumber'],
      },
    },
  ],
}));

server.setRequestHandler('tools/call', async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'search_nara': {
        const url = new URL(`${BASE_URL}/search`);
        url.searchParams.set('q', args.query);
        url.searchParams.set('limit', String(args.limit || 20));
        if (args.recordGroup) url.searchParams.set('recordGroupNumber', args.recordGroup);
        if (args.dateRange) url.searchParams.set('date', args.dateRange);
        if (API_KEY) url.searchParams.set('api_key', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();

        // 결과 요약 포맷팅
        const hits = data.body?.hits?.hits || [];
        const total = data.body?.hits?.total?.value || 0;
        const summary = hits.map((h: any) => ({
          naId: h._id,
          title: h._source?.title,
          date: h._source?.date?.qualifiedDateString,
          recordGroup: h._source?.recordGroupNumber,
          series: h._source?.seriesTitle,
          url: `https://catalog.archives.gov/id/${h._id}`,
        }));

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ total, results: summary }, null, 2),
          }],
        };
      }

      case 'get_nara_record': {
        const url = new URL(`${BASE_URL}/${args.naId}`);
        if (API_KEY) url.searchParams.set('api_key', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'search_record_group': {
        const url = new URL(`${BASE_URL}/search`);
        url.searchParams.set('q', `recordGroupNumber:${args.recordGroupNumber}`);
        url.searchParams.set('limit', '5');
        if (API_KEY) url.searchParams.set('api_key', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (error: any) {
    return { content: [{ type: 'text', text: `Error: ${error.message}` }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('NARA Catalog MCP Server running on stdio');
}

main().catch(console.error);
