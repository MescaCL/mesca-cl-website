import { randomUUID } from 'node:crypto';
import { put, get, del } from '@vercel/blob';

async function main() {
  const isVercelProduction = process.env.VERCEL_ENV === 'production';
  const isRenderProduction = process.env.RENDER === 'true' &&
    process.env.NODE_ENV === 'production' &&
    process.env.VERCEL_ENV !== 'preview';
  if (!isVercelProduction && !isRenderProduction && process.env.VERIFY_BLOB_STORAGE !== 'true') {
    console.log('[blob:check] Skipping outside production; set VERIFY_BLOB_STORAGE=true for a manual preview verification.');
    return;
  }

  const publicToken = process.env.PUBLIC_BLOB_READ_WRITE_TOKEN?.trim();
  const privateToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!publicToken) {
    throw new Error('[blob:check] PUBLIC_BLOB_READ_WRITE_TOKEN is required for public CMS media.');
  }
  if (!privateToken) {
    throw new Error('[blob:check] BLOB_READ_WRITE_TOKEN is required for private book storage.');
  }

  const suffix = randomUUID();
  const publicPath = `_healthchecks/cms-${suffix}.txt`;
  const publicBlob = await put(publicPath, Buffer.from('Mesca CL public media storage check'), {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'text/plain',
    token: publicToken,
  });
  await del(publicBlob.url, { token: publicToken });

  const privatePath = `_healthchecks/books-${suffix}.txt`;
  const privateBlob = await put(privatePath, Buffer.from('Mesca CL private book storage check'), {
    access: 'private',
    addRandomSuffix: false,
    contentType: 'text/plain',
    token: privateToken,
  });
  try {
    const result = await get(privateBlob.pathname, { access: 'private', token: privateToken, useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) {
      throw new Error('Private Blob read-back did not return the uploaded test object.');
    }
    const text = await new Response(result.stream).text();
    if (text !== 'Mesca CL private book storage check') {
      throw new Error('Private Blob read-back content did not match the uploaded test object.');
    }
  } finally {
    await del(privateBlob.url, { token: privateToken });
  }

  console.log('[blob:check] Public CMS media and private book storage upload/read/delete verified.', {
    publicStorageHost: new URL(publicBlob.url).host,
    privateStorageHost: new URL(privateBlob.url).host,
  });
}

main().catch((error) => {
  console.error('[blob:check] Production storage verification failed.', error);
  process.exitCode = 1;
});
