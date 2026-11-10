import { num, MONTHS, todayISO } from './payroll';

export const UTILITY_TYPES = ['Electricity', 'Water', 'Internet', 'Telephone', 'Other utility'];
export const PAY_METHODS = ['Online Transfer', 'Cash', 'Cheque', 'Card', 'DuitNow / QR', 'Auto Debit'];
export const DEFAULT_EXPENSE_CATS = ['Rental', 'Staff expenses', 'Transportation', 'Vehicle expenses', 'Maintenance and repairs', 'Office supplies', 'Marketing and advertising', 'Licences and permits', 'Bank charges', 'Other miscellaneous expenses'];

export const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const round2 = (n) => Math.round(num(n) * 100) / 100;
const pad = (n) => String(n).padStart(2, '0');

export const orderPaid = (o) => round2((o.payments || []).reduce((s, p) => s + num(p.amount), 0));
export const orderCredit = (o) => round2((o.credits || []).reduce((s, c) => s + num(c.amount), 0));
export const orderBalance = (o) => Math.max(0, round2(num(o.total_amount) - orderPaid(o) - orderCredit(o)));
export function orderStatus(o) {
  const paid = orderPaid(o) + orderCredit(o);
  if (paid > 0 && paid >= num(o.total_amount)) return 'Paid';
  return paid > 0 ? 'Partially Paid' : 'Unpaid';
}

export const termDays = (t) => { const m = /\d+/.exec(String(t || '')); return m ? Number(m[0]) : 0; };
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayISO()}T00:00:00`)) / 86400000);
export function dueOrders(data, within = 7) {
  const lim = addDays(todayISO(), within);
  return data.supplierOrders.filter((o) => o.due_date && o.due_date <= lim && orderBalance(o) > 0)
    .map((o) => ({ o, days: daysUntil(o.due_date), balance: orderBalance(o) }))
    .sort((a, b) => a.o.due_date.localeCompare(b.o.due_date));
}
export const dueLabel = (days) => (days < 0 ? `Overdue ${-days} day${days === -1 ? '' : 's'}` : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`);

export const ymLabel = (ym) => {
  const [y, m] = (ym || '').split('-').map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : '—';
};
export const incomeDate = (i) => `${i.year}-${pad(i.month)}-01`;
export const utilDate = (u, f) => (f && f.mode === 'range' ? u.payment_date : u.billing_month ? u.billing_month + '-01' : u.payment_date);

export function inPeriod(iso, f) {
  if (!f || f.mode === 'all') return true;
  if (!iso) return false;
  const [y, m] = iso.split('-').map(Number);
  if (f.mode === 'month') return y === Number(f.y) && m === Number(f.m);
  if (f.mode === 'year') return y === Number(f.y);
  return (!f.from || iso >= f.from) && (!f.to || iso <= f.to);
}

export function periodLabel(f) {
  if (f.mode === 'month') return `${MONTHS[f.m - 1]} ${f.y}`;
  if (f.mode === 'year') return `Year ${f.y}`;
  if (f.mode === 'range') return `${f.from || 'start'} to ${f.to || 'today'}`;
  return 'All time';
}

const sum = (list, k) => round2(list.reduce((s, r) => s + num(typeof k === 'function' ? k(r) : r[k]), 0));

export function financeDetails(data, f) {
  const inBranch = (r) => !f.branch || r.branch_id === f.branch;
  const income = [...data.incomes, ...posIncomeRecords(data)].filter((i) => inBranch(i) && inPeriod(incomeDate(i), f));
  const utilities = data.utilities.filter((u) => inBranch(u) && inPeriod(utilDate(u, f), f));
  const expenses = data.expenses.filter((e) => inBranch(e) && inPeriod(e.payment_date, f));
  const supplierPays = data.supplierOrders.filter(inBranch).flatMap((o) =>
    (o.payments || []).filter((p) => inPeriod(p.date, f)).map((p) => ({ ...p, order: o, branch_id: o.branch_id })));
  const outstanding = data.supplierOrders.filter((o) => inBranch(o) && orderBalance(o) > 0);
  const empBranch = Object.fromEntries(data.employees.map((e) => [e.staff_id, e.branch_id || '']));
  const salaries = data.payslips
    .filter((p) => inPeriod(`${p.pay_year}-${pad(p.pay_month)}-01`, f))
    .map((p) => ({ ...p, branch_id: p.branch_id || empBranch[p.staff_id] || '' }))
    .filter(inBranch);

  const branches = data.branches.filter((b) => !f.branch || b.id === f.branch);
  const unassigned = salaries.filter((p) => !data.branches.some((b) => b.id === p.branch_id));
  if (!f.branch && unassigned.length) branches.push({ id: '_none', name: 'No branch (staff not assigned)' });
  const rows = branches.map((b) => {
    const mine = (list) => (b.id === '_none' ? (list === salaries ? unassigned : []) : list.filter((r) => r.branch_id === b.id));
    const r = {
      branch: b,
      income: sum(mine(income), 'total_income'),
      salary: sum(mine(salaries), 'total_earnings'),
      utility: sum(mine(utilities), 'amount'),
      supplier: sum(mine(supplierPays), 'amount'),
      other: sum(mine(expenses), 'amount'),
      outstanding: sum(mine(outstanding), orderBalance),
    };
    r.expenses = round2(r.salary + r.utility + r.supplier + r.other);
    r.net = round2(r.income - r.expenses);
    return r;
  });
  const totals = ['income', 'salary', 'utility', 'supplier', 'other', 'expenses', 'net', 'outstanding'].reduce((t, k) => ({ ...t, [k]: sum(rows, k) }), {});
  return { rows, totals, income, utilities, expenses, supplierPays, outstanding, salaries };
}

export function groupSum(list, key, amt) {
  const m = {};
  list.forEach((r) => { const k = r[key] || 'Other'; m[k] = round2((m[k] || 0) + num(r[amt])); });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

export function posIncomeRecords(data) {
  const m = {};
  data.sales.filter((s) => s.status !== 'void').forEach((s) => {
    const [y, mo] = s.day.split('-').map(Number);
    const k = `${s.branch_id}|${y}|${mo}`;
    m[k] = m[k] || { id: 'POS-' + k, pos: true, branch_id: s.branch_id, year: y, month: mo, sales: 0, other_income: 0, total_income: 0, remarks: 'POS sales (auto)' };
    m[k].sales = round2(m[k].sales + num(s.total) * num(s.rate || 1));
    m[k].total_income = m[k].sales;
  });
  (data.refunds || []).forEach((r) => {
    const [y, mo] = r.day.split('-').map(Number);
    const k = `${r.branch_id}|${y}|${mo}`;
    m[k] = m[k] || { id: 'POS-' + k, pos: true, branch_id: r.branch_id, year: y, month: mo, sales: 0, other_income: 0, total_income: 0, remarks: 'POS sales (auto)' };
    m[k].sales = round2(m[k].sales - num(r.amount) * num(r.rate || 1));
    m[k].total_income = m[k].sales;
  });
  const other = (day, branch, amt) => {
    const [y, mo] = day.split('-').map(Number);
    const k = `${branch}|${y}|${mo}`;
    m[k] = m[k] || { id: 'POS-' + k, pos: true, branch_id: branch, year: y, month: mo, sales: 0, other_income: 0, total_income: 0, remarks: 'POS sales (auto)' };
    m[k].other_income = round2(m[k].other_income + amt);
  };
  (data.cashMoves || []).filter((c) => c.type === 'in' && c.finance).forEach((c) => other(c.day, c.branch_id, num(c.amount) * num(c.rate || 1)));
  (data.bookings || []).filter((b) => b.status === 'Cancelled' && !b.refund_method && num(b.deposit) > 0).forEach((b) => other(b.cancel_day || b.cancelled_at.slice(0, 10), b.branch_id, num(b.deposit) * num(b.rate || 1)));
  (data.salesDocs || []).filter((x) => ['INV', 'DN', 'CN'].includes(x.type) && x.status !== 'Cancelled').forEach((x) => {
    const [y, mo] = x.date.split('-').map(Number);
    const k = `${x.branch_id}|${y}|${mo}`;
    m[k] = m[k] || { id: 'POS-' + k, pos: true, branch_id: x.branch_id, year: y, month: mo, sales: 0, other_income: 0, total_income: 0, remarks: 'POS sales (auto)' };
    m[k].sales = round2(m[k].sales + (x.type === 'CN' ? -1 : 1) * num(x.total));
  });
  Object.values(m).forEach((r) => { r.total_income = round2(r.sales + r.other_income); });
  return Object.values(m);
}
