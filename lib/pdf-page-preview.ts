import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface PdfPreviewResult {
  bytes: Uint8Array;
  sourcePageCount: number;
  previewPageCount: number;
}

export interface PdfPreviewGateCopy {
  heading?: string | null;
  message?: string | null;
  buttonLabel?: string | null;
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

function wrapText(text: string, font: Awaited<ReturnType<PDFDocument['embedFont']>>, size: number, maxWidth: number, maxLines: number): string[] {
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
 * The final preview page receives a soft fade and publisher-customizable
 * lock copy, all stamped into the PDF itself. Later source pages are omitted.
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
  const bodySize = Math.max(7.5, Math.min(9, width * 0.015));
  const labelSize = Math.max(7, bodySize * 0.82);
  const label = 'FREE PREVIEW ENDS HERE';
  const title = pdfSafeText(gateCopy.heading?.trim() || 'There is more to this story.', 90);
  const message = pdfSafeText(
    gateCopy.message?.trim() || 'Unlock the complete book to explore the remaining chapters, ideas and practical insights.',
    420,
  );
  const button = pdfSafeText(gateCopy.buttonLabel?.trim() || 'Unlock the complete book', 70);
  const textWidth = width * 0.84;
  const messageLines = wrapText(message, regular, bodySize, textWidth, 4);
  const buttonLines = wrapText(button, bold, bodySize * 0.92, textWidth, 1);

  finalPage.drawText(label, {
    x: (width - bold.widthOfTextAtSize(label, labelSize)) / 2,
    y: fadeHeight * 0.78,
    size: labelSize,
    font: bold,
    color: rgb(0.36, 0.36, 0.36),
  });
  finalPage.drawText(title, {
    x: (width - bold.widthOfTextAtSize(title, titleSize)) / 2,
    y: fadeHeight * 0.61,
    size: titleSize,
    font: bold,
    color: rgb(0.12, 0.12, 0.12),
  });

  const lineHeight = bodySize * 1.35;
  const messageStartY = fadeHeight * 0.43 + ((messageLines.length - 1) * lineHeight) / 2;
  messageLines.forEach((line, index) => {
    finalPage.drawText(line, {
      x: (width - regular.widthOfTextAtSize(line, bodySize)) / 2,
      y: messageStartY - index * lineHeight,
      size: bodySize,
      font: regular,
      color: rgb(0.28, 0.28, 0.28),
    });
  });

  const buttonText = buttonLines[0] || 'Unlock the complete book';
  finalPage.drawText(buttonText, {
    x: (width - bold.widthOfTextAtSize(buttonText, bodySize * 0.92)) / 2,
    y: fadeHeight * 0.15,
    size: bodySize * 0.92,
    font: bold,
    color: rgb(0.16, 0.16, 0.16),
  });

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
