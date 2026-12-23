import { useEffect } from 'react';
import { Download, ExternalLink, Image as ImageIcon, Printer, X } from 'lucide-react';
import type { GeneratedInvoicePdf } from '../lib/invoicePdf';

interface InvoiceExportModalProps {
  mode: 'pdf' | 'print';
  generated: GeneratedInvoicePdf;
  inIframe: boolean;
  onClose: () => void;
  onTriggerPrint: () => void;
}

export function InvoiceExportModal({
  mode,
  generated,
  inIframe,
  onClose,
  onTriggerPrint,
}: InvoiceExportModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const baseName = generated.filename.replace(/\.pdf$/i, '');

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'print' ? 'Print & Export Invoice' : 'Download Invoice PDF'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900 font-display">
              {mode === 'print' ? 'Print or Save Invoice' : 'Invoice PDF Ready'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {generated.filename} · {generated.pageDataUrls.length}{' '}
              {generated.pageDataUrls.length === 1 ? 'page' : 'pages'}
              {inIframe
                ? ' — If your preview frame blocks automatic downloads or printing, use the buttons below.'
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export preview"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Buttons (fresh user-gesture anchors work reliably even inside iframes) */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200">
          <a
            href={generated.pdfUrl}
            download={generated.filename}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </a>

          {generated.pageDataUrls.map((dataUrl, idx) => (
            <a
              key={idx}
              href={dataUrl}
              download={
                generated.pageDataUrls.length === 1
                  ? `${baseName}.png`
                  : `${baseName}-page-${idx + 1}.png`
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              {generated.pageDataUrls.length === 1
                ? 'Save PNG Image'
                : `Save Page ${idx + 1} PNG`}
            </a>
          ))}

          {!inIframe && (
            <button
              type="button"
              onClick={onTriggerPrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Now
            </button>
          )}

          {inIframe && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in New Tab to Print
            </a>
          )}
        </div>

        {/* Exact rendered page preview */}
        <div className="flex-1 overflow-y-auto bg-slate-200/70 p-4 sm:p-6 flex flex-col items-center gap-5">
          {generated.pageDataUrls.map((dataUrl, idx) => (
            <img
              key={idx}
              src={dataUrl}
              alt={`${generated.filename} page ${idx + 1}`}
              className="w-full max-w-[540px] h-auto bg-white shadow-md rounded-sm border border-slate-300"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
