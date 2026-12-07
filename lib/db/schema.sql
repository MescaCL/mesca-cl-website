-- Mesca CL â€” full database schema
-- Applied by `npm run db:setup` (scripts/setup-db.js)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME,
  is_active INTEGER DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS site_settings (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  brand_name TEXT DEFAULT 'Mesca CL',
  full_name TEXT DEFAULT 'Chineke Olisadubem Louis',
  short_bio TEXT,
  full_bio TEXT,
  headline TEXT,
  supporting_statement TEXT,
  email TEXT DEFAULT 'mescacl@gmail.com',
  phone_number TEXT DEFAULT '+2349131120763',
  whatsapp_number TEXT DEFAULT '+2349131120763',
  call_button_label TEXT DEFAULT 'Call Mesca',
  whatsapp_button_label TEXT DEFAULT 'Chat on WhatsApp',
  call_button_visible INTEGER DEFAULT 1,
  whatsapp_button_visible INTEGER DEFAULT 1,
  whatsapp_preset_message TEXT DEFAULT 'Hello Mesca CL, I found your website and would like to get in touch.',
  profile_image_url TEXT,
  profile_image_alt TEXT,
  hero_eyebrow¶»§q«^