import {
  formatDisplayDate,
  formatQty,
  formatRate,
  formatUsd,
  INVOICE_PAGE_ROWS,
  InvoiceLineItem,
  roundMoney,
} from '../types';

export interface ExactInvoicePaperProps {
  companyName: string;
  companyLine1: string;
  companyLine2: string;
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  customerName: string;
  customerAddress: string;
  items: InvoiceLineItem[];
  onClickField?: (field: 'company' | 'date' | 'invoiceNumber' | 'customer' | 'items') => void;
}

const SRC_W = 569;
const SRC_H = 738;
const TEMPLATE_IMG = '/assets/aistudio/image_b5478c2f.png';

const pctX = (px: number) => `${(px / SRC_W) * 100}%`;
const pctY = (px: number) => `${(px / SRC_H) * 100}%`;

interface LogoCrop {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Pixel-measured brand logo coordinates extracted verbatim from the uploaded invoice image (569 x 738)
const BRAND_LOGOS: LogoCrop[] = [
  { id: 'rim', label: 'Rim Natural Spring Mineral Water', x: 289, y: 96, w: 105, h: 57 },
  { id: 'remia', label: 'Remia', x: 404, y: 98, w: 84, h: 56 },
  { id: 'perla', label: 'Perla Precious Softness', x: 236, y: 181, w: 159, h: 52 },
  { id: 'mitr-phol', label: 'Mitr Phol Sugar', x: 408, y: 187, w: 40, h: 30 },
  { id: 'saline', label: 'Saline', x: 463, y: 163, w: 42, h: 43 },
  { id: 'warda', label: 'Warda', x: 115, y: 276, w: 107, h: 41 },
  { id: 'vicco', label: 'Vicco Original Malt', x: 232, y: 253, w: 79, h: 67 },
  { id: 'obst', label: 'Obst', x: 316, y: 266, w: 60, h: 46 },
  { id: 'pop', label: 'Pop Candy', x: 374, y: 266, w: 43, h: 54 },
  { id: 'exeter', label: 'Exeter Corned Beef', x: 423, y: 266, w: 55, h: 53 },
];

export function ExactInvoicePaper({
  companyName,
  companyLine1,
  companyLine2,
  invoiceNumber,
  date,
  customerName,
  customerAddress,
  items,
  onClickField,
}: ExactInvoicePaperProps) {
  const validItems = items.filter((it) => it.description.trim().length > 0 || it.quantity > 0);
  const grandTotal = roundMoney(validItems.reduce((sum, it) => sum + roundMoney(it.amount), 0));

  const pageChunks: InvoiceLineItem[][] = [];
  if (validItems.length === 0) {
    pageChunks.push([]);
  } else {
    for (let i = 0; i < validItems.length; i += INVOICE_PAGE_ROWS) {
      pageChunks.push(validItems.slice(i, i + INVOICE_PAGE_ROWS));
    }
  }

  return (
    <div className="flex flex-col gap-6 items-center w-full">
      {pageChunks.map((pageItems, pageIdx) => {
        const isLastPage = pageIdx === pageChunks.length - 1;
        const rowSlots = Array.from({ length: INVOICE_PAGE_ROWS }, (_, idx) => pageItems[idx] ?? null);

        return (
          <div
            key={pageIdx}
            className={`invoice-paper relative w-full max-w-[680px] select-text ${
              pageIdx > 0 ? 'invoice-paper-page-break' : ''
            }`}
            style={{
              aspectRatio: `${SRC_W} / ${SRC_H}`,
              containerType: 'inline-size',
            }}
          >
            {/* Company Sender Box (left rounded rectangle) */}
            <div
              role={onClickField ? 'button' : undefined}
              tabIndex={onClickField ? 0 : undefined}
              onClick={onClickField ? () => onClickField('company') : undefined}
              onKeyDown={
                onClickField
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') onClickField('company');
                    }
                  : undefined
              }
              title={onClickField ? 'Click to edit sender details' : undefined}
              className={`absolute flex flex-col justify-start box-border ${
                onClickField ? 'cursor-pointer hover:bg-slate-50/60 transition-colors' : ''
              }`}
              style={{
                left: pctX(36),
                top: pctY(38),
                width: pctX(245),
                height: pctY(114),
                border: '0.32cqw solid #7f7f7f',
                borderRadius: '2.8cqw',
                padding: '2.6cqw 1.8cqw 1.5cqw 1.5cqw',
              }}
            >
              <div
                className="font-bold italic leading-[1.22] text-black whitespace-pre-line"
                style={{ fontSize: '2.25cqw' }}
              >
                <div>{companyName || 'Eid Brothers Inc'}</div>
                <div>{companyLine1 || 'Via Town Bushrod Island Monrovia'}</div>
                <div>{companyLine2 || 'Liberia'}</div>
              </div>
            </div>

            {/* INVOICE Title Box */}
            <div
              className="absolute flex items-center justify-end box-border bg-white"
              style={{
                left: pctX(291),
                top: pctY(38),
                width: pctX(96),
                height: pctY(31),
                border: '0.32cqw solid #7f7f7f',
                paddingRight: '0.9cqw',
                paddingBottom: '0.6cqw',
              }}
            >
              <span
                className="italic font-normal text-black leading-none tracking-[0.02em]"
                style={{ fontSize: '2.4cqw' }}
              >
                INVOICE
              </span>
            </div>

            {/* Date / Invoice # Header Row */}
            <div
              className="absolute grid grid-cols-2 box-border bg-white invoice-sans-label"
              style={{
                left: pctX(399),
                top: pctY(36),
                width: pctX(122),
                height: pctY(15),
                border: '0.2cqw solid #7f7f7f',
              }}
            >
              <div
                className="flex items-center justify-center font-bold italic text-black leading-none"
                style={{
                  fontSize: '1.58cqw',
                  borderRight: '0.2cqw solid #7f7f7f',
                }}
              >
                Date
              </div>
              <div
                className="flex items-center justify-center font-bold italic text-black leading-none"
                style={{ fontSize: '1.58cqw' }}
              >
                Invoice #
              </div>
            </div>

            {/* Date / Invoice # Value Row (exact subtle offset matching template) */}
            <div
              className="absolute flex box-border bg-white"
              style={{
                left: pctX(392),
                top: pctY(51),
                width: pctX(129),
                height: pctY(20),
                border: '0.2cqw solid #7f7f7f',
                borderTop: 'none',
              }}
            >
              <div
                role={onClickField ? 'button' : undefined}
                tabIndex={onClickField ? 0 : undefined}
                onClick={onClickField ? () => onClickField('date') : undefined}
                onKeyDown={
                  onClickField
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickField('date');
                      }
                    : undefined
                }
                className={`flex items-center justify-center font-bold text-black leading-none tabular-nums truncate ${
                  onClickField ? 'cursor-pointer hover:bg-slate-50 transition-colors' : ''
                }`}
                style={{
                  width: `${((459 - 392) / (521 - 392)) * 100}%`,
                  borderRight: '0.2cqw solid #7f7f7f',
                  fontSize: '1.55cqw',
                  padding: '0 0.4cqw',
                }}
              >
                {formatDisplayDate(date)}
              </div>
              <div
                role={onClickField ? 'button' : undefined}
                tabIndex={onClickField ? 0 : undefined}
                onClick={onClickField ? () => onClickField('invoiceNumber') : undefined}
                onKeyDown={
                  onClickField
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickField('invoiceNumber');
                      }
                    : undefined
                }
                className={`flex items-center justify-center font-bold text-black leading-none tabular-nums truncate ${
                  onClickField ? 'cursor-pointer hover:bg-slate-50 transition-colors' : ''
                }`}
                style={{
                  width: `${((521 - 459) / (521 - 392)) * 100}%`,
                  fontSize: '1.5cqw',
                  padding: '0 0.4cqw',
                }}
              >
                {invoiceNumber}
              </div>
            </div>

            {/* Bill To Header Bar */}
            <div
              className="absolute flex items-center box-border bg-white invoice-sans-label"
              style={{
                left: pctX(36),
                top: pctY(159),
                width: pctX(246),
                height: pctY(21),
                border: '0.32cqw solid #7f7f7f',
                paddingLeft: '2cqw',
              }}
            >
              <span className="font-bold italic text-black leading-none" style={{ fontSize: '1.8cqw' }}>
                Bill To
              </span>
            </div>

            {/* Bill To Body Box */}
            <div
              role={onClickField ? 'button' : undefined}
              tabIndex={onClickField ? 0 : undefined}
              onClick={onClickField ? () => onClickField('customer') : undefined}
              onKeyDown={
                onClickField
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') onClickField('customer');
                    }
                  : undefined
              }
              title={onClickField ? 'Click to edit Bill To customer' : undefined}
              className={`absolute flex flex-col justify-between box-border bg-white ${
                onClickField ? 'cursor-pointer hover:bg-slate-50/60 transition-colors' : ''
              }`}
              style={{
                left: pctX(36),
                top: pctY(180),
                width: pctX(195),
                height: pctY(72),
                border: '0.32cqw solid #7f7f7f',
                borderRadius: '1.8cqw',
                padding: '1.2cqw 1.6cqw 2cqw 1.6cqw',
              }}
            >
              <div
                className="font-bold italic text-black leading-[1.2] break-words line-clamp-2"
                style={{ fontSize: '2.3cqw' }}
              >
                {customerName}
              </div>
              <div
                className="font-bold italic text-black leading-[1.2] break-words line-clamp-2"
                style={{ fontSize: '2.25cqw' }}
              >
                {customerAddress}
              </div>
            </div>

            {/* Exact Unmodified Brand Logos Cropped Directly from Original Template */}
            {BRAND_LOGOS.map((logo) => (
              <div
                key={logo.id}
                aria-label={logo.label}
                className="absolute pointer-events-none overflow-hidden"
                style={{
                  left: pctX(logo.x),
                  top: pctY(logo.y),
                  width: pctX(logo.w),
                  height: pctY(logo.h),
                }}
              >
                <svg
                  viewBox={`${logo.x} ${logo.y} ${logo.w} ${logo.h}`}
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                  role="img"
                  aria-label={logo.label}
                >
                  <image href={TEMPLATE_IMG} width={SRC_W} height={SRC_H} />
                </svg>
              </div>
            ))}

            {/* Table Column Header Pills (exact #E5E5E5 fill & #7F7F7F border) */}
            <div
              className="absolute flex items-center justify-center font-bold italic text-black invoice-sans-label box-border"
              style={{
                left: pctX(36),
                top: pctY(322),
                width: pctX(82),
                height: pctY(19),
                backgroundColor: '#e5e5e5',
                border: '0.32cqw solid #7f7f7f',
                fontSize: '1.7cqw',
              }}
            >
              Quantity
            </div>
            <div
              className="absolute flex items-center justify-center font-bold italic text-black invoice-sans-label box-border"
              style={{
                left: pctX(118),
                top: pctY(322),
                width: pctX(215),
                height: pctY(19),
                backgroundColor: '#e5e5e5',
                border: '0.32cqw solid #7f7f7f',
                borderRadius: '1.7cqw',
                fontSize: '1.7cqw',
              }}
            >
              Description
            </div>
            <div
              className="absolute flex items-center justify-center font-bold italic text-black invoice-sans-label box-border"
              style={{
                left: pctX(333),
                top: pctY(322),
                width: pctX(81),
                height: pctY(19),
                backgroundColor: '#e5e5e5',
                border: '0.32cqw solid #7f7f7f',
                borderRadius: '1.7cqw',
                fontSize: '1.7cqw',
              }}
            >
              Rate (USD)
            </div>
            <div
              className="absolute flex items-center justify-center font-bold italic text-black invoice-sans-label box-border"
              style={{
                left: pctX(414),
                top: pctY(322),
                width: pctX(81),
                height: pctY(19),
                backgroundColor: '#e5e5e5',
                border: '0.32cqw solid #7f7f7f',
                borderRadius: '1.7cqw',
                fontSize: '1.7cqw',
              }}
            >
              Amount
            </div>

            {/* Table Body Rounded Columns (y=341..666, h=325) */}
            {[
              { x: 36, w: 82 },
              { x: 118, w: 215 },
              { x: 333, w: 81 },
              { x: 414, w: 81 },
            ].map((col, idx) => (
              <div
                key={idx}
                className="absolute box-border pointer-events-none"
                style={{
                  left: pctX(col.x),
                  top: pctY(341),
                  width: pctX(col.w),
                  height: pctY(325),
                  border: '0.32cqw solid #7f7f7f',
                  borderRadius: '1.9cqw',
                }}
              />
            ))}

            {/* Exact Gray Alternating Row Bands matching the original template (rows 2 & 4) */}
            <div
              className="absolute pointer-events-none"
              style={{
                left: pctX(36),
                top: pctY(372),
                width: pctX(460),
                height: pctY(26),
                backgroundColor: '#e5e5e5',
              }}
            />
            <div
              className="absolute pointer-events-none"
              style={{
                left: pctX(36),
                top: pctY(423),
                width: pctX(460),
                height: pctY(26),
                backgroundColor: '#e5e5e5',
              }}
            />

            {/* Line Item Rows (12 exact slots spanning y=346..658 matching the template band alignment) */}
            <div
              role={onClickField ? 'region' : undefined}
              onClick={onClickField ? () => onClickField('items') : undefined}
              className={`absolute ${onClickField ? 'cursor-pointer' : ''}`}
              style={{
                left: pctX(36),
                top: pctY(346),
                width: pctX(459),
                height: pctY(312),
              }}
            >
              {rowSlots.map((item, idx) => {
                // Row 0..11 top aligned precisely so row 1 lands inside band 372..398 and row 3 inside 423..449
                const rowTopPx = idx * 25.5;
                return (
                  <div
                    key={item ? item.id : `empty-${idx}`}
                    className="absolute flex items-center text-black"
                    style={{
                      left: 0,
                      width: '100%',
                      top: `${(rowTopPx / 312) * 100}%`,
                      height: `${(25.5 / 312) * 100}%`,
                      fontSize: '1.78cqw',
                    }}
                  >
                    {/* Quantity */}
                    <div
                      className="flex items-center justify-center tabular-nums font-semibold truncate"
                      style={{ width: `${(82 / 459) * 100}%`, padding: '0 0.6cqw' }}
                    >
                      {item ? formatQty(item.quantity) : ''}
                    </div>
                    {/* Description */}
                    <div
                      className="flex items-center justify-start truncate"
                      style={{ width: `${(215 / 459) * 100}%`, padding: '0 1.2cqw' }}
                      title={item ? item.description : undefined}
                    >
                      {item ? item.description : ''}
                    </div>
                    {/* Rate (USD) */}
                    <div
                      className="flex items-center justify-end tabular-nums truncate"
                      style={{ width: `${(81 / 459) * 100}%`, padding: '0 1cqw' }}
                    >
                      {item ? formatRate(item.rate) : ''}
                    </div>
                    {/* Amount */}
                    <div
                      className="flex items-center justify-end tabular-nums font-semibold truncate"
                      style={{ width: `${(81 / 459) * 100}%`, padding: '0 1cqw' }}
                    >
                      {item ? formatUsd(item.amount) : ''}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Bar (exact geometry y=666..696) */}
            <div
              className="absolute flex items-center justify-center box-border bg-white"
              style={{
                left: pctX(36),
                top: pctY(666),
                width: pctX(311),
                height: pctY(30),
                border: '0.32cqw solid #7f7f7f',
              }}
            >
              <span
                className="font-bold italic text-black leading-none whitespace-nowrap"
                style={{ fontSize: '1.92cqw' }}
              >
                Goods Once Sold Cannot be returned or Exchanged
              </span>
            </div>

            {/* Footer Total Label Box */}
            <div
              className="absolute flex items-center justify-center box-border bg-white"
              style={{
                left: pctX(347),
                top: pctY(666),
                width: pctX(80),
                height: pctY(30),
                border: '0.32cqw solid #7f7f7f',
                borderLeft: 'none',
              }}
            >
              <span
                className="font-bold italic text-black leading-none"
                style={{ fontSize: '1.8cqw' }}
              >
                {isLastPage ? 'Total (USD)' : `Page ${pageIdx + 1}/${pageChunks.length}`}
              </span>
            </div>

            {/* Footer Total Amount Box */}
            <div
              className="absolute flex items-center justify-end box-border bg-white tabular-nums font-bold text-black"
              style={{
                left: pctX(427),
                top: pctY(666),
                width: pctX(68),
                height: pctY(30),
                border: '0.24cqw solid #7f7f7f',
                borderLeft: 'none',
                padding: '0 0.8cqw',
                fontSize: grandTotal >= 1_000_000 ? '1.35cqw' : grandTotal >= 100_000 ? '1.52cqw' : '1.78cqw',
              }}
            >
              {isLastPage ? formatUsd(grandTotal) : 'Cont.'}
            </div>

            {/* Multi-page subtle indicator when printing multiple sheets */}
            {pageChunks.length > 1 && (
              <div
                className="absolute text-slate-500 font-sans"
                style={{
                  right: pctX(74),
                  top: pctY(703),
                  fontSize: '1.4cqw',
                }}
              >
                Page {pageIdx + 1} of {pageChunks.length}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
