import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { LogIn, LogOut, ShieldAlert } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  bulkUpsertCustomers,
  bulkUpsertProducts,
  createCustomer,
  createProduct,
  deleteCompanyMember,
  deleteCustomer,
  deleteInvoiceWithItems,
  deleteProduct,
  getCompanySettings,
  getInvoiceItems,
  getMyMembership,
  listCompanyMembers,
  listCustomers,
  listInvoices,
  listProducts,
  markInvoiceStatus,
  saveCompanySettings,
  saveInvoiceWithItems,
  updateCompanyMember,
  updateCustomer,
  updateProduct,
  upsertCompanyMember,
} from './lib/storage';
import {
  CompanyMember,
  CompanySettings,
  Customer,
  DEFAULT_COMPANY,
  DEFAULT_CUSTOMER,
  formatInvoiceNumber,
  InvoiceLineItem,
  InvoiceRecord,
  InvoiceStatus,
  makeSafeId,
  MemberRole,
  Product,
  ROOT_ADMIN_EMAIL,
  roundMoney,
  roundRate,
  todayIso,
} from './types';
import { DEFAULT_CATALOG_PRODUCTS } from './data/defaultCatalog';
import {
  GeneratedInvoicePdf,
  generateInvoicePdf,
  isRunningInIframe,
  triggerFileDownload,
} from './lib/invoicePdf';
import { InvoiceBuilder } from './components/InvoiceBuilder';
import { InvoiceExportModal } from './components/InvoiceExportModal';
import { ProductsManager } from './components/ProductsManager';
import { CustomersManager } from './components/CustomersManager';
import { InvoiceHistory } from './components/InvoiceHistory';
import { AdminDashboard } from './components/AdminDashboard';

type Tab = 'invoice' | 'products' | 'customers' | 'history' | 'admin';

function formatUserError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      authInfo?: { emailVerified?: boolean | null; email?: string | null };
    };
    if (parsed && typeof parsed.error === 'string') {
      const msg = parsed.error;
      if (msg.toLowerCase().includes('insufficient permissions') || msg.toLowerCase().includes('permission-denied')) {
        if (parsed.authInfo?.emailVerified === false) {
          return 'Your Google email is not verified. Please sign in with a verified Google account.';
        }
        return 'Permission denied by database rules. Make sure you are signed in as the admin or an assigned invoice issuer.';
      }
      if (msg.toLowerCase().includes('unauthenticated')) {
        return 'Please sign in with Google to save or issue invoices.';
      }
      return msg;
    }
  } catch {
    // Plain error message
  }
  if (raw.toLowerCase().includes('offline')) {
    return 'You appear to be offline. Check your connection and try again.';
  }
  return raw;
}

function computeNextSequence(settingsSeq: number, invoices: InvoiceRecord[]): number {
  let maxFound = 0;
  for (const inv of invoices) {
    const match = inv.invoiceNumber.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxFound) maxFound = n;
    }
  }
  return Math.max(settingsSeq || 1, maxFound + 1);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('invoice');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [myMember, setMyMember] = useState<CompanyMember | null>(null);
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [accessChecked, setAccessChecked] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    text: string;
    tone: 'info' | 'error';
    showSignIn?: boolean;
  } | null>(null);
  const [exportModal, setExportModal] = useState<{
    mode: 'pdf' | 'print';
    generated: GeneratedInvoicePdf;
  } | null>(null);

  // Shared org collections
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [company, setCompany] = useState<CompanySettings>({ ...DEFAULT_COMPANY });

  // Active invoice editor state (defaults verbatim to the uploaded template)
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [editingOwnerId, setEditingOwnerId] = useState<string | null>(null);
  const [editingIssuedByEmail, setEditingIssuedByEmail] = useState<string | null>(null);
  const [invStatus, setInvStatus] = useState<InvoiceStatus>('draft');
  const [invoiceNumber, setInvoiceNumber] = useState<string>(formatInvoiceNumber(1));
  const [invDate, setInvDate] = useState<string>(todayIso());
  const [customerName, setCustomerName] = useState<string>(DEFAULT_CUSTOMER.name);
  const [customerAddress, setCustomerAddress] = useState<string>(DEFAULT_CUSTOMER.address);
  const [items, setItems] = useState<InvoiceLineItem[]>([]);

  const showToast = (text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const userEmail = user?.email?.toLowerCase() ?? null;
  const isRootAdmin = Boolean(user?.emailVerified && userEmail === ROOT_ADMIN_EMAIL.toLowerCase());
  const isAdmin = isRootAdmin || Boolean(myMember?.active && myMember?.role === 'admin');
  const isActiveMember = isAdmin || Boolean(myMember?.active);
  const canIssueInvoices = isAdmin || Boolean(myMember?.active && myMember?.canIssueInvoices);

  // Load membership + shared organization data when signed in
  useEffect(() => {
    if (!authReady) return;
    if (!uid || !userEmail) {
      setMyMember(null);
      setMembers([]);
      setProducts([]);
      setCustomers([]);
      setInvoices([]);
      setCompany({ ...DEFAULT_COMPANY });
      setAccessChecked(true);
      return;
    }

    let cancelled = false;
    setAccessChecked(false);
    setDataLoading(true);

    void (async () => {
      try {
        let memberDoc: CompanyMember | null = null;
        if (!isRootAdmin) {
          memberDoc = await getMyMembership(userEmail);
        }
        if (cancelled) return;
        setMyMember(memberDoc);

        const authorizedAdmin =
          isRootAdmin || Boolean(memberDoc?.active && memberDoc?.role === 'admin');
        const authorizedMember = authorizedAdmin || Boolean(memberDoc?.active);

        if (!authorizedMember) {
          setProducts([]);
          setCustomers([]);
          setInvoices([]);
          setMembers([]);
          setCompany({ ...DEFAULT_COMPANY });
          setAccessChecked(true);
          return;
        }

        const [loadedProducts, loadedCustomers, loadedInvoices, loadedSettings, loadedMembers] =
          await Promise.all([
            listProducts(),
            listCustomers(),
            listInvoices(),
            getCompanySettings(),
            authorizedAdmin ? listCompanyMembers() : Promise.resolve([] as CompanyMember[]),
          ]);
        if (cancelled) return;

        setProducts(loadedProducts);
        setCustomers(loadedCustomers);
        setInvoices(loadedInvoices);
        setCompany(loadedSettings);
        setMembers(loadedMembers);
        const nextSeq = computeNextSequence(loadedSettings.nextSequence, loadedInvoices);
        setInvoiceNumber((curr) => (editingInvoiceId ? curr : formatInvoiceNumber(nextSeq)));
        setAccessChecked(true);
      } catch (err) {
        if (!cancelled) {
          setAccessChecked(true);
          showToast(
            err instanceof Error ? err.message : 'Unable to load workspace data.',
            'error',
          );
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, userEmail, isRootAdmin]);

  // Redirect non-admins if they somehow sat on Admin tab after sign-out / demotion
  useEffect(() => {
    if (activeTab === 'admin' && authReady && uid && accessChecked && !isAdmin) {
      setActiveTab('invoice');
    }
  }, [activeTab, authReady, uid, accessChecked, isAdmin]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setActionFeedback(null);
      showToast('Signed in.');
    } catch (err) {
      showToast(formatUserError(err, 'Sign-in cancelled.'), 'error');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setEditingInvoiceId(null);
    setEditingOwnerId(null);
    setEditingIssuedByEmail(null);
    setInvStatus('draft');
    setActiveTab('invoice');
    showToast('Signed out.');
  };

  const customProductIds = useMemo(() => new Set(products.map((p) => p.id)), [products]);

  const overriddenSkus = useMemo(() => {
    const baseSkus = new Set(DEFAULT_CATALOG_PRODUCTS.map((p) => p.sku.toLowerCase()));
    return new Set(
      products
        .map((p) => p.sku.toLowerCase())
        .filter((sku) => sku.length > 0 && baseSkus.has(sku)),
    );
  }, [products]);

  const mergedProducts = useMemo(() => {
    const bySku = new Map<string, Product>();
    const extras: Product[] = [];
    for (const p of products) {
      if (p.sku.trim()) {
        bySku.set(p.sku.trim().toLowerCase(), p);
      } else {
        extras.push(p);
      }
    }
    const baseResolved = DEFAULT_CATALOG_PRODUCTS.map((base) => {
      const override = bySku.get(base.sku.toLowerCase());
      if (override) {
        bySku.delete(base.sku.toLowerCase());
        return override;
      }
      return base;
    });
    return [...baseResolved, ...Array.from(bySku.values()), ...extras];
  }, [products]);

  // ---------- Product Actions (Admin-only Firestore writes) ----------
  const handleCreateProduct = async (input: {
    name: string;
    brand: string;
    sku: string;
    unit: string;
    rate: number;
  }) => {
    if (uid) {
      if (!isAdmin) {
        showToast('Only admins can add or modify catalog products.', 'error');
        return;
      }
      const created = await createProduct(uid, input);
      setProducts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Added "${created.name}" to catalog.`);
    } else {
      const localProd: Product = { id: makeSafeId('prod'), ownerId: 'local', ...input };
      setProducts((prev) => [...prev, localProd].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Added "${localProd.name}" (sign in as admin to save).`);
    }
  };

  const handleUpdateProduct = async (
    existing: Product,
    input: { name: string; brand: string; sku: string; unit: string; rate: number },
  ) => {
    const isSavedDoc = customProductIds.has(existing.id);
    if (uid) {
      if (!isAdmin) {
        showToast('Only admins can edit catalog prices.', 'error');
        return;
      }
      if (isSavedDoc) {
        const updated = await updateProduct(existing.ownerId, existing.id, input);
        setProducts((prev) =>
          prev
            .map((p) => (p.id === existing.id ? updated : p))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
        showToast(`Updated "${updated.name}".`);
      } else {
        const created = await createProduct(uid, input);
        setProducts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        showToast(`Saved custom price for "${created.name}".`);
      }
    } else {
      if (isSavedDoc) {
        setProducts((prev) =>
          prev
            .map((p) => (p.id === existing.id ? { ...p, ...input } : p))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
      } else {
        const localOverride: Product = { id: makeSafeId('prod'), ownerId: 'local', ...input };
        setProducts((prev) => [...prev, localOverride]);
      }
      showToast('Updated product (sign in as admin to save).');
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!customProductIds.has(product.id)) return;
    if (uid) {
      if (!isAdmin) {
        showToast('Only admins can remove catalog products.', 'error');
        return;
      }
      await deleteProduct(product.id);
    }
    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    showToast(
      overriddenSkus.has(product.sku.toLowerCase())
        ? `Reset "${product.sku}" to default price list.`
        : 'Product removed.',
    );
  };

  const handleAddProductToInvoice = (product: Product) => {
    if (invStatus === 'paid' && editingInvoiceId) {
      showToast('Current invoice is Paid and locked. Start a new invoice first.', 'error');
      return;
    }
    const rate = roundRate(product.rate);
    const existingIdx = items.findIndex(
      (it) => it.productId === product.id && Math.abs(it.rate - rate) < 1e-6,
    );
    if (existingIdx >= 0) {
      setItems(
        items.map((it, idx) => {
          if (idx !== existingIdx) return it;
          const nextQty = it.quantity + 1;
          return { ...it, quantity: nextQty, amount: roundMoney(nextQty * it.rate) };
        }),
      );
    } else {
      setItems([
        ...items,
        {
          id: makeSafeId('item'),
          productId: product.id,
          quantity: 1,
          description: product.name,
          rate,
          amount: roundMoney(rate),
          sortOrder: items.length,
        },
      ]);
    }
    setActiveTab('invoice');
    showToast(`Added "${product.name}" to invoice.`);
  };

  // ---------- Customer Actions ----------
  const handleCreateCustomer = async (input: {
    name: string;
    address: string;
    phone: string;
  }) => {
    if (uid) {
      if (!canIssueInvoices) {
        showToast('You do not have permission to add customers.', 'error');
        return;
      }
      const created = await createCustomer(uid, input);
      setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Saved customer "${created.name}".`);
    } else {
      const localCust: Customer = { id: makeSafeId('cust'), ownerId: 'local', ...input };
      setCustomers((prev) => [...prev, localCust].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Saved "${localCust.name}" (sign in to sync).`);
    }
  };

  const handleUpdateCustomer = async (
    id: string,
    input: { name: string; address: string; phone: string },
  ) => {
    const existing = customers.find((c) => c.id === id);
    if (uid && existing) {
      if (!isAdmin && existing.ownerId !== uid) {
        showToast('Only admins can edit customers created by other users.', 'error');
        return;
      }
      const updated = await updateCustomer(existing.ownerId, id, input);
      setCustomers((prev) =>
        prev.map((c) => (c.id === id ? updated : c)).sort((a, b) => a.name.localeCompare(b.name)),
      );
      showToast(`Updated "${updated.name}".`);
    } else {
      setCustomers((prev) =>
        prev
          .map((c) => (c.id === id ? { ...c, ...input } : c))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      showToast('Updated customer.');
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (uid) {
      if (!isAdmin) {
        showToast('Only admins can delete customers.', 'error');
        return;
      }
      await deleteCustomer(id);
    }
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    showToast('Customer removed.');
  };

  // ---------- Invoice Actions ----------
  const handleSaveInvoice = async (nextStatus: InvoiceStatus) => {
    if (!uid || !userEmail) {
      const msg = 'Sign in with Google to save or issue invoices.';
      setActionFeedback({ text: msg, tone: 'error', showSignIn: true });
      showToast(msg, 'error');
      return;
    }
    if (!canIssueInvoices) {
      const msg = 'Your account does not have permission to issue invoices.';
      setActionFeedback({ text: msg, tone: 'error' });
      showToast(msg, 'error');
      return;
    }
    if (!customerName.trim()) {
      const msg = 'Enter a Bill To customer name before saving.';
      setActionFeedback({ text: msg, tone: 'error' });
      showToast(msg, 'error');
      return;
    }
    if (!invoiceNumber.trim()) {
      const msg = 'Enter an Invoice # before saving.';
      setActionFeedback({ text: msg, tone: 'error' });
      showToast(msg, 'error');
      return;
    }
    const cleanDate = invDate.trim() || todayIso();
    if (!invDate.trim()) setInvDate(cleanDate);

    setSaving(true);
    setActionFeedback(null);
    try {
      const wasNew = !editingInvoiceId;
      const result = await saveInvoiceWithItems(uid, userEmail, {
        existingId: editingInvoiceId ?? undefined,
        existingOwnerId: editingOwnerId ?? undefined,
        existingIssuedByEmail: editingIssuedByEmail ?? undefined,
        invoiceNumber,
        date: cleanDate,
        customerName,
        customerAddress,
        companyName: company.companyName,
        companyLine1: company.companyLine1,
        companyLine2: company.companyLine2,
        status: nextStatus,
        items,
      });
      setEditingInvoiceId(result.id);
      setEditingOwnerId(result.record.ownerId);
      setEditingIssuedByEmail(result.record.issuedByEmail ?? userEmail);
      setInvStatus(result.record.status);
      setItems(result.items);
      const updatedInvoices = [result.record, ...invoices.filter((i) => i.id !== result.id)];
      setInvoices(updatedInvoices);

      // Advance invoice sequence independently so a secondary error cannot mask a saved invoice
      if (wasNew && isAdmin) {
        try {
          const nextSeq = computeNextSequence(company.nextSequence + 1, updatedInvoices);
          const savedSettings = await saveCompanySettings(uid, { ...company, nextSequence: nextSeq });
          setCompany(savedSettings);
        } catch (seqErr) {
          console.warn('Unable to advance invoice sequence:', seqErr);
        }
      }
      const okMsg =
        nextStatus === 'issued'
          ? `Saved & issued ${result.record.invoiceNumber}.`
          : `Saved draft ${result.record.invoiceNumber}.`;
      setActionFeedback({ text: okMsg, tone: 'info' });
      showToast(okMsg);
    } catch (err) {
      const errMsg = formatUserError(err, 'Unable to save invoice.');
      setActionFeedback({ text: errMsg, tone: 'error' });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCurrentPaid = async () => {
    if (!uid || !editingInvoiceId || !canIssueInvoices) return;
    setSaving(true);
    try {
      await markInvoiceStatus(editingInvoiceId, 'paid');
      setInvStatus('paid');
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === editingInvoiceId ? { ...inv, status: 'paid' } : inv)),
      );
      const msg = `Marked ${invoiceNumber} as Paid.`;
      setActionFeedback({ text: msg, tone: 'info' });
      showToast(msg);
    } catch (err) {
      const errMsg = formatUserError(err, 'Unable to update status.');
      setActionFeedback({ text: errMsg, tone: 'error' });
      showToast(errMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNewInvoice = () => {
    setEditingInvoiceId(null);
    setEditingOwnerId(null);
    setEditingIssuedByEmail(null);
    setInvStatus('draft');
    const nextSeq = computeNextSequence(company.nextSequence, invoices);
    setInvoiceNumber(formatInvoiceNumber(nextSeq));
    setInvDate(todayIso());
    setCustomerName(DEFAULT_CUSTOMER.name);
    setCustomerAddress(DEFAULT_CUSTOMER.address);
    setItems([]);
    setActiveTab('invoice');
  };

  const handleOpenInvoice = async (inv: InvoiceRecord) => {
    if (!uid || !isActiveMember) return;
    try {
      const loadedItems = await getInvoiceItems(inv.id);
      setEditingInvoiceId(inv.id);
      setEditingOwnerId(inv.ownerId);
      setEditingIssuedByEmail(inv.issuedByEmail ?? null);
      setInvStatus(inv.status);
      setInvoiceNumber(inv.invoiceNumber);
      setInvDate(inv.date);
      setCustomerName(inv.customerName);
      setCustomerAddress(inv.customerAddress);
      setCompany((prev) => ({
        ...prev,
        companyName: inv.companyName,
        companyLine1: inv.companyLine1,
        companyLine2: inv.companyLine2,
      }));
      setItems(loadedItems);
      setActiveTab('invoice');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open invoice.', 'error');
    }
  };

  const handleDuplicateFromRecord = async (inv: InvoiceRecord) => {
    if (!uid || !isActiveMember) return;
    try {
      const loadedItems = await getInvoiceItems(inv.id);
      setEditingInvoiceId(null);
      setEditingOwnerId(null);
      setEditingIssuedByEmail(null);
      setInvStatus('draft');
      const nextSeq = computeNextSequence(company.nextSequence, invoices);
      setInvoiceNumber(formatInvoiceNumber(nextSeq));
      setInvDate(todayIso());
      setCustomerName(inv.customerName);
      setCustomerAddress(inv.customerAddress);
      setItems(
        loadedItems.map((it, idx) => ({
          ...it,
          id: makeSafeId('item'),
          sortOrder: idx,
        })),
      );
      setActiveTab('invoice');
      showToast(`Duplicated ${inv.invoiceNumber} to a new invoice.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to duplicate invoice.', 'error');
    }
  };

  const handleDuplicateCurrent = () => {
    setEditingInvoiceId(null);
    setEditingOwnerId(null);
    setEditingIssuedByEmail(null);
    setInvStatus('draft');
    const nextSeq = computeNextSequence(company.nextSequence, invoices);
    setInvoiceNumber(formatInvoiceNumber(nextSeq));
    setInvDate(todayIso());
    setItems(items.map((it, idx) => ({ ...it, id: makeSafeId('item'), sortOrder: idx })));
    showToast('Duplicated to a new editable invoice.');
  };

  const handleMarkHistoryStatus = async (inv: InvoiceRecord, status: InvoiceStatus) => {
    if (!uid || !canIssueInvoices) return;
    await markInvoiceStatus(inv.id, status);
    setInvoices((prev) => prev.map((r) => (r.id === inv.id ? { ...r, status } : r)));
    if (editingInvoiceId === inv.id) setInvStatus(status);
    showToast(`Marked ${inv.invoiceNumber} as ${status}.`);
  };

  const handleDeleteInvoice = async (inv: InvoiceRecord) => {
    if (!uid) return;
    await deleteInvoiceWithItems(inv.id);
    const remaining = invoices.filter((r) => r.id !== inv.id);
    setInvoices(remaining);
    if (editingInvoiceId === inv.id) {
      handleNewInvoice();
    }
    showToast(`Deleted ${inv.invoiceNumber}.`);
  };

  const handleQuickSaveProduct = async (item: InvoiceLineItem) => {
    const cleanName = item.description.trim();
    if (!cleanName) return;
    await handleCreateProduct({
      name: cleanName,
      brand: 'Other',
      sku: '',
      unit: '',
      rate: roundRate(item.rate),
    });
  };

  const handleQuickSaveCustomer = async (name: string, address: string) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const exists = customers.some((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      showToast(`"${cleanName}" is already in your customers list.`);
      return;
    }
    await handleCreateCustomer({ name: cleanName, address: address.trim(), phone: '' });
  };

  // ---------- PDF / Print ----------
  const closeExportModal = () => {
    setExportModal((prev) => {
      if (prev) URL.revokeObjectURL(prev.generated.pdfUrl);
      return null;
    });
  };

  const buildPdfPayload = () => ({
    companyName: company.companyName,
    companyLine1: company.companyLine1,
    companyLine2: company.companyLine2,
    invoiceNumber,
    date: invDate,
    customerName,
    customerAddress,
    items,
  });

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    setActionFeedback(null);
    try {
      const generated = await generateInvoicePdf(buildPdfPayload());
      // Replace any previous modal URL cleanly
      setExportModal((prev) => {
        if (prev) URL.revokeObjectURL(prev.generated.pdfUrl);
        return { mode: 'pdf', generated };
      });
      // Attempt immediate download AND leave modal open with fresh user-gesture link
      try {
        triggerFileDownload(generated.pdfUrl, generated.filename);
      } catch {
        // Fallback link is visible inside the opened modal
      }
      const msg = `PDF ready: ${generated.filename}`;
      setActionFeedback({ text: msg, tone: 'info' });
      showToast(msg);
    } catch (err) {
      const errMsg = formatUserError(err, 'Unable to generate PDF.');
      setActionFeedback({ text: errMsg, tone: 'error' });
      showToast(errMsg, 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    if (!isRunningInIframe()) {
      setActiveTab('invoice');
      closeExportModal();
      try {
        window.print();
        return;
      } catch {
        // Fall through to export modal
      }
    }
    // Inside sandboxed preview iframes, browser print is blocked — open crisp print/export modal
    setExportingPdf(true);
    setActionFeedback(null);
    void generateInvoicePdf(buildPdfPayload())
      .then((generated) => {
        setExportModal((prev) => {
          if (prev) URL.revokeObjectURL(prev.generated.pdfUrl);
          return { mode: 'print', generated };
        });
        const msg = 'Preview ready — use Download PDF or Open in New Tab to print.';
        setActionFeedback({ text: msg, tone: 'info' });
        showToast(msg);
      })
      .catch((err) => {
        const errMsg = formatUserError(err, 'Unable to prepare invoice for printing.');
        setActionFeedback({ text: errMsg, tone: 'error' });
        showToast(errMsg, 'error');
      })
      .finally(() => {
        setExportingPdf(false);
      });
  };

  // ---------- Admin Bulk Upload & Team Assignment ----------
  const handleBulkImportProducts = async (
    rows: { name: string; brand: string; sku: string; unit: string; rate: number }[],
  ): Promise<{ createdCount: number; updatedCount: number }> => {
    if (uid && isAdmin) {
      const res = await bulkUpsertProducts(uid, rows, products);
      setProducts(res.results);
      showToast(`Saved ${res.createdCount} new & updated ${res.updatedCount} products.`);
      return { createdCount: res.createdCount, updatedCount: res.updatedCount };
    }
    throw new Error('Sign in as an Admin to bulk upload products.');
  };

  const handleBulkImportCustomers = async (
    rows: { name: string; address: string; phone: string }[],
  ): Promise<{ createdCount: number; updatedCount: number }> => {
    if (uid && isAdmin) {
      const res = await bulkUpsertCustomers(uid, rows, customers);
      setCustomers(res.results);
      showToast(`Saved ${res.createdCount} new & updated ${res.updatedCount} customers.`);
      return { createdCount: res.createdCount, updatedCount: res.updatedCount };
    }
    throw new Error('Sign in as an Admin to bulk upload customers.');
  };

  const handleSaveCompanySettings = async (next: CompanySettings) => {
    if (uid && isAdmin) {
      const saved = await saveCompanySettings(uid, next);
      setCompany(saved);
      if (!editingInvoiceId) {
        setInvoiceNumber(formatInvoiceNumber(computeNextSequence(saved.nextSequence, invoices)));
      }
      showToast('Saved invoice defaults.');
    } else {
      showToast('Only admins can update invoice defaults.', 'error');
    }
  };

  const handleAssignMember = async (input: {
    email: string;
    displayName: string;
    role: MemberRole;
    canIssueInvoices: boolean;
    active: boolean;
  }) => {
    if (!uid || !userEmail || !isAdmin) {
      throw new Error('Only admins can assign users.');
    }
    const saved = await upsertCompanyMember(userEmail, input);
    setMembers((prev) => {
      const rest = prev.filter((m) => m.id !== saved.id);
      return [...rest, saved].sort((a, b) => a.email.localeCompare(b.email));
    });
    showToast(`Assigned ${saved.email} (${saved.role}).`);
  };

  const handleUpdateMember = async (
    member: CompanyMember,
    patch: Partial<Pick<CompanyMember, 'displayName' | 'role' | 'canIssueInvoices' | 'active'>>,
  ) => {
    if (!userEmail || !isAdmin) return;
    const updated = await updateCompanyMember(userEmail, member, patch);
    setMembers((prev) => prev.map((m) => (m.id === member.id ? updated : m)));
    showToast(`Updated permissions for ${member.email}.`);
  };

  const handleRemoveMember = async (member: CompanyMember) => {
    if (!isAdmin) return;
    await deleteCompanyMember(member.id);
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    showToast(`Removed ${member.email}.`);
  };

  const showAdminTab = isAdmin;
  const navItems: { id: Tab; label: string }[] = [
    { id: 'invoice', label: 'Invoice' },
    { id: 'products', label: 'Products' },
    { id: 'customers', label: 'Customers' },
    { id: 'history', label: 'History' },
    ...(showAdminTab ? [{ id: 'admin' as Tab, label: 'Admin' }] : []),
  ];

  const isUnauthorizedSignedIn = authReady && uid && accessChecked && !isActiveMember;
  const currentRoleLabel = isAdmin
    ? 'Admin'
    : myMember?.active && myMember?.canIssueInvoices
      ? 'Invoice Issuer'
      : myMember?.active
        ? 'Viewer'
        : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('invoice')}
            className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            Eid Brothers Inc
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleDownloadPdf()}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportingPdf ? 'Creating PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 print-only-container">
        {/* Clean workspace toolbar bar (account sync, role, toast) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-medium text-slate-800">
              {activeTab === 'invoice' && 'Invoice Builder'}
              {activeTab === 'products' && 'Product Catalog'}
              {activeTab === 'customers' && 'Customer Directory'}
              {activeTab === 'history' && 'Invoice History'}
              {activeTab === 'admin' && 'Admin Dashboard'}
            </span>
            <span aria-hidden="true">·</span>
            <span>All prices in USD</span>
            {currentRoleLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-700 font-medium">{currentRoleLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {toast && (
              <span
                role="status"
                className={`text-xs font-medium ${
                  toast.tone === 'error' ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {toast.text}
              </span>
            )}
            {authReady &&
              (user ? (
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <span className="hidden sm:inline truncate max-w-[200px]">{user.email}</span>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google
                </button>
              ))}
          </div>
        </div>

        {/* Unassigned User Notice */}
        {isUnauthorizedSignedIn && user && (
          <div className="no-print mb-5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3.5 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">Your account ({user.email}) is not yet assigned to issue invoices.</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Ask the admin ({ROOT_ADMIN_EMAIL}) to assign your email in the Admin Dashboard under Authorized Users.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'invoice' && (
          <InvoiceBuilder
            products={mergedProducts}
            customers={customers}
            company={company}
            editingInvoiceId={editingInvoiceId}
            status={invStatus}
            invoiceNumber={invoiceNumber}
            date={invDate}
            customerName={customerName}
            customerAddress={customerAddress}
            items={items}
            saving={saving}
            exportingPdf={exportingPdf}
            canSaveIssue={!uid || canIssueInvoices}
            actionFeedback={actionFeedback}
            onSignIn={() => void handleSignIn()}
            onChangeCompany={(patch) => setCompany((prev) => ({ ...prev, ...patch }))}
            onChangeInvoiceNumber={setInvoiceNumber}
            onChangeDate={setInvDate}
            onChangeCustomer={(name, address) => {
              setCustomerName(name);
              setCustomerAddress(address);
            }}
            onChangeItems={setItems}
            onSaveInvoice={handleSaveInvoice}
            onMarkPaid={handleMarkCurrentPaid}
            onNewInvoice={() => {
              setActionFeedback(null);
              handleNewInvoice();
            }}
            onDuplicate={handleDuplicateCurrent}
            onQuickSaveProduct={handleQuickSaveProduct}
            onQuickSaveCustomer={handleQuickSaveCustomer}
            onDownloadPdf={handleDownloadPdf}
            onPrint={handlePrint}
          />
        )}

        {activeTab === 'products' && (
          <ProductsManager
            products={mergedProducts}
            customProductIds={customProductIds}
            overriddenSkus={overriddenSkus}
            loading={dataLoading}
            onCreate={handleCreateProduct}
            onUpdate={handleUpdateProduct}
            onDelete={handleDeleteProduct}
            onAddToInvoice={handleAddProductToInvoice}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersManager
            customers={customers}
            loading={dataLoading}
            onCreate={handleCreateCustomer}
            onUpdate={handleUpdateCustomer}
            onDelete={handleDeleteCustomer}
            onSelectForInvoice={(customer) => {
              if (invStatus === 'paid' && editingInvoiceId) {
                showToast('Current invoice is Paid and locked. Start a new invoice first.', 'error');
                return;
              }
              setCustomerName(customer.name);
              setCustomerAddress(customer.address);
              setActiveTab('invoice');
              showToast(`Selected "${customer.name}".`);
            }}
          />
        )}

        {activeTab === 'history' && (
          <InvoiceHistory
            invoices={invoices}
            loading={dataLoading}
            canManageAll={isAdmin}
            currentUserUid={uid}
            onOpen={(inv) => void handleOpenInvoice(inv)}
            onDuplicate={(inv) => void handleDuplicateFromRecord(inv)}
            onMarkStatus={handleMarkHistoryStatus}
            onDelete={handleDeleteInvoice}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminDashboard
            products={mergedProducts}
            customers={customers}
            invoices={invoices}
            members={members}
            company={company}
            userEmail={user?.email ?? null}
            onBulkImportProducts={handleBulkImportProducts}
            onBulkImportCustomers={handleBulkImportCustomers}
            onSaveCompanySettings={handleSaveCompanySettings}
            onAssignMember={handleAssignMember}
            onUpdateMember={handleUpdateMember}
            onRemoveMember={handleRemoveMember}
            onOpenInvoice={(inv) => void handleOpenInvoice(inv)}
          />
        )}
      </main>

      {exportModal && (
        <InvoiceExportModal
          mode={exportModal.mode}
          generated={exportModal.generated}
          inIframe={isRunningInIframe()}
          onClose={closeExportModal}
          onTriggerPrint={() => {
            closeExportModal();
            setActiveTab('invoice');
            window.setTimeout(() => {
              try {
                window.print();
              } catch {
                showToast('Browser print is blocked in this frame.', 'error');
              }
            }, 60);
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-40 max-w-sm rounded-xl px-4 py-3 text-xs font-medium shadow-lg border ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
