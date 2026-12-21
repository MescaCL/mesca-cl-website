import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface PdfPreviewResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  previewPageCount: number;
}

/**
 * Build a new PDF containing only the first configured pages of the source.
 * The final preview page receives a soft fade and an in-document lock notice,
 * so the boundary is visible inside the PDF reader itself.
 */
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

  const finalPage = preview.getPage(preview.getPageCount() - 1);
  const { width, height } = finalPage.getSize();
  const regular = await preview.embedFont(StandardFonts.Helvetica);
  const bold = await preview.embedFont(StandardFonts.HelveticaBold);

  // Layer translucent white bands to create a gentle fade into the lock notice.
  const fadeHeight = Math.min(height * 0.38, 300);
  const bands = 24;
  for (let index = 0; index < bands; index += 1) {
    const progress = index / (bands - 1);
    const bandHeight = fadeHeight / bands;
    const opacity = 0.025 + Math.pow(1 - progress, 1.65) * 0.94;
    finalPage.drawRectangle({
      x: 0,
      y: index * bandHeight,
      width,
      height: bandHeight + 0.8,
      color: rgb(1, 1, 1),
      opacity,
      borderWidth: 0,
    });
  }

  const titleSize = Math.max(10, Math.min(15, width * 0.025));
  const bodySize = Math.max(8, Math.min(10, width * 0.017));
  const label = 'FREE PREVIEW ENDS HERE';
  const title = 'Unlock the complete book';
  const subtitle = 'Purchase the full edition to continue reading.';

  finalPage.drawText(label, {
    x: (width - bold.widthOfTextAtSize(label, bodySize * 0.9)) / 2,
    y: fadeHeight * 0.48,
    size: bodySize * 0.9,
    font: bold,
    color: rgb(0.36, 0.36, 0.36),
    characterSpacing: 1.1,
  });
  finalPage.drawText(title, {
    x: (width - bold.widthOfTextAtSize(title, titleSize)) / 2,
    y: fadeHeight * 0.32,
    size: titleSize,
    font: bold,
    color: rgb(0.12, 0.12, 0.12),
  });
  finalPage.drawText(subtitle, {
    x: (width - regular.widthOfTextAtSize(subtitle, bodySize)) / 2,
    y: fadeHeight * 0.20,
    size: bodySize,
    font: regular,
    color: rgb(0.32, 0.32, 0.32),
  });

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
