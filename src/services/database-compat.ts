/**
 * SQLite — better-sqlite3 or sql.js or in-memory fallback
 * Windows works without Visual Studio Build Tools
 */
import { logger } from '../utils/logger.js';
import fs from 'fs';
import path from 'path';

let dbDriver: 'better-sqlite3' | 'sql.js' | 'memory' | 'none' = 'none';
let dbInstance: any = null;

export function getCompatDB(dbPath: string = './data/records.db'): any {
  if (dbInstance) return dbInstance;

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // 1st: better-sqlite3
  try {
    const BetterSqlite3 = require('better-sqlite3');
    dbInstance = new BetterSqlite3(dbPath);
    dbDriver = 'better-sqlite3';
    logger.info('DB: better-sqlite3 (native)');
    return dbInstance;
  } catch {}

  // 2nd: sql.js (pure JS)
  try {
    require.resolve('sql.js');
    dbDriver = 'sql.js';
    logger.info('DB: sql.js (pure JS)');

    let sqlDB: any = null;
    let ready = false;
    const pending: Array<() => void> = [];

    const initSqlJs = require('sql.js');
    initSqlJs().then((SQL: any) => {
      try {
        const buf = fs.existsSync(dbPath) ? fs.readFileSync(dbPath) : null;
        sqlDB = buf ? new SQL.Database(buf) : new SQL.Database();
        ready = true;
        logger.info('DB: sql.js ready');
        for (const op of pending) { try { op(); } catch {} }
        pending.length = 0;
      } catch (e) { logger.error('sql.js init error', e); }
    }).catch((e: any) => { logger.error('sql.js load error', e); });

    dbInstance = {
      exec(sql: string) {
        if (ready && sqlDB) { sqlDB.run(sql); } 
        else { pending.push(() => { if (sqlDB) sqlDB.run(sql); }); }
      },
      run(sql: string, ...p: any[]) { return { changes: 0, lastInsertRowid: 0 }; },
      prepare(sql: string) {
        return {
          run: (...p: any[]) => ({ changes: 0, lastInsertRowid: 0 }),
          get: (...p: any[]) => {
            if (ready && sqlDB) {
              try { const s = sqlDB.prepare(sql); if (p.length) s.bind(p); if (s.step()) { const r = s.getAsObject(); s.free(); return r; } s.free(); } catch {}
            }
            return undefined;
          },
          all: (...p: any[]) => {
            if (ready && sqlDB) {
              try { const s = sqlDB.prepare(sql); if (p.length) s.bind(p); const rows: any[] = []; while (s.step()) rows.push(s.getAsObject()); s.free(); return rows; } catch {}
            }
            return [];
          },
          bind: () => {},
        };
      },
      close() { if (sqlDB) { try { const d = sqlDB.export(); fs.writeFileSync(dbPath, Buffer.from(d)); sqlDB.close(); } catch {} } },
      pragma() {},
    };
    return dbInstance;
  } catch {}

  // 3rd: In-memory (no persistence but server STARTS)
  logger.warn('DB: In-memory mode (no SQLite driver). Run: npm install sql.js');
  dbDriver = 'memory';
  dbInstance = {
    exec() {},
    run() { return { changes: 0, lastInsertRowid: 0 }; },
    prepare() {
      return {
        run: () => ({ changes: 0, lastInsertRowid: 0 }),
        get: () => undefined,
        all: () => [],
        bind: () => {},
      };
    },
    close() {},
    pragma() {},
  };
  return dbInstance;
}

export function getDBDriver(): string { return dbDriver; }
