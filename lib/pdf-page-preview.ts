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
 * The final preview page receives a soft fade and publisher-customizable
 * fade at the end of the preview, followed by a dedicated unlock page. Later source pages are omitted.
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

  // Add a complete, intentional call-to-action page inside the PDF so the
  // reader encounters the offer naturally when scrolling past the preview.
  const offerPage = preview.addPage([width, height]);
  const regular = await preview.embedFont(StandardFonts.Helvetica);
  const bold = await preview.embedFont(StandardFonts.HelveticaBold);
  const title = pdfSafeText(gateCopy.heading || 'Continue with the complete book.', 110);
  const message = pdfSafeText(gateCopy.message || 'The preview ends here. Unlock the complete digital edition and keep reading.', 260);
  const cta = pdfSafeText(gateCopy.buttonLabel || 'GET THE COMPLETE E-BOOK', 70);
  const price = Number(gateCopy.priceNgn) > 0 ? `ONLY N${Math.round(Number(gateCopy.priceNgn)).toLocaleString('en-NG')}` : 'UNLOCK THE COMPLETE EDITION';
  offerPage.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.025, 0.018, 0.055) });
  offerPage.drawRectangle({ x: 0, y: height * 0.78, width, height: height * 0.22, color: rgb(0.20, 0.10, 0.36), opacity: 0.55 });
  offerPage.drawText('MESCA CL  /  COMPLETE DIGITAL EDITION', { x: 42, y: height - 58, size: 9, font: bold, color: rgb(0.78, 0.65, 1), characterSpacing: 1.5 });
  const titleLines = wrapText(title, bold, Math.min(27, width * 0.055), width - 84, 3);
  let y = height * 0.65;
  for (const line of titleLines) { offerPage.drawText(line, { x: 42, y, size: Math.min(27, width * 0.055), font: bold, color: rgb(0.98, 0.96, 1) }); y -= 38; }
  y -= 10;
  for (const line of wrapText(message, regular, 12, width - 84, 5)) { offerPage.drawText(line, { x: 42, y, size: 12, font: regular, color: rgb(0.78, 0.75, 0.84) }); y -= 21; }
  y -= 24;
  offerPage.drawRectangle({ x: 42, y: y - 22, width: width - 84, height: 58, color: rgb(0.72, 0.56, 0.98), borderWidth: 0 });
  offerPage.drawText(price, { x: 58, y: y + 1, size: 15, font: bold, color: rgb(0.09, 0.04, 0.16) });
  offerPage.drawText(cta.toUpperCase(), { x: 58, y: y - 15, size: 8, font: bold, color: rgb(0.15, 0.08, 0.22) });
  // Make the entire purple offer button an actual PDF hyperlink.
  const purchaseUrl = gateCopy.purchaseUrl?.trim();
  if (purchaseUrl) {
    const linkAnnotation = preview.context.register(preview.context.obj({
      Type: PDFName.of('Annot'),
      Subtype: PDFName.of('Link'),
      Rect: [42, y - 22, width - 42, y + 36],
      Border: [0, 0, 0],
      A: { S: PDFName.of('URI'), URI: PDFString.of(purchaseUrl) },
    }));
    offerPage.node.addAnnot(linkAnnotation);
  }
  offerPage.drawText('Open the book page to order your copy:', { x: 42, y: 92, size: 9, font: regular, color: rgb(0.75, 0.72, 0.82) });
  const url = pdfSafeText(gateCopy.purchaseUrl || '', 180);
  if (url) offerPage.drawText(url, { x: 42, y: 74, size: 8, font: regular, color: rgb(0.79, 0.67, 1), maxWidth: width - 84 });
  offerPage.drawText('Thank you for reading.', { x: 42, y: 42, size: 9, font: regular, color: rgb(0.62, 0.58, 0.70) });

  return {
    bytes: await preview.save(),
    sourcePageCount,
    previewPageCount: pages.length,
  };
}
