/**
 * Records AI MCP Server
 * 
 * Model Context Protocol 서버 — Claude Code, Cursor, Codex 등에서 연동 가능
 * 
 * 설정:
 * {
 *   "mcpServers": {
 *     "records-ai": {
 *       "command": "node",
 *       "args": ["./src/mcp/server.js"]
 *     }
 *   }
 * }
 */

import { createServer } from 'http';

const PORT = parseInt(process.env.MCP_PORT || '3847');

interface MCPTool {
  name: string;
  description: string;
  inputSchema: { type: string; properties: Record<string, any>; required?: string[] };
}

interface MCPRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: any;
}

// ─── MCP 도구 정의 ────
const TOOLS: MCPTool[] = [
  {
    name: 'classify_record',
    description: 'BRM 정부기능분류체계로 기록물 자동 분류 + 보존기간 추천',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '기록물 제목' },
        description: { type: 'string', description: '기록물 설명 (선택)' },
      },
      required: ['title'],
    },
  },
  {
    name: 'generate_isadg',
    description: 'ISAD(G) 국제 기록물 기술규칙 메타데이터 자동 생성',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '기록물 제목' },
        creator: { type: 'string', description: '생산자 (기본: 국가기록원)' },
      },
      required: ['title'],
    },
  },
  {
    name: 'check_retention',
    description: '보존기간 만료일 계산 (공공기록물법 시행령 기준)',
    inputSchema: {
      type: 'object',
      properties: {
        createdAt: { type: 'string', description: '생산일자 (ISO 8601)' },
        retentionYears: { type: 'number', description: '보존기간 (년)' },
      },
      required: ['createdAt', 'retentionYears'],
    },
  },
  {
    name: 'design_curriculum',
    description: 'AI 기록관리 교육과정 자동 설계',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: '교육 주제' },
        level: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'], description: '난이도' },
      },
      required: ['topic'],
    },
  },
  {
    name: 'get_ai_trends',
    description: 'AI 코딩 도구 인기도 순위 조회 (AI 뭐슐랭)',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'switch_domain',
    description: '도메인 전환 (기록관리/의료/법률/금융/교육/IT/마케팅/범용)',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', enum: ['records-management','healthcare','legal','finance','education','it-development','marketing','universal'] },
      },
      required: ['domain'],
    },
  },
  {
    name: 'search_records',
    description: '기록물 검색',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: '검색 키워드' },
        limit: { type: 'number', description: '결과 수 (기본 10)' },
      },
    },
  },
  {
    name: 'search_knowledge',
    description: '온톨로지 지식 검색',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: '검색 키워드' },
      },
    },
  },
];

// ─── 도구 실행 ────
async function executeTool(name: string, args: any): Promise<any> {
  const API = process.env.RECORDS_AI_API || 'https://records-ai-workspace-changgis-projects-22902153.vercel.app';
  
  switch (name) {
    case 'classify_record': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `분류해줘: ${args.title}` }) });
      return (await r.json()).reply;
    }
    case 'generate_isadg': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `ISAD(G) 생성해줘: ${args.title}` }) });
      return (await r.json()).reply;
    }
    case 'check_retention': {
      const expiry = new Date(args.createdAt);
      expiry.setFullYear(expiry.getFullYear() + (args.retentionYears || 5));
      return `생산일: ${args.createdAt}\n보존기간: ${args.retentionYears}년\n만료일: ${expiry.toISOString().slice(0, 10)}`;
    }
    case 'design_curriculum': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `교육과정 설계해줘: ${args.topic}` }) });
      return (await r.json()).reply;
    }
    case 'get_ai_trends': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: '트렌드' }) });
      return (await r.json()).reply;
    }
    case 'switch_domain': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `${args.domain} 모드로 바꿔줘` }) });
      return (await r.json()).reply;
    }
    case 'search_records': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `${args.keyword || ''} 기록물 보여줘` }) });
      return (await r.json()).reply;
    }
    case 'search_knowledge': {
      const r = await fetch(`${API}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: `${args.keyword || ''} 온톨로지 보여줘` }) });
      return (await r.json()).reply;
    }
    default:
      return `Unknown tool: ${name}`;
  }
}

// ─── JSON-RPC 핸들러 ────
function handleRequest(req: MCPRequest): any {
  switch (req.method) {
    case 'initialize':
      return { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'records-ai', version: '3.4.0' } };
    case 'tools/list':
      return { tools: TOOLS };
    case 'tools/call':
      return executeTool(req.params?.name, req.params?.arguments || {}).then(result => ({
        content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result) }],
      }));
    default:
      return { error: { code: -32601, message: `Method not found: ${req.method}` } };
  }
}

// ─── stdio 모드 (Claude Code 표준) ────
if (process.argv.includes('--stdio')) {
  process.stdin.setEncoding('utf8');
  let buffer = '';
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const req = JSON.parse(line) as MCPRequest;
        const result = handleRequest(req);
        if (result instanceof Promise) {
          result.then(r => {
            process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: r }) + '\n');
          });
        } else {
          process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, result }) + '\n');
        }
      } catch (e: any) {
        process.stderr.write(`MCP Error: ${e.message}\n`);
      }
    }
  });
} else {
  // HTTP 모드 (SSE)
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', async () => {
        try {
          const mcpReq = JSON.parse(body) as MCPRequest;
          const result = await handleRequest(mcpReq);
          const response = result instanceof Promise ? await result : result;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', id: mcpReq.id, result: response }));
        } catch (e: any) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    } else {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ name: 'records-ai', version: '3.4.0', tools: TOOLS.length }));
    }
  });
  server.listen(PORT, () => console.log(`Records AI MCP Server on port ${PORT}`));
}
