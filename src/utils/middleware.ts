/**
 * Middleware — 레이트 리미터 + 요청/응답 로깅
 */

import type { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

// ─── Rate Limiter ───────────────────────────────────────────
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const limitStore = new Map<string, RateLimitEntry>();

// 주기적 정리 (메모리 누수 방지)
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of limitStore) {
    if (entry.resetAt <= now) limitStore.delete(key);
  }
}, 60000);

export function rateLimiter(options: {
  windowMs?: number;
  max?: number;
  enabled?: boolean;
} = {}) {
  const { windowMs = 60000, max = 100, enabled = true } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    if (!enabled) return next();

    // Health check는 제한 없음
    if (req.path === '/health') return next();

    const key = getClientKey(req);
    const now = Date.now();
    const entry = limitStore.get(key);

    if (!entry || entry.resetAt <= now) {
      limitStore.set(key, { count: 1, resetAt: now + windowMs });
      setRateLimitHeaders(res, max, max - 1, now + windowMs);
      return next();
    }

    entry.count++;

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      setRateLimitHeaders(res, max, 0, entry.resetAt);
      res.setHeader('Retry-After', retryAfter);
      res.status(429).json({
        error: '요청 한도를 초과했습니다.',
        retryAfter,
        limit: max,
        window: `${windowMs / 1000}s`,
      });
      return;
    }

    setRateLimitHeaders(res, max, max - entry.count, entry.resetAt);
    next();
  };
}

function getClientKey(req: Request): string {
  return (
    req.headers['x-forwarded-for'] as string ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

function setRateLimitHeaders(res: Response, limit: number, remaining: number, resetAt: number) {
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, remaining));
  res.setHeader('X-RateLimit-Reset', Math.ceil(resetAt / 1000));
}

// ─── Request Logger ─────────────────────────────────────────

export function requestLogger(options: { enabled?: boolean } = {}) {
  const { enabled = true } = options;

  return (req: Request, res: Response, next: NextFunction) => {
    if (!enabled) return next();
    if (req.path === '/health') return next();

    const start = Date.now();
    const originalJson = res.json.bind(res);

    // 응답을 가로채서 로깅
    res.json = function (body: any) {
      const duration = Date.now() - start;
      const logData: any = {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        duration: `${duration}ms`,
        ip: getClientKey(req),
      };

      if (req.query && Object.keys(req.query).length > 0) {
        logData.query = req.query;
      }

      if (res.statusCode >= 400) {
        logData.error = body?.error;
        logger.warn('API request failed', logData);
      } else if (duration > 5000) {
        logger.warn('Slow API request', logData);
      } else {
        logger.info('API request', logData);
      }

      return originalJson(body);
    };

    next();
  };
}

// ─── Security Headers ───────────────────────────────────────

export function securityHeaders() {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.removeHeader('X-Powered-By');  // nextsast:ignore ULTRA-INFO-002 — Express 배너 제거(X-Powered-By) — 보안 헤더 강화 코드
    next();
  };
}
