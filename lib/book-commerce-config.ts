import 'server-only';

import { isPrivateBookStorageConfigured } from '@/lib/private-book-storage';

/**
 * Paid book checkout remains opt-in. Private storage can be configured and
 * tested independently without exposing checkout before commercial hosting
 * and the business payment process are ready.
 */
export { isPrivateBookStorageConfigured };

export function isBookCommerceEnabled(): boolean {
  return process.env.BOOK_COMMERCE_ENABLED === 'true' && isPrivateBookStorageConfigured();
}
