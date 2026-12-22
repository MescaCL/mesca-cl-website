import { PDFDocument, PDFName, PDFString, PDFFont, StandardFonts, rgb } from 'pdf-lib';

export interface PdfPreviewResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  previewPageCount: number;
}

export interface PdfPreviewGateCopy {
  heading?: string | null;
  message?: string | null;
  buttonLabel?: string | null;
  priceNgn?: number;
  purchaseUrl?: string;
}

function pdfSafeText(value: string, maxLength: number): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, '')
    .trim()
    .slice(0, maxLength);
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? line + ' ' + word : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.length > lines.join(' ').split(/\s+/).length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.replace(/[. ]+$/, '') + '...';
  }
  return lines;
}

/**
 * Build a new PDF containing only the first configured pages of the source.
 * The final preview page receives a subtle dark fade and a publisher-customizable
 * complete-edition offer with a clickable checkout link. Later source pages are omitted.
 */
export async function createPdfPagePreview(
  sourceBytes: Uint8Array,
  requestedPages: number,
  gateCopy: PdfPreviewGateCopy = {},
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

  // The dark fade is the purchase panel: keep the offer on the final free
  // page itself, rather than adding a separate page after the preview.
  const fadeHeight = Math.min(height * 0.42, 340);
  const bands = 48;
  for (let index = 0; index < bands; index += 1) {
    const progress = index / (bands - 1);
    const bandHeight = fadeHeight / bands;
    const opacity = 0.995 - (progress * 0.18);
    finalPage.drawRectangle({
      x: 0,
      y: index * bandHeight,
      width,
      height: bandHeight + 0.6,
      color: rgb(0.025, 0.018, 0.055),
      opacity,
      borderWidth: 0,
    });
  }

  const regular = await preview.embedFont(StandardFonts.Helvetica);
  const bold = await preview.embedFont(StandardFonts.HelveticaBold);
  const title = pdfSafeText(gateCopy.heading || 'You’ve only seen the beginning.', 90);
  const message = pdfSafeText(gateCopy.message || 'The ideas that make this book worth keeping are still ahead. Unlock the complete edition to discover every remaining chapter, the deeper lessons and practical insights - and return to the full book whenever you need it.', 150);
  const cta = pdfSafeText(gateCopy.buttonLabel || 'UNLOCK THE COMPLETE BOOK', 60);
  const price = Number(gateCopy.priceNgn) > 0
    ? 'NGN ' + Math.round(Number(gateCopy.priceNgn)).toLocaleString('en-NG')
    : 'UNLOCK FULL EDITION';

  const margin = Math.max(22, width * 0.075);
  const titleSize = Math.max(11, Math.min(18, width * 0.045));
  const bodySize = Math.max(7, Math.min(10, width * 0.024));
  const titleY = Math.max(70, fadeHeight * 0.70);
  finalPage.drawText(title, {
    x: margin, y: titleY, size: titleSize, font: bold,
    color: rgb(0.99, 0.97, 1), maxWidth: width - margin * 2,
  });
  const messageLines = wrapText(message, regular, bodySize, width - margin * 2, 2);
  let messageY = titleY - titleSize - 9;
  for (const line of messageLines) {
    finalPage.drawText(line, {
      x: margin, y: messageY, size: bodySize, font: regular,
      color: rgb(0.83, 0.80, 0.90),
    });
    messageY -= bodySize + 3;
  }

  const buttonHeight = Math.max(58, Math.min(76, fadeHeight * 0.34));
  const buttonY = Math.max(12, fadeHeight * 0.10);
  const buttonWidth = width - margin * 2;
  finalPage.drawRectangle({
    x: margin, y: buttonY, width: buttonWidth, height: buttonHeight,
    color: rgb(0.72, 0.56, 0.98), borderWidth: 0,
  });
  finalPage.drawText(price, {
    x: margin + 12, y: buttonY + buttonHeight * 0.58,
    size: Math.max(11, Math.min(15, width * 0.038)), font: bold,
    color: rgb(0.09, 0.04, 0.16),
  });
  finalPage.drawText(cta.toUpperCase(), {
    x: margin + 12, y: buttonY + buttonHeight * 0.22,
    size: Math.max(9, Math.min(12, width * 0.03)), font: bold,
    color: rgb(0.04, 0.02, 0.08),
  });

  // The offer button opens this book's own checkout page.
  const purchaseUrl = gateCopy.purchaseUrl?.trim();
  if (purchaseUrl) {
    const linkAnnotation = preview.context.register(preview.context.obj({
      Type: PDFName.of('Annot'),
      Subtype: PDFName.of('Link'),
      Rect: [margin, buttonY, width - margin, buttonY + buttonHeight],
      Border: [0, 0, 0],
      A: { S: PDFName.of('URI'), URI: PDFString.of(purchaseUrl) },
    }));
    finalPage.node.addAnnot(linkAnnotation);
  }

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
