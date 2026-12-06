import 'server-only';

import { executePrimary, executeTransaction, getDatabase, generateId } from '../db/index';
import type { Profile, SocialLink, Category, SiteSetting, Comment, NewsletterSubscriber } from '@/types';

export * from './content';

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function getProfile(): Promise<Profile | null> {
  const conn = await getDatabase();
  try {
    const row = await conn
      .prepare('SELECT * FROM profiles ORDER BY created_at ASC LIMIT 1')
      .get() as Profile | undefined;
    return row ?? null;
  } finally {
    conn.close();
  }
}

export async function updateProfile(data: Partial<Profile>): Promise<Profile | null> {
  const conn = await getDatabase();
  try {
    const existing = await conn
      .prepare('SELECT id FROM profiles ORDER BY created_at ASC LIMIT 1')
      .get() as { id: string } | undefined;
    if (!existing) return null;

    const setFields: string[] = [];
    const setValues: unknown[] = [];

    if (typeof data?.brand_name === 'string') {
      setFields.push('brand_name = ?');
      setValues.push(data.brand_name);
    }
    if (typeof data?.full_name === 'string') {
      setFields.push('full_name = ?');
      setValues.push(data.full_name);
    }
    if (typeof data?.headline === 'string') {
      setFields.push('headline = ?');
      setValues.push(data.headline);
    }
    if (typeof data?.supporting_statement === 'string') {
      setFields.push('supporting_statement = ?');
      setValues.push(data.supporting_statement);
    }
    if (typeof data?.short_bio === 'string') {
      setFields.push('short_bio = ?');
      setValues.push(data.short_bio);
    }
    if (typeof data?.full_bio === 'string') {
      setFields.push('full_bio = ?');
      setValues.push(data.full_bio);
    }
    if (typeof data?.email === 'string') {
      setFields.push('email = ?');
      setValues.push(data.email);
    }
    if (typeof data?.phone_number === 'string') {
      setFields.push('phone_number = ?');
      setValues.push(data.phone_number);
    }
    if (typeof data?.whatsapp_number === 'string') {
      setFields.push('whatsapp_number = ?');
      setValues.push(data.whatsapp_number);
    }
    if (typeof data?.call_button_label === 'string') {
      setFields.push('call_button_label = ?');
      setValues.push(data.call_button_label);
    }
    if (typeof data?.whatsapp_button_label === 'string') {
      setFields.push('whatsapp_button_label = ?');
      setValues.push(data.whatsapp_button_label);
    }
    if (typeof data?.whatsapp_preset_message === 'string') {
      setFields.push('whatsapp_preset_message = ?');
      setValues.push(data.whatsapp_preset_message);
    }
    if (typeof data?.location === 'string') {
      setFields.push('location = ?');
      setValues.push(data.location);
    }
    if (typeof data?.call_button_visible === 'boolean') {
      setFields.push('call_button_visible = ?');
      setValues.push(data.call_button_visible ? 1 : 0);
    }
    if (typeof data?.whatsapp_button_visible === 'boolean') {
      setFields.push('whatsapp_button_visible = ?');
      setValues.push(data.whatsapp_button_visible ? 1 : 0);
    }
    if (typeof data?.profile_image_url === 'string') {
      setFields.push('profile_image_url = ?');
      setValues.push(data.profile_image_url);
    } else if (data?.profile_image_url === null) {
      setFields.push('profile_image_url = ?');
      setValues.push(null);
    }
    if (typeof data?.profile_image_alt === 'string') {
      setFields.push('profile_image_alt = ?');
      setValues.push(data.profile_image_alt);
    } else if (data?.profile_image_alt === null) {
      setFields.push('profile_image_alt = ?');
      setValues.push(null);
    }
    if (typeof data?.hero_eyebrow === 'string') {
      setFields.push('hero_eyebrow = ?');
      setValues.push(data.hero_eyebrow);
    }
    if (typeof data?.hero_primary_cta_label === 'string') {
      setFields.push('hero_primary_cta_label = ?');
      setValues.push(data.hero_primary_cta_label);
    }
    if (typeof data?.hero_primary_cta_url === 'string') {
      setFields.push('hero_primary_cta_url = ?');
      setValues.push(data.hero_primary_cta_url);
    }
    if (typeof data?.hero_secondary_cta_label === 'string') {
      setFields.push('hero_secondary_cta_label = ?');
      setValues.push(data.hero_secondary_cta_label);
    }
    if (typeof data?.hero_secondary_cta_url === 'string') {
      setFields.push('hero_secondary_cta_url = ?');
      setValues.push(data.hero_secondary_cta_url);
    }
    if (typeof data?.call_button_visible === 'number') {
      setFields.push('call_button_visible = ?');
      setValues.push(data.call_button_visible);
    }
    if (typeof data?.whatsapp_button_visible === 'number') {
      setFields.push('whatsapp_button_visible = ?');
      setValues.push(data.whatsapp_button_visible);
    }
    if (setFields.length > 0) {
      setValues.push(existing.id);
      await conn
        .prepare(`UPDATE profiles SET ${setFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .run(...setValues);
    }

    const row = await conn
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(existing.id) as Profile | undefined;

    if (!row) {
      return null;
    }

    const submittedValues: Record<string, unknown> = {};
    const persistedValues: Record<string, unknown> = {};
    let allMatch = true;
    for (const field of setFields) {
      // setFields entries are SQL fragments like "profile_image_url = ?";
      // extract just the column name to look up values in data/row.
      const column = field.split(' = ')[0];
      const submitted = (data as Record<string, unknown>)[column];
      const persisted = (row as unknown as Record<string, unknown>)[column];
      submittedValues[column] = submitted;
      persistedValues[column] = persisted;
      if (submitted !== persisted) {
        if (!(submitted == null && persisted == null)) {
          allMatch = false;
        }
      }
    }
    if (!allMatch) {
      console.error('[profile] value mismatch:', { submittedValues, persistedValues, whereId: existing.id });
      return null;
    }

    return row;
  } finally {
    conn.close();
  }
}

/* ------------------------------------------------------------------ */
/* Social links                                                        */
/* ------------------------------------------------------------------ */

export async function getSocialLinks(onlyVisible = true): Promise<SocialLink[]> {
  const conn = await getDatabase();
  try {
    const sql = onlyVisible
      ? 'SELECT * FROM social_links WHERE is_visible = 1 ORDER BY sort_order ASC'
      : 'SELECT * FROM social_links ORDER BY sort_order ASC';
    return await conn.prepare(sql).all() as SocialLink[];
  } finally {
    conn.close();
  }
}

export async function createSocialLink(data: Partial<SocialLink>): Promise<SocialLink> {
  const conn = await getDatabase();
  try {
    const id = generateId();
    const payload: Record<string, unknown> = { ...(data as Record<string, unknown>), id };
    const keys = Object.keys(payload);
    await conn
      .prepare(
        `INSERT INTO social_links (${keys.join(', ')}) VALUES (${keys
          .map(() => '?')
          .join(', ')})`
      )
      .run(...keys.map((key) => (payload[key] as unknown)));
    return await conn.prepare('SELECT * FROM social_links WHERE id = ?').get(id) as SocialLink;
  } finally {
    conn.close();
  }
}

export async function updateSocialLink(
  id: string,
  data: Partial<SocialLink>
): Promise<SocialLink | null> {
  const conn = await getDatabase();
  try {
    const keys = Object.keys(data).filter((key) => key !== 'id');
    if (keys.length > 0) {
      const setClause = keys.map((key) => `${key} = ?`).join(', ');
      await conn
        .prepare(
          `UPDATE social_links SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        )
        .run(...keys.map((key) => (data as Record<string, unknown>)[key]), id);
    }
    const row = await conn.prepare('SELECT * FROM social_links WHERE id = ?').get(id) as
      | SocialLink
      | undefined;
    return row ?? null;
  } finally {
    conn.close();
  }
}

export async function deleteSocialLink(id: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn.prepare('DELETE FROM social_links WHERE id = ?').run(id);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}


/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export async function getCategories(): Promise<Category[]> {
  const conn = await getDatabase();
  try {
    return await conn.prepare('SELECT * FROM categories ORDER BY name ASC').all() as Category[];
  } finally {
    conn.close();
  }
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const conn = await getDatabase();
  try {
    return (
      (await conn.prepare('SELECT * FROM categories WHERE slug = ?').get(slug) as
        | Category
        | undefined) ?? null
    );
  } finally {
    conn.close();
  }
}

export async function createCategory(data: Partial<Category>): Promise<Category> {
  const conn = await getDatabase();
  try {
    const id = generateId();
    const payload: Record<string, unknown> = { ...(data as Record<string, unknown>), id };
    const keys = Object.keys(payload);
    await conn
      .prepare(
        `INSERT INTO categories (${keys.join(', ')}) VALUES (${keys
          .map(() => '?')
          .join(', ')})`
      )
      .run(...keys.map((key) => (payload[key] as unknown)));
    return await conn.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Category;
  } finally {
    conn.close();
  }
}

export async function updateCategory(id: string, data: Partial<Category>): Promise<Category | null> {
  const conn = await getDatabase();
  try {
    const keys = Object.keys(data).filter((key) => key !== 'id');
    if (keys.length > 0) {
      const setClause = keys.map((key) => `${key} = ?`).join(', ');
      await conn
        .prepare(
          `UPDATE categories SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        )
        .run(...keys.map((key) => (data as Record<string, unknown>)[key]), id);
    }
    const row = await conn.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
      | Category
      | undefined;
    return row ?? null;
  } finally {
    conn.close();
  }
}

export async function deleteCategory(id: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

/* ------------------------------------------------------------------ */
/* Site settings                                                       */
/* ------------------------------------------------------------------ */

export async function getSetting(key: string): Promise<string | null> {
  const conn = await getDatabase();
  try {
    const row = await conn.prepare('SELECT value FROM site_settings WHERE key = ?').get(key) as
      | { value: string | null }
      | undefined;
    return row?.value ?? null;
  } finally {
    conn.close();
  }
}

export async function getAllSettings(): Promise<SiteSetting[]> {
  const conn = await getDatabase();
  try {
    return await conn.prepare('SELECT * FROM site_settings ORDER BY key ASC').all() as SiteSetting[];
  } finally {
    conn.close();
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  const conn = await getDatabase();
  try {
    await conn
      .prepare(
        `INSERT INTO site_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
      )
      .run(key, value);
  } finally {
    conn.close();
  }
}


/* ------------------------------------------------------------------ */
/* Comments                                                           */
/* ------------------------------------------------------------------ */

export async function getCommentsByPost(postId: string, approvedOnly = true): Promise<Comment[]> {
  const conn = await getDatabase();
  try {
    if (approvedOnly) {
      return await conn
        .prepare('SELECT * FROM comments WHERE post_id = ? AND status = ? ORDER BY created_at ASC')
        .all(postId, 'approved') as Comment[];
    }
    if (postId) {
      return await conn
        .prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at DESC')
        .all(postId) as Comment[];
    }
    return await conn
      .prepare('SELECT * FROM comments ORDER BY created_at DESC')
      .all() as Comment[];
  } finally {
    conn.close();
  }
}

export async function getApprovedComments(postId?: string): Promise<Comment[]> {
  const conn = await getDatabase();
  try {
    if (postId) {
      return await conn
        .prepare('SELECT * FROM comments WHERE post_id = ? AND status = ? ORDER BY created_at ASC')
        .all(postId, 'approved') as Comment[];
    }
    return await conn
      .prepare('SELECT * FROM comments WHERE status = ? ORDER BY created_at DESC')
      .all('approved') as Comment[];
  } finally {
    conn.close();
  }
}

export async function getPendingComments(): Promise<Comment[]> {
  const conn = await getDatabase();
  try {
    return await conn
      .prepare('SELECT * FROM comments WHERE status = ? ORDER BY created_at DESC')
      .all('pending') as Comment[];
  } finally {
    conn.close();
  }
}

export async function createComment(data: {
  post_id: string;
  author_name: string;
  author_email: string;
  content: string;
  ip_address?: string | null;
  user_agent?: string | null;
}): Promise<Comment> {
  const conn = await getDatabase();
  try {
    const id = generateId();
    await conn
      .prepare(
        `INSERT INTO comments (id, post_id, author_name, author_email, content, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        data.post_id,
        data.author_name,
        data.author_email,
        data.content,
        data.ip_address ?? null,
        data.user_agent ?? null
      );
    const row = await conn.prepare('SELECT * FROM comments WHERE id = ?').get(id) as Comment;
    return row;
  } finally {
    conn.close();
  }
}

export async function updateCommentStatus(id: string, status: 'approved' | 'rejected'): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn
      .prepare('UPDATE comments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(status, id);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

export async function deleteComment(id: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn.prepare('DELETE FROM comments WHERE id = ?').run(id);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

/* ------------------------------------------------------------------ */
/* Newsletter                                                         */
/* ------------------------------------------------------------------ */

export async function subscribeNewsletter(email: string, source = 'website'): Promise<NewsletterSubscriber> {
  const conn = await getDatabase();
  try {
    const id = generateId();
    await conn
      .prepare(
        `INSERT INTO newsletter_subscribers (id, email, source)
         VALUES (?, ?, ?)
         ON CONFLICT(email) DO UPDATE SET status = 'active', source = excluded.source, subscribed_at = CURRENT_TIMESTAMP, unsubscribed_at = NULL`
      )
      .run(id, email, source);
    const row = await conn
      .prepare('SELECT * FROM newsletter_subscribers WHERE email = ?')
      .get(email) as NewsletterSubscriber;
    return row;
  } finally {
    conn.close();
  }
}

export async function getNewsletterSubscribers(status?: string): Promise<NewsletterSubscriber[]> {
  const conn = await getDatabase();
  try {
    return status
      ? await conn
          .prepare(
            'SELECT * FROM newsletter_subscribers WHERE status = ? ORDER BY subscribed_at DESC'
          )
          .all(status) as NewsletterSubscriber[]
      : await conn
          .prepare('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC')
          .all() as NewsletterSubscriber[];
  } finally {
    conn.close();
  }
}

export async function deleteNewsletterSubscriber(email: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn.prepare('DELETE FROM newsletter_subscribers WHERE email = ?').run(email);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

export async function unsubscribeNewsletter(email: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    const result = await conn
      .prepare(
        'UPDATE newsletter_subscribers SET status = ?, unsubscribed_at = CURRENT_TIMESTAMP WHERE email = ?'
      )
      .run('unsubscribed', email);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

/* ------------------------------------------------------------------ */
/* Navigation items                                                   */
/* ------------------------------------------------------------------ */

async function ensureNavItemsTable(conn: ReturnType<typeof getDatabase>): Promise<void> {
  // Safe, idempotent production migration: older Turso databases may predate CMS navigation.
  // Execute each DDL statement through prepare().run() so Turso receives it as a
  // single statement before any navigation SELECT is attempted.
  await conn.prepare(`
    CREATE TABLE IF NOT EXISTS nav_items (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      is_visible INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await conn.prepare(`
    CREATE INDEX IF NOT EXISTS idx_nav_items_visible
    ON nav_items (is_visible, sort_order)
  `).run();

  // A newly-created CMS navigation table must contain the same safe defaults
  // used by the public header fallback. Never overwrite a user's saved menu.
  const countRows = await executePrimary('SELECT COUNT(*) AS count FROM nav_items');
  const countRow = countRows[0] as { count?: number } | undefined;
  if (Number(countRow?.count ?? 0) === 0) {
    const defaults = [
      ['default-home', 'Home', '/', 0],
      ['default-journey', 'Journey', '/journey', 1],
      ['default-projects', 'Projects', '/projects', 2],
      ['default-blog', 'Journal', '/blog', 3],
      ['default-contact', 'Contact', '/contact', 4],
    ] as const;
    for (const [id, label, url, sortOrder] of defaults) {
      await conn.prepare(
        `INSERT INTO nav_items (id, label, url, sort_order, is_visible)
         VALUES (?, ?, ?, ?, 1)
         ON CONFLICT(id) DO NOTHING`
      ).run(id, label, url, sortOrder);
    }
  }

  // One-time Books navigation migration. Respect future visibility edits in the admin menu.
  const booksNavMigration = await conn
    .prepare("SELECT value FROM site_settings WHERE key = 'books_nav_migration_v2' LIMIT 1")
    .get();
  if (!booksNavMigration) {
    const existingBooksLink = await conn
      .prepare("SELECT id FROM nav_items WHERE url = '/books' LIMIT 1")
      .get() as { id: string } | undefined;
    if (existingBooksLink) {
      await conn.prepare(
        'UPDATE nav_items SET is_visible = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).run(existingBooksLink.id);
    } else {
      const maxRows = await executePrimary('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM nav_items');
      const maxOrder = Number((maxRows[0] as { max_order?: number } | undefined)?.max_order ?? 0);
      await conn.prepare(
        `INSERT INTO nav_items (id, label, url, sort_order, is_visible)
         VALUES ('default-books', 'Books', '/books', ?, 1)
         ON CONFLICT(id) DO NOTHING`
      ).run(maxOrder + 1);
    }
    await conn.prepare(
      `INSERT INTO site_settings (key, value, category)
       VALUES ('books_nav_migration_v2', '1', 'general')
       ON CONFLICT(key) DO NOTHING`
    ).run();
  }
}

export interface NavItem {
  id: string;
  label: string;
  url: string;
  sort_order: number;
  is_visible: number;
  created_at: string;
  updated_at: string;
}

export async function getNavItems(visibleOnly = true): Promise<NavItem[]> {
  const fallbackItems: NavItem[] = [
    { id: 'default-home', label: 'Home', url: '/', sort_order: 0, is_visible: 1, created_at: '', updated_at: '' },
    { id: 'default-journey', label: 'Journey', url: '/journey', sort_order: 1, is_visible: 1, created_at: '', updated_at: '' },
    { id: 'default-projects', label: 'Projects', url: '/projects', sort_order: 2, is_visible: 1, created_at: '', updated_at: '' },
    { id: 'default-blog', label: 'Journal', url: '/blog', sort_order: 3, is_visible: 1, created_at: '', updated_at: '' },
    { id: 'default-books', label: 'Books', url: '/books', sort_order: 4, is_visible: 1, created_at: '', updated_at: '' },
    { id: 'default-contact', label: 'Contact', url: '/contact', sort_order: 5, is_visible: 1, created_at: '', updated_at: '' },
  ];
  const conn = await getDatabase();
  try {
    await ensureNavItemsTable(conn);
    const sql = visibleOnly
      ? 'SELECT * FROM nav_items WHERE is_visible = 1 ORDER BY sort_order ASC, label ASC'
      : 'SELECT * FROM nav_items ORDER BY sort_order ASC, label ASC';
    return await executePrimary(sql) as NavItem[];
  } catch (error) {
    // A missing CMS navigation table must never take the entire public site offline.
    console.error('[navigation] Falling back to built-in navigation because the CMS table is unavailable.', error);
    return visibleOnly ? fallbackItems : fallbackItems;
  } finally {
    conn.close();
  }
}

export async function getNavItem(id: string): Promise<NavItem | null> {
  const conn = await getDatabase();
  try {
    await ensureNavItemsTable(conn);
    const rows = await executePrimary('SELECT * FROM nav_items WHERE id = ?', [id]);
    return (rows[0] as NavItem | undefined) ?? null;
  } finally {
    conn.close();
  }
}

export async function createNavItem(data: {
  label: string;
  url: string;
  sort_order?: number;
  is_visible?: boolean;
}): Promise<NavItem> {
  const conn = await getDatabase();
  try {
    await ensureNavItemsTable(conn);
    const id = generateId();
    await conn
      .prepare(
        `INSERT INTO nav_items (id, label, url, sort_order, is_visible)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        id,
        data.label,
        data.url,
        data.sort_order ?? 0,
        data.is_visible ?? true ? 1 : 0
      );
    const row = await getNavItem(id);
    if (!row) throw new Error('Failed to create nav item');
    return row;
  } finally {
    conn.close();
  }
}

export async function updateNavItem(
  id: string,
  data: Partial<{ label: string; url: string; sort_order: number; is_visible: boolean }>
): Promise<NavItem | null> {
  const conn = await getDatabase();
  try {
    await ensureNavItemsTable(conn);
    const setFields: string[] = [];
    const setValues: unknown[] = [];

    if (data.label !== undefined) {
      setFields.push('label = ?');
      setValues.push(data.label);
    }
    if (data.url !== undefined) {
      setFields.push('url = ?');
      setValues.push(data.url);
    }
    if (data.sort_order !== undefined) {
      setFields.push('sort_order = ?');
      setValues.push(data.sort_order);
    }
    if (data.is_visible !== undefined) {
      setFields.push('is_visible = ?');
      setValues.push(data.is_visible ? 1 : 0);
    }

    if (setFields.length > 0) {
      setFields.push('updated_at = CURRENT_TIMESTAMP');
      await conn
        .prepare(`UPDATE nav_items SET ${setFields.join(', ')} WHERE id = ?`)
        .run(...setValues, id);
    }

    return await getNavItem(id);
  } finally {
    conn.close();
  }
}

export async function deleteNavItem(id: string): Promise<boolean> {
  const conn = await getDatabase();
  try {
    await ensureNavItemsTable(conn);
    const result = await conn.prepare('DELETE FROM nav_items WHERE id = ?').run(id);
    return result.changes > 0;
  } finally {
    conn.close();
  }
}

/* ------------------------------------------------------------------ */
/* CMS page metadata and content blocks                               */
/* ------------------------------------------------------------------ */

interface CtaBandConfig {
  heading: string;
  description: string;
}

export async function getCtaBandConfig(): Promise<CtaBandConfig> {
  const conn = await getDatabase();
  try {
    const heading = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'cta_band_heading'")
      .get() as { value: string | null } | undefined;
    const description = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'cta_band_description'")
      .get() as { value: string | null } | undefined;

    return {
      heading: heading?.value ?? 'Have an idea worth building?',
      description:
        description?.value ??
        "I'm always up for collaborating on meaningful products, mentoring early builders, or simply talking about what it takes to ship.",
    };
  } finally {
    conn.close();
  }
}

export async function setCtaBandConfig(config: {
  heading: string;
  description: string;
}): Promise<void> {
  await executeTransaction([
    {
      sql: `INSERT INTO site_settings (key, value) VALUES ('cta_band_heading', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
      params: [config.heading],
    },
    {
      sql: `INSERT INTO site_settings (key, value) VALUES ('cta_band_description', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
      params: [config.description],
    },
  ]);
}

interface FooterExploreLink {
  href: string;
  label: string;
}

export async function getFooterExploreLinks(): Promise<FooterExploreLink[]> {
  const conn = await getDatabase();
  try {
    const row = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'footer_explore_links'")
      .get() as { value: string | null } | undefined;

    if (!row?.value) {
      return [
        { href: '/projects', label: 'Projects' },
        { href: '/journey', label: 'Journey' },
        { href: '/blog', label: 'Journal' },
        { href: '/books', label: 'Books' },
        { href: '/contact', label: 'Contact' },
      ];
    }

    try {
      return JSON.parse(row.value) as FooterExploreLink[];
    } catch {
      return [
        { href: '/projects', label: 'Projects' },
        { href: '/journey', label: 'Journey' },
        { href: '/blog', label: 'Journal' },
        { href: '/books', label: 'Books' },
        { href: '/contact', label: 'Contact' },
      ];
    }
  } finally {
    conn.close();
  }
}

export async function setFooterExploreLinks(links: FooterExploreLink[]): Promise<void> {
  const conn = await getDatabase();
  try {
    await conn
      .prepare(
        `INSERT INTO site_settings (key, value) VALUES ('footer_explore_links', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
      )
      .run(JSON.stringify(links));
  } finally {
    conn.close();
  }
}

interface PageMetadata {
  eyebrow: string;
  title: string;
  description: string;
}

const PAGE_META_DEFAULTS: Record<string, PageMetadata> = {
  about: {
    eyebrow: 'About',
    title: '',
    description: '',
  },
  support: {
    eyebrow: 'Support',
    title: 'Support Mesca CL',
    description: 'If my work has been useful to you, consider supporting the build. Contributions help fund hardware, hosting, and time spent writing and sharing openly.',
  },
  blog: {
    eyebrow: 'Writing',
    title: 'Blog & field notes',
    description:
      'Long-form articles, quick gists, and honest notes from the build. New posts when there is something worth saying.',
  },
  projects: {
    eyebrow: 'Portfolio',
    title: 'Projects & builds',
    description:
      "Everything I've designed, built, and shipped — plus the things still taking shape.",
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Reach Out to ME',
    description:
      "If it's for Collaborations, mentorship, freelance work, or just a conversation about what we can or will do. Be it ANYTHING — my inbox is open.",
  },
  journey: {
    eyebrow: 'Journey',
    title: 'The road so far',
    description:
      'Not a highlight reel — the actual sequence of things built, learned, and occasionally broken along the way.',
  },
  books: {
    eyebrow: 'Books',
    title: 'Books & longer works',
    description: 'Books, longer-form projects and ideas worth spending more time with.',
  },
};

export async function getPageMetadata(page: 'about' | 'support' | 'blog' | 'projects' | 'contact' | 'journey' | 'books'): Promise<PageMetadata> {
  const conn = await getDatabase();
  try {
    const defaults = PAGE_META_DEFAULTS[page];
    const eyebrow = await conn
      .prepare("SELECT value FROM site_settings WHERE key = ?")
      .get(`${page}_eyebrow`) as { value: string | null } | undefined;
    const title = await conn
      .prepare("SELECT value FROM site_settings WHERE key = ?")
      .get(`${page}_title`) as { value: string | null } | undefined;
    const description = await conn
      .prepare("SELECT value FROM site_settings WHERE key = ?")
      .get(`${page}_description`) as { value: string | null } | undefined;

    return {
      eyebrow: eyebrow?.value ?? defaults.eyebrow,
      title: title?.value ?? defaults.title,
      description: description?.value ?? defaults.description,
    };
  } finally {
    conn.close();
  }
}

export async function setPageMetadata(
  page: 'about' | 'support' | 'blog' | 'projects' | 'contact' | 'journey' | 'books',
  metadata: Partial<PageMetadata>
): Promise<void> {
  const statements: Array<{ sql: string; params: unknown[] }> = [];
  const upsert = `INSERT INTO site_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`;
  if (metadata.eyebrow !== undefined) statements.push({ sql: upsert, params: [`${page}_eyebrow`, metadata.eyebrow] });
  if (metadata.title !== undefined) statements.push({ sql: upsert, params: [`${page}_title`, metadata.title] });
  if (metadata.description !== undefined) statements.push({ sql: upsert, params: [`${page}_description`, metadata.description] });
  if (statements.length) await executeTransaction(statements);
}

export async function getContactResponseTime(): Promise<string> {
  const conn = await getDatabase();
  try {
    const row = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'contact_response_time'")
      .get() as { value: string | null } | undefined;
    return row?.value ?? 'Usually within 2–3 days';
  } finally {
    conn.close();
  }
}

export type HomepageSectionKey = 'featured_work' | 'now_building' | 'journey_preview' | 'latest_writing';

export interface HomepageSectionCopy {
  eyebrow: string;
  title: string;
  description: string;
}

export type HomepageSectionCopyMap = Record<HomepageSectionKey, HomepageSectionCopy>;

const HOMEPAGE_SECTION_DEFAULTS: HomepageSectionCopyMap = {
  featured_work: {
    eyebrow: 'Featured work',
    title: "Projects I'm proud of",
    description: "A selection of things I've designed, built, and shipped — from idea to production.",
  },
  now_building: {
    eyebrow: 'Now',
    title: "What I'm building right now",
    description: 'A live snapshot of my current focus, updated as things progress.',
  },
  journey_preview: {
    eyebrow: 'Journey',
    title: 'The path so far',
    description: 'Every project, every setback, every leap forward — documented in public.',
  },
  latest_writing: {
    eyebrow: 'Writing',
    title: 'Latest from the blog',
    description: 'Notes on building, learning, and the lessons nobody tells you about starting out.',
  },
};

const HOMEPAGE_SECTION_SETTING_KEYS: Record<HomepageSectionKey, string> = {
  featured_work: 'homepage_featured_work',
  now_building: 'homepage_now_building',
  journey_preview: 'homepage_journey_preview',
  latest_writing: 'homepage_latest_writing',
};

export async function getHomepageSectionCopy(): Promise<HomepageSectionCopyMap> {
  const rows = await getAllSettings();
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const result = {} as HomepageSectionCopyMap;
  for (const key of Object.keys(HOMEPAGE_SECTION_DEFAULTS) as HomepageSectionKey[]) {
    const prefix = HOMEPAGE_SECTION_SETTING_KEYS[key];
    const defaults = HOMEPAGE_SECTION_DEFAULTS[key];
    result[key] = {
      eyebrow: values.get(`${prefix}_eyebrow`) ?? defaults.eyebrow,
      title: values.get(`${prefix}_title`) ?? defaults.title,
      description: values.get(`${prefix}_description`) ?? defaults.description,
    };
  }
  return result;
}

export async function setHomepageSectionCopy(
  key: HomepageSectionKey,
  copy: Partial<HomepageSectionCopy>
): Promise<void> {
  const prefix = HOMEPAGE_SECTION_SETTING_KEYS[key];
  const upsert = `INSERT INTO site_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`;
  const statements: Array<{ sql: string; params: unknown[] }> = [];
  if (copy.eyebrow !== undefined) statements.push({ sql: upsert, params: [`${prefix}_eyebrow`, copy.eyebrow] });
  if (copy.title !== undefined) statements.push({ sql: upsert, params: [`${prefix}_title`, copy.title] });
  if (copy.description !== undefined) statements.push({ sql: upsert, params: [`${prefix}_description`, copy.description] });
  if (statements.length) await executeTransaction(statements);
}

export interface HomepageMetadata {
  eyebrow: string;
  title: string;
  description: string;
}

const HOMEPAGE_META_DEFAULTS: HomepageMetadata = {
  eyebrow: 'Builder · Engineer · Founder',
  title: "I'm here to build the future.",
  description: 'A personal space documenting what I am learning, building, creating, and discovering as I grow into adulthood.'
};

export async function getHomepageMetadata(): Promise<HomepageMetadata> {
  const conn = await getDatabase();
  try {
    const eyebrow = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'homepage_eyebrow'")
      .get() as { value: string | null } | undefined;
    const title = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'homepage_title'")
      .get() as { value: string | null } | undefined;
    const description = await conn
      .prepare("SELECT value FROM site_settings WHERE key = 'homepage_description'")
      .get() as { value: string | null } | undefined;

    return {
      eyebrow: eyebrow?.value ?? HOMEPAGE_META_DEFAULTS.eyebrow,
      title: !title?.value || title.value === 'Mesca CL - Portfolio & Projects' || title.value === 'Building a life of purpose, one chapter at a time.' ? HOMEPAGE_META_DEFAULTS.title : title.value,
      description: !description?.value || description.value === 'Building the future, one project at a time. Showcasing designed, built, and shipped work.' ? HOMEPAGE_META_DEFAULTS.description : description.value,
    };
  } finally {
    conn.close();
  }
}

export async function setHomepageMetadata(metadata: Partial<HomepageMetadata>): Promise<void> {
  const statements: Array<{ sql: string; params: unknown[] }> = [];
  const upsert = `INSERT INTO site_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`;
  if (metadata.eyebrow !== undefined) statements.push({ sql: upsert, params: ['homepage_eyebrow', metadata.eyebrow] });
  if (metadata.title !== undefined) statements.push({ sql: upsert, params: ['homepage_title', metadata.title] });
  if (metadata.description !== undefined) statements.push({ sql: upsert, params: ['homepage_description', metadata.description] });
  if (statements.length) await executeTransaction(statements);
}

export async function setContactResponseTime(time: string): Promise<void> {
  const conn = await getDatabase();
  try {
    await conn
      .prepare(
        `INSERT INTO site_settings (key, value) VALUES ('contact_response_time', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
      )
      .run(time);
  } finally {
    conn.close();
  }
}


