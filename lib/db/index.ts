import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createClient, type Client } from '@libsql/client';

export const config = {
  runtime: 'node',
};

const LOCAL_DATABASE_URL = `file:${path.join(process.cwd(), 'database', 'mesca.db')}`;

const globalForDb = globalThis as unknown as {
  client?: Client | null;
  clientUrl?: string | null;
  clientToken?: string | undefined;
};

function normalizeEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isProductionEnvironment(): boolean {
  // Vercel preview builds also run with NODE_ENV=production. Prefer the
  // explicit deployment environment so Preview never inherits production DB
  // requirements or accidentally targets the production database.
  const vercelEnv = normalizeEnv(process.env.VERCEL_ENV);
  if (vercelEnv) return vercelEnv === 'production';
  return process.env.NODE_ENV === 'production';
}

export function resolveDatabaseUrl(): string {
  const configuredUrl = normalizeEnv(process.env.TURSO_DATABASE_URL);
  const production = isProductionEnvironment();
  const isVercel = normalizeEnv(process.env.VERCEL) === '1';

  if (configuredUrl) {
    const isRemoteTursoUrl =
      /^libsql:\/\//i.test(configuredUrl) || /^https:\/\//i.test(configuredUrl);
    const isLocalFile = /^file:/i.test(configuredUrl);

    if (production && isVercel) {
      if (!isRemoteTursoUrl || isLocalFile) {
        throw new Error(
          'TURSO_DATABASE_URL must be a remote Turso URL (libsql:// or https://) in production; refusing to use a local SQLite database.'
        );
      }

      const authToken = normalizeEnv(process.env.TURSO_AUTH_TOKEN);
      if (!authToken) {
        throw new Error('TURSO_AUTH_TOKEN is required in production when TURSO_DATABASE_URL is configured.');
      }
    }

    return configuredUrl;
  }

  if (production && isVercel) {
    throw new Error(
      'TURSO_DATABASE_URL is required in production. Refusing to fall back to a local SQLite database.'
    );
  }

  return LOCAL_DATABASE_URL;
}

export const getDatabaseUrl = resolveDatabaseUrl;

/**
 * Execute a read through a write transaction so Turso routes it to the
 * authoritative primary instead of a potentially lagging regional replica.
 * Use for schema-sensitive CMS reads and immediate read-after-write flows.
 */
export async function executePrimary(sql: string, params: unknown[] = []): Promise<unknown[]> {
  // Use libSQL's atomic batch API for a single primary-routed statement.
  // This avoids keeping an interactive HTTP transaction open across awaits.
  const [result] = await getClient().batch(
    [{ sql, args: params as any }],
    'write'
  );
  return result.rows.map((row) => toPlainObject(row));
}

export interface TransactionStatement {
  sql: string;
  params?: unknown[];
}

/**
 * Execute a group of statements in one real libSQL transaction.
 * Do not emulate BEGIN/COMMIT with separate Client.execute calls: remote
 * libSQL HTTP requests are stateless and those statements do not share a session.
 */
export async function executeTransaction(statements: TransactionStatement[]): Promise<void> {
  if (statements.length === 0) return;

  // The batch API is atomic on Turso/libSQL over HTTP and commits all CMS
  // settings together. It also avoids interactive transaction lifecycle
  // errors ("cannot rollback - no transaction is active") in serverless use.
  await getClient().batch(
    statements.map((statement) => ({
      sql: statement.sql,
      args: (statement.params ?? []) as any,
    })),
    'write'
  );
}

export function resetDatabaseClient(): void {
  if (globalForDb.client) {
    try {
      globalForDb.client.close();
    } catch {
      // Ignore close errors during reset.
    }
  }
  globalForDb.client = null;
  globalForDb.clientUrl = null;
  globalForDb.clientToken = undefined;
}

function getClient(): Client {
  const url = resolveDatabaseUrl();
  const authToken = normalizeEnv(process.env.TURSO_AUTH_TOKEN);

  if (
    globalForDb.client &&
    globalForDb.clientUrl === url &&
    globalForDb.clientToken === authToken
  ) {
    return globalForDb.client as Client;
  }

  if (globalForDb.client) {
    try {
      globalForDb.client.close();
    } catch {
      // Ignore close errors before recreating the client.
    }
  }

  globalForDb.client = null;
  globalForDb.clientUrl = null;
  globalForDb.clientToken = undefined;

  if (url.startsWith('file:')) {
    const filePath = url.slice('file:'.length);
    const dbDir = path.dirname(filePath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
  }
  globalForDb.client = createClient({ url, authToken });
  globalForDb.clientUrl = url;
  globalForDb.clientToken = authToken;
  return globalForDb.client as Client;
}

export interface SqliteStatement {
  get(...params: unknown[]): Promise<unknown>;
  all(...params: unknown[]): Promise<unknown[]>;
  run(...params: unknown[]): Promise<{ changes: number; lastInsertRowid: number }>;
}

export interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): Promise<void>;
  pragma(statement: string): Promise<unknown>;
  close(): void;
}

class LibsqlDatabase implements SqliteDatabase {
  private db: Client;
  constructor() { this.db = getClient(); }

  prepare(sql: string): SqliteStatement {
    return {
      get: async (...params: unknown[]): Promise<unknown> => {
        try {
          const db = getClient();
          const [result] = await db.batch(
            [{ sql, args: params as any }],
            'write'
          );
          return toPlainObject(result.rows[0]);
        } catch (error: any) {
          if (error?.message?.includes('closed') || error?.code === 'UNKNOWN') {
            const db = getClient();
            const [result] = await db.batch(
            [{ sql, args: params as any }],
            'write'
          );
            return toPlainObject(result.rows[0]);
          }
          throw error;
        }
      },
      all: async (...params: unknown[]): Promise<unknown[]> => {
        try {
          const db = getClient();
          const [result] = await db.batch(
            [{ sql, args: params as any }],
            'write'
          );
          return result.rows.map((row) => toPlainObject(row));
        } catch (error: any) {
          if (error?.message?.includes('closed') || error?.code === 'UNKNOWN') {
            const db = getClient();
            const [result] = await db.batch(
            [{ sql, args: params as any }],
            'write'
          );
            return result.rows.map((row) => toPlainObject(row));
          }
          throw error;
        }
      },
      run: async (...params: unknown[]): Promise<{ changes: number; lastInsertRowid: number }> => {
        try {
          const db = getClient();
          const result = await db.execute({ sql, args: params as any });
          return {
            changes: Number(result.rowsAffected ?? 0),
            lastInsertRowid: Number(result.lastInsertRowid ?? 0),
          };
        } catch (error: any) {
          if (error?.message?.includes('closed') || error?.code === 'UNKNOWN') {
            const db = getClient();
            const result = await db.execute({ sql, args: params as any });
            return {
              changes: Number(result.rowsAffected ?? 0),
              lastInsertRowid: Number(result.lastInsertRowid ?? 0),
            };
          }
          throw error;
        }
      },
    };
  }

  async exec(sql: string): Promise<void> {
    try {
      await this.db.executeMultiple(sql);
    } catch (error: any) {
      if (error?.message?.includes('closed') || error?.code === 'UNKNOWN') {
        this.db = getClient();
        await this.db.executeMultiple(sql);
        return;
      }
      throw error;
    }
  }

  async pragma(statement: string): Promise<unknown> {
    try {
      const result = await this.db.execute(`PRAGMA ${statement}`);
      return result.rows.map((row) => toPlainObject(row));
    } catch {
      return [];
    }
  }
  close(): void {}
}

function toPlainObject(row: unknown): unknown {
  if (row === null || typeof row !== 'object') return row;
  return { ...(row as Record<string, unknown>) };
}

export function getDatabase(): SqliteDatabase {
  return new LibsqlDatabase();
}

export function getDatabasePath(): string {
  return resolveDatabaseUrl();
}

export function generateId(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function readSchemaSql(): string {
  const SCHEMA_PATH = path.join(process.cwd(), 'lib', 'db', 'schema.sql');
  if (!fs.existsSync(SCHEMA_PATH)) {
    throw new Error(`Schema file not found at ${SCHEMA_PATH}`);
  }
  return fs.readFileSync(SCHEMA_PATH, 'utf8');
}

export async function initDatabase(): Promise<void> {
  const db = await getDatabase();
  try {
    await db.pragma('foreign_keys = ON');
    await db.exec(readSchemaSql());
  } finally {
    db.close();
  }
}
