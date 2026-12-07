const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@libsql/client');

async function ensureColumn(client, table, column, definition) {
  const result = await client.execute(`PRAGMA table_info(${table})`);
  const exists = result.rows.some((row) => row.name === column);
  if (!exists) {
    console.log(`[db:migrate] Adding ${table}.${column}`);
    await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function main() {
  // Production-only migration. Preview and local builds must never mutate production data.
  if (process.env.VERCEL_ENV !== 'production') {
    console.log('[db:migrate] Skipped: not a production build.');
    return;
  }

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || !authToken) {
    throw new Error('Production database URL and auth token are required for schema migration.');
  }
  if (!/^libsql:\/\//i.test(url) && !/^https:\/\//i.test(url)) {
    throw new Error('Production database URL must point to a remote Turso/libSQL database.');
  }

  const schemaPath = path.join(process.cwd(), 'lib', 'db', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const databaseTarget = (() => {
    try {
      return new URL(url).host;
    } catch {
      return 'unparseable';
    }
  })();
  console.log('[db:migrate] Connecting to production database target.', {
    databaseTarget,
    authTokenPresent:¶»§q«^