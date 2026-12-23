import * as XLSX from 'xlsx';
import { inferBrand } from '../data/defaultCatalog';
import { BLUEPRINT_LIMITS, Customer, Product, roundRate } from '../types';

export interface ParsedSheet {
  filename: string;
  headers: string[];
  rows: Record<string, string>[];
}

export interface ProductColumnMap {
  sku: string;
  name: string;
  unit: string;
  rate: string;
  brand: string;
}

export interface CustomerColumnMap {
  name: string;
  address: string;
  phone: string;
}

export interface ParsedProductRow {
  rowNum: number;
  sku: string;
  name: string;
  unit: string;
  brand: string;
  rate: number;
  valid: boolean;
  reason?: string;
}

export interface ParsedCustomerRow {
  rowNum: number;
  name: string;
  address: string;
  phone: string;
  valid: boolean;
  reason?: string;
}

function norm(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickHeader(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({ raw: h, n: norm(h) }));
  for (const cand of candidates) {
    const exact = normalized.find((item) => item.n === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((item) => item.n.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function detectProductColumns(headers: string[]): ProductColumnMap {
  return {
    sku: pickHeader(headers, ['itemcode', 'item', 'sku', 'code', 'productcode', 'id']),
    name: pickHeader(headers, ['description', 'productname', 'name', 'product', 'title', 'itemname']),
    unit: pickHeader(headers, ['um', 'unit', 'uom', 'pack', 'packaging', 'measure']),
    rate: pickHeader(headers, ['priceusd', 'rateusd', 'price', 'rate', 'unitprice', 'cost', 'amount']),
    brand: pickHeader(headers, ['brand', 'category', 'manufacturer', 'supplier']),
  };
}

export function detectCustomerColumns(headers: string[]): CustomerColumnMap {
  return {
    name: pickHeader(headers, ['customername', 'customer', 'billto', 'company', 'name', 'client']),
    address: pickHeader(headers, ['address', 'location', 'city', 'street', 'area']),
    phone: pickHeader(headers, ['phone', 'tel', 'telephone', 'mobile', 'contact', 'whatsapp']),
  };
}

export function parseNumericPrice(raw: string): number {
  if (!raw) return NaN;
  const cleaned = String(raw).replace(/[$,\s]/g, '');
  if (!cleaned) return NaN;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

export async function readSpreadsheetFile(file: File): Promise<ParsedSheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded file contains no readable sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    throw new Error('The uploaded file is empty.');
  }

  // Find first non-empty header row (handles sheets with a title banner row above headers)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 5); i++) {
    const nonEmpty = (matrix[i] || []).filter((cell) => String(cell ?? '').trim().length > 0).length;
    if (nonEmpty >= 2) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = (matrix[headerIdx] || []).map((cell, idx) => {
    const text = String(cell ?? '').trim();
    return text || `Column ${idx + 1}`;
  });

  // Deduplicate duplicate header names
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h} (${count + 1})`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const obj: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((h, c) => {
      const val = String(line[c] ?? '').trim();
      if (val) hasValue = true;
      obj[h] = val;
    });
    if (hasValue) rows.push(obj);
  }

  if (rows.length === 0) {
    throw new Error('No data rows found below the header row.');
  }

  return { filename: file.name, headers, rows };
}

export function mapProductRows(
  sheet: ParsedSheet,
  map: ProductColumnMap,
): ParsedProductRow[] {
  return sheet.rows.slice(0, 1000).map((row, idx) => {
    const sku = (map.sku ? row[map.sku] || '' : '').trim().slice(0, BLUEPRINT_LIMITS.skuMax);
    const name = (map.name ? row[map.name] || '' : '').trim().slice(0, BLUEPRINT_LIMITS.nameMax);
    const unit = (map.unit ? row[map.unit] || '' : '').trim().slice(0, BLUEPRINT_LIMITS.unitMax);
    const rawBrand = (map.brand ? row[map.brand] || '' : '').trim();
    const rawRate = map.rate ? row[map.rate] || '' : '';
    const parsedRate = parseNumericPrice(rawRate);

    if (!name) {
      return {
        rowNum: idx + 2,
        sku,
        name: '',
        unit,
        brand: rawBrand || 'Other',
        rate: 0,
        valid: false,
        reason: 'Missing description',
      };
    }

    if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > BLUEPRINT_LIMITS.maxRate) {
      return {
        rowNum: idx + 2,
        sku,
        name,
        unit,
        brand: rawBrand || inferBrand(sku, name),
        rate: 0,
        valid: false,
        reason: `Invalid price "${rawRate}"`,
      };
    }

    const brand = (rawBrand || inferBrand(sku, name)).slice(0, BLUEPRINT_LIMITS.brandMax);
    return {
      rowNum: idx + 2,
      sku,
      name,
      unit,
      brand,
      rate: roundRate(parsedRate),
      valid: true,
    };
  });
}

export function mapCustomerRows(
  sheet: ParsedSheet,
  map: CustomerColumnMap,
): ParsedCustomerRow[] {
  return sheet.rows.slice(0, 1000).map((row, idx) => {
    const name = (map.name ? row[map.name] || '' : '').trim().slice(0, BLUEPRINT_LIMITS.nameMax);
    const address = (map.address ? row[map.address] || '' : '')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.addressMax);
    const phone = (map.phone ? row[map.phone] || '' : '')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.phoneMax);

    if (!name) {
      return {
        rowNum: idx + 2,
        name: '',
        address,
        phone,
        valid: false,
        reason: 'Missing customer name',
      };
    }

    return {
      rowNum: idx + 2,
      name,
      address,
      phone,
      valid: true,
    };
  });
}

function downloadWorkbook(wb: XLSX.WorkBook, filename: string): void {
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadProductTemplate(): void {
  const data = [
    ['Item', 'Description', 'U/M', 'Price', 'Brand'],
    ['R008', 'Rim Natural Mineral Water 12 x 1.5L', 'Cartoon (ct)', 14.0, 'Rim'],
    ['E000', 'Exeter Corned Beef 24 x 340gr', 'Cartoon (ct)', 76.0, 'Exeter'],
    ['V000', 'Vicco Malt 24 x 330ml', 'Cartoon (ct)', 18.0, 'Vicco Malt'],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 14 }, { wch: 44 }, { wch: 16 }, { wch: 12 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  downloadWorkbook(wb, 'Eid-Brothers-Products-Template.xlsx');
}

export function downloadCustomerTemplate(): void {
  const data = [
    ['Customer Name', 'Address', 'Phone'],
    ['Pee Cee', 'Sinkor', '+231 77 000 0000'],
    ['Sample Supermarket', 'Broad Street, Monrovia', '+231 88 000 0000'],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 28 }, { wch: 32 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Customers');
  downloadWorkbook(wb, 'Eid-Brothers-Customers-Template.xlsx');
}

export function exportProductsToExcel(products: Product[]): void {
  const data = [
    ['Item', 'Description', 'U/M', 'Price', 'Brand'],
    ...products.map((p) => [p.sku, p.name, p.unit, p.rate, p.brand]),
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 14 }, { wch: 46 }, { wch: 16 }, { wch: 12 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  downloadWorkbook(wb, 'Eid-Brothers-Products.xlsx');
}

export function exportCustomersToExcel(customers: Customer[]): void {
  const data = [
    ['Customer Name', 'Address', 'Phone'],
    ...customers.map((c) => [c.name, c.address, c.phone]),
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 28 }, { wch: 32 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Customers');
  downloadWorkbook(wb, 'Eid-Brothers-Customers.xlsx');
}
