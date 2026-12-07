import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';

export interface PreparedStatement {
  get(...params: SqlValue[]): Record<string, SqlValue> | undefined;
  all(...params: SqlValue[]): Record<string, SqlValue>[];
  run(...params: SqlValue[]): { changes: number };
}

export interface DbConnection {
  exec(sql: string): void;
  prepare(sql: string): PreparedStatement;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private db!: Database;
  private dbPath!: string;
  private wrapper!: DbConnection;

  async onModuleInit(): Promise<void> {
    this.dbPath =
      process.env.DATABASE_PATH ?? resolve(process.cwd(), 'data', 'notes.db');

    const SQL = await initSqlJs();

    if (this.dbPath !== ':memory:' && existsSync(this.dbPath)) {
      const fileBuffer = readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      if (this.dbPath !== ':memory:') {
        mkdirSync(dirname(this.dbPath), { recursive: true });
      }
      this.db = new SQL.Database();
    }

    this.wrapper = {
      exec: (sql: string) => {
        this.db.run(sql);
        this.persist();
      },
      prepare: (sql: string): PreparedStatement => ({
        get: (...params: SqlValue[]) => {
          const stmt = this.db.prepare(sql);
          try {
            stmt.bind(params);
            if (!stmt.step()) return undefined;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },
        all: (...params: SqlValue[]) => {
          const stmt = this.db.prepare(sql);
          const rows: Record<string, SqlValue>[] = [];
          try {
            stmt.bind(params);
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },
        run: (...params: SqlValue[]) => {
          this.db.run(sql, params);
          const changes = this.db.getRowsModified();
          this.persist();
          return { changes };
        },
      }),
    };

    this.db.run('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  onModuleDestroy(): void {
    this.persist();
    this.db?.close();
  }

  get connection(): DbConnection {
    return this.wrapper;
  }

  private persist(): void {
    if (!this.db || this.dbPath === ':memory:') return;
    const data = this.db.export();
    writeFileSync(this.dbPath, Buffer.from(data));
  }

  private initSchema(): void {
    this.wrapper.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        raw_content TEXT NOT NULL,
        formatted_content TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        format_stats TEXT NOT NULL DEFAULT '{}',
        auto_format INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_notes_user_updated
        ON notes(user_id, updated_at DESC);
    `);
  }
}
