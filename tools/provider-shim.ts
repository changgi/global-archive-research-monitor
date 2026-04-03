/**
 * Provider Shim — OpenClaude 패턴
 * 
 * OpenClaude 핵심: Anthropic API ↔ OpenAI API 변환 레이어
 * → 어떤 LLM이든 동일한 인터페이스로 사용 가능
 * 
 * 지원: OpenAI, Ollama, LM Studio, OpenRouter, Together, 
 *       Groq, Fireworks, DeepSeek, Mistral, Azure OpenAI
 */

import { logger } from '../src/utils/logger.js';

export type ProviderType = 'anthropic' | 'openai' | 'ollama' | 'azure' | 'groq' | 'together' | 'deepseek' | 'local';

export interface ProviderConfig {
  type: ProviderType;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  maxTokens?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: { id: string; name: string; arguments: string }[];
  toolCallId?: string;
}

export interface ChatResponse {
  content: string;
  toolCalls?: { id: string; name: string; arguments: Record<string, any> }[];
  usage: { inputTokens: number; outputTokens: number };
  model: string;
  provider: ProviderType;
}

// ─── Provider 프리셋 ────
export const PROVIDER_PRESETS: Record<string, ProviderConfig> = {
  'claude-opus': { type: 'anthropic', model: 'claude-opus-4-6', baseUrl: 'https://api.anthropic.com/v1' },
  'claude-sonnet': { type: 'anthropic', model: 'claude-sonnet-4-6', baseUrl: 'https://api.anthropic.com/v1' },
  'gpt-4o': { type: 'openai', model: 'gpt-4o', baseUrl: 'https://api.openai.com/v1' },
  'gpt-5': { type: 'openai', model: 'gpt-5.4', baseUrl: 'https://api.openai.com/v1' },
  'deepseek-v3': { type: 'deepseek', model: 'deepseek-chat', baseUrl: 'https://api.deepseek.com/v1' },
  'ollama-qwen': { type: 'ollama', model: 'qwen2.5-coder:7b', baseUrl: 'http://localhost:11434/v1' },
  'ollama-llama': { type: 'ollama', model: 'llama3.1:8b', baseUrl: 'http://localhost:11434/v1' },
  'groq-llama': { type: 'groq', model: 'llama-3.3-70b-versatile', baseUrl: 'https://api.groq.com/openai/v1' },
  'together-qwen': { type: 'together', model: 'Qwen/Qwen2.5-Coder-32B-Instruct', baseUrl: 'https://api.together.xyz/v1' },
};

// ─── Anthropic → OpenAI 메시지 변환 ────
export function convertToOpenAIFormat(messages: ChatMessage[], systemPrompt?: string): any[] {
  const result: any[] = [];
  if (systemPrompt) result.push({ role: 'system', content: systemPrompt });
  
  for (const msg of messages) {
    if (msg.toolCalls) {
      result.push({
        role: 'assistant',
        content: msg.content || null,
        tool_calls: msg.toolCalls.map(tc => ({
          id: tc.id, type: 'function',
          function: { name: tc.name, arguments: tc.arguments },
        })),
      });
    } else if (msg.toolCallId) {
      result.push({ role: 'tool', content: msg.content, tool_call_id: msg.toolCallId });
    } else {
      result.push({ role: msg.role, content: msg.content });
    }
  }
  return result;
}

// ─── 도구 스키마 변환 ────
export function convertToolsToOpenAI(tools: { name: string; description: string; inputSchema: any }[]): any[] {
  return tools.map(t => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.inputSchema },
  }));
}

// ─── 통합 채팅 API ────
export async function chat(config: ProviderConfig, messages: ChatMessage[], opts?: {
  systemPrompt?: string;
  tools?: { name: string; description: string; inputSchema: any }[];
  stream?: boolean;
}): Promise<ChatResponse> {
  const url = `${config.baseUrl || 'https://api.openai.com/v1'}/chat/completions`;
  const body: any = {
    model: config.model,
    messages: convertToOpenAIFormat(messages, opts?.systemPrompt),
    max_tokens: config.maxTokens || 4096,
    stream: false,
  };
  if (opts?.tools?.length) body.tools = convertToolsToOpenAI(opts.tools);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers['Authorization'] = `Bearer ${config.apiKey}`;

  try {
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json() as any;
    const choice = data.choices?.[0];
    
    return {
      content: choice?.message?.content || '',
      toolCalls: choice?.message?.tool_calls?.map((tc: any) => ({
        id: tc.id, name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments || '{}'),
      })),
      usage: {
        inputTokens: data.usage?.prompt_tokens || 0,
        outputTokens: data.usage?.completion_tokens || 0,
      },
      model: config.model,
      provider: config.type,
    };
  } catch (err: any) {
    logger.error(`Provider ${config.type} error: ${err.message}`);
    throw err;
  }
}

// ─── 자동 Fallback 체인 ────
export async function chatWithFallback(
  messages: ChatMessage[],
  providers: ProviderConfig[],
  opts?: { systemPrompt?: string; tools?: any[] }
): Promise<ChatResponse & { fallbackUsed: boolean; attemptedProviders: string[] }> {
  const attempted: string[] = [];
  
  for (const provider of providers) {
    attempted.push(`${provider.type}/${provider.model}`);
    try {
      const result = await chat(provider, messages, opts);
      return { ...result, fallbackUsed: attempted.length > 1, attemptedProviders: attempted };
    } catch {
      logger.warn(`Fallback: ${provider.type}/${provider.model} failed, trying next...`);
    }
  }
  
  throw new Error(`All providers failed: ${attempted.join(' → ')}`);
}

// ─── Qwen 3.6 Plus (2026-04-02 릴리스) ───
// 1M context, 65K output, always-on CoT, agentic coding
// Terminal-Bench 2.0에서 Claude 4.5 Opus 초과 (61.6 vs 59.3)
PROVIDER_PRESETS['qwen-3.6-plus'] = {
  type: 'openai' as ProviderType,
  model: 'qwen/qwen3.6-plus-preview',
  baseUrl: 'https://openrouter.ai/api/v1',
};

// ─── Gemma 4 (Google, 2026-04-03) ───
// 음성 멀티모달 + 256K context + MoE 고도화
PROVIDER_PRESETS['gemma-4'] = {
  type: 'ollama' as ProviderType,
  model: 'gemma4',
  baseUrl: 'http://localhost:11434/v1',
};
