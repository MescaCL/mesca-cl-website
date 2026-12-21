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
  // Run only for Vercel production or a Render production service.
  // Vercel preview/local builds must never mutate the production database.
  const isVercelProduction = process.env.VERCEL_ENV === 'production';
  const isRenderProduction = process.env.RENDER === 'true' &&
    process.env.NODE_ENV === 'production' &&
    process.env.VERCEL_ENV !== 'preview';
  if (!isVercelProduction && !isRenderProduction) {
    console.log('[db:migrate] Skipped: not a production deployment.');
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
  let siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://mesca-cl-website.vercel.app';
  while (siteUrl.endsWith('/')) siteUrl = siteUrl.slice(0, -1);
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
    await ensureColumn(client, 'journey_milestones', 'is_visible', 'INTEGER DEFAULT 1');
    await ensureColumn(client, 'support_campaigns', 'sort_order', 'INTEGER DEFAULT 0');
    await ensureColumn(client, 'support_campaigns', 'bank_account_holder', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'bank_name', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'account_number', 'TEXT');
    await ensureColumn(client, 'support_campaigns', 'payment_instructions', 'TEXT');
    await ensureColumn(client, 'newsletter_subscribers', 'confirmation_token', 'TEXT');
    await ensureColumn(client, 'newsletter_subscribers', 'confirmed_at', 'DATETIME');
    await ensureColumn(client, 'newsletter_subscribers', 'unsubscribe_token', 'TEXT');
    await ensureColumn(client, 'page_views', 'visitor_id', 'TEXT');
    await ensureColumn(client, 'book_orders', 'receipt_data', 'TEXT');
    await ensureColumn(client, 'book_orders', 'receipt_mime', 'TEXT');
    await ensureColumn(client, 'book_orders', 'receipt_filename', 'TEXT');
    await ensureColumn(client, 'posts', 'book_access_mode', "TEXT DEFAULT 'free'");
    await ensureColumn(client, 'posts', 'soft_copy_enabled', 'INTEGER DEFAULT 0');
    await ensureColumn(client, 'posts', 'soft_copy_price_ngn', 'REAL DEFAULT 0');
    await ensureColumn(client, 'posts', 'soft_copy_pdf_url', 'TEXT');
    await ensureColumn(client, 'posts', 'soft_copy_preview_pages', 'INTEGER DEFAULT 0');
    await ensureColumn(client, 'posts', 'soft_copy_gate_heading', 'TEXT');
    await ensureColumn(client, 'posts', 'soft_copy_gate_message', 'TEXT');
    await ensureColumn(client, 'posts', 'soft_copy_gate_button', 'TEXT');
    await ensureColumn(client, 'posts', 'hard_copy_enabled', 'INTEGER DEFAULT 0');
    await ensureColumn(client, 'posts', 'hard_copy_price_ngn', 'REAL DEFAULT 0');
    await ensureColumn(client, 'posts', 'book_rights_confirmed', 'INTEGER DEFAULT 0');
    await client.execute('CREATE INDEX IF NOT EXISTS idx_page_views_visitor ON page_views (visitor_id, visited_at)');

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
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE trim(COALESCE(site_settings.value, '')) = ''`,
      args: ["I'm here to build the future."],
    });

    // Canonical public contact details and restored contact CTA are persisted as CMS values.
    // Existing profile content is preserved; only the contact address is standardized per owner request.
    await client.execute({ sql: 'UPDATE profiles SET email = ?', args: ['mescacl@gmail.com'] });
    await client.execute({
      sql: `INSERT INTO site_settings (key, value, category) VALUES ('contact_email', ?, 'general')
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, category = excluded.category, updated_at = CURRENT_TIMESTAMP`,
      args: ['mescacl@gmail.com'],
    });
    const savedDefaults = [
      ['cta_band_heading', 'Have an idea worth building?'],
      ['cta_band_description', 'Have a project, collaboration or opportunity in mind? Tell me what you are thinking about.'],
      ['cta_band_button_label', "Let's talk"],
      ['header_contact_button_label', "Let's talk"],
      ['public_contact_email', 'mescacl@gmail.com'],
    ];
    for (const [key, value] of savedDefaults) {
      await client.execute({
        sql: `INSERT INTO site_settings (key, value, category) VALUES (?, ?, 'general') ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE trim(COALESCE(site_settings.value, '')) = ''`,
        args: [key, value],
      });
    }
    // One-time cleanup of the previous hard-coded contact CTA copy. The marker
    // prevents later production deployments from overwriting future admin edits.
    const ctaRefreshMarker = 'migration_cta_copy_refresh_20261207';
    const ctaRefresh = await client.execute({
      sql: 'SELECT value FROM site_settings WHERE key = ?',
      args: [ctaRefreshMarker],
    });
    if (ctaRefresh.rows.length === 0) {
      await client.execute({
        sql: `UPDATE site_settings SET value = ?, updated_at = CURRENT_TIMESTAMP
              WHERE key = 'cta_band_heading'
                AND value IN (?, ?)`,
        args: ['Have an idea worth building?', 'Have an idea OR something to tell Me??', 'Have an idea or something to tell me?'],
      });
      await client.execute({
        sql: `UPDATE site_settings SET value = ?, updated_at = CURRENT_TIMESTAMP
              WHERE key = 'cta_band_description'
                AND value = ?`,
        args: ['Have a project, collaboration or opportunity in mind? Tell me what you are thinking about.', "I'm always up for collaborating on meaningful products, mentoring early builders, or simply talking about what it takes to ship."],
      });
      await client.execute({
        sql: `INSERT INTO site_settings (key, value, category) VALUES ('cta_band_button_label', ?, 'general')
              ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
              WHERE trim(COALESCE(site_settings.value, '')) = ''`,
        args: ["Let's talk"],
      });
      await client.execute({
        sql: `INSERT INTO site_settings (key, value, category) VALUES ('header_contact_button_label', ?, 'general')
              ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
              WHERE trim(COALESCE(site_settings.value, '')) = ''`,
        args: ["Let's talk"],
      });
      await client.execute({
        sql: 'INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)',
        args: [ctaRefreshMarker, 'completed', 'system'],
      });
    }

    await client.execute({
      sql: `INSERT INTO nav_items (label, url, sort_order, is_visible)
            SELECT 'Support', '/support', 90, 1
            WHERE NOT EXISTS (SELECT 1 FROM nav_items WHERE url = '/support')`,
    });
    await client.execute("UPDATE nav_items SET label = 'Support', is_visible = 1, updated_at = CURRENT_TIMESTAMP WHERE url = '/support'");
    await client.execute("UPDATE social_links SET url = 'mailto:mescacl@gmail.com', updated_at = CURRENT_TIMESTAMP WHERE lower(platform) = 'email' OR lower(url) LIKE 'mailto:%'");
    const cmsDefaults = [
      ['site_name', 'Mesca CL'],
      ['public_url', siteUrl],
      ['support_eyebrow', 'SUPPORT THE WORK'],
      ['support_title', 'Support the journey.'],
      ['support_description', 'If you believe in what I am building, you can support the work and help make the next chapter possible.'],
      ['footer_newsletter_heading', 'Stay in the loop.'],
      ['footer_newsletter_description', 'Get occasional updates on new writing, projects and milestones.'],
    ];
    for (const [key, value] of cmsDefaults) {
      await client.execute({
        sql: `INSERT INTO site_settings (key, value, category) VALUES (?, ?, 'general') ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE trim(COALESCE(site_settings.value, '')) = ''`,
        args: [key, value],
      });
    }
    await client.execute({ sql: "UPDATE site_settings SET value = ? WHERE key = 'public_url' AND (lower(value) LIKE 'http://localhost%' OR lower(value) LIKE 'http://127.0.0.1%' OR value = 'https://mesca-cl-website.vercel.app')", args: [siteUrl] });
    const footerLinksRow = await client.execute("SELECT value FROM site_settings WHERE key = 'footer_explore_links'");
    if (footerLinksRow.rows.length === 0) {
      await client.execute({
        sql: "INSERT INTO site_settings (key, value, category) VALUES ('footer_explore_links', ?, 'general')",
        args: [JSON.stringify([{ href: '/support', label: 'Support' }])],
      });
    } else if (!String(footerLinksRow.rows[0].value ?? '').trim()) {
      await client.execute({
        sql: "UPDATE site_settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'footer_explore_links'",
        args: [JSON.stringify([{ href: '/support', label: 'Support' }])],
      });
    }
    if (footerLinksRow.rows.length > 0) {
      try {
        const links = JSON.parse(String(footerLinksRow.rows[0].value || '[]'));
        if (Array.isArray(links) && !links.some((link) => link && link.href === '/support')) {
          links.push({ href: '/support', label: 'Support' });
          await client.execute({
            sql: "UPDATE site_settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'footer_explore_links'",
            args: [JSON.stringify(links)],
          });
        }
      } catch {
        console.warn('[db:migrate] Existing footer links were not valid JSON; left unchanged.');
      }
    }

    // The owner has requested that the configured support campaign be publicly visible.
    // Publish it once when there is exactly one campaign record; never auto-publish among multiple campaigns.
    const supportPublishMarker = 'migration_publish_single_support_campaign_20261207';
    const supportPublishState = await client.execute({
      sql: 'SELECT value FROM site_settings WHERE key = ?',
      args: [supportPublishMarker],
    });
    if (supportPublishState.rows.length === 0) {
      const configuredCampaigns = await client.execute(
        'SELECT id, is_enabled FROM support_campaigns ORDER BY created_at DESC LIMIT 2'
      );
      if (configuredCampaigns.rows.length === 1) {
        const configuredCampaign = configuredCampaigns.rows[0];
        if (Number(configuredCampaign.is_enabled) !== 1) {
          await client.execute({
            sql: 'UPDATE support_campaigns SET is_enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            args: [configuredCampaign.id],
          });
          console.log('[db:migrate] Published the single configured support campaign for the requested public launch.');
        }
        await client.execute({
          sql: 'INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)',
          args: [supportPublishMarker, 'completed', 'system'],
        });
      }
    }

    // The owner has explicitly requested the single configured support campaign be public.
    // Use a fresh one-time marker and publish only when exactly one campaign exists and none is enabled.
    const supportPublishMarkerV2 = 'migration_publish_single_support_campaign_20261207_v2';
    const supportPublishStateV2 = await client.execute({
      sql: 'SELECT value FROM site_settings WHERE key = ?',
      args: [supportPublishMarkerV2],
    });
    if (supportPublishStateV2.rows.length === 0) {
      const configuredCampaignsV2 = await client.execute(
        'SELECT id, is_enabled FROM support_campaigns ORDER BY created_at DESC LIMIT 2'
      );
      if (configuredCampaignsV2.rows.length === 1) {
        const configuredCampaignV2 = configuredCampaignsV2.rows[0];
        if (Number(configuredCampaignV2.is_enabled) !== 1) {
          await client.execute({
            sql: 'UPDATE support_campaigns SET is_enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            args: [configuredCampaignV2.id],
          });
          console.log('[db:migrate] Enabled the only configured support campaign for the requested public launch.');
        }
        await client.execute({
          sql: 'INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)',
          args: [supportPublishMarkerV2, 'completed', 'system'],
        });
      }
    }
    // Replace only the exact legacy payment instructions that contained duplicated words and typos.
    // The one-time marker and exact old-text matches preserve any future admin edits.
    const supportInstructionsMarker = 'migration_clean_support_payment_instructions_20261207';
    const supportInstructionsState = await client.execute({
      sql: 'SELECT value FROM site_settings WHERE key = ?',
      args: [supportInstructionsMarker],
    });
    if (supportInstructionsState.rows.length === 0) {
      const instructionUpdates = [
        {
          currency: 'EUR',
          oldText: "Thank you for supporting my journey and the work I'm building. Every contribution is genuinely appreciated.\n\nTo contribute in Euros (EUR), please use the EUR bank details displayed above so you can help us with your Support\nPlease Once your transfer has been completed, kindly submit your transaction reference and payment receipt for verification to help us verify and acknowledge your support.\n\nThank you for your generosity and for being part of this journey. Your support means more than you know",
          newText: "Thank you for supporting my journey and the work I'm building. Every contribution, no matter the amount, is genuinely appreciated.\n\nTo contribute in euros (EUR), please use the bank details shown above. After completing your transfer, submit the amount you sent and, if available, your transaction reference and payment receipt. I will check the receiving account and update your contribution once the transfer has been verified.\n\nThank you for being part of this journey. Your support means a lot to me.",
        },
        {
          currency: 'GBP',
          oldText: "Thank you for supporting my journey and the work I'm building. Your generosity is truly appreciated, and every contribution makes a difference.\n\nFor GBP contributions, you can use the account details provided above to help us with your support.\n\nPlease Once your transfer is complete, kindly share your transaction reference and payment receipt to help us verify and acknowledge your support\n\nThank you for believing in the journey and being part of it. Your support means more than you know",
          newText: "Thank you for supporting my journey and the work I'm building. Every contribution, no matter the amount, is genuinely appreciated.\n\nTo contribute in British pounds (GBP), please use the bank details shown above. After completing your transfer, submit the amount you sent and, if available, your transaction reference and payment receipt. I will check the receiving account and update your contribution once the transfer has been verified.\n\nThank you for being part of this journey. Your support means a lot to me.",
        },
        {
          currency: 'NGN',
          oldText: "Thank you for considering supporting my journey and the work I'm building. Your generosity means a lot, and every contribution, regardless of the amount, is genuinely appreciated.\n\nFor Nigerian Naira (NGN) contributions, the bank details provided above can be used to help us with your support\n\nPlease After completing your transfer, kindly submit your payment reference and receipt to help us verify and acknowledge your Support,\n\nThank you for being part of the journey. Your support means more than you know.",
          newText: "Thank you for supporting my journey and the work I'm building. Every contribution, no matter the amount, is genuinely appreciated.\n\nTo contribute in Nigerian naira (NGN), please use the bank details shown above. After completing your transfer, submit the amount you sent and, if available, your transaction reference and payment receipt. I will check the receiving account and update your contribution once the transfer has been verified.\n\nThank you for being part of this journey. Your support means a lot to me.",
        },
        {
          currency: 'USD',
          oldText: "Thank you for supporting my journey and the work I'm building. Your generosity is truly appreciated, and every contribution makes a difference.\n\nFor USD contributions, you can use the account details provided above to help us with your support.\n\n Please Once your transfer is complete, kindly share your transaction reference and payment receipt to help us verify and acknowledge your support\n\nThank you for believing in the journey and being part of it. Your support means more than you know",
          newText: "Thank you for supporting my journey and the work I'm building. Every contribution, no matter the amount, is genuinely appreciated.\n\nTo contribute in US dollars (USD), please use the bank details shown above. After completing your transfer, submit the amount you sent and, if available, your transaction reference and payment receipt. I will check the receiving account and update your contribution once the transfer has been verified.\n\nThank you for being part of this journey. Your support means a lot to me.",
        },
      ];
      for (const instruction of instructionUpdates) {
        const result = await client.execute({
          sql: 'UPDATE support_payment_methods SET payment_instructions = ? WHERE currency = ? AND payment_instructions = ?',
          args: [instruction.newText, instruction.currency, instruction.oldText],
        });
        if (Number(result.rowsAffected ?? 0) > 0) {
          console.log('[db:migrate] Cleaned legacy support payment instructions.', { currency: instruction.currency });
        }
      }
      await client.execute({
        sql: 'INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)',
        args: [supportInstructionsMarker, 'completed', 'system'],
      });
    }

    const enabledSupportCampaigns = await client.execute('SELECT COUNT(*) AS count FROM support_campaigns WHERE is_enabled = 1');
    console.log('[db:migrate] Public support campaign status:', { enabledCampaignCount: Number(enabledSupportCampaigns.rows[0]?.count ?? 0) });

    // Enable the explicitly rights-confirmed Atomic Habits preview that the owner requested.
    // Preserve its existing price, PDF key, page limit and gate copy; only correct the
    // access mode when every other required preview setting is already valid.
    const atomicHabitsPreviewMarker = 'migration_enable_atomic_habits_preview_20261221';
    const atomicHabitsPreviewState = await client.execute({
      sql: 'SELECT value FROM site_settings WHERE key = ?',
      args: [atomicHabitsPreviewMarker],
    });
    if (atomicHabitsPreviewState.rows.length === 0) {
      const enabledPreview = await client.execute({
        sql: `UPDATE posts
              SET book_access_mode = 'preview', updated_at = CURRENT_TIMESTAMP
              WHERE slug = 'atomic-habits-by-jamesclear'
                AND post_type = 'book'
                AND status = 'published'
                AND book_access_mode = 'free'
                AND soft_copy_enabled = 1
                AND book_rights_confirmed = 1
                AND trim(COALESCE(soft_copy_pdf_url, '')) <> ''
                AND soft_copy_preview_pages >= 1`,
      });
      if (Number(enabledPreview.rowsAffected ?? 0) > 0) {
        await client.execute({
          sql: 'INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)',
          args: [atomicHabitsPreviewMarker, 'completed', 'system'],
        });
        console.log('[db:migrate] Enabled the configured Atomic Habits free-page preview.', {
          updatedRecords: Number(enabledPreview.rowsAffected ?? 0),
        });
      } else {
        console.warn('[db:migrate] Atomic Habits preview settings were not changed because a required condition was not met.');
      }
    }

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
      'support_payment_methods', 'support_contributions', 'book_orders',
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
