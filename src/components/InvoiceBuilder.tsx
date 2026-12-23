import { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  Lock,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CompanySettings,
  Customer,
  formatRate,
  formatUsd,
  INVOICE_PAGE_ROWS,
  InvoiceLineItem,
  InvoiceStatus,
  makeSafeId,
  Product,
  roundMoney,
  roundRate,
} from '../types';
import { ExactInvoicePaper } from './ExactInvoicePaper';

interface InvoiceBuilderProps {
  products: Product[];
  customers: Customer[];
  company: CompanySettings;
  editingInvoiceId: string | null;
  status: InvoiceStatus;
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerAddress: string;
  items: InvoiceLineItem[];
  saving: boolean;
  exportingPdf: boolean;
  canSaveIssue?: boolean;
  actionFeedback?: { text: string; tone: 'info' | 'error'; showSignIn?: boolean } | null;
  onSignIn?: () => void;
  onChangeCompany: (next: Partial<CompanySettings>) => void;
  onChangeInvoiceNumber: (val: string) => void;
  onChangeDate: (val: string) => void;
  onChangeCustomer: (name: string, address: string) => void;
  onChangeItems: (items: InvoiceLineItem[]) => void;
  onSaveInvoice: (nextStatus: InvoiceStatus) => Promise<void>;
  onMarkPaid: () => Promise<void>;
  onNewInvoice: () => void;
  onDuplicate: () => void;
  onQuickSaveProduct: (item: InvoiceLineItem) => Promise<void>;
  onQuickSaveCustomer: (name: string, address: string) => Promise<void>;
  onDownloadPdf: () => Promise<void>;
  onPrint: () => void;
}

export function InvoiceBuilder({
  products,
  customers,
  company,
  editingInvoiceId,
  status,
  invoiceNumber,
  date,
  customerName,
  customerAddress,
  items,
  saving,
  exportingPdf,
  canSaveIssue = true,
  actionFeedback,
  onSignIn,
  onChangeCompany,
  onChangeInvoiceNumber,
  onChangeDate,
  onChangeCustomer,
  onChangeItems,
  onSaveInvoice,
  onMarkPaid,
  onNewInvoice,
  onDuplicate,
  onQuickSaveProduct,
  onQuickSaveCustomer,
  onDownloadPdf,
  onPrint,
}: InvoiceBuilderProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [quickQty, setQuickQty] = useState<string>('1');
  const [showSenderEditor, setShowSenderEditor] = useState(false);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const invNumInputRef = useRef<HTMLInputElement>(null);
  const custNameInputRef = useRef<HTMLInputElement>(null);
  const itemsSectionRef = useRef<HTMLDivElement>(null);

  const isLocked = status === 'paid' && editingInvoiceId !== null;
  const grandTotal = roundMoney(items.reduce((sum, it) => sum + roundMoney(it.amount), 0));
  const pageCount = Math.max(
    1,
    Math.ceil(items.filter((it) => it.description.trim()).length / INVOICE_PAGE_ROWS),
  );

  const matchingProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.sku.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q),
        )
      : products;
    return list.slice(0, 30);
  }, [products, searchQuery]);

  const addProduct = (prod: Product) => {
    if (isLocked) return;
    const qty = Math.max(0.01, Number(quickQty) || 1);
    const rate = roundRate(prod.rate);
    const existingIdx = items.findIndex(
      (it) => it.productId === prod.id && Math.abs(it.rate - rate) < 1e-6,
    );
    if (existingIdx >= 0) {
      onChangeItems(
        items.map((it, idx) => {
          if (idx !== existingIdx) return it;
          const nextQty = Math.min(BLUEPRINT_LIMITS.maxQty, it.quantity + qty);
          return { ...it, quantity: nextQty, amount: roundMoney(nextQty * it.rate) };
        }),
      );
    } else {
      const newItem: InvoiceLineItem = {
        id: makeSafeId('item'),
        productId: prod.id,
        quantity: qty,
        description: prod.name,
        rate,
        amount: roundMoney(qty * rate),
        sortOrder: items.length,
      };
      onChangeItems([...items, newItem]);
    }
    setSearchQuery('');
    setPickerOpen(false);
    setQuickQty('1');
  };

  const addBlankRow = () => {
    if (isLocked) return;
    const newItem: InvoiceLineItem = {
      id: makeSafeId('item'),
      productId: '',
      quantity: 1,
      description: '',
      rate: 0,
      amount: 0,
      sortOrder: items.length,
    };
    onChangeItems([...items, newItem]);
  };

  const updateItemField = (
    id: string,
    patch: Partial<Pick<InvoiceLineItem, 'quantity' | 'description' | 'rate' | 'productId'>>,
  ) => {
    if (isLocked) return;
    onChangeItems(
      items.map((it) => {
        if (it.id !== id) return it;
        const nextQty =
          patch.quantity !== undefined
            ? Math.min(BLUEPRINT_LIMITS.maxQty, Math.max(0, Number(patch.quantity) || 0))
            : it.quantity;
        const nextRate =
          patch.rate !== undefined
            ? roundRate(Math.min(BLUEPRINT_LIMITS.maxRate, Math.max(0, Number(patch.rate) || 0)))
            : it.rate;
        return {
          ...it,
          ...patch,
          quantity: nextQty,
          rate: nextRate,
          amount: roundMoney(nextQty * nextRate),
        };
      }),
    );
  };

  const removeItem = (id: string) => {
    if (isLocked) return;
    onChangeItems(
      items
        .filter((it) => it.id !== id)
        .map((it, idx) => ({ ...it, sortOrder: idx })),
    );
  };

  const handleInvoiceFieldClick = (
    field: 'company' | 'date' | 'invoiceNumber' | 'customer' | 'items',
  ) => {
    if (field === 'company') setShowSenderEditor(true);
    if (field === 'date') dateInputRef.current?.focus();
    if (field === 'invoiceNumber') invNumInputRef.current?.focus();
    if (field === 'customer') custNameInputRef.current?.focus();
    if (field === 'items') itemsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Editor Panel (hidden when printing) */}
      <div className="no-print xl:col-span-5 flex flex-col gap-5">
        {isLocked && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              <div className="text-sm text-amber-900">
                <p className="font-semibold">This invoice is marked Paid and locked.</p>
                <p className="text-amber-800 text-xs mt-0.5">
                  Duplicate it to create a new editable invoice with the same items.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDuplicate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplicate
            </button>
          </div>
        )}

        {/* Invoice Metadata & Bill To */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 className="text-base font-semibold text-slate-900 font-display">Invoice Details</h2>
              <span className="text-xs text-slate-500 capitalize">
                {editingInvoiceId ? status : 'Unsaved'}
              </span>
            </div>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Blank
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="inv-date" className="text-xs font-medium text-slate-700">
                Date
              </label>
              <input
                ref={dateInputRef}
                id="inv-date"
                type="date"
                disabled={isLocked}
                value={date}
                onChange={(e) => onChangeDate(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="inv-num" className="text-xs font-medium text-slate-700">
                Invoice #
              </label>
              <input
                ref={invNumInputRef}
                id="inv-num"
                type="text"
                disabled={isLocked}
                maxLength={BLUEPRINT_LIMITS.invoiceNumberMax}
                value={invoiceNumber}
                onChange={(e) => onChangeInvoiceNumber(e.target.value)}
                placeholder="INV-0001"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Bill To</span>
              <div className="flex items-center gap-2">
                {customers.length > 0 && !isLocked && (
                  <select
                    aria-label="Choose saved customer"
                    value=""
                    onChange={(e) => {
                      const found = customers.find((c) => c.id === e.target.value);
                      if (found) onChangeCustomer(found.name, found.address);
                    }}
                    className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-700 focus:outline-none"
                  >
                    <option value="">Saved customers...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                {!isLocked && customerName.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onQuickSaveCustomer(customerName, customerAddress)}
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                    title="Save this customer for future invoices"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                ref={custNameInputRef}
                type="text"
                disabled={isLocked}
                maxLength={BLUEPRINT_LIMITS.nameMax}
                value={customerName}
                onChange={(e) => onChangeCustomer(e.target.value, customerAddress)}
                placeholder="Customer name"
                aria-label="Bill To customer name"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
              <input
                type="text"
                disabled={isLocked}
                maxLength={BLUEPRINT_LIMITS.addressMax}
                value={customerAddress}
                onChange={(e) => onChangeCustomer(customerName, e.target.value)}
                placeholder="Address / Location"
                aria-label="Bill To customer address"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => setShowSenderEditor((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              {showSenderEditor ? 'Hide sender header details' : 'Edit sender header (Eid Brothers Inc)'}
            </button>
            {showSenderEditor && (
              <div className="mt-2.5 flex flex-col gap-2">
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={BLUEPRINT_LIMITS.companyLineMax}
                  value={company.companyName}
                  onChange={(e) => onChangeCompany({ companyName: e.target.value })}
                  placeholder="Company name"
                  aria-label="Company name"
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
                />
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={BLUEPRINT_LIMITS.companyLineMax}
                  value={company.companyLine1}
                  onChange={(e) => onChangeCompany({ companyLine1: e.target.value })}
                  placeholder="Address line 1"
                  aria-label="Company address line 1"
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
                />
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={BLUEPRINT_LIMITS.companyLineMax}
                  value={company.companyLine2}
                  onChange={(e) => onChangeCompany({ companyLine2: e.target.value })}
                  placeholder="Address line 2"
                  aria-label="Company address line 2"
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
                />
              </div>
            )}
          </div>
        </section>

        {/* Add Products & Line Items */}
        <section
          ref={itemsSectionRef}
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 font-display">Line Items</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {items.length} {items.length === 1 ? 'row' : 'rows'}
              {pageCount > 1 ? ` · ${pageCount} pages` : ''}
            </span>
          </div>

          {/* Searchable Product Code / Description Combo-Picker */}
          {!isLocked && (
            <div className="flex flex-col gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 relative">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setPickerOpen(true)}
                    onBlur={() => window.setTimeout(() => setPickerOpen(false), 160)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPickerOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && matchingProducts.length > 0) {
                        e.preventDefault();
                        addProduct(matchingProducts[0]);
                      } else if (e.key === 'Escape') {
                        setPickerOpen(false);
                      }
                    }}
                    placeholder={`Search ${products.length} products by code (R008) or name...`}
                    aria-label="Search products to add"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                  />

                  {pickerOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-30 max-h-64 overflow-y-auto">
                      {matchingProducts.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-slate-500">
                          No matching items for &ldquo;{searchQuery}&rdquo;.
                        </div>
                      ) : (
                        matchingProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              addProduct(p);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm text-slate-900 truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {p.sku}
                                {p.unit ? ` · ${p.unit}` : ''}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                              ${formatRate(p.rate)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={quickQty}
                  onChange={(e) => setQuickQty(e.target.value)}
                  aria-label="Quantity to add"
                  title="Quantity"
                  className="w-16 px-2 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
                <button
                  type="button"
                  disabled={matchingProducts.length === 0 || !searchQuery.trim()}
                  onClick={() => {
                    if (matchingProducts.length > 0) addProduct(matchingProducts[0]);
                  }}
                  className="px-3 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Add
                </button>
              </div>
              <button
                type="button"
                onClick={addBlankRow}
                className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add custom product row
              </button>
            </div>
          )}

          {/* Editable Rows */}
          {items.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Search an item code above (like <span className="font-mono text-slate-700">R008</span>,{' '}
              <span className="font-mono text-slate-700">E000</span>,{' '}
              <span className="font-mono text-slate-700">V000</span>) or click{' '}
              <button
                type="button"
                onClick={addBlankRow}
                className="font-medium text-slate-900 underline underline-offset-2 cursor-pointer"
              >
                Add custom product row
              </button>
              .
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="border border-slate-200 rounded-lg p-3 flex flex-col gap-2 bg-slate-50/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 tabular-nums w-5 shrink-0">{idx + 1}.</span>
                    <input
                      type="text"
                      disabled={isLocked}
                      maxLength={BLUEPRINT_LIMITS.descriptionMax}
                      value={item.description}
                      onChange={(e) => updateItemField(item.id, { description: e.target.value })}
                      placeholder="Product description"
                      aria-label={`Item ${idx + 1} description`}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />
                    {!isLocked && !item.productId && item.description.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => void onQuickSaveProduct(item)}
                        title="Save this item to Product Catalog"
                        aria-label="Save item to Product Catalog"
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/70 cursor-pointer shrink-0"
                      >
                        <BookmarkPlus className="w-4 h-4" />
                      </button>
                    )}
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove item ${idx + 1}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pl-7">
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[11px] text-slate-500">Quantity</label>
                      <input
                        type="number"
                        disabled={isLocked}
                        min="0"
                        step="any"
                        value={item.quantity === 0 ? '' : item.quantity}
                        onChange={(e) =>
                          updateItemField(item.id, { quantity: Number(e.target.value) })
                        }
                        aria-label={`Item ${idx + 1} quantity`}
                        className="px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 tabular-nums disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[11px] text-slate-500">Rate (USD)</label>
                      <input
                        type="number"
                        disabled={isLocked}
                        min="0"
                        step="any"
                        value={item.rate === 0 ? '' : item.rate}
                        onChange={(e) =>
                          updateItemField(item.id, { rate: Number(e.target.value) })
                        }
                        aria-label={`Item ${idx + 1} rate`}
                        className="px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white text-slate-900 tabular-nums disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[11px] text-slate-500">Amount</label>
                      <div className="px-2.5 py-1.5 text-sm font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-md text-right tabular-nums">
                        ${formatUsd(item.amount)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Calculated Total & Primary Save/Print Actions */}
          <div className="border-t border-slate-200 pt-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-600">Calculated Total (USD)</span>
              <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                ${formatUsd(grandTotal)}
              </span>
            </div>

            {actionFeedback && (
              <div
                role="status"
                className={`rounded-lg px-3 py-2.5 text-xs flex items-center justify-between gap-3 border ${
                  actionFeedback.tone === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <span className="leading-snug">{actionFeedback.text}</span>
                {actionFeedback.showSignIn && onSignIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign in
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {!isLocked && canSaveIssue && (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onSaveInvoice('draft')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onSaveInvoice('issued')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save & Issue'}
                  </button>
                </>
              )}
              {!isLocked && !canSaveIssue && (
                <div className="col-span-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Read-only access: ask the admin to assign invoice-issuing permission to your email.
                </div>
              )}
              {editingInvoiceId && status !== 'paid' && canSaveIssue && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onMarkPaid()}
                  className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Mark Invoice Paid
                </button>
              )}
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => void onDownloadPdf()}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {exportingPdf ? 'Preparing...' : 'Save as PDF'}
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={onPrint}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                {exportingPdf ? 'Preparing...' : 'Print'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Right Exact Invoice Preview (prints cleanly on its own) */}
      <div className="print-only-container xl:col-span-7 flex flex-col items-center">
        <div className="no-print w-full max-w-[680px] flex items-center justify-between mb-2.5 px-1">
          <span className="text-xs font-medium text-slate-500">
            Exact template preview · Click any section on the invoice to edit
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {pageCount} {pageCount === 1 ? 'sheet' : 'sheets'}
          </span>
        </div>
        <ExactInvoicePaper
          companyName={company.companyName}
          companyLine1={company.companyLine1}
          companyLine2={company.companyLine2}
          invoiceNumber={invoiceNumber}
          date={date}
          customerName={customerName}
          customerAddress={customerAddress}
          items={items}
          onClickField={handleInvoiceFieldClick}
        />
      </div>
    </div>
  );
}
