import { randomUUID } from 'node:crypto';
import { put, del } from '@vercel/blob';

async function main() {
  if (process.env.VERCEL_ENV !== 'production') {
    console.log('[blob:check] Skipping outside production.');
    return;
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new Error('[blob:check] BLOB_READ_WRITE_TOKEN is required in production.');
  }

  const pathname = `_healthchecks/cms-${randomUUID()}.txt`;
  const blob = await put(pathname, Buffer.from('Mesca CL CMS storage check'), {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'text/plain',
    token,
  });

  await del(blob.url, { token });

  console.log('[blob:check] Production media storage upload and delete verified.', {
    storageHost: new URL(blob.url).host,
  });
}

main().catch((error) => {
  console.error('[blob:check] Production media storage verification failed.', error);
  process.exitCode = 1;
});
