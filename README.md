# Mesca CL

The official personal website and publishing archive for **Mesca CL**. It brings together the public profile, projects, journal, books, milestones, contact channels and a private content-management dashboard.

## Current stack

| Layer | Implementation |
| --- | --- |
| Web framework | Next.js 15 App Router |
| Language | TypeScript |
| UI | React 18, Tailwind CSS |
| Database | Turso / libSQL in production; local SQLite for development |
| Authentication | JWT-backed admin sessions in secure, HTTP-only cookies |
| Validation | Zod |
| Public media | Vercel Blob, with Cloudinary/R2 compatibility in the media layer |
| Private book files | Private Vercel Blob storage |
| Hosting | Vercel |

The production database is the source of truth for editable site content. Do not replace it with a local SQLite file or commit database credentials or database files to Git.

## Requirements

- Node.js 22.x
- npm 10+

## Local development

```bash
npm ci
cp .env.example .env.local
```

Set the required local values in `.env.local`. For a first-time local database:

```bash
npm run db:setup
npm run db:seed
npm run admin:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The admin dashboard is at [http://localhost:3000/admin/login](http://localhost:3000/admin/login).

`admin:setup` creates or resets the local admin account and asks for the password interactively. Do not put the password in source control or a chat message.

## Environment configuration

Configure secrets in the hosting provider's environment settings. Never commit `.env.local`, tokens, database credentials, admin passwords or private book files.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical public website URL |
| `ADMIN_EMAIL` | Admin account email |
| `JWT_SECRET` | High-entropy signing secret for admin sessions |
| `TURSO_DATABASE_URL` | Production Turso/libSQL database URL |
| `TURSO_AUTH_TOKEN` | Production Turso/libSQL authentication token |
| `PUBLIC_BLOB_READ_WRITE_TOKEN` | Public CMS media storage |
| `BLOB_READ_WRITE_TOKEN` | Private book-file storage |
| `RESEND_API_KEY` | Optional transactional email provider credential |
| `RESEND_FROM_EMAIL` | Verified sender identity used by Resend |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional Cloudinary media integration |
| `CONTACT_EMAIL` | Public contact destination |

Newsletter confirmation and campaign email delivery require both Resend variables and a sender identity verified with the provider. The application intentionally reports email delivery as unavailable when these credentials are absent; it does not claim that an email was sent.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development |
| `npm run build` | Build the production application |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run integrity:check` | Check database tables, media references and row counts |
| `npm run db:backup` | Back up the configured database |
| `npm run db:migrate:turso` | Migrate local SQLite data to Turso |
| `npm run media:migrate:r2` | Migrate supported media assets to R2 |

The production build's prebuild step applies the repository's additive production schema migration and verifies public/private Blob storage. Run production deployments through the configured hosting project so the correct production environment is available. Do not run production migrations against a database unless the target and backup have been verified.

## Deployment and CI

The repository's GitHub Actions quality workflow runs on pushes to `main` and pull requests targeting `main`. It installs from the committed lockfile with `npm ci`, then runs typecheck, lint, unit tests and a production build.

Vercel deployments require the correct project to be linked to this repository and configured with the production environment variables above. A successful GitHub build does not, by itself, prove that a Vercel deployment or an external email provider is configured.

## Security and operational notes

- Admin and state-changing API routes enforce same-origin CSRF checks.
- Admin sessions use secure, HTTP-only cookies in production.
- Production database access must use remote Turso/libSQL credentials; local SQLite is for development and isolated preview builds.
- Public CMS media and private book files use separate Blob storage tokens and access modes.
- Newsletter confirmation is double opt-in. Do not mark a subscriber active until the confirmation flow succeeds.
- Paid book checkout remains separate from book requests and should only be enabled after payment-provider configuration and end-to-end verification.
