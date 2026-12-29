import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const migrationsDir = path.resolve(__dirname, '../../../migrations');
const migrationSQL = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf-8'))
  .join('\n');

export const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

function d1Meta(overrides: Partial<D1Meta> = {}): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    changes: 0,
    last_row_id: 0,
    changed_db: false,
    rows_read: 0,
    rows_written: 0,
    size_after: 0,
    ...overrides,
  };
}

/**
 * Creates an isolated in-memory D1Database-compatible mock using better-sqlite3.
 */
export function createMockD1(): D1Database {
  const sqliteDb = new Database(':memory:');
  sqliteDb.pragma('foreign_keys = ON');
  sqliteDb.exec(migrationSQL);

  // Seed dev user and default pricing settings
  sqliteDb
    .prepare(
      `INSERT INTO users (id, email, password_hash, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
    )
    .run(DEV_USER_ID, 'dev@docecerto.local', 'dev-only-hash', 'Desenvolvimento');

  sqliteDb
    .prepare(
      `INSERT INTO pricing_settings (id, user_id, hourly_rate_cents, monthly_fixed_costs_cents, productive_hours_monthly, default_markup, default_margin, updated_at)
       VALUES (?, ?, 2500, 50000, 160, 0.5, 0.3, datetime('now'))`
    )
    .run(crypto.randomUUID(), DEV_USER_ID);

  function makeStatement(stmt: Database.Statement, boundArgs?: unknown[]): D1PreparedStatement {
    const execArgs = boundArgs ?? [];

    return {
      bind(...values: unknown[]) {
        return makeStatement(stmt, values);
      },
      async first<T = unknown>(col?: string): Promise<T | null> {
        const row = stmt.get(...execArgs) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (col) {
          return (row[col] ?? null) as T | null;
        }
        return row as T;
      },
      async all<T = unknown>(): Promise<D1Result<T>> {
        const rows = stmt.all(...execArgs) as T[];
        return { results: rows, success: true, meta: d1Meta({ rows_read: rows.length }) };
      },
      async run(): Promise<D1Response> {
        const info = stmt.run(...execArgs);
        return {
          success: true,
          meta: d1Meta({
            changes: info.changes,
            last_row_id: Number(info.lastInsertRowid),
            rows_written: info.changes,
          }),
        };
      },
      async raw<T = unknown[]>(): Promise<T[]> {
        const rows = stmt.all(...execArgs) as Record<string, unknown>[];
        return rows.map((r) => Object.values(r)) as T[];
      },
    } as D1PreparedStatement;
  }

  return {
    prepare(query: string): D1PreparedStatement {
      const stmt = sqliteDb.prepare(query);
      return makeStatement(stmt);
    },
    async batch(statements: D1PreparedStatement[]): Promise<D1Result[]> {
      const results: D1Result[] = [];
      for (const s of statements) {
        const r = await s.run();
        results.push({ results: [], success: r.success, meta: r.meta });
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqliteDb.exec(query);
      return { count: 0, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
  } as D1Database;
}
