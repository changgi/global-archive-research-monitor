/**
 * Environment Configuration — 환경별 설정 분리
 *
 * development / staging / production 환경에 따라
 * DB, 로깅, 보안, 스케줄러 설정을 자동 조정합니다.
 */

import { config } from 'dotenv';
import path from 'path';
import fs from 'fs';

type Env = 'development' | 'staging' | 'production' | 'test';

interface AppConfig {
  env: Env;
  port: number;
  host: string;
  db: {
    path: string;
    enableWAL: boolean;
    enableFTS: boolean;
  };
  ai: {
    model: string;
    maxTokens: number;
    temperature: number;
  };
  logging: {
    level: string;
    auditEnabled: boolean;
    requestLogging: boolean;
  };
  security: {
    jwtEnabled: boolean;
    jwtSecret: string;
    jwtExpiresIn: number; // seconds
    rateLimitEnabled: boolean;
    rateLimitWindow: number; // ms
    rateLimitMax: number;
    corsOrigins: string[];
  };
  scheduler: {
    enabled: boolean;
    retentionScanInterval: number; // ms
    vectorReindexInterval: number;
  };
  vectorSearch: {
    enabled: boolean;
    autoIndex: boolean;
  };
}

const ENV_DEFAULTS: Record<Env, Partial<AppConfig>> = {
  development: {
    logging: { level: 'debug', auditEnabled: true, requestLogging: true },
    security: {
      jwtEnabled: false, jwtSecret: 'dev-secret', jwtExpiresIn: 86400 * 7,
      rateLimitEnabled: false, rateLimitWindow: 60000, rateLimitMax: 1000,
      corsOrigins: ['*'],
    },
    scheduler: { enabled: true, retentionScanInterval: 24 * 3600000, vectorReindexInterval: 6 * 3600000 },
  },
  staging: {
    logging: { level: 'info', auditEnabled: true, requestLogging: true },
    security: {
      jwtEnabled: true, jwtSecret: '', jwtExpiresIn: 86400,
      rateLimitEnabled: true, rateLimitWindow: 60000, rateLimitMax: 100,
      corsOrigins: [],
    },
    scheduler: { enabled: true, retentionScanInterval: 24 * 3600000, vectorReindexInterval: 3 * 3600000 },
  },
  production: {
    logging: { level: 'warn', auditEnabled: true, requestLogging: false },
    security: {
      jwtEnabled: true, jwtSecret: '', jwtExpiresIn: 43200,
      rateLimitEnabled: true, rateLimitWindow: 60000, rateLimitMax: 60,
      corsOrigins: [],
    },
    scheduler: { enabled: true, retentionScanInterval: 24 * 3600000, vectorReindexInterval: 1 * 3600000 },
  },
  test: {
    logging: { level: 'error', auditEnabled: false, requestLogging: false },  // nextsast:ignore PREDICT-CC-AUDIT-DISABLE — test 프로파일 설정 — 테스트용 감사 로그 끔
    security: {
      jwtEnabled: false, jwtSecret: 'test-secret', jwtExpiresIn: 3600,
      rateLimitEnabled: false, rateLimitWindow: 60000, rateLimitMax: 10000,
      corsOrigins: ['*'],
    },
    scheduler: { enabled: false, retentionScanInterval: 999999999, vectorReindexInterval: 999999999 },
  },
};

export function loadConfig(): AppConfig {
  // .env 파일 로딩 (환경별)
  const envFile = `.env.${process.env.NODE_ENV || 'development'}`;
  if (fs.existsSync(envFile)) config({ path: envFile });
  config(); // 기본 .env

  const env = (process.env.NODE_ENV || 'development') as Env;
  const defaults = ENV_DEFAULTS[env] || ENV_DEFAULTS.development;

  const appConfig: AppConfig = {
    env,
    port: parseInt(process.env.PORT || '3200'),
    host: process.env.HOST || '0.0.0.0',
    db: {
      path: process.env.DB_PATH || `./data/records${env === 'test' ? '-test' : ''}.db`,
      enableWAL: true,
      enableFTS: true,
    },
    ai: {
      model: process.env.AI_MODEL || 'claude-sonnet-4-20250514',
      maxTokens: parseInt(process.env.MAX_TOKENS || '4096'),
      temperature: parseFloat(process.env.AI_TEMPERATURE || '0.3'),
    },
    logging: {
      level: process.env.LOG_LEVEL || defaults.logging?.level || 'info',
      auditEnabled: defaults.logging?.auditEnabled ?? true,
      requestLogging: defaults.logging?.requestLogging ?? true,
    },
    security: {
      jwtEnabled: defaults.security?.jwtEnabled ?? (env === 'production'),
      jwtSecret: process.env.JWT_SECRET || defaults.security?.jwtSecret || '',
      jwtExpiresIn: defaults.security?.jwtExpiresIn || 86400,
      rateLimitEnabled: defaults.security?.rateLimitEnabled ?? false,
      rateLimitWindow: defaults.security?.rateLimitWindow || 60000,
      rateLimitMax: defaults.security?.rateLimitMax || 100,
      corsOrigins: process.env.ALLOWED_ORIGINS?.split(',') || defaults.security?.corsOrigins || ['*'],
    },
    scheduler: {
      enabled: process.env.ENABLE_SCHEDULER !== 'false' && (defaults.scheduler?.enabled ?? true),
      retentionScanInterval: defaults.scheduler?.retentionScanInterval || 86400000,
      vectorReindexInterval: defaults.scheduler?.vectorReindexInterval || 21600000,
    },
    vectorSearch: {
      enabled: true,
      autoIndex: true,
    },
  };

  // 프로덕션 보안 검증
  if (env === 'production') {
    if (!appConfig.security.jwtSecret || appConfig.security.jwtSecret === 'dev-secret') {
      console.error('⚠️  WARNING: JWT_SECRET이 설정되지 않았습니다. 프로덕션에서는 반드시 설정하세요.');  // nextsast:ignore KR-GOV-KISA-6-01-DEBUG-001 — JWT_SECRET 미설정 경고 문구 — 비밀 값 없음
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('⚠️  WARNING: ANTHROPIC_API_KEY가 설정되지 않았습니다.');
    }
  }

  return appConfig;
}

export type { AppConfig, Env };
