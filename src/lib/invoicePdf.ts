import { jsPDF } from 'jspdf';
import {
  formatDisplayDate,
  formatQty,
  formatRate,
  formatUsd,
  INVOICE_PAGE_ROWS,
  InvoiceLineItem,
  roundMoney,
} from '../types';

export interface InvoicePdfInput {
  companyName: string;
  companyLine1: string;
  companyLine2: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerAddress: string;
  items: InvoiceLineItem[];
}

export interface GeneratedInvoicePdf {
  filename: string;
  blob: Blob;
  pdfUrl: string;
  pageDataUrls: string[];
}

const SRC_W = 569;
const SRC_H = 738;
const SCALE = 3; // 1707 x 2214 px (crisp ~210 DPI US Letter, fast & reliable)
const TEMPLATE_IMG = '/assets/aistudio/image_b5478c2f.png';

const BRAND_LOGOS = [
  { x: 289, y: 96, w: 105, h: 57 }, // Rim
  { x: 404, y: 98, w: 84, h: 56 }, // Remia
  { x: 236, y: 181, w: 159, h: 52 }, // Perla
  { x: 408, y: 187, w: 40, h: 30 }, // Mitr Phol
  { x: 463, y: 163, w: 42, h: 43 }, // Saline
  { x: 115, y: 276, w: 107, h: 41 }, // Warda
  { x: 232, y: 253, w: 79, h: 67 }, // Vicco Malt
  { x: 316, y: 266, w: 60, h: 46 }, // Obst
  { x: 374, y: 266, w: 43, h: 54 }, // Pop
  { x: 423, y: 266, w: 55, h: 53 }, // Exeter
];

let cachedTemplateImg: HTMLImageElement | null = null;
let templateLoadPromise: Promise<HTMLImageElement | null> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

async function loadTemplateImage(): Promise<HTMLImageElement | null> {
  if (cachedTemplateImg) return cachedTemplateImg;
  if (templateLoadPromise) return templateLoadPromise;

  templateLoadPromise = withTimeout(
    (async () => {
      try {
        // Fetch same-origin as blob so canvas never hits CORS tainting
        const res = await fetch(TEMPLATE_IMG, { cache: 'force-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(el);
          };
          el.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(null);
          };
          el.src = objectUrl;
        });
        if (img) cachedTemplateImg = img;
        return img;
      } catch {
        // Direct Image fallback
        return await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => {
            cachedTemplateImg = el;
            resolve(el);
          };
          el.onerror = () => resolve(null);
          el.src = TEMPLATE_IMG;
        });
      }
    })(),
    4000,
    null,
  ).finally(() => {
    templateLoadPromise = null;
  });

  return templateLoadPromise;
}

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawPage(
  templateImg: HTMLImageElement | null,
  input: InvoicePdfInput,
  pageItems: InvoiceLineItem[],
  pageIdx: number,
  totalPages: number,
  grandTotal: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = SRC_W * SCALE;
  canvas.height = SRC_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering context unavailable.');

  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SRC_W, SRC_H);

  // Company Sender Box
  ctx.strokeStyle = '#7f7f7f';
  ctx.lineWidth = 1.8;
  traceRoundRect(ctx, 36, 38, 245, 114, 16);
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = 'italic bold 12.8px "Times New Roman", Times, Georgia, serif';
  const senderLines = [
    input.companyName || 'Eid Brothers Inc',
    input.companyLine1 || 'Via Town Bushrod Island Monrovia',
    input.companyLine2 || 'Liberia',
  ];
  senderLines.forEach((line, idx) => {
    ctx.fillText(fitText(ctx, line, 224), 45, 53 + idx * 16);
  });

  // INVOICE Title Box
  ctx.strokeStyle = '#7f7f7f';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(291, 38, 96, 31);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 13.5px "Times New Roman", Times, Georgia, serif';
  ctx.fillText('INVOICE', 382, 52.5);

  // Date / Invoice # Header Row
  ctx.lineWidth = 1.2;
  ctx.strokeRect(399, 36, 122, 15);
  ctx.beginPath();
  ctx.moveTo(460, 36);
  ctx.lineTo(460, 51);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic bold 9px Arial, Helvetica, sans-serif';
  ctx.fillText('Date', 429.5, 43.5);
  ctx.fillText('Invoice #', 490.5, 43.5);

  // Date / Invoice # Value Row (exact subtle offset matching template)
  ctx.beginPath();
  ctx.moveTo(392, 51);
  ctx.lineTo(392, 71);
  ctx.lineTo(521, 71);
  ctx.lineTo(521, 51);
  ctx.moveTo(459, 51);
  ctx.lineTo(459, 71);
  ctx.stroke();

  ctx.font = 'bold 8.8px "Times New Roman", Times, Georgia, serif';
  ctx.fillText(fitText(ctx, formatDisplayDate(input.date), 62), 425.5, 61);
  ctx.font = 'bold 8.5px "Times New Roman", Times, Georgia, serif';
  ctx.fillText(fitText(ctx, input.invoiceNumber, 57), 490, 61);

  // Bill To Header Bar
  ctx.strokeStyle = '#7f7f7f';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(36, 159, 246, 21);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic bold 10.2px Arial, Helvetica, sans-serif';
  ctx.fillText('Bill To', 47, 169.5);

  // Bill To Body Box
  traceRoundRect(ctx, 36, 180, 195, 72, 10);
  ctx.stroke();
  ctx.textBaseline = 'top';
  ctx.font = 'italic bold 13px "Times New Roman", Times, Georgia, serif';
  ctx.fillText(fitText(ctx, input.customerName || '', 176), 45, 187);
  ctx.font = 'italic bold 12.6px "Times New Roman", Times, Georgia, serif';
  ctx.fillText(fitText(ctx, input.customerAddress || '', 176), 45, 224);

  // Exact Unmodified Brand Logos from uploaded invoice template
  if (templateImg) {
    for (const logo of BRAND_LOGOS) {
      ctx.drawImage(
        templateImg,
        logo.x,
        logo.y,
        logo.w,
        logo.h,
        logo.x,
        logo.y,
        logo.w,
        logo.h,
      );
    }
  }

  // Table Header Pills
  const headers: { x: number; w: number; label: string; round: boolean }[] = [
    { x: 36, w: 82, label: 'Quantity', round: false },
    { x: 118, w: 215, label: 'Description', round: true },
    { x: 333, w: 81, label: 'Rate (USD)', round: true },
    { x: 414, w: 81, label: 'Amount', round: true },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic bold 9.6px Arial, Helvetica, sans-serif';
  for (const h of headers) {
    ctx.fillStyle = '#e5e5e5';
    ctx.strokeStyle = '#7f7f7f';
    ctx.lineWidth = 1.8;
    if (h.round) {
      traceRoundRect(ctx, h.x, 322, h.w, 19, 9.5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(h.x, 322, h.w, 19);
      ctx.strokeRect(h.x, 322, h.w, 19);
    }
    ctx.fillStyle = '#000000';
    ctx.fillText(h.label, h.x + h.w / 2, 331.5);
  }

  // Table Body Rounded Columns
  ctx.strokeStyle = '#7f7f7f';
  ctx.lineWidth = 1.8;
  for (const col of [
    { x: 36, w: 82 },
    { x: 118, w: 215 },
    { x: 333, w: 81 },
    { x: 414, w: 81 },
  ]) {
    traceRoundRect(ctx, col.x, 341, col.w, 325, 10);
    ctx.stroke();
  }

  // Exact Gray Alternating Row Bands matching the original template (rows 2 & 4)
  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(36, 372, 460, 26);
  ctx.fillRect(36, 423, 460, 26);

  // Line Item Values (12 rows)
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'middle';
  pageItems.forEach((item, idx) => {
    const cy = 346 + idx * 25.5 + 12.75;
    ctx.font = 'bold 10px "Times New Roman", Times, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(fitText(ctx, formatQty(item.quantity), 72), 36 + 41, cy);

    ctx.font = '10px "Times New Roman", Times, Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(fitText(ctx, item.description, 200), 118 + 7, cy);

    ctx.textAlign = 'right';
    ctx.fillText(fitText(ctx, formatRate(item.rate), 69), 333 + 81 - 6, cy);

    ctx.font = 'bold 10px "Times New Roman", Times, Georgia, serif';
    ctx.fillText(fitText(ctx, formatUsd(item.amount), 69), 414 + 81 - 6, cy);
  });

  // Footer Bar
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#7f7f7f';
  ctx.lineWidth = 1.8;
  ctx.fillRect(36, 666, 311, 30);
  ctx.strokeRect(36, 666, 311, 30);

  ctx.fillRect(347, 666, 80, 30);
  ctx.strokeRect(347, 666, 80, 30);

  ctx.lineWidth = 1.4;
  ctx.fillRect(427, 666, 68, 30);
  ctx.strokeRect(427, 666, 68, 30);

  const isLastPage = pageIdx === totalPages - 1;
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'center';
  ctx.font = 'italic bold 10.8px "Times New Roman", Times, Georgia, serif';
  ctx.fillText('Goods Once Sold Cannot be returned or Exchanged', 36 + 155.5, 681);

  ctx.font = 'italic bold 10px "Times New Roman", Times, Georgia, serif';
  ctx.fillText(isLastPage ? 'Total (USD)' : `Page ${pageIdx + 1}/${totalPages}`, 347 + 40, 681);

  ctx.textAlign = 'right';
  const totalFont =
    grandTotal >= 1_000_000 ? 7.8 : grandTotal >= 100_000 ? 8.8 : 10;
  ctx.font = `bold ${totalFont}px "Times New Roman", Times, Georgia, serif`;
  ctx.fillText(isLastPage ? formatUsd(grandTotal) : 'Cont.', 427 + 68 - 5, 681);

  if (totalPages > 1) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = '8px Arial, Helvetica, sans-serif';
    ctx.fillText(`Page ${pageIdx + 1} of ${totalPages}`, 495, 709);
  }

  return canvas.toDataURL('image/png');
}

export async function generateInvoicePdf(input: InvoicePdfInput): Promise<GeneratedInvoicePdf> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await withTimeout(document.fonts.ready, 1500, undefined);
  }
  const templateImg = await loadTemplateImage();
  const validItems = input.items.filter(
    (it) => it.description.trim().length > 0 || it.quantity > 0,
  );
  const grandTotal = roundMoney(validItems.reduce((sum, it) => sum + roundMoney(it.amount), 0));

  const chunks: InvoiceLineItem[][] = [];
  if (validItems.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < validItems.length; i += INVOICE_PAGE_ROWS) {
      chunks.push(validItems.slice(i, i + INVOICE_PAGE_ROWS));
    }
  }

  // US Letter portrait: 8.5 x 11 inches
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'in',
    format: 'letter',
  });

  const pageW = 8.5;
  const pageH = 11;
  const imgAspect = SRC_W / SRC_H;
  let drawW = pageW - 0.3;
  let drawH = drawW / imgAspect;
  if (drawH > pageH - 0.3) {
    drawH = pageH - 0.3;
    drawW = drawH * imgAspect;
  }
  const offsetX = (pageW - drawW) / 2;
  const offsetY = (pageH - drawH) / 2;

  const pageDataUrls: string[] = [];
  chunks.forEach((chunk, idx) => {
    if (idx > 0) pdf.addPage('letter', 'portrait');
    const dataUrl = drawPage(templateImg, input, chunk, idx, chunks.length, grandTotal);
    pageDataUrls.push(dataUrl);
    pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
  });

  const safeInv = (input.invoiceNumber || 'Invoice').replace(/[^a-zA-Z0-9_-]+/g, '-');
  const filename = `Eid-Brothers-${safeInv}.pdf`;

  const blob = pdf.output('blob');
  const pdfUrl = URL.createObjectURL(blob);

  return { filename, blob, pdfUrl, pageDataUrls };
}

export function triggerFileDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function downloadInvoicePdf(input: InvoicePdfInput): Promise<GeneratedInvoicePdf> {
  const generated = await generateInvoicePdf(input);
  triggerFileDownload(generated.pdfUrl, generated.filename);
  return generated;
}
