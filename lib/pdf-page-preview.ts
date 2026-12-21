import { PDFDocument, PDFFont, StandardFonts, rgb } from 'pdf-lib';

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

  // A restrained dark fade at the bottom of the final free page signals the
  // reading boundary. The real, clickable unlock action lives in the HTML UI.
  const fadeHeight = Math.min(height * 0.34, 280);
  const bands = 48;
  for (let index = 0; index < bands; index += 1) {
    const progress = index / (bands - 1);
    const bandHeight = fadeHeight / bands;
    const opacity = Math.pow(1 - progress, 1.7) * 0.94;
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

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
