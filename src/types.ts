export interface Product {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  sku: string;
  unit: string;
  rate: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InvoiceStatus = 'draft' | 'issued' | 'paid';

export interface InvoiceLineItem {
  id: string;
  productId: string;
  quantity: number;
  description: string;
  rate: number;
  amount: number;
  sortOrder: number;
}

export type MemberRole = 'admin' | 'issuer' | 'viewer';

export interface CompanyMember {
  id: string;
  email: string;
  displayName: string;
  role: MemberRole;
  canIssueInvoices: boolean;
  active: boolean;
  assignedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceRecord {
  id: string;
  ownerId: string;
  issuedByEmail?: string;
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  customerName: string;
  customerAddress: string;
  companyName: string;
  companyLine1: string;
  companyLine2: string;
  itemCount: number;
  totalAmount: number;
  status: InvoiceStatus;
  items?: InvoiceLineItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanySettings {
  companyName: string;
  companyLine1: string;
  companyLine2: string;
  nextSequence: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  nameMax: 120,
  brandMax: 60,
  skuMax: 40,
  unitMax: 30,
  addressMax: 200,
  phoneMax: 40,
  invoiceNumberMax: 40,
  companyLineMax: 120,
  descriptionMax: 160,
  maxRate: 1_000_000,
  maxQty: 1_000_000,
  minQty: 0.01,
  maxItems: 200,
  maxTotal: 100_000_000,
} as const;

export const INVOICE_BRANDS = [
  'Rim',
  'Remia',
  'Perla',
  'Mitr Phol',
  'Saline',
  'Warda',
  'Vicco Malt',
  'Obst',
  'Pop',
  'Exeter',
  'Zeina',
  'Safco',
  'ORC',
  'La Rose Blanche',
  'Savana',
  'Kingtox',
  'Freshly',
  'American Nut',
  'Orinex',
  'Clora',
  'Narpa',
  'Solo',
  'Floyd',
  'Other',
] as const;

export const DEFAULT_COMPANY: CompanySettings = {
  companyName: 'Eid Brothers Inc',
  companyLine1: 'Via Town Bushrod Island Monrovia',
  companyLine2: 'Liberia',
  nextSequence: 1,
};

export const DEFAULT_CUSTOMER = {
  name: 'Pee Cee',
  address: 'Sinkor',
};

// Rows visible on a single page of the exact Eid Brothers Inc invoice table
export const INVOICE_PAGE_ROWS = 12;

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundRate(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100000) / 100000;
}

export function formatUsd(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatRate(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  const rounded2 = Math.round(num * 100) / 100;
  if (Math.abs(num - rounded2) < 1e-6) {
    return formatUsd(num);
  }
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 5,
  });
}

export function formatQty(val: number): string {
  if (!Number.isFinite(val)) return '';
  if (Number.isInteger(val)) return String(val);
  return String(Math.round(val * 100) / 100);
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate || !BLUEPRINT_LIMITS.datePattern.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatInvoiceNumber(seq: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(seq) ? seq : 1));
  return `INV-${String(safe).padStart(4, '0')}`;
}

export const ROOT_ADMIN_EMAIL = 'johnetthoward1@gmail.com';
export const ORG_ID = 'eid_brothers';

export function emailToMemberId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 128);
}

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}
