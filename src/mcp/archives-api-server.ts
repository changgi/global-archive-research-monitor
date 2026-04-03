/**
 * Archives API MCP Server
 *
 * 국가기록원 OpenAPI를 래핑하는 MCP 서버.
 * Claude Code에서 도구로 직접 호출 가능합니다.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const BASE_URL = process.env.ARCHIVES_BASE_URL || 'https://www.archives.go.kr/next/OpenAPI';
const API_KEY = process.env.ARCHIVES_API_KEY || '';

const server = new Server(
  { name: 'archives-api', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

// 도구 목록 정의
server.setRequestHandler('tools/list', async () => ({
  tools: [
    {
      name: 'search_records',
      description: '국가기록원 기록물 검색',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '검색어' },
          pageSize: { type: 'number', description: '결과 수 (기본: 10)' },
          pageIndex: { type: 'number', description: '페이지 번호 (기본: 1)' },
        },
        required: ['query'],
      },
    },
    {
      name: 'get_record_detail',
      description: '기록물 상세 정보 조회',
      inputSchema: {
        type: 'object',
        properties: {
          managementNumber: { type: 'string', description: '관리번호' },
        },
        required: ['managementNumber'],
      },
    },
    {
      name: 'search_by_classification',
      description: '분류 기준으로 기록물 검색',
      inputSchema: {
        type: 'object',
        properties: {
          classification: { type: 'string', description: '분류 코드' },
          department: { type: 'string', description: '생산기관' },
          year: { type: 'number', description: '생산연도' },
        },
        required: ['classification'],
      },
    },
  ],
}));

// 도구 실행
server.setRequestHandler('tools/call', async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'search_records': {
        const url = new URL(`${BASE_URL}/search`);
        url.searchParams.set('query', args.query);
        url.searchParams.set('pageSize', String(args.pageSize || 10));
        url.searchParams.set('pageIndex', String(args.pageIndex || 1));
        if (API_KEY) url.searchParams.set('serviceKey', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'get_record_detail': {
        const url = new URL(`${BASE_URL}/detail`);
        url.searchParams.set('managementNumber', args.managementNumber);
        if (API_KEY) url.searchParams.set('serviceKey', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      case 'search_by_classification': {
        const url = new URL(`${BASE_URL}/classification`);
        url.searchParams.set('classification', args.classification);
        if (args.department) url.searchParams.set('department', args.department);
        if (args.year) url.searchParams.set('year', String(args.year));
        if (API_KEY) url.searchParams.set('serviceKey', API_KEY);

        const res = await fetch(url.toString());
        const data = await res.json();
        return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      }

      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (error: any) {
    return {
      content: [{ type: 'text', text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

// 서버 시작
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Archives API MCP Server running on stdio');
}

main().catch(console.error);
