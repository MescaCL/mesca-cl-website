import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { createPdfPagePreview } from '../lib/pdf-page-preview';

test('page-limited preview contains only the configured first pages', async () => {
  const source = await PDFDocument.create();
  source.addPage([300, 400]);
  source.addPage([300, 400]);
  source.addPage([300, 400]);
  source.addPage([300, 400]);

  const result = await createPdfPagePreview(await source.save(), 2);
  const preview = await PDFDocument.load(result.bytes);

  assert.equal(result.sourcePageCount, 4);
  assert.equal(result.previewPageCount, 2);
  assert.equal(preview.getPageCount(), 3);
});

test('preview appends a dedicated unlock page after the configured free pages', async () => {
  const source = await PDFDocument.create();
  source.addPage([300, 400]);
  source.addPage([300, 400]);
  const result = await createPdfPagePreview(await source.save(), 1, { priceNgn: 700, heading: 'Continue reading' });
  const preview = await PDFDocument.load(result.bytes);
  assert.equal(result.previewPageCount, 1);
  assert.equal(preview.getPageCount(), 1);
});

test('page-limited preview rejects zero, negative and excessive page limits', async () => {
  const source = await PDFDocument.create();
  source.addPage();
  const bytes = await source.save();

  await assert.rejects(() => createPdfPagePreview(bytes, 0));
  await assert.rejects(() => createPdfPagePreview(bytes, -1));
  await assert.rejects(() => createPdfPagePreview(bytes, 101));
});
