/**
 * Auth Middleware — JWT 기반 인증
 *
 * API 엔드포인트 보호를 위한 JWT 인증 미들웨어.
 * 개발 환경에서는 비활성화, 프로덕션에서 활성화됩니다.
 */

import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

interface JWTPayload {
  sub: string;      // 사용자 ID
  name: string;     // 사용자 이름
  role: 'admin' | 'manager' | 'viewer';
  dept: string;     // 부서
  iat: number;      // 발급 시간
  exp: number;      // 만료 시간
}

/** 간이 JWT 인코딩 (프로덕션에서는 jsonwebtoken 패키지 사용 권장) */
function base64url(input: string): string {
  return Buffer.from(input).toString('base64url');
}

function sign(payload: object): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verify(token: string): JWTPayload | null {
  try {
    const [header, body, signature] = token.split('.');
    const expected = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');

    if (signature !== expected) return null;

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as JWTPayload;

    // 만료 확인
    if (payload.exp && payload.exp < Date.now() / 1000) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/** 토큰 생성 */
export function generateToken(user: {
  id: string;
  name: string;
  role: 'admin' | 'manager' | 'viewer';
  dept: string;
}, expiresInSeconds = 86400): string {
  const payload: JWTPayload = {
    sub: user.id,
    name: user.name,
    role: user.role,
    dept: user.dept,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
  };
  return sign(payload);
}

/** 인증 미들웨어 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // 개발 환경에서는 인증 스킵
  if (!IS_PRODUCTION) {
    (req as any).user = {
      sub: 'dev-user',
      name: '개발자',
      role: 'admin',
      dept: '기록관리교육센터',
    };
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: '인증 토큰이 필요합니다.' });
    return;
  }

  const token = authHeader.slice(7);
  const payload = verify(token);

  if (!payload) {
    res.status(401).json({ error: '유효하지 않거나 만료된 토큰입니다.' });
    return;
  }

  (req as any).user = payload;
  next();
}

/** 역할 기반 권한 미들웨어 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || !roles.includes(user.role)) {
      res.status(403).json({ error: '권한이 부족합니다.' });
      return;
    }
    next();
  };
}

/** 인증 API 라우트 (토큰 발급용) */
export function handleLogin(req: Request, res: Response): void {
  const { username, password } = req.body;

  // 간이 인증 (프로덕션에서는 DB 조회 + bcrypt 사용)
  const users: Record<string, { password: string; name: string; role: any; dept: string }> = {
    admin: { password: 'admin123', name: '관리자', role: 'admin', dept: '기록관리교육센터' },
    manager: { password: 'mgr123', name: '교육운영팀', role: 'manager', dept: '기록관리교육센터' },
    viewer: { password: 'view123', name: '열람자', role: 'viewer', dept: '기록관리교육센터' },
  };

  const user = users[username];
  if (!user || user.password !== password) {
    res.status(401).json({ error: '잘못된 사용자명 또는 비밀번호' });
    return;
  }

  const token = generateToken({
    id: username,
    name: user.name,
    role: user.role,
    dept: user.dept,
  });

  res.json({ token, user: { id: username, name: user.name, role: user.role, dept: user.dept } });
}
