import { FormEvent, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, Customer } from '../types';

interface CustomersManagerProps {
  customers: Customer[];
  loading: boolean;
  onCreate: (input: { name: string; address: string; phone: string }) => Promise<void>;
  onUpdate: (id: string, input: { name: string; address: string; phone: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSelectForInvoice: (customer: Customer) => void;
}

export function CustomersManager({
  customers,
  loading,
  onCreate,
  onUpdate,
  onDelete,
  onSelectForInvoice,
}: CustomersManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditingId(null);
    setName('');
    setAddress('');
    setPhone('');
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Enter a customer name.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim().slice(0, BLUEPRINT_LIMITS.nameMax),
        address: address.trim().slice(0, BLUEPRINT_LIMITS.addressMax),
        phone: phone.trim().slice(0, BLUEPRINT_LIMITS.phoneMax),
      };
      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 font-display">
            {editingId ? 'Edit Customer' : 'Add Customer'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cust-name" className="text-xs font-medium text-slate-700">
            Customer Name
          </label>
          <input
            id="cust-name"
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.nameMax}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Pee Cee"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cust-address" className="text-xs font-medium text-slate-700">
            Address / Location
          </label>
          <input
            id="cust-address"
            type="text"
            maxLength={BLUEPRINT_LIMITS.addressMax}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Sinkor, Monrovia"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="cust-phone" className="text-xs font-medium text-slate-700">
            Phone (Optional)
          </label>
          <input
            id="cust-phone"
            type="tel"
            maxLength={BLUEPRINT_LIMITS.phoneMax}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+231 ..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Save Customer'}
        </button>
      </form>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-baseline gap-2">
          <h2 className="text-base font-semibold text-slate-900 font-display">Customers</h2>
          <span className="text-xs text-slate-500 tabular-nums">{customers.length} saved</span>
        </div>

        {loading ? (
          <div className="p-6 flex flex-col gap-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">No customers saved yet</p>
            <p className="text-sm text-slate-500">
              Save regular Bill To customers for one-click invoice filling.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900">{customer.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{customer.address || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {customer.phone || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectForInvoice(customer)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          Use on Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(customer.id);
                            setName(customer.name);
                            setAddress(customer.address);
                            setPhone(customer.phone);
                            setError(null);
                          }}
                          aria-label={`Edit ${customer.name}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(customer.id)}
                          aria-label={`Delete ${customer.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
