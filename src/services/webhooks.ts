/**
 * Webhook Event System — 외부 시스템 연동
 *
 * 주요 이벤트 발생 시 등록된 웹훅 URL로 알림을 전송합니다.
 * 재시도 로직과 서명 검증을 지원합니다.
 */

import crypto from 'crypto';
import { logger } from '../utils/logger.js';

interface WebhookEndpoint {
  id: string;
  url: string;
  events: string[];
  secret?: string;
  enabled: boolean;
  failCount: number;
  lastSuccess?: string;
  lastError?: string;
}

interface WebhookEvent {
  event: string;
  timestamp: string;
  data: any;
}

const endpoints: Map<string, WebhookEndpoint> = new Map();

/** 웹훅 엔드포인트 등록 */
export function registerWebhook(endpoint: Omit<WebhookEndpoint, 'failCount'>): void {
  endpoints.set(endpoint.id, { ...endpoint, failCount: 0 });
  logger.info(`Webhook registered: ${endpoint.id}`, { url: endpoint.url, events: endpoint.events });
}

/** 웹훅 엔드포인트 제거 */
export function removeWebhook(id: string): boolean {
  const deleted = endpoints.delete(id);
  if (deleted) logger.info(`Webhook removed: ${id}`);
  return deleted;
}

/** 이벤트 발송 */
export async function emitEvent(event: string, data: any): Promise<void> {
  const payload: WebhookEvent = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };

  const targets = Array.from(endpoints.values()).filter(
    ep => ep.enabled && ep.events.includes(event)
  );

  if (targets.length === 0) return;

  logger.debug(`Emitting webhook event: ${event}`, { targets: targets.length });

  await Promise.allSettled(
    targets.map(ep => sendWebhook(ep, payload))
  );
}

/** 단일 웹훅 전송 (재시도 포함) */
async function sendWebhook(
  endpoint: WebhookEndpoint,
  payload: WebhookEvent,
  retries = 3,
): Promise<void> {
  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Webhook-Event': payload.event,
        'X-Webhook-Timestamp': payload.timestamp,
        'X-Webhook-Delivery': crypto.randomUUID(),
      };

      // HMAC 서명
      if (endpoint.secret) {
        const signature = crypto
          .createHmac('sha256', endpoint.secret)
          .update(body)
          .digest('hex');
        headers['X-Webhook-Signature'] = `sha256=${signature}`;
      }

      const res = await fetch(endpoint.url, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(10000),
      });

      if (res.ok) {
        endpoint.failCount = 0;
        endpoint.lastSuccess = new Date().toISOString();
        logger.debug(`Webhook delivered: ${endpoint.id}`, { event: payload.event });
        return;
      }

      throw new Error(`HTTP ${res.status}`);
    } catch (err: any) {
      endpoint.failCount++;
      endpoint.lastError = err.message;

      if (attempt < retries - 1) {
        await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
      } else {
        logger.warn(`Webhook failed: ${endpoint.id}`, {
          error: err.message,
          failCount: endpoint.failCount,
        });

        // 10회 연속 실패 시 자동 비활성화
        if (endpoint.failCount >= 10) {
          endpoint.enabled = false;
          logger.error(`Webhook auto-disabled: ${endpoint.id}`, { failCount: endpoint.failCount });
        }
      }
    }
  }
}

/** 등록된 웹훅 목록 */
export function listWebhooks(): WebhookEndpoint[] {
  return Array.from(endpoints.values());
}

/** 지원 이벤트 목록 */
export function getSupportedEvents(): string[] {
  return [
    'record.created',
    'record.updated',
    'record.deleted',
    'skill.executed',
    'skill.failed',
    'retention.scan_completed',
    'retention.action_required',
    'batch.completed',
    'batch.failed',
    'auth.login',
    'system.startup',
    'system.shutdown',
  ];
}
