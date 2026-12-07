const { spawnSync } = require('node:child_process');

function main() {
  // Preview deployments without their own Turso database use an isolated
  // SQLite database for build-time rendering only. Never copy production
  // database credentials into Preview and never mutate the production DB.
  if (process.env.VERCEL_ENV !== 'preview' || process.env.TURSO_DATABASE_URL) {
    console.log('[db:preview] Skipped: preview-local database is not required.');
    return;
  }

  console.log('[db:preview] Initializing isolated preview SQLite schema.');
  const result = spawnSync(process.execPath, ['scripts/setup-db.js'], {
    stdio: 'inherit',
    env: { ...process.env, TURSO_DATABASE_URL: '' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Preview database setup exited with code ${result.status ?? 'unknown'}.`);
  }

  const seed = spawnSync(process.execPath, ['scripts/seed-preview-cms.js'], {
    stdio: 'inherit',
    env: { ...process.env, TURSO_DATABASE_URL: '' },
  });
  if (seed.error) throw seed.error;
  if (seed.status !== 0) {
    throw new Error(`Preview CMS seed exited with code ${seed.status ?? 'unknown'}.`);
  }
}

main();
