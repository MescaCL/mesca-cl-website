import 'server-only';

/**
 * Paid book commerce stays disabled until private storage is configured and
 * the owner explicitly enables commerce after confirming plan eligibility.
 */
export function isBookCommerceEnabled(): boolean {
  return process.env.BOOK_COMMERCE_ENABLED === 'true' &&
    Boolean(process.env.R2_ACCOUNT_ID?.trim()) &&
    Boolean(process.env.R2_ACCESS_KEY_ID?.trim()) &&
    Boolean(process.env.R2_SECRET_ACCESS_KEY?.trim()) &&
    Boolean(process.env.R2_PRIVATE_BUCKET_NAME?.trim());
}
