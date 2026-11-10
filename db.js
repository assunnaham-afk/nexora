import { DEFAULT_EXPENSE_CATS } from './finance';
import { DEFAULT_POS } from './pos';

const KEY = 'assunnah_payslip_db_v1';
export const DB_KEY = KEY;
const FIN = ['branches', 'utilities', 'supplierOrders', 'expenses', 'incomes', 'users', 'products', 'sales', 'shifts', 'suppliers', 'purchases', 'refunds', 'transfers', 'supplierReturns', 'batches', 'customers', 'promotions', 'losses', 'heldSales', 'cashMoves', 'bookings', 'activity', 'adjustments', 'stockTakes', 'wsCustomers', 'salesDocs', 'customerPayments'];
const cloneSec = (s = {}) => ({ default_code: s.default_code !== false, codes: Array.isArray(s.codes) ? s.codes : [] });
export const BLANK_COMPANY = { name: '', reg: '', addr: '', tel: '' };
const clonePos = (p = {}) => ({ ...DEFAULT_POS, ...p, loyalty: { ...DEFAULT_POS.loyalty, ...(p.loyalty || {}) }, printer: { ...DEFAULT_POS.printer, ...(p.printer || {}) }, currencies: Array.isArray(p.currencies) && p.currencies.length ? p.currencies : [...DEFAULT_POS.currencies] });

export const DEFAULT_COMPANY = {
  name: 'AS SUNNAH ARAB MART',
  reg: '(NS0224570- K)',
  addr: 'JC 1130, Jln Bestari 1, Bandar Jasin Bestari, 77200 Bemban, Malacca',
  tel: 'Tel.: +65341772 / 0166557014',
};

export const DEFAULT_LAYOUT = {
  ratio: 65,
  align: {
    empName: 'left', empPos: 'left', empPeriod: 'left',
    basic: 'right', ot: 'right', bonus: 'right', other: 'right',
    kwsp: 'right', socso: 'right', eis: 'right', adv: 'right',
    bankName: 'left', accName: 'left', accNo: 'left', paidBy: 'left', chequeNo: 'left',
  },
  labels: {
    basic: 'Basic Salary (working days)', ot: 'Over Time (Rate × Hour)', bonus: 'Extra Bonus', other: 'Other Payment',
    kwsp: 'KWSP', socso: 'SOCSO', eis: 'EIS', adv: 'Advances',
  },
};

const cloneLayout = () => ({ ...DEFAULT_LAYOUT, align: { ...DEFAULT_LAYOUT.align }, labels: { ...DEFAULT_LAYOUT.labels } });
export const emptyData = () => ({ employees: [], payslips: [], company: { ...DEFAULT_COMPANY }, layout: cloneLayout(), _overrides: {}, ...Object.fromEntries(FIN.map((k) => [k, []])), expenseCategories: [...DEFAULT_EXPENSE_CATS], pos: clonePos(), security: cloneSec() });

export function normalize(d) {
  if (!d || !Array.isArray(d.employees) || !Array.isArray(d.payslips)) return emptyData();
  const layout = d.layout || cloneLayout();
  const { _files, ...rest } = d;
  return {
    ...rest,
    ...Object.fromEntries(FIN.map((k) => [k, Array.isArray(d[k]) ? d[k] : []])),
    expenseCategories: Array.isArray(d.expenseCategories) && d.expenseCategories.length ? d.expenseCategories : [...DEFAULT_EXPENSE_CATS],
    company: { ...DEFAULT_COMPANY, ...(d.company || {}) },
    layout: { ratio: layout.ratio || 65, align: { ...DEFAULT_LAYOUT.align, ...(layout.align || {}) }, labels: { ...DEFAULT_LAYOUT.labels } },
    _overrides: d._overrides || {},
    pos: clonePos(d.pos),
    security: cloneSec(d.security),
  };
}

export function loadData() {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyData();
  } catch (e) {
    return emptyData();
  }
}

export function persist(d) {
  try { window.localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
}

export function isPersistent() {
  try { window.localStorage.setItem('__probe', '1'); window.localStorage.removeItem('__probe'); return true; } catch (e) { return false; }
}

export const newPayslipId = () => 'PS' + Date.now() + Math.random().toString(36).slice(2, 6);

export function nextStaffId(employees) {
  let max = 0;
  employees.forEach((e) => {
    const m = /^EMP(\d+)$/i.exec(e.staff_id || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return 'EMP' + String(max + 1).padStart(3, '0');
}

export function findEmployee(employees, q) {
  q = (q || '').trim().toLowerCase();
  if (!q) return null;
  return employees.find((e) => e.staff_id.toLowerCase() === q) || employees.find((e) => e.full_name.toLowerCase().includes(q)) || null;
}

export function payslipsFor(payslips, staffId) {
  return payslips
    .filter((p) => p.staff_id === staffId)
    .sort((a, b) => b.pay_year - a.pay_year || b.pay_month - a.pay_month || (b.payment_date || '').localeCompare(a.payment_date || ''));
}
