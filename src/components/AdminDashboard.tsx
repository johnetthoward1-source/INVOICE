import { DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CustomerColumnMap,
  detectCustomerColumns,
  detectProductColumns,
  downloadCustomerTemplate,
  downloadProductTemplate,
  exportCustomersToExcel,
  exportProductsToExcel,
  mapCustomerRows,
  mapProductRows,
  ParsedSheet,
  ProductColumnMap,
  readSpreadsheetFile,
} from '../lib/spreadsheet';
import {
  BLUEPRINT_LIMITS,
  CompanyMember,
  CompanySettings,
  Customer,
  formatDisplayDate,
  formatRate,
  formatUsd,
  InvoiceRecord,
  MemberRole,
  Product,
  ROOT_ADMIN_EMAIL,
} from '../types';

interface AdminDashboardProps {
  products: Product[];
  customers: Customer[];
  invoices: InvoiceRecord[];
  members: CompanyMember[];
  company: CompanySettings;
  userEmail: string | null;
  onBulkImportProducts: (
    rows: { name: string; brand: string; sku: string; unit: string; rate: number }[],
  ) => Promise<{ createdCount: number; updatedCount: number }>;
  onBulkImportCustomers: (
    rows: { name: string; address: string; phone: string }[],
  ) => Promise<{ createdCount: number; updatedCount: number }>;
  onSaveCompanySettings: (next: CompanySettings) => Promise<void>;
  onAssignMember: (input: {
    email: string;
    displayName: string;
    role: MemberRole;
    canIssueInvoices: boolean;
    active: boolean;
  }) => Promise<void>;
  onUpdateMember: (
    member: CompanyMember,
    patch: Partial<Pick<CompanyMember, 'displayName' | 'role' | 'canIssueInvoices' | 'active'>>,
  ) => Promise<void>;
  onRemoveMember: (member: CompanyMember) => Promise<void>;
  onOpenInvoice: (inv: InvoiceRecord) => void;
}

type ImportMode = 'products' | 'customers';

export function AdminDashboard({
  products,
  customers,
  invoices,
  members,
  company,
  userEmail,
  onBulkImportProducts,
  onBulkImportCustomers,
  onSaveCompanySettings,
  onAssignMember,
  onUpdateMember,
  onRemoveMember,
  onOpenInvoice,
}: AdminDashboardProps) {
  const [importMode, setImportMode] = useState<ImportMode>('products');
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [prodMap, setProdMap] = useState<ProductColumnMap>({
    sku: '',
    name: '',
    unit: '',
    rate: '',
    brand: '',
  });
  const [custMap, setCustMap] = useState<CustomerColumnMap>({
    name: '',
    address: '',
    phone: '',
  });
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('issuer');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [assigningMember, setAssigningMember] = useState(false);

  const [companyName, setCompanyName] = useState(company.companyName);
  const [companyLine1, setCompanyLine1] = useState(company.companyLine1);
  const [companyLine2, setCompanyLine2] = useState(company.companyLine2);
  const [nextSequence, setNextSequence] = useState(String(company.nextSequence));
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setCompanyName(company.companyName);
    setCompanyLine1(company.companyLine1);
    setCompanyLine2(company.companyLine2);
    setNextSequence(String(company.nextSequence));
  }, [company.companyName, company.companyLine1, company.companyLine2, company.nextSequence]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dashboard metrics
  const metrics = useMemo(() => {
    let billedTotal = 0;
    let paidTotal = 0;
    let paidCount = 0;
    let issuedCount = 0;
    let draftCount = 0;

    for (const inv of invoices) {
      billedTotal += inv.totalAmount;
      if (inv.status === 'paid') {
        paidTotal += inv.totalAmount;
        paidCount++;
      } else if (inv.status === 'issued') {
        issuedCount++;
      } else {
        draftCount++;
      }
    }

    return {
      billedTotal,
      paidTotal,
      outstandingTotal: Math.max(0, billedTotal - paidTotal),
      paidCount,
      issuedCount,
      draftCount,
    };
  }, [invoices]);

  const parsedProducts = useMemo(() => {
    if (!sheet || importMode !== 'products') return [];
    return mapProductRows(sheet, prodMap);
  }, [sheet, importMode, prodMap]);

  const parsedCustomers = useMemo(() => {
    if (!sheet || importMode !== 'customers') return [];
    return mapCustomerRows(sheet, custMap);
  }, [sheet, importMode, custMap]);

  const validProducts = useMemo(
    () => parsedProducts.filter((r) => r.valid),
    [parsedProducts],
  );
  const validCustomers = useMemo(
    () => parsedCustomers.filter((r) => r.valid),
    [parsedCustomers],
  );

  const clearUpload = () => {
    setSheet(null);
    setParseError(null);
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleModeChange = (mode: ImportMode) => {
    setImportMode(mode);
    setParseError(null);
    setImportResult(null);
    if (sheet) {
      if (mode === 'products') setProdMap(detectProductColumns(sheet.headers));
      else setCustMap(detectCustomerColumns(sheet.headers));
    }
  };

  const processFile = async (file: File) => {
    setParseError(null);
    setImportResult(null);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['xlsx', 'xls', 'csv', 'tsv', 'txt'].includes(ext)) {
      setParseError('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }
    try {
      const parsed = await readSpreadsheetFile(file);
      setSheet(parsed);
      if (importMode === 'products') {
        setProdMap(detectProductColumns(parsed.headers));
      } else {
        setCustMap(detectCustomerColumns(parsed.headers));
      }
    } catch (err) {
      setSheet(null);
      setParseError(err instanceof Error ? err.message : 'Unable to read this file.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleImportConfirm = async () => {
    setParseError(null);
    setImportResult(null);
    setImporting(true);
    try {
      if (importMode === 'products') {
        if (validProducts.length === 0) {
          setParseError('No valid product rows to import. Check column mapping.');
          return;
        }
        const res = await onBulkImportProducts(
          validProducts.map((r) => ({
            sku: r.sku,
            name: r.name,
            unit: r.unit,
            brand: r.brand,
            rate: r.rate,
          })),
        );
        setImportResult(
          `Imported ${res.createdCount} new and updated ${res.updatedCount} existing products.`,
        );
        setSheet(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        if (validCustomers.length === 0) {
          setParseError('No valid customer rows to import. Check column mapping.');
          return;
        }
        const res = await onBulkImportCustomers(
          validCustomers.map((r) => ({
            name: r.name,
            address: r.address,
            phone: r.phone,
          })),
        );
        setImportResult(
          `Imported ${res.createdCount} new and updated ${res.updatedCount} existing customers.`,
        );
        setSheet(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleSettingsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const seqNum = Math.max(1, Math.floor(Number(nextSequence) || 1));
      await onSaveCompanySettings({
        companyName: companyName.trim() || 'Eid Brothers Inc',
        companyLine1: companyLine1.trim(),
        companyLine2: companyLine2.trim(),
        nextSequence: seqNum,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMemberError(null);
    const cleanEmail = memberEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setMemberError('Enter a valid Google account email address.');
      return;
    }
    setAssigningMember(true);
    try {
      await onAssignMember({
        email: cleanEmail,
        displayName: memberName.trim(),
        role: memberRole,
        canIssueInvoices: memberRole !== 'viewer',
        active: true,
      });
      setMemberEmail('');
      setMemberName('');
      setMemberRole('issuer');
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : 'Unable to assign user.');
    } finally {
      setAssigningMember(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Metrics Row (flat single-elevation strip) */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Products</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {products.length}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Customers</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {customers.length}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Invoices</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {invoices.length}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {metrics.paidCount} paid · {metrics.issuedCount} issued · {metrics.draftCount} draft
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Billed (USD)</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            ${formatUsd(metrics.billedTotal)}
          </p>
        </div>
        <div className="p-4 sm:p-5 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Paid Collected (USD)</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            ${formatUsd(metrics.paidTotal)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            Outstanding ${formatUsd(metrics.outstandingTotal)}
          </p>
        </div>
      </section>

      {/* Authorized Users / Invoice Issuers Management */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 font-display">
              Authorized Users (Invoice Issuers)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Assign Google accounts that can sign in and issue Eid Brothers Inc invoices using the shared catalog.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {members.filter((m) => m.active && m.canIssueInvoices).length + 1} authorized issuers
          </span>
        </div>

        <form
          onSubmit={handleAssignSubmit}
          className="p-5 border-b border-slate-200 bg-slate-50/60 flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 flex flex-col gap-1">
              <label htmlFor="member-email" className="text-xs font-medium text-slate-700">
                User Google Email
              </label>
              <input
                id="member-email"
                type="email"
                required
                maxLength={BLUEPRINT_LIMITS.nameMax}
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="staff@gmail.com"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="member-name" className="text-xs font-medium text-slate-700">
                Full Name (Optional)
              </label>
              <input
                id="member-name"
                type="text"
                maxLength={BLUEPRINT_LIMITS.nameMax}
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Sales Clerk"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="member-role" className="text-xs font-medium text-slate-700">
                Role & Permission
              </label>
              <select
                id="member-role"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as MemberRole)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="issuer">Invoice Issuer (Can Issue)</option>
                <option value="viewer">Viewer (Read-Only)</option>
                <option value="admin">Admin (Full Access)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={assigningMember}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                {assigningMember ? 'Saving...' : 'Assign'}
              </button>
            </div>
          </div>
          {memberError && <p className="text-xs font-medium text-red-600">{memberError}</p>}
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Invoice Permission</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {/* Primary Owner / Admin row */}
              <tr className="border-b border-slate-100 bg-white">
                <td className="py-2.5 px-4">
                  <div className="font-medium text-slate-900">Primary Admin</div>
                  <div className="text-xs text-slate-500">{ROOT_ADMIN_EMAIL}</div>
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700">Admin</td>
                <td className="py-2.5 px-3 text-xs font-medium text-emerald-700">
                  Can Issue Invoices
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700">Active</td>
                <td className="py-2.5 px-4 text-right text-xs text-slate-400">Owner</td>
              </tr>

              {members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                    No team users assigned yet. Add a Google email above to let them issue invoices.
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const isRootRow = member.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
                  if (isRootRow) return null;
                  return (
                    <tr
                      key={member.id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">
                          {member.displayName || member.email.split('@')[0]}
                        </div>
                        <div className="text-xs text-slate-500">{member.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`Role for ${member.email}`}
                          value={member.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as MemberRole;
                            void onUpdateMember(member, {
                              role: nextRole,
                              canIssueInvoices: nextRole !== 'viewer',
                            });
                          }}
                          className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-800"
                        >
                          <option value="issuer">Issuer</option>
                          <option value="viewer">Viewer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            member.active && member.canIssueInvoices
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {member.active && member.canIssueInvoices
                            ? 'Can Issue Invoices'
                            : 'Read-Only'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            member.active ? 'text-slate-800' : 'text-red-600'
                          }`}
                        >
                          {member.active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {member.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateMember(member, {
                                  role: member.canIssueInvoices ? 'viewer' : 'issuer',
                                  canIssueInvoices: !member.canIssueInvoices,
                                })
                              }
                              className="px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                            >
                              {member.canIssueInvoices ? 'Revoke Issuing' : 'Allow Issuing'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateMember(member, { active: !member.active })
                            }
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                          >
                            {member.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRemoveMember(member)}
                            aria-label={`Remove ${member.email}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Main Admin Workspace: Excel Bulk Upload + Sender Settings */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Bulk Excel / CSV Importer */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 font-display">
                Bulk Upload (Excel or CSV)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Import products, prices, or customers from .xlsx, .xls, or .csv files.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => handleModeChange('products')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  importMode === 'products'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Products & Prices
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('customers')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  importMode === 'customers'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Customers
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {/* Template & Export Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  importMode === 'products'
                    ? downloadProductTemplate()
                    : downloadCustomerTemplate()
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                Download {importMode === 'products' ? 'Products' : 'Customers'} Template (.xlsx)
              </button>
              <button
                type="button"
                onClick={() =>
                  importMode === 'products'
                    ? exportProductsToExcel(products)
                    : exportCustomersToExcel(customers)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export Current ({importMode === 'products' ? products.length : customers.length})
              </button>
            </div>

            {/* File Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-slate-900 bg-slate-50'
                  : 'border-slate-200 hover:border-slate-400 bg-slate-50/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.tsv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file);
                }}
              />
              <Upload className="w-6 h-6 text-slate-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900">
                Click to choose an Excel or CSV file, or drag and drop here
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {importMode === 'products'
                  ? 'Accepts columns: Item Code, Description, U/M, Price (USD), Brand'
                  : 'Accepts columns: Customer Name, Address / Location, Phone'}
              </p>
            </div>

            {parseError && (
              <div className="flex items-center gap-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {importResult && (
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importResult}</span>
              </div>
            )}

            {/* Column Mapper & Preview */}
            {sheet && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">{sheet.filename}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {importMode === 'products' ? validProducts.length : validCustomers.length} valid
                      {' / '}
                      {sheet.rows.length} rows
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearUpload}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>

                {/* Column Mapping Selectors */}
                <div className="p-4 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 bg-white">
                  {importMode === 'products' ? (
                    <>
                      <ColumnSelect
                        label="Item Code"
                        headers={sheet.headers}
                        value={prodMap.sku}
                        onChange={(v) => setProdMap((m) => ({ ...m, sku: v }))}
                      />
                      <ColumnSelect
                        label="Description *"
                        headers={sheet.headers}
                        value={prodMap.name}
                        onChange={(v) => setProdMap((m) => ({ ...m, name: v }))}
                      />
                      <ColumnSelect
                        label="U/M"
                        headers={sheet.headers}
                        value={prodMap.unit}
                        onChange={(v) => setProdMap((m) => ({ ...m, unit: v }))}
                      />
                      <ColumnSelect
                        label="Price (USD) *"
                        headers={sheet.headers}
                        value={prodMap.rate}
                        onChange={(v) => setProdMap((m) => ({ ...m, rate: v }))}
                      />
                      <ColumnSelect
                        label="Brand"
                        headers={sheet.headers}
                        value={prodMap.brand}
                        onChange={(v) => setProdMap((m) => ({ ...m, brand: v }))}
                      />
                    </>
                  ) : (
                    <>
                      <ColumnSelect
                        label="Customer Name *"
                        headers={sheet.headers}
                        value={custMap.name}
                        onChange={(v) => setCustMap((m) => ({ ...m, name: v }))}
                      />
                      <ColumnSelect
                        label="Address"
                        headers={sheet.headers}
                        value={custMap.address}
                        onChange={(v) => setCustMap((m) => ({ ...m, address: v }))}
                      />
                      <ColumnSelect
                        label="Phone"
                        headers={sheet.headers}
                        value={custMap.phone}
                        onChange={(v) => setCustMap((m) => ({ ...m, phone: v }))}
                      />
                    </>
                  )}
                </div>

                {/* Preview Table */}
                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                      <tr className="text-left font-semibold text-slate-600">
                        <th className="py-2 px-3">Row</th>
                        {importMode === 'products' ? (
                          <>
                            <th className="py-2 px-3">Code</th>
                            <th className="py-2 px-3">Description</th>
                            <th className="py-2 px-3">U/M</th>
                            <th className="py-2 px-3 text-right">Price</th>
                          </>
                        ) : (
                          <>
                            <th className="py-2 px-3">Name</th>
                            <th className="py-2 px-3">Address</th>
                            <th className="py-2 px-3">Phone</th>
                          </>
                        )}
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(importMode === 'products' ? parsedProducts : parsedCustomers)
                        .slice(0, 60)
                        .map((row) => (
                          <tr
                            key={row.rowNum}
                            className={`border-b border-slate-100 last:border-b-0 ${
                              row.valid ? 'bg-white' : 'bg-red-50/60'
                            }`}
                          >
                            <td className="py-2 px-3 tabular-nums text-slate-500">{row.rowNum}</td>
                            {importMode === 'products' ? (
                              <>
                                <td className="py-2 px-3 font-mono text-slate-700">
                                  {(row as typeof parsedProducts[number]).sku || '—'}
                                </td>
                                <td className="py-2 px-3 text-slate-900">
                                  {(row as typeof parsedProducts[number]).name || '—'}
                                </td>
                                <td className="py-2 px-3 text-slate-600">
                                  {(row as typeof parsedProducts[number]).unit || '—'}
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums text-slate-900 font-medium">
                                  {row.valid
                                    ? `$${formatRate((row as typeof parsedProducts[number]).rate)}`
                                    : '—'}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-2 px-3 text-slate-900 font-medium">
                                  {(row as typeof parsedCustomers[number]).name || '—'}
                                </td>
                                <td className="py-2 px-3 text-slate-600">
                                  {(row as typeof parsedCustomers[number]).address || '—'}
                                </td>
                                <td className="py-2 px-3 text-slate-600 tabular-nums">
                                  {(row as typeof parsedCustomers[number]).phone || '—'}
                                </td>
                              </>
                            )}
                            <td className="py-2 px-3 whitespace-nowrap">
                              {row.valid ? (
                                <span className="text-emerald-700 font-medium">Ready</span>
                              ) : (
                                <span className="text-red-700 font-medium">
                                  Skip: {row.reason}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {/* Confirm Import Bar */}
                <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600">
                    {importMode === 'products'
                      ? 'Existing products with matching Item Code will be updated with new prices.'
                      : 'Existing customers with matching names will be updated.'}
                    {!userEmail && ' Sign in with Google to save imports permanently.'}
                  </p>
                  <button
                    type="button"
                    disabled={
                      importing ||
                      (importMode === 'products'
                        ? validProducts.length === 0
                        : validCustomers.length === 0)
                    }
                    onClick={() => void handleImportConfirm()}
                    className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {importing
                      ? 'Importing...'
                      : `Import ${
                          importMode === 'products' ? validProducts.length : validCustomers.length
                        } ${importMode === 'products' ? 'Products' : 'Customers'}`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Company Header Settings & Account Access */}
        <div className="xl:col-span-4 flex flex-col gap-6">
          <form
            onSubmit={handleSettingsSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900 font-display">
                Invoice Defaults
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {userEmail ? `Signed in as ${userEmail}` : 'Sign in to persist defaults across sessions.'}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="adm-comp-name" className="text-xs font-medium text-slate-700">
                Company Name
              </label>
              <input
                id="adm-comp-name"
                type="text"
                maxLength={BLUEPRINT_LIMITS.companyLineMax}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="adm-comp-l1" className="text-xs font-medium text-slate-700">
                Address Line 1
              </label>
              <input
                id="adm-comp-l1"
                type="text"
                maxLength={BLUEPRINT_LIMITS.companyLineMax}
                value={companyLine1}
                onChange={(e) => setCompanyLine1(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="adm-comp-l2" className="text-xs font-medium text-slate-700">
                Address Line 2
              </label>
              <input
                id="adm-comp-l2"
                type="text"
                maxLength={BLUEPRINT_LIMITS.companyLineMax}
                value={companyLine2}
                onChange={(e) => setCompanyLine2(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="adm-next-seq" className="text-xs font-medium text-slate-700">
                Next Invoice Sequence #
              </label>
              <input
                id="adm-next-seq"
                type="number"
                min="1"
                value={nextSequence}
                onChange={(e) => setNextSequence(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Defaults'}
            </button>
          </form>

          {/* Recent Invoices Quick List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900 font-display">Recent Invoices</h3>
            </div>
            {invoices.length === 0 ? (
              <p className="p-5 text-xs text-slate-500 text-center">No saved invoices yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {invoices.slice(0, 6).map((inv) => (
                  <div
                    key={inv.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 tabular-nums">
                        {inv.invoiceNumber} · {inv.customerName}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatDisplayDate(inv.date)} ·{' '}
                        <span className="capitalize">{inv.status}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-slate-900 tabular-nums">
                        ${formatUsd(inv.totalAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(inv)}
                        aria-label={`Open ${inv.invoiceNumber}`}
                        className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/60 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ColumnSelect({
  label,
  headers,
  value,
  onChange,
}: {
  label: string;
  headers: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-medium text-slate-600">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
      >
        <option value="">(Skip)</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );
}
