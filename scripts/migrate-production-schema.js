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
    authTokenPresent: Boolean(authToken),
  });

  const client = createClient({ url, authToken });

  try {
    // The canonical schema uses CREATE TABLE/INDEX IF NOT EXISTS, so this is additive.
    await client.executeMultiple(schema);

    // Bring forward columns introduced after the original schema was created.
    await ensureColumn(client, 'site_settings', 'category', "TEXT DEFAULT 'general'");
    await ensureColumn(client, 'support_campaigns', 'sort_order', 'INTEGER DEFAULT 0');
    await ensureColumn(client, 'support_campaigns', 'bank_account_holder', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'bank_name', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'account_number', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'payment_instructions', 'TEXT');

    // Update only the known previous default. Preserve any custom headline.
    await client.execute({
      sql: `UPDATE site_settings
            SET value = ?
            WHERE key = 'homepage_title'
              AND value = ?`,
      args: ["I'm here to build the future.", 'Building a life of purpose, one chapter at a time.'],
    });
    await client.execute({
      sql: `INSERT INTO site_settings (key, value, category)
            VALUES ('homepage_title', ?, 'general')
            ON CONFLICT(key) DO NOTHING`,
      args: ["I'm here to build the future."],
    });

    // Verify the CMS and admin queries that previously failed in production.
    const nav = await client.execute(
      'SELECT id, label, url, sort_order, is_visible FROM nav_items ORDER BY sort_order ASC LIMIT 1'
    );
    const settings = await client.execute(
      'SELECT id, key, value, category FROM site_settings ORDER BY category ASC, key ASC LIMIT 1'
    );
    const campaigns = await client.execute(
      'SELECT id, title, sort_order FROM support_campaigns ORDER BY sort_order ASC, created_at DESC LIMIT 1'
    );

    const tables = await client.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    const contentCounts = {};
    for (const table of [
      'users', 'profiles', 'categories', 'projects', 'posts', 'journey_milestones',
      'now_items', 'social_links', 'site_settings', 'nav_items', 'media_files',
      'contact_submissions', 'newsletter_subscribers', 'comments', 'support_campaigns',
    ]) {
      const count = await client.execute(`SELECT COUNT(*) AS count FROM ${table}`);
      contentCounts[table] = Number(count.rows[0]?.count ?? 0);
    }

    console.log('[db:migrate] Production schema verified.', {
      databaseTarget,
      tableCount: tables.rows.length,
      navQuery: 'ok',
      settingsQuery: 'ok',
      campaignsQuery: 'ok',
      navRowsChecked: nav.rows.length,
      settingsRowsChecked: settings.rows.length,
      campaignRowsChecked: campaigns.rows.length,
      contentCounts,
    });
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error('[db:migrate] Production schema migration failed:', error);
  process.exitCode = 1;
});
