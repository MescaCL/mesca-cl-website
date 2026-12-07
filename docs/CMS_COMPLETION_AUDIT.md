# Mesca CL — CMS Completion Audit

Audit branch: `codex/cms-completion-audit`
Baseline: `main` at `f6b7c380bf6366244c733a804120c97002912868`
Date: 2026-12-07

This document records verified code-level gaps. It is not a claim that the website has been completed or deployed.

## Confirmed gaps from source inspection

### Newsletter
- `POST /api/newsletter` currently stores a subscriber and returns “Subscribed successfully.”
- There is no double-opt-in confirmation flow in the inspected route.
- The public newsletter form immediately tells the visitor they are subscribed.
- No email delivery provider or send-newsletter action was found in the inspected newsletter route/admin page.
- Admin page lists subscribers and status, but does not provide a campaign composer or send workflow.
- Required: confirmation tokens, expiry, unsubscribe token/link, consent timestamps, provider integration, delivery logs, test mode, and an explicit per-post “email subscribers” action. Do not send email merely because a post is published.

### Analytics
- `GET /api/analytics` currently supports all-time counts grouped by path only.
- It has no date-range parameters, daily series, unique visitor measure, referrer/device breakdown or timezone-aware filtering.
- `page_views` currently stores path and timestamps while writing placeholder values for user-agent/IP; it therefore cannot support real referrer/device reporting or reliable unique visitors.
- Required: define privacy-conscious metrics, add date filters (Today, Yesterday, 7/30 days, month/year, custom range) using Africa/Lagos boundaries, and show accurate labels distinguishing page views from visitors. Do not invent unique visitor counts from aggregate page views.

### Support
- A public Support page and admin Support Campaigns CRUD already exist.
- Existing campaign schema only stores one currency and a small set of bank fields (account holder, bank name, account number, instructions).
- There is no contribution/submission table or public receipt-confirmation workflow in the inspected schema/routes.
- There is no admin contribution inbox, private receipt storage workflow, duplicate-reference handling, or manual verification state.
- Required: separate per-currency payment methods, bank-field configuration (NGN, USD, GBP, EUR), support submissions, private receipt storage, duplicate checks, rate limits, pending/confirmed/rejected states, audit trail, and campaign totals calculated only from confirmed contributions. Never treat an uploaded receipt as proof of cleared funds.

### Contact
- Contact form submissions are persisted in the database and rate-limited.
- The inspected contact route does not send an email notification; it only persists the submission and returns a success message.
- Required: route notification to mescacl@gmail.com through a verified email provider, with retry/error handling and admin inbox remaining the source of truth. Avoid falsely telling a visitor an email was sent when only database persistence succeeded.

### Contact CTA
- A floating contact control exists, but it is controlled by the profile's call/WhatsApp visibility flags and is not equivalent to the “Have an idea worth building? Let's talk” CTA.
- Required: inspect all public page layouts and restore a prominent, CMS-configurable Let's Talk CTA with a working contact destination.

## Delivery rules

1. Preserve the production database and existing published content. Back up before schema changes.
2. All new admin APIs must require admin authentication and CSRF protection for writes.
3. Never expose bank details configuration, supporter email addresses, receipt URLs, subscriber lists, or contact submissions publicly.
4. Never mark a contribution confirmed based solely on a receipt upload.
5. Newsletter confirmation and unsubscribe must be real, tested email workflows.
6. Use idempotent migrations and test both fresh/preview and production-compatible schemas.
7. Build and test in this branch; open a PR for review. Deploy only after checks pass and Vercel production access is verified.
8. Mark each item complete only after testing the real persisted workflow, not merely checking that the page returns HTTP 200.

## Next implementation sequence

1. Confirm Vercel project/deployment access and inspect current production environment variables without exposing secret values.
2. Confirm email provider choice/configuration and persistent object storage availability.
3. Implement contact email notifications and newsletter double opt-in/unsubscribe/campaign sending.
4. Implement analytics date filters with clearly defined privacy-safe metrics.
5. Implement contribution schema, currency payment methods and private receipt verification.
6. Restore/configure Let's Talk CTA and consolidate public contact email to mescacl@gmail.com.
7. Run migrations, typecheck, lint, tests, production build, browser workflows and production smoke checks.
