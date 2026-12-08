import { PDFDocument } from 'pdf-lib';

export interface PdfPreviewResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  previewPageCount: number;
}

/** Build a new PDF containing only the first configured pages of the source. */
export async function createPdfPagePreview(
  sourceBytes: Uint8Array,
  requestedPages: number,
): Promise<PdfPreviewResult> {
  const pageLimit = Math.floor(requestedPages);
  if (!Number.isSafeInteger(pageLimit) || pageLimit < 1 || pageLimit > 100) {
    throw new Error('Preview page count must be between 1 and 100.');
  }

  const source = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  const sourcePageCount = source.getPageCount();
  if (sourcePageCount < 1) throw new Error('The source PDF contains no pages.');

  const preview = await PDFDocument.create();
  const indices = Array.from({ length: Math.min(pageLimit, sourcePageCount) }, (_, index) => index);
  const pages = await preview.copyPages(source, indices);
  pages.forEach((page) => preview.addPage(page));

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
