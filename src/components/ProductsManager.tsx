import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatRate,
  INVOICE_BRANDS,
  Product,
  roundRate,
} from '../types';

interface ProductsManagerProps {
  products: Product[];
  customProductIds: Set<string>;
  overriddenSkus: Set<string>;
  loading: boolean;
  onCreate: (input: { name: string; brand: string; sku: string; unit: string; rate: number }) => Promise<void>;
  onUpdate: (
    product: Product,
    input: { name: string; brand: string; sku: string; unit: string; rate: number },
  ) => Promise<void>;
  onDelete: (product: Product) => Promise<void>;
  onAddToInvoice: (product: Product) => void;
}

export function ProductsManager({
  products,
  customProductIds,
  overriddenSkus,
  loading,
  onCreate,
  onUpdate,
  onDelete,
  onAddToInvoice,
}: ProductsManagerProps) {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState<string>('Rim');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('Cartoon (ct)');
  const [rate, setRate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (brandFilter !== 'All' && p.brand !== brandFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q)
      );
    });
  }, [products, search, brandFilter]);

  const resetForm = () => {
    setEditingProduct(null);
    setName('');
    setBrand('Rim');
    setSku('');
    setUnit('Cartoon (ct)');
    setRate('');
    setError(null);
  };

  const startEdit = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setBrand(product.brand || 'Other');
    setSku(product.sku || '');
    setUnit(product.unit || '');
    setRate(String(product.rate));
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const numericRate = Number(rate);
    if (!trimmedName) {
      setError('Enter a product description or name.');
      return;
    }
    if (!Number.isFinite(numericRate) || numericRate < 0 || numericRate > BLUEPRINT_LIMITS.maxRate) {
      setError('Enter a valid USD rate (0 or higher).');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: trimmedName.slice(0, BLUEPRINT_LIMITS.nameMax),
        brand: brand.slice(0, BLUEPRINT_LIMITS.brandMax),
        sku: sku.trim().slice(0, BLUEPRINT_LIMITS.skuMax),
        unit: unit.trim().slice(0, BLUEPRINT_LIMITS.unitMax),
        rate: roundRate(numericRate),
      };
      if (editingProduct) {
        await onUpdate(editingProduct, payload);
      } else {
        await onCreate(payload);
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  const availableBrands = useMemo(() => {
    const present = new Set(products.map((p) => p.brand).filter(Boolean));
    return INVOICE_BRANDS.filter((b) => present.has(b));
  }, [products]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add / Edit Product Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 font-display">
            {editingProduct ? 'Edit Product' : 'Add Product'}
          </h2>
          {editingProduct && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-name" className="text-xs font-medium text-slate-700">
            Description
          </label>
          <input
            id="prod-name"
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.nameMax}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rim Natural Mineral Water 12 x 1.5L"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-sku" className="text-xs font-medium text-slate-700">
              Item Code
            </label>
            <input
              id="prod-sku"
              type="text"
              maxLength={BLUEPRINT_LIMITS.skuMax}
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="R008"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-rate" className="text-xs font-medium text-slate-700">
              Price (USD)
            </label>
            <input
              id="prod-rate"
              type="number"
              step="any"
              min="0"
              max={BLUEPRINT_LIMITS.maxRate}
              required
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-unit" className="text-xs font-medium text-slate-700">
              U/M
            </label>
            <input
              id="prod-unit"
              type="text"
              maxLength={BLUEPRINT_LIMITS.unitMax}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Cartoon (ct)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-brand" className="text-xs font-medium text-slate-700">
              Brand
            </label>
            <select
              id="prod-brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {INVOICE_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {submitting ? 'Saving...' : editingProduct ? 'Save Price Update' : 'Add Product to Catalog'}
        </button>
      </form>

      {/* Product Catalog Table */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-semibold text-slate-900 font-display">Product Price List</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {filtered.length} of {products.length} items
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code or name..."
                aria-label="Search products"
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 w-44 sm:w-56 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
              />
            </div>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="Filter by brand"
              className="px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="All">All Brands</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-6 flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-9 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">No matching products</p>
            <p className="text-sm text-slate-500">
              Try searching by item code (like R008, V000, E000) or clear the brand filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4 whitespace-nowrap">Item</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">U/M</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Price (USD)</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const isCustom = customProductIds.has(product.id);
                  const isOverridden = overriddenSkus.has(product.sku.toLowerCase());
                  return (
                    <tr
                      key={product.id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {product.sku || '—'}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900 leading-snug">
                          {product.name}
                          {isOverridden && (
                            <span className="ml-2 text-[11px] font-normal text-amber-700">
                              Edited
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-600 text-xs whitespace-nowrap">
                        {product.unit || '—'}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        ${formatRate(product.rate)}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onAddToInvoice(product)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(product)}
                            aria-label={`Edit ${product.name}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => void onDelete(product)}
                              title={isOverridden ? 'Reset to default catalog price' : 'Delete custom product'}
                              aria-label={isOverridden ? `Reset ${product.name}` : `Delete ${product.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              {isOverridden ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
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
    </div>
  );
}
