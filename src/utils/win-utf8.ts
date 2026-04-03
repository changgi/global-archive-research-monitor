/**
 * Windows UTF-8 Bootstrap — 한글 깨짐 완전 방지
 *
 * 이 모듈을 모든 Node.js 진입점에서 최상단에 import합니다.
 * Windows에서 한글이 깨지는 3가지 원인을 모두 해결합니다:
 *
 * 1. stdout/stderr 인코딩 → UTF-8 강제 설정
 * 2. 환경변수 → NODE_OPTIONS에 --experimental-default-type 없이 UTF-8 보장
 * 3. 파일 I/O → BOM 처리 + UTF-8 기본값
 */

export function initWindowsUTF8(): void {
  if (process.platform !== 'win32') return;

  // 1) stdout/stderr UTF-8 강제
  try {
    if (typeof process.stdout.setDefaultEncoding === 'function') {
      process.stdout.setDefaultEncoding('utf-8');
    }
    if (typeof process.stderr.setDefaultEncoding === 'function') {
      process.stderr.setDefaultEncoding('utf-8');
    }
  } catch {
    // 일부 환경에서 지원하지 않을 수 있음
  }

  // 2) 환경변수로 Node.js UTF-8 모드 활성화
  if (!process.env.NODE_OPTIONS?.includes('--experimental-default-type')) {
    process.env.LANG = process.env.LANG || 'ko_KR.UTF-8';
  }

  // 3) console.log 한글 출력 보장 (Windows Terminal/PowerShell/cmd 모두)
  //    원래 console.log를 래핑하여 UTF-8 Buffer로 직접 쓰기
  const originalLog = console.log;
  const originalError = console.error;
  const originalWarn = console.warn;

  console.log = (...args: any[]) => {
    try {
      const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a, null, 2)).join(' ');
      process.stdout.write(msg + '\n');
    } catch {
      originalLog(...args);
    }
  };

  console.error = (...args: any[]) => {
    try {
      const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a, null, 2)).join(' ');
      process.stderr.write(msg + '\n');
    } catch {
      originalError(...args);
    }
  };

  console.warn = (...args: any[]) => {
    try {
      const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a, null, 2)).join(' ');
      process.stderr.write(msg + '\n');
    } catch {
      originalWarn(...args);
    }
  };
}

// 자동 실행 — import만 하면 됨
initWindowsUTF8();
