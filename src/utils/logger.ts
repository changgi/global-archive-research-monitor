import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Windows 한글 깨짐 방지 — logger보다 먼저 로드
import './win-utf8.js';

const logDir = process.env.LOG_DIR || './data/logs';

// 로그 디렉토리 자동 생성
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'records-ai-workspace' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, service, ...meta }) => {
          const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `${timestamp} [${service}] ${level}: ${message}${metaStr}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 10 * 1024 * 1024,
      maxFiles: 10,
    }),
  ],
});

/** 스킬 실행 로거 */
export const skillLogger = logger.child({ component: 'skill-engine' });

/** MCP 서버 로거 */
export const mcpLogger = logger.child({ component: 'mcp-server' });

/** Hook 로거 */
export const hookLogger = logger.child({ component: 'hooks' });

/** 감사 추적 로거 */
export const auditLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'audit-trail' },
  transports: [
    new winston.transports.File({
      filename: path.join(logDir, 'audit.log'),
      maxsize: 50 * 1024 * 1024,
      maxFiles: 20,
    }),
  ],
});
