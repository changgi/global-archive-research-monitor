import Database from 'better-sqlite3';
// Windows 폴백: better-sqlite3 빌드 실패 시 database-compat.ts의 getCompatDB() 사용
import { getCompatDB } from './database-compat.js';
import path from 'path';
import fs from 'fs';
import { logger } from '../utils/logger.js';
import type { RecordEntry, SearchQuery, SearchResult, ActivityLog } from '../types/index.js';

const DB_PATH = process.env.DB_PATH || './data/records.db';

export class DatabaseService {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const resolvedPath = dbPath || DB_PATH;
    const dir = path.dirname(resolvedPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    try {
      this.db = new Database(resolvedPath);
      this.db.pragma('journal_mode = WAL');
      this.db.pragma('foreign_keys = ON');
      logger.info(`Database initialized at ${resolvedPath} (better-sqlite3)`);
    } catch {
      // Windows 폴백: better-sqlite3 빌드 실패 시 sql.js 사용
      logger.info('better-sqlite3 unavailable, using sql.js fallback');
      this.db = getCompatDB(resolvedPath) as any;
    }
  }

  /** 스키마 초기화 */
  initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS records (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        classification TEXT NOT NULL,
        retention_period TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        creator TEXT NOT NULL,
        department TEXT NOT NULL,
        description TEXT,
        keywords TEXT, -- JSON array
        file_count INTEGER DEFAULT 0,
        metadata TEXT  -- JSON object (ISAD(G))
      );

      CREATE TABLE IF NOT EXISTS activity_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        record_id TEXT,
        user_id TEXT NOT NULL,
        timestamp TEXT NOT NULL DEFAULT (datetime('now')),
        details TEXT,
        FOREIGN KEY (record_id) REFERENCES records(id)
      );

      CREATE TABLE IF NOT EXISTS legal_references (
        id TEXT PRIMARY KEY,
        law TEXT NOT NULL,
        article TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        effective_date TEXT,
        keywords TEXT -- JSON array
      );

      CREATE TABLE IF NOT EXISTS retention_schedules (
        id TEXT PRIMARY KEY,
        record_id TEXT NOT NULL,
        current_period TEXT NOT NULL,
        recommended_period TEXT,
        reasoning TEXT,
        legal_basis TEXT, -- JSON array
        action_required TEXT,
        due_date TEXT,
        assessed_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (record_id) REFERENCES records(id)
      );

      CREATE INDEX IF NOT EXISTS idx_records_classification ON records(classification);
      CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
      CREATE INDEX IF NOT EXISTS idx_records_department ON records(department);
      CREATE INDEX IF NOT EXISTS idx_records_retention ON records(retention_period);
      CREATE INDEX IF NOT EXISTS idx_activity_timestamp ON activity_logs(timestamp);
      CREATE INDEX IF NOT EXISTS idx_legal_law ON legal_references(law);

      -- FTS5 전문검색
      CREATE VIRTUAL TABLE IF NOT EXISTS records_fts USING fts5(
        title, description, keywords,
        content=records,
        content_rowid=rowid
      );

      -- FTS 트리거
      CREATE TRIGGER IF NOT EXISTS records_ai AFTER INSERT ON records BEGIN
        INSERT INTO records_fts(rowid, title, description, keywords)
        VALUES (new.rowid, new.title, new.description, new.keywords);
      END;

      CREATE TRIGGER IF NOT EXISTS records_au AFTER UPDATE ON records BEGIN
        INSERT INTO records_fts(records_fts, rowid, title, description, keywords)
        VALUES ('delete', old.rowid, old.title, old.description, old.keywords);
        INSERT INTO records_fts(rowid, title, description, keywords)
        VALUES (new.rowid, new.title, new.description, new.keywords);
      END;
    `);

    logger.info('Database schema initialized');
  }

  /** 기록물 생성 */
  createRecord(record: Omit<RecordEntry, 'createdAt' | 'updatedAt'>): RecordEntry {
    const stmt = this.db.prepare(`
      INSERT INTO records (id, title, classification, retention_period, status,
        creator, department, description, keywords, file_count, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      record.id, record.title, record.classification,
      record.retentionPeriod, record.status,
      record.creator, record.department, record.description,
      JSON.stringify(record.keywords), record.fileCount,
      JSON.stringify(record.metadata)
    );

    return this.getRecord(record.id)!;  // nextsast:ignore ULTRA-GOV-003 — 내부 CRUD 반환값(this.getRecord) — 접근 통제는 라우트 계층
  }

  /** 기록물 조회 */
  getRecord(id: string): RecordEntry | null {  // nextsast:ignore ULTRA-GOV-003 — 내부 DB 헬퍼 정의·호출(getRecord(id)) — 레코드별 소유권 없음, 접근 통제는 라우트 계층
    const row = this.db.prepare('SELECT * FROM records WHERE id = ?').get(id) as any;
    return row ? this.mapRowToRecord(row) : null;
  }

  /** 기록물 검색 */
  searchRecords(query: SearchQuery): SearchResult {
    const start = performance.now();
    const conditions: string[] = [];
    const params: any[] = [];

    if (query.query) {
      conditions.push(`id IN (SELECT id FROM records WHERE rowid IN
        (SELECT rowid FROM records_fts WHERE records_fts MATCH ?))`);
      params.push(query.query);
    }

    if (query.filters?.classification) {
      conditions.push('classification = ?');
      params.push(query.filters.classification);
    }
    if (query.filters?.retentionPeriod) {
      conditions.push('retention_period = ?');
      params.push(query.filters.retentionPeriod);
    }
    if (query.filters?.status) {
      conditions.push('status = ?');
      params.push(query.filters.status);
    }
    if (query.filters?.department) {
      conditions.push('department = ?');
      params.push(query.filters.department);
    }
    if (query.filters?.dateRange) {
      conditions.push('created_at BETWEEN ? AND ?');
      params.push(query.filters.dateRange.start, query.filters.dateRange.end);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = query.limit || 20;
    const offset = query.offset || 0;

    const countStmt = this.db.prepare(`SELECT COUNT(*) as total FROM records ${where}`);
    const countRow = (params.length > 0 ? countStmt.get(...params) : countStmt.get()) as any;

    const dataStmt = this.db.prepare(
      `SELECT * FROM records ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`
    );
    const allParams = [...params, limit, offset];
    const rows = dataStmt.all(...allParams) as any[];

    return {
      records: rows.map((row) => this.mapRowToRecord(row)),
      total: countRow.total,
      query,
      executionTime: performance.now() - start,
    };
  }

  /** 활동 로그 기록 */
  logActivity(log: Omit<ActivityLog, 'timestamp'>): void {
    this.db.prepare(`
      INSERT INTO activity_logs (id, action, record_id, user_id, details)
      VALUES (?, ?, ?, ?, ?)
    `).run(log.id, log.action, log.recordId, log.userId, log.details);
  }

  /** 최근 활동 조회 */
  getRecentActivity(limit = 20): ActivityLog[] {
    const rows = this.db.prepare(
      'SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT ?'
    ).all(limit) as any[];

    return rows.map(r => ({
      id: r.id,
      action: r.action,
      recordId: r.record_id,
      userId: r.user_id,
      timestamp: r.timestamp,
      details: r.details,
    }));
  }

  /** 통계 조회 */
  getStats() {
    const total = (this.db.prepare('SELECT COUNT(*) as c FROM records').get() as any).c;
    const byClass = this.db.prepare(
      'SELECT classification as type, COUNT(*) as count FROM records GROUP BY classification'
    ).all();
    const byRetention = this.db.prepare(
      'SELECT retention_period as period, COUNT(*) as count FROM records GROUP BY retention_period'
    ).all();
    const byStatus = this.db.prepare(
      'SELECT status, COUNT(*) as count FROM records GROUP BY status'
    ).all();

    return { totalRecords: total, byClassification: byClass, byRetention, byStatus };
  }

  /** DB Row → Record 변환 */
  private mapRowToRecord(row: any): RecordEntry {
    return {
      id: row.id,
      title: row.title,
      classification: row.classification,
      retentionPeriod: row.retention_period,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      creator: row.creator,
      department: row.department,
      description: row.description || '',
      keywords: JSON.parse(row.keywords || '[]'),
      fileCount: row.file_count || 0,
      metadata: JSON.parse(row.metadata || '{}'),
    };
  }

  /** public SQL 준비 (tools/에서 직접 쿼리 실행용) */
  prepare(sql: string): any {
    return this.db.prepare(sql);
  }

  /** public SQL 실행 */
  exec(sql: string): any {
    return this.db.exec(sql);
  }

  close(): void {
    this.db.close();
    logger.info('Database connection closed');
  }
}

/** 싱글턴 인스턴스 */
let instance: DatabaseService | null = null;

export function getDatabase(dbPath?: string): DatabaseService {
  if (!instance) {
    instance = new DatabaseService(dbPath);
    instance.initialize();
  }
  return instance;
}
