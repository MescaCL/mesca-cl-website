const path = require('node:path');
const { createClient } = require('@libsql/client');

const ROOT = path.join(__dirname, '..');
const DB_FILE = process.env.DATABASE_FILE || path.join(ROOT, 'database', 'mesca.db');

async function main() {
  const client = createClient({ url: 'file:' + DB_FILE });
  try {
    await client.execute({
      sql: 'UPDATE profiles SET email = ?',
      args: ['mescacl@gmail.com'],
    });
    await client.execute({
      sql: "INSERT INTO site_settings (key, value) VALUES ('contact_email', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
      args: ['mescacl@gmail.com'],
    });

    const defaults = [
      ['site_name', 'Mesca CL'],
      ['public_url', process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'https://mesca-cl-website.vercel.app'],
      ['cta_band_heading', 'Have an idea worth building?'],
      ['cta_band_description', 'Have a project, collaboration or opportunity in mind? Tell me what you are thinking about.'],
      ['cta_band_button_label', "Let's talk"],
      ['header_contact_button_label', "Let's talk"],
      ['footer_newsletter_heading', 'Stay in the loop.'],
      ['footer_newsletter_description', 'Get occasional updates on new writing, projects and milestones.'],
      ['support_eyebrow', 'SUPPORT THE WORK'],
      ['support_title', 'Support the journey.'],
      ['support_description', 'If you believe in what I am building, you can support the work and help make the next chapter possible.'],
    ];

    for (const [key, value] of defaults) {
      await client.execute({
        sql: "INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE trim(COALESCE(site_settings.value, '')) = ''",
        args: [key, value],
      });
    }

    await client.execute({
      sql: "INSERT INTO nav_items (label, url, sort_order, is_visible) SELECT 'Support', '/support', 90, 1 WHERE NOT EXISTS (SELECT 1 FROM nav_items WHERE url = '/support')",
    });
    await client.execute("UPDATE nav_items SET label = 'Support', is_visible = 1, updated_at = CURRENT_TIMESTAMP WHERE url = '/support'");
    await client.execute("UPDATE social_links SET url = 'mailto:mescacl@gmail.com', updated_at = CURRENT_TIMESTAMP WHERE lower(platform) = 'email' OR lower(url) LIKE 'mailto:%'");

    const footerLinks = await client.execute("SELECT value FROM site_settings WHERE key = 'footer_explore_links'");
    if (footerLinks.rows.length === 0 || !String(footerLinks.rows[0]?.value ?? '').trim()) {
      await client.execute({
        sql: "INSERT INTO site_settings (key, value) VALUES ('footer_explore_links', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
        args: [JSON.stringify([{ href: '/support', label: 'Support' }])],
      });
    } else {
      try {
        const links = JSON.parse(String(footerLinks.rows[0].value));
        if (Array.isArray(links) && !links.some((item) => item?.href === '/support')) {
          links.push({ href: '/support', label: 'Support' });
          await client.execute({
            sql: "UPDATE site_settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = 'footer_explore_links'",
            args: [JSON.stringify(links)],
          });
        }
      } catch {
        console.warn('[db:preview] Existing footer links were not valid JSON; left unchanged.');
      }
    }

    console.log('[db:preview] Saved CMS defaults initialized; no sample posts or profile content were created.');
  } finally {
    client.close();
  }
}

main().catch((error) => {
  console.error('[db:preview] CMS seed failed:', error);
  process.exitCode = 1;
});
