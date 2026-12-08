import 'server-only';

import { randomUUID } from 'node:crypto';

export function getPrivateBookStorageToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) throw new Error('Missing required environment variable: BLOB_READ_WRITE_TOKEN');
  return token;
}

export function isPrivateBookStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function createPrivateBookObjectKey(): string {
  return `books/${randomUUID()}.pdf`;
}

export function isValidPrivateBookObjectKey(value: unknown): value is string {
  return typeof value === 'string' && /^books\/[0-9a-f-]{36}\.pdf$/i.test(value);
}
