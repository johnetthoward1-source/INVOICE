import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  CompanyMember,
  CompanySettings,
  Customer,
  DEFAULT_COMPANY,
  emailToMemberId,
  InvoiceLineItem,
  InvoiceRecord,
  InvoiceStatus,
  makeSafeId,
  MemberRole,
  ORG_ID,
  Product,
  roundMoney,
  roundRate,
} from '../types';

function clampString(val: string, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function clampNumber(val: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

const ORG_PRODUCTS = `org/${ORG_ID}/products`;
const ORG_CUSTOMERS = `org/${ORG_ID}/customers`;
const ORG_INVOICES = `org/${ORG_ID}/invoices`;
const ORG_SETTINGS_DOC = `org/${ORG_ID}/settings/company`;

// ---------- RBAC / Authorized Users ----------
export async function getMyMembership(email: string): Promise<CompanyMember | null> {
  const id = emailToMemberId(email);
  const path = `companyMembers/${id}`;
  try {
    const snap = await getDoc(doc(db, 'companyMembers', id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<CompanyMember, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listCompanyMembers(): Promise<CompanyMember[]> {
  const path = 'companyMembers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CompanyMember, 'id'>) }))
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCompanyMember(
  adminEmail: string,
  input: {
    email: string;
    displayName: string;
    role: MemberRole;
    canIssueInvoices: boolean;
    active: boolean;
  },
): Promise<CompanyMember> {
  const cleanEmail = clampString(input.email, BLUEPRINT_LIMITS.nameMax).toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length < 5) {
    throw new Error('Enter a valid Google account email address.');
  }
  const id = emailToMemberId(cleanEmail);
  const path = `companyMembers/${id}`;
  const cleanName = clampString(input.displayName, BLUEPRINT_LIMITS.nameMax);
  const cleanAdmin = clampString(adminEmail, BLUEPRINT_LIMITS.nameMax).toLowerCase();
  const canIssue = input.role === 'admin' ? true : input.role === 'viewer' ? false : Boolean(input.canIssueInvoices);

  try {
    const ref = doc(db, 'companyMembers', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        role: input.role,
        canIssueInvoices: canIssue,
        active: Boolean(input.active),
        assignedBy: cleanAdmin,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        displayName: cleanName,
        role: input.role,
        canIssueInvoices: canIssue,
        active: Boolean(input.active),
        assignedBy: cleanAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      email: cleanEmail,
      displayName: cleanName,
      role: input.role,
      canIssueInvoices: canIssue,
      active: Boolean(input.active),
      assignedBy: cleanAdmin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCompanyMember(
  adminEmail: string,
  member: CompanyMember,
  patch: Partial<Pick<CompanyMember, 'displayName' | 'role' | 'canIssueInvoices' | 'active'>>,
): Promise<CompanyMember> {
  const path = `companyMembers/${member.id}`;
  const cleanAdmin = clampString(adminEmail, BLUEPRINT_LIMITS.nameMax).toLowerCase();
  const nextRole: MemberRole = patch.role ?? member.role;
  const nextCanIssue =
    patch.canIssueInvoices !== undefined
      ? nextRole === 'admin'
        ? true
        : Boolean(patch.canIssueInvoices)
      : nextRole === 'admin'
        ? true
        : nextRole === 'viewer'
          ? false
          : member.canIssueInvoices;
  const nextActive = patch.active !== undefined ? Boolean(patch.active) : member.active;
  const nextName = clampString(patch.displayName ?? member.displayName, BLUEPRINT_LIMITS.nameMax);

  try {
    await updateDoc(doc(db, 'companyMembers', member.id), {
      displayName: nextName,
      role: nextRole,
      canIssueInvoices: nextCanIssue,
      active: nextActive,
      assignedBy: cleanAdmin,
      updatedAt: serverTimestamp(),
    });
    return {
      ...member,
      displayName: nextName,
      role: nextRole,
      canIssueInvoices: nextCanIssue,
      active: nextActive,
      assignedBy: cleanAdmin,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompanyMember(memberId: string): Promise<void> {
  const path = `companyMembers/${memberId}`;
  try {
    await deleteDoc(doc(db, 'companyMembers', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Products (Shared Org Catalog) ----------
export async function listProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, ORG_PRODUCTS), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ORG_PRODUCTS);
  }
}

export async function createProduct(
  uid: string,
  input: { name: string; brand: string; sku: string; unit: string; rate: number },
): Promise<Product> {
  const id = makeSafeId('prod');
  const path = `${ORG_PRODUCTS}/${id}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.nameMax);
  if (!cleanName) throw new Error('Product name is required.');
  const payload = {
    ownerId: uid,
    name: cleanName,
    brand: clampString(input.brand, BLUEPRINT_LIMITS.brandMax),
    sku: clampString(input.sku, BLUEPRINT_LIMITS.skuMax),
    unit: clampString(input.unit, BLUEPRINT_LIMITS.unitMax),
    rate: roundRate(clampNumber(input.rate, 0, BLUEPRINT_LIMITS.maxRate)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'org', ORG_ID, 'products', id), payload);
    return {
      id,
      ownerId: uid,
      name: payload.name,
      brand: payload.brand,
      sku: payload.sku,
      unit: payload.unit,
      rate: payload.rate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  ownerId: string,
  id: string,
  input: { name: string; brand: string; sku: string; unit: string; rate: number },
): Promise<Product> {
  const path = `${ORG_PRODUCTS}/${id}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.nameMax);
  if (!cleanName) throw new Error('Product name is required.');
  const patch = {
    name: cleanName,
    brand: clampString(input.brand, BLUEPRINT_LIMITS.brandMax),
    sku: clampString(input.sku, BLUEPRINT_LIMITS.skuMax),
    unit: clampString(input.unit, BLUEPRINT_LIMITS.unitMax),
    rate: roundRate(clampNumber(input.rate, 0, BLUEPRINT_LIMITS.maxRate)),
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'org', ORG_ID, 'products', id), patch);
    return {
      id,
      ownerId,
      name: patch.name,
      brand: patch.brand,
      sku: patch.sku,
      unit: patch.unit,
      rate: patch.rate,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `${ORG_PRODUCTS}/${id}`;
  try {
    await deleteDoc(doc(db, 'org', ORG_ID, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkUpsertProducts(
  uid: string,
  incomingRows: { name: string; brand: string; sku: string; unit: string; rate: number }[],
  existingSavedProducts: Product[],
): Promise<{ createdCount: number; updatedCount: number; results: Product[] }> {
  const bySku = new Map<string, Product>();
  const byName = new Map<string, Product>();
  for (const p of existingSavedProducts) {
    if (p.sku.trim()) bySku.set(p.sku.trim().toLowerCase(), p);
    byName.set(p.name.trim().toLowerCase(), p);
  }

  let createdCount = 0;
  let updatedCount = 0;
  const resultsMap = new Map<string, Product>();
  for (const p of existingSavedProducts) {
    resultsMap.set(p.id, p);
  }

  const seenSku = new Set<string>();
  const seenNameNoSku = new Set<string>();
  const ops: Array<{
    id: string;
    ownerId: string;
    isUpdate: boolean;
    data: { name: string; brand: string; sku: string; unit: string; rate: number };
  }> = [];

  for (const raw of incomingRows) {
    const cleanName = clampString(raw.name, BLUEPRINT_LIMITS.nameMax);
    if (!cleanName) continue;
    const cleanSku = clampString(raw.sku, BLUEPRINT_LIMITS.skuMax);
    if (cleanSku) {
      const k = cleanSku.toLowerCase();
      if (seenSku.has(k)) continue;
      seenSku.add(k);
    } else {
      const k = cleanName.toLowerCase();
      if (seenNameNoSku.has(k)) continue;
      seenNameNoSku.add(k);
    }

    const data = {
      name: cleanName,
      brand: clampString(raw.brand, BLUEPRINT_LIMITS.brandMax),
      sku: cleanSku,
      unit: clampString(raw.unit, BLUEPRINT_LIMITS.unitMax),
      rate: roundRate(clampNumber(raw.rate, 0, BLUEPRINT_LIMITS.maxRate)),
    };

    const match =
      (cleanSku ? bySku.get(cleanSku.toLowerCase()) : undefined) ||
      (!cleanSku ? byName.get(cleanName.toLowerCase()) : undefined);

    if (match) {
      ops.push({ id: match.id, ownerId: match.ownerId, isUpdate: true, data });
    } else {
      ops.push({ id: makeSafeId('prod'), ownerId: uid, isUpdate: false, data });
    }
  }

  const CHUNK_SIZE = 250;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, 'org', ORG_ID, 'products', op.id);
        if (op.isUpdate) {
          batch.update(ref, { ...op.data, updatedAt: serverTimestamp() });
          updatedCount++;
        } else {
          batch.set(ref, {
            ownerId: uid,
            ...op.data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          createdCount++;
        }
        resultsMap.set(op.id, { id: op.id, ownerId: op.ownerId, ...op.data });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ORG_PRODUCTS);
  }

  return {
    createdCount,
    updatedCount,
    results: Array.from(resultsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ---------- Customers (Shared Org Directory) ----------
export async function listCustomers(): Promise<Customer[]> {
  try {
    const q = query(collection(db, ORG_CUSTOMERS), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ORG_CUSTOMERS);
  }
}

export async function createCustomer(
  uid: string,
  input: { name: string; address: string; phone: string },
): Promise<Customer> {
  const id = makeSafeId('cust');
  const path = `${ORG_CUSTOMERS}/${id}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.nameMax);
  if (!cleanName) throw new Error('Customer name is required.');
  const payload = {
    ownerId: uid,
    name: cleanName,
    address: clampString(input.address, BLUEPRINT_LIMITS.addressMax),
    phone: clampString(input.phone, BLUEPRINT_LIMITS.phoneMax),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'org', ORG_ID, 'customers', id), payload);
    return {
      id,
      ownerId: uid,
      name: payload.name,
      address: payload.address,
      phone: payload.phone,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  ownerId: string,
  id: string,
  input: { name: string; address: string; phone: string },
): Promise<Customer> {
  const path = `${ORG_CUSTOMERS}/${id}`;
  const cleanName = clampString(input.name, BLUEPRINT_LIMITS.nameMax);
  if (!cleanName) throw new Error('Customer name is required.');
  const patch = {
    name: cleanName,
    address: clampString(input.address, BLUEPRINT_LIMITS.addressMax),
    phone: clampString(input.phone, BLUEPRINT_LIMITS.phoneMax),
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'org', ORG_ID, 'customers', id), patch);
    return {
      id,
      ownerId,
      name: patch.name,
      address: patch.address,
      phone: patch.phone,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  const path = `${ORG_CUSTOMERS}/${id}`;
  try {
    await deleteDoc(doc(db, 'org', ORG_ID, 'customers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkUpsertCustomers(
  uid: string,
  incomingRows: { name: string; address: string; phone: string }[],
  existingCustomers: Customer[],
): Promise<{ createdCount: number; updatedCount: number; results: Customer[] }> {
  const byName = new Map<string, Customer>();
  for (const c of existingCustomers) {
    byName.set(c.name.trim().toLowerCase(), c);
  }

  let createdCount = 0;
  let updatedCount = 0;
  const resultsMap = new Map<string, Customer>();
  for (const c of existingCustomers) {
    resultsMap.set(c.id, c);
  }

  const seenNames = new Set<string>();
  const ops: Array<{
    id: string;
    ownerId: string;
    isUpdate: boolean;
    data: { name: string; address: string; phone: string };
  }> = [];

  for (const raw of incomingRows) {
    const cleanName = clampString(raw.name, BLUEPRINT_LIMITS.nameMax);
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const data = {
      name: cleanName,
      address: clampString(raw.address, BLUEPRINT_LIMITS.addressMax),
      phone: clampString(raw.phone, BLUEPRINT_LIMITS.phoneMax),
    };

    const match = byName.get(key);
    if (match) {
      ops.push({ id: match.id, ownerId: match.ownerId, isUpdate: true, data });
    } else {
      ops.push({ id: makeSafeId('cust'), ownerId: uid, isUpdate: false, data });
    }
  }

  const CHUNK_SIZE = 250;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, 'org', ORG_ID, 'customers', op.id);
        if (op.isUpdate) {
          batch.update(ref, { ...op.data, updatedAt: serverTimestamp() });
          updatedCount++;
        } else {
          batch.set(ref, {
            ownerId: uid,
            ...op.data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          createdCount++;
        }
        resultsMap.set(op.id, { id: op.id, ownerId: op.ownerId, ...op.data });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ORG_CUSTOMERS);
  }

  return {
    createdCount,
    updatedCount,
    results: Array.from(resultsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ---------- Company Settings (Shared Org Defaults) ----------
export async function getCompanySettings(): Promise<CompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'org', ORG_ID, 'settings', 'company'));
    if (!snap.exists()) return { ...DEFAULT_COMPANY };
    const data = snap.data();
    return {
      companyName: String(data.companyName || DEFAULT_COMPANY.companyName),
      companyLine1: String(data.companyLine1 ?? DEFAULT_COMPANY.companyLine1),
      companyLine2: String(data.companyLine2 ?? DEFAULT_COMPANY.companyLine2),
      nextSequence: Number.isFinite(Number(data.nextSequence)) ? Number(data.nextSequence) : 1,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, ORG_SETTINGS_DOC);
  }
}

export async function saveCompanySettings(
  uid: string,
  settings: CompanySettings,
): Promise<CompanySettings> {
  const clean: CompanySettings = {
    companyName: clampString(settings.companyName || DEFAULT_COMPANY.companyName, BLUEPRINT_LIMITS.companyLineMax),
    companyLine1: clampString(settings.companyLine1, BLUEPRINT_LIMITS.companyLineMax),
    companyLine2: clampString(settings.companyLine2, BLUEPRINT_LIMITS.companyLineMax),
    nextSequence: Math.floor(clampNumber(settings.nextSequence, 1, 9_999_999)),
  };
  try {
    const ref = doc(db, 'org', ORG_ID, 'settings', 'company');
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ORG_SETTINGS_DOC);
  }
}

// ---------- Invoices & Items Subcollection (Shared Org Ledger) ----------
export async function listInvoices(): Promise<InvoiceRecord[]> {
  try {
    const q = query(collection(db, ORG_INVOICES), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceRecord, 'id'>) }))
      .sort((a, b) => {
        const at =
          a.updatedAt && typeof (a.updatedAt as { toMillis?: () => number }).toMillis === 'function'
            ? (a.updatedAt as { toMillis: () => number }).toMillis()
            : 0;
        const bt =
          b.updatedAt && typeof (b.updatedAt as { toMillis?: () => number }).toMillis === 'function'
            ? (b.updatedAt as { toMillis: () => number }).toMillis()
            : 0;
        if (bt !== at) return bt - at;
        return b.date.localeCompare(a.date);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ORG_INVOICES);
  }
}

export async function getInvoiceItems(invoiceId: string): Promise<InvoiceLineItem[]> {
  const path = `${ORG_INVOICES}/${invoiceId}/items`;
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          productId: String(data.productId || ''),
          quantity: Number(data.quantity || 0),
          description: String(data.description || ''),
          rate: Number(data.rate || 0),
          amount: Number(data.amount || 0),
          sortOrder: Number(data.sortOrder || 0),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveInvoiceWithItems(
  uid: string,
  userEmail: string,
  params: {
    existingId?: string;
    existingOwnerId?: string;
    existingIssuedByEmail?: string;
    invoiceNumber: string;
    date: string;
    customerName: string;
    customerAddress: string;
    companyName: string;
    companyLine1: string;
    companyLine2: string;
    status: InvoiceStatus;
    items: InvoiceLineItem[];
  },
): Promise<{ id: string; record: InvoiceRecord; items: InvoiceLineItem[] }> {
  const id = params.existingId || makeSafeId('inv');
  const isNew = !params.existingId;
  const invPath = `${ORG_INVOICES}/${id}`;
  const cleanCustomer = clampString(params.customerName, BLUEPRINT_LIMITS.nameMax);
  const cleanInvNum = clampString(params.invoiceNumber, BLUEPRINT_LIMITS.invoiceNumberMax);
  const cleanEmail = clampString(userEmail, BLUEPRINT_LIMITS.nameMax).toLowerCase();

  if (!cleanCustomer) throw new Error('Bill To customer name is required.');
  if (!cleanInvNum) throw new Error('Invoice # is required.');
  if (!BLUEPRINT_LIMITS.datePattern.test(params.date)) {
    throw new Error('Date must be in YYYY-MM-DD format.');
  }

  const sanitizedItems: InvoiceLineItem[] = params.items
    .filter((it) => it.description.trim().length > 0 && Number(it.quantity) > 0)
    .slice(0, BLUEPRINT_LIMITS.maxItems)
    .map((it, idx) => {
      const qty = clampNumber(it.quantity, BLUEPRINT_LIMITS.minQty, BLUEPRINT_LIMITS.maxQty);
      const rate = roundRate(clampNumber(it.rate, 0, BLUEPRINT_LIMITS.maxRate));
      const amount = roundMoney(qty * rate);
      return {
        id: it.id && BLUEPRINT_LIMITS.idPattern.test(it.id) ? it.id : makeSafeId('item'),
        productId: clampString(it.productId || '', BLUEPRINT_LIMITS.idMaxLength),
        quantity: qty,
        description: clampString(it.description, BLUEPRINT_LIMITS.descriptionMax),
        rate,
        amount,
        sortOrder: idx,
      };
    });

  const totalAmount = roundMoney(
    clampNumber(
      sanitizedItems.reduce((sum, it) => sum + it.amount, 0),
      0,
      BLUEPRINT_LIMITS.maxTotal,
    ),
  );

  try {
    const batch = writeBatch(db);
    const invRef = doc(db, 'org', ORG_ID, 'invoices', id);

    let existingItemIds: string[] = [];
    if (!isNew) {
      const prevItems = await getDocs(query(collection(db, invPath, 'items'), limit(200)));
      existingItemIds = prevItems.docs.map((d) => d.id);
    }

    const baseHeader = {
      invoiceNumber: cleanInvNum,
      date: params.date,
      customerName: cleanCustomer,
      customerAddress: clampString(params.customerAddress, BLUEPRINT_LIMITS.addressMax),
      companyName: clampString(params.companyName || DEFAULT_COMPANY.companyName, BLUEPRINT_LIMITS.companyLineMax),
      companyLine1: clampString(params.companyLine1, BLUEPRINT_LIMITS.companyLineMax),
      companyLine2: clampString(params.companyLine2, BLUEPRINT_LIMITS.companyLineMax),
      itemCount: sanitizedItems.length,
      totalAmount,
      status: isNew && params.status === 'paid' ? 'issued' : params.status,
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      batch.set(invRef, {
        ownerId: uid,
        issuedByEmail: cleanEmail,
        ...baseHeader,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(invRef, baseHeader);
    }

    const keepIds = new Set(sanitizedItems.map((it) => it.id));
    for (const oldId of existingItemIds) {
      if (!keepIds.has(oldId)) {
        batch.delete(doc(db, 'org', ORG_ID, 'invoices', id, 'items', oldId));
      }
    }

    const existingSet = new Set(existingItemIds);
    for (const item of sanitizedItems) {
      const itemRef = doc(db, 'org', ORG_ID, 'invoices', id, 'items', item.id);
      if (existingSet.has(item.id)) {
        batch.update(itemRef, {
          productId: item.productId,
          quantity: item.quantity,
          description: item.description,
          rate: item.rate,
          amount: item.amount,
          sortOrder: item.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(itemRef, {
          ownerId: uid,
          productId: item.productId,
          quantity: item.quantity,
          description: item.description,
          rate: item.rate,
          amount: item.amount,
          sortOrder: item.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    return {
      id,
      items: sanitizedItems,
      record: {
        id,
        ownerId: isNew ? uid : params.existingOwnerId || uid,
        issuedByEmail: isNew ? cleanEmail : params.existingIssuedByEmail || cleanEmail,
        invoiceNumber: baseHeader.invoiceNumber,
        date: baseHeader.date,
        customerName: baseHeader.customerName,
        customerAddress: baseHeader.customerAddress,
        companyName: baseHeader.companyName,
        companyLine1: baseHeader.companyLine1,
        companyLine2: baseHeader.companyLine2,
        itemCount: baseHeader.itemCount,
        totalAmount: baseHeader.totalAmount,
        status: baseHeader.status,
      },
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, invPath);
  }
}

export async function markInvoiceStatus(
  invoiceId: string,
  status: InvoiceStatus,
): Promise<void> {
  const path = `${ORG_INVOICES}/${invoiceId}`;
  try {
    await updateDoc(doc(db, 'org', ORG_ID, 'invoices', invoiceId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvoiceWithItems(invoiceId: string): Promise<void> {
  const path = `${ORG_INVOICES}/${invoiceId}`;
  try {
    const itemsSnap = await getDocs(query(collection(db, path, 'items'), limit(200)));
    const batch = writeBatch(db);
    for (const d of itemsSnap.docs) {
      batch.delete(d.ref);
    }
    batch.delete(doc(db, 'org', ORG_ID, 'invoices', invoiceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
