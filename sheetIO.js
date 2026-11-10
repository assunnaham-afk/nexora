import * as XLSX from 'xlsx';
import { num } from './payroll';
import { round2, uid } from './finance';
import { adjustStock, normPhone, stockOf } from './pos';
import { nextStaffId } from './db';

const low = (s) => String(s ?? '').trim().toLowerCase();
const pad = (n) => String(n).padStart(2, '0');

function toISO(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null;
}

const C = (h, k, type = 'text', extra = {}) => ({ h, k, type, ...extra });
const STATUS = (opts) => ({ type: 'choice', opts });

export const SPECS = {
  products: {
    title: 'Products', coll: 'products', stock: true, dupKey: (r) => (r.sku ? `sku:${low(r.sku)}` : r.name ? `name:${low(r.name)}` : ''),
    cols: (d) => [
      C('Name *', 'name', 'text', { required: true }), C('Barcode / SKU', 'sku'), C('Category', 'category'),
      C('Selling price *', 'price', 'num', { required: true }), C('Cost price', 'cost', 'num'), C('Unit', 'unit'),
      C('Low-stock alert at', 'low_stock', 'num'), C('Reorder quantity', 'reorder_qty', 'num'),
      C('Supplier', 'supplier_id', 'ref', { list: d.suppliers }), C('Status', 'status', 'choice', STATUS(['Active', 'Inactive'])),
    ],
    find: (d, r) => (r.sku ? d.products.find((p) => p.sku && low(p.sku) === low(r.sku)) : null) || d.products.find((p) => low(p.name) === low(r.name)),
    create: (r) => ({ id: uid('PR'), status: 'Active', unit: 'pcs', stock: {}, created_at: new Date().toISOString(), ...r }),
    check: (r) => (r.price !== undefined && !(r.price > 0) ? 'Selling price must be more than 0' : null),
  },
  employees: {
    title: 'Employees', coll: 'employees', idKey: 'staff_id', dupKey: (r) => (r.staff_id ? low(r.staff_id) : ''),
    cols: (d) => [
      C('Staff ID', 'staff_id'), C('Full name *', 'full_name', 'text', { required: true }), C('Branch', 'branch_id', 'ref', { list: d.branches }),
      C('Department', 'department'), C('Position', 'position'), C('Phone', 'phone'), C('Date of birth', 'dob', 'date'),
      C('Join date', 'join_date', 'date'), C('Resign date', 'resign_date', 'date'), C('Address', 'address'),
      C('Basic salary', 'basic_salary', 'num'), C('Bank', 'bank_name'), C('Bank account no.', 'bank_accno'),
      C('Status', 'status', 'choice', STATUS(['Active', 'Inactive'])),
    ],
    find: (d, r) => (r.staff_id ? d.employees.find((e) => low(e.staff_id) === low(r.staff_id)) : null),
    create: (r, d) => ({ department: '', position: '', phone: '', dob: '', join_date: '', resign_date: '', address: '', basic_salary: 0, bank_name: '', bank_accno: '', status: 'Active', ...r, staff_id: r.staff_id || nextStaffId(d.employees) }),
  },
  suppliers: {
    title: 'Suppliers', coll: 'suppliers', dupKey: (r) => low(r.name),
    cols: () => [
      C('Supplier name *', 'name', 'text', { required: true }), C('Contact person', 'contact_person'), C('Phone', 'phone'), C('Email', 'email'),
      C('Registration / tax no.', 'reg_no'), C('Address', 'address'), C('Payment terms', 'payment_terms'), C('Bank account', 'bank'), C('Notes', 'notes'),
    ],
    find: (d, r) => d.suppliers.find((s) => low(s.name) === low(r.name)),
    create: (r) => ({ id: uid('SU'), created_at: new Date().toISOString(), ...r }),
  },
  customers: {
    title: 'Customers', coll: 'customers', dupKey: (r) => r.phone || '',
    cols: () => [
      C('Customer name *', 'name', 'text', { required: true }), C('Phone *', 'phone', 'phone', { required: true }), C('Email', 'email'),
      C('Birthday', 'birthday', 'date'), C('Points', 'points', 'int'), C('Notes', 'notes'),
    ],
    find: (d, r) => d.customers.find((c) => normPhone(c.phone) === r.phone),
    create: (r) => ({ id: uid('CU'), points: 0, visits: 0, total_spent: 0, created_at: new Date().toISOString(), ...r }),
    check: (r) => (r.phone !== undefined && r.phone.length < 6 ? 'Phone number looks too short' : r.points !== undefined && r.points < 0 ? 'Points cannot be negative' : null),
  },
};

const stockHead = (b) => `Stock - ${b.name}`;

export function exportBook(kind, data, template = false) {
  const spec = SPECS[kind];
  const cols = spec.cols(data);
  const head = [...cols.map((c) => c.h), ...(spec.stock ? data.branches.map(stockHead) : [])];
  const out = (c, r) => {
    const v = r[c.k];
    if (c.type === 'ref') return c.list.find((x) => x.id === v)?.name || '';
    return v ?? '';
  };
  const rows = template ? [] : data[spec.coll].map((r) => [...cols.map((c) => out(c, r)), ...(spec.stock ? data.branches.map((b) => stockOf(r, b.id)) : [])]);
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws['!cols'] = head.map((h) => ({ wch: Math.max(12, h.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, spec.title);
  XLSX.writeFile(wb, `${spec.title.toLowerCase()}_${template ? 'template' : new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function readBook(file) {
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { defval: '' });
}

function parseCell(c, raw) {
  if (raw === '' || raw === null || raw === undefined) return [undefined];
  if (c.type === 'num') { const n = Number(String(raw).replace(/,/g, '')); return Number.isFinite(n) ? [round2(n)] : [undefined, `${c.h} is not a number`]; }
  if (c.type === 'int') { const n = Number(raw); return Number.isInteger(n) ? [n] : [undefined, `${c.h} must be a whole number`]; }
  if (c.type === 'date') { const v = toISO(raw); return v ? [v] : [undefined, `${c.h} is not a date (use YYYY-MM-DD or DD/MM/YYYY)`]; }
  if (c.type === 'phone') return [normPhone(raw)];
  if (c.type === 'choice') { const v = c.opts.find((o) => low(o) === low(raw)); return v ? [v] : [undefined, `${c.h} must be one of ${c.opts.join(', ')}`]; }
  if (c.type === 'ref') { const v = c.list.find((x) => low(x.name) === low(raw)); return v ? [v.id] : [undefined, `${c.h} "${raw}" not found`]; }
  return [String(raw).trim()];
}

export function planImport(kind, rows, data, withStock) {
  const spec = SPECS[kind];
  const cols = spec.cols(data);
  const norm = (s) => low(s).replace(/\s*\*$/, '');
  const seen = new Set();
  return rows.map((raw, i) => {
    const byHead = Object.fromEntries(Object.entries(raw).map(([k, v]) => [norm(k), v]));
    const rec = {};
    const errs = [];
    cols.forEach((c) => { const [v, e] = parseCell(c, byHead[norm(c.h)]); if (e) errs.push(e); if (v !== undefined && v !== '') rec[c.k] = v; });
    const stock = {};
    if (spec.stock && withStock) data.branches.forEach((b) => { const v = byHead[norm(stockHead(b))]; if (v !== '' && v !== undefined) { const n = Number(v); if (Number.isFinite(n) && n >= 0) stock[b.id] = round2(n); else errs.push(`${stockHead(b)} must be 0 or more`); } });
    const hit = spec.find(data, rec);
    cols.filter((c) => c.required && rec[c.k] === undefined && !hit).forEach((c) => errs.push(`${c.h.replace(' *', '')} is required`));
    const chk = spec.check?.(rec);
    if (chk) errs.push(chk);
    const key = hit ? `id:${hit.id || hit.staff_id}` : spec.dupKey(rec);
    if (key && seen.has(key)) errs.push('Same item appears twice in the file');
    if (key) seen.add(key);
    const empty = !Object.keys(rec).length && !Object.keys(stock).length;
    return { row: i + 2, rec, stock, hitId: hit ? (spec.idKey ? hit[spec.idKey] : hit.id) : null, action: empty ? 'skip' : errs.length ? 'error' : hit ? 'update' : 'add', errs, label: rec.name || rec.full_name || hit?.name || hit?.full_name || '' };
  });
}

export function applyImport(d, kind, plan) {
  const spec = SPECS[kind];
  const idKey = spec.idKey || 'id';
  plan.filter((p) => p.action === 'add' || p.action === 'update').forEach((p) => {
    let rec = p.hitId ? d[spec.coll].find((x) => x[idKey] === p.hitId) : null;
    if (rec) { const keep = ['name', 'full_name'].filter((k) => p.rec[k] && low(p.rec[k]) === low(rec[k])); Object.assign(rec, p.rec, Object.fromEntries(keep.map((k) => [k, rec[k]])), { updated_at: new Date().toISOString() }); }
    else { rec = spec.create(p.rec, d); d[spec.coll].push(rec); }
    Object.entries(p.stock).forEach(([bid, qty]) => { const delta = round2(qty - num(rec.stock?.[bid])); if (delta) adjustStock(d, rec.id, bid, delta); else rec.stock = { ...rec.stock, [bid]: qty }; });
  });
}
