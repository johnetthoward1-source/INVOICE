import { useMemo, useState } from 'react';
import { Copy, FolderOpen, Search, Trash2, CheckCircle2 } from 'lucide-react';
import { formatDisplayDate, formatUsd, InvoiceRecord, InvoiceStatus } from '../types';

interface InvoiceHistoryProps {
  invoices: InvoiceRecord[];
  loading: boolean;
  canManageAll: boolean;
  currentUserUid: string | null;
  onOpen: (invoice: InvoiceRecord) => void;
  onDuplicate: (invoice: InvoiceRecord) => void;
  onMarkStatus: (invoice: InvoiceRecord, status: InvoiceStatus) => Promise<void>;
  onDelete: (invoice: InvoiceRecord) => Promise<void>;
}

export function InvoiceHistory({
  invoices,
  loading,
  canManageAll,
  currentUserUid,
  onOpen,
  onDuplicate,
  onMarkStatus,
  onDelete,
}: InvoiceHistoryProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerAddress.toLowerCase().includes(q) ||
        (inv.issuedByEmail || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totalBilled = useMemo(
    () => filtered.reduce((sum, inv) => sum + inv.totalAmount, 0),
    [filtered],
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="flex items-baseline gap-3">
          <h2 className="text-base font-semibold text-slate-900 font-display">Saved Invoices</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'record' : 'records'} · Total ${formatUsd(totalBilled)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search # or customer..."
              aria-label="Search invoices"
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 w-48 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'draft', 'issued', 'paid'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap capitalize ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-6 flex flex-col gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            {invoices.length === 0 ? 'No invoices saved yet' : 'No matching invoices'}
          </p>
          <p className="text-sm text-slate-500">
            Save an invoice from the builder to view, duplicate, or print it again anytime.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Invoice #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Bill To</th>
                  <th className="py-2.5 px-3">Issued By</th>
                  <th className="py-2.5 px-3 text-right">Items</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Total (USD)</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const canEditRow =
                    canManageAll || (currentUserUid !== null && inv.ownerId === currentUserUid);
                  const canDeleteRow = canManageAll || (canEditRow && inv.status === 'draft');
                  return (
                    <tr
                      key={inv.id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDisplayDate(inv.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-900 font-medium">{inv.customerName}</div>
                        {inv.customerAddress && (
                          <div className="text-xs text-slate-500">{inv.customerAddress}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {inv.issuedByEmail || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                        {inv.itemCount}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium capitalize ${
                            inv.status === 'paid'
                              ? 'text-emerald-700'
                              : inv.status === 'issued'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        ${formatUsd(inv.totalAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpen(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(inv)}
                            title="Duplicate as new invoice"
                            aria-label={`Duplicate ${inv.invoiceNumber}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {canEditRow && inv.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => void onMarkStatus(inv, 'paid')}
                              title="Mark as Paid"
                              aria-label={`Mark ${inv.invoiceNumber} as paid`}
                              className="p-1.5 text-slate-500 hover:text-emerald-700 rounded-md hover:bg-emerald-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteRow && (
                            <button
                              type="button"
                              onClick={() => void onDelete(inv)}
                              aria-label={`Delete ${inv.invoiceNumber}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
