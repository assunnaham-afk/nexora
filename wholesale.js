import { num, todayISO } from './payroll';
import { round2, inPeriod } from './finance';

export const DOC_TYPES = {
  QT: { label: 'Quotation', nav: 'quotations', next: ['SO', 'INV'], date2: 'Valid until' },
  SO: { label: 'Sales Order', nav: 'salesorders', next: ['DO', 'INV'], date2: 'Delivery date' },
  DO: { label: 'Delivery Order', nav: 'deliveryorders', next: ['INV'], date2: 'Delivery date' },
  INV: { label: 'Sales Invoice', nav: 'invoices', next: [], date2: 'Payment due date' },
  DN: { label: 'Debit Note', nav: 'debitnotes', next: [], date2: '' },
  CN: { label: 'Credit Note', nav: 'creditnotes', next: [], date2: '' },
};
export const ACCOUNT = 'Credit (pay later)';
export const ACCOUNT_BACK = 'Reduce customer account';
export const live = (d) => d.status !== 'Cancelled';
const sum = (l, k) => round2(l.reduce((s, x) => s + num(x[k]), 0));

export function accountEntries(data, cid) {
  const e = [];
  data.salesDocs.filter((d) => d.customer_id === cid && live(d) && ['INV', 'DN', 'CN'].includes(d.type)).forEach((d) => e.push({
    id: d.id, date: d.date, at: d.created_at, type: DOC_TYPES[d.type].label, ref: d.no, note: d.ref_no ? `ref ${d.ref_no}` : '', due: d.type === 'CN' ? '' : d.extra_date || '', ref_id: d.type === 'CN' ? d.ref_id : '', kind: d.type,
    debit: d.type === 'CN' ? 0 : num(d.total), credit: d.type === 'CN' ? num(d.total) : 0,
  }));
  data.sales.filter((s) => s.account_id === cid && s.status !== 'void').forEach((s) => e.push({ id: s.id, date: s.day, at: s.at, type: 'POS credit sale', ref: s.no, note: s.cashier_name || '', due: s.due_date || '', debit: num(s.on_account), credit: 0 }));
  data.refunds.filter((r) => r.account_id === cid).forEach((r) => e.push({ id: r.id, date: r.day, at: r.at, type: 'POS refund', ref: r.no, note: `receipt ${r.sale_no}`, ref_id: r.sale_id, debit: 0, credit: num(r.account_credit) }));
  data.customerPayments.filter((p) => p.customer_id === cid).forEach((p) => e.push({ id: p.id, date: p.date, at: p.created_at, type: 'Payment received', ref: p.no, note: [p.method, p.ref].filter(Boolean).join(' · '), debit: 0, credit: num(p.amount) }));
  return e.sort((a, b) => a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)));
}

export function accountSummary(data, cid) {
  const entries = accountEntries(data, cid);
  const invoiced = sum(entries, 'debit');
  const received = sum(entries, 'credit');
  const today = todayISO();
  const linked = {};
  let pool = 0;
  entries.filter((x) => x.credit > 0).forEach((x) => { if (x.ref_id && entries.some((c) => c.id === x.ref_id)) linked[x.ref_id] = round2((linked[x.ref_id] || 0) + x.credit); else pool = round2(pool + x.credit); });
  const base = entries.filter((x) => x.debit > 0).map((x) => { const l = Math.min(linked[x.id] || 0, x.debit); pool = round2(pool + (linked[x.id] || 0) - l); return { ...x, paid: round2(l) }; });
  const charges = base.map((x) => { const p = round2(Math.min(pool, x.debit - x.paid)); pool = round2(pool - p); const paid = round2(x.paid + p); return { ...x, paid, open: round2(x.debit - paid) }; });
  const overdue = round2(charges.filter((c) => c.open > 0 && c.due && c.due < today).reduce((s, c) => s + c.open, 0));
  return { entries, charges, invoiced, received, balance: round2(invoiced - received), overdue };
}

export function chargeStatus(c) {
  if (!c) return 'Unpaid';
  if (c.open <= 0) return 'Paid';
  if (c.due && c.due < todayISO()) return 'Overdue';
  return c.paid > 0 ? 'Partly paid' : 'Unpaid';
}

export const accountKind = (data, id) => (data.wsCustomers.some((c) => c.id === id) ? 'wholesale' : 'retail');

export function allAccounts(data, kind = '') {
  const used = new Set([...data.sales.filter((s) => s.account_id).map((s) => s.account_id), ...data.customerPayments.map((p) => p.customer_id)]);
  const ws = data.wsCustomers.map((c) => ({ c, kind: 'wholesale' }));
  const rt = data.customers.filter((c) => used.has(c.id)).map((c) => ({ c, kind: 'retail' }));
  return [...ws, ...rt].filter((a) => !kind || a.kind === kind).map((a) => ({ ...a, s: accountSummary(data, a.c.id) }));
}

const daysLate = (due) => Math.round((new Date(`${todayISO()}T00:00:00`) - new Date(`${due}T00:00:00`)) / 86400000);
export function aging(charges) {
  const b = { current: 0, d30: 0, d60: 0, d90: 0, d90p: 0 };
  charges.filter((c) => c.open > 0).forEach((c) => {
    const late = daysLate(c.due || c.date);
    const k = late <= 0 ? 'current' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'd90p';
    b[k] = round2(b[k] + c.open);
  });
  return b;
}

export function dueCredit(data, within = 7) {
  const today = todayISO();
  const lim = new Date(`${today}T00:00:00`); lim.setDate(lim.getDate() + within);
  const limISO = `${lim.getFullYear()}-${String(lim.getMonth() + 1).padStart(2, '0')}-${String(lim.getDate()).padStart(2, '0')}`;
  return allAccounts(data).flatMap((a) => a.s.charges.filter((c) => c.open > 0 && c.due && c.due <= limISO).map((c) => ({ ...c, name: a.c.name, kind: a.kind, cid: a.c.id, late: daysLate(c.due) })))
    .sort((x, y) => x.due.localeCompare(y.due));
}

export function wholesaleReport(data, f, cid = '') {
  const inB = (x) => !f.branch || x.branch_id === f.branch;
  const docs = data.salesDocs.filter((d) => live(d) && inB(d) && inPeriod(d.date, f) && (!cid || d.customer_id === cid));
  const val = (t) => round2(docs.filter((d) => d.type === t).reduce((s, d) => s + num(d.total), 0));
  const cnt = (t) => docs.filter((d) => d.type === t).length;
  const wsIds = new Set(data.wsCustomers.map((c) => c.id));
  const pays = data.customerPayments.filter((p) => wsIds.has(p.customer_id) && inPeriod(p.date, f) && (!cid || p.customer_id === cid));
  const quotes = docs.filter((d) => d.type === 'QT');
  const accts = allAccounts(data, 'wholesale').filter((a) => !cid || a.c.id === cid);
  const y = Number(f.y || new Date().getFullYear());
  const months = Array.from({ length: 12 }, (_, i) => {
    const inM = (iso) => Number(iso.slice(0, 4)) === y && Number(iso.slice(5, 7)) === i + 1;
    const ds = data.salesDocs.filter((d) => live(d) && inB(d) && (!cid || d.customer_id === cid) && inM(d.date));
    const s = (t) => ds.filter((d) => d.type === t).reduce((a, d) => a + num(d.total), 0);
    return { name: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i], sales: round2(s('INV') + s('DN') - s('CN')), collected: round2(data.customerPayments.filter((p) => wsIds.has(p.customer_id) && (!cid || p.customer_id === cid) && inM(p.date)).reduce((a, p) => a + num(p.amount), 0)) };
  });
  const byCustomer = accts.map(({ c, s }) => {
    const mine = (t) => round2(docs.filter((d) => d.customer_id === c.id && d.type === t).reduce((a, d) => a + num(d.total), 0));
    const inv = mine('INV'); const dn = mine('DN'); const cn = mine('CN');
    return { c, inv, dn, cn, net: round2(inv + dn - cn), collected: round2(pays.filter((p) => p.customer_id === c.id).reduce((a, p) => a + num(p.amount), 0)), balance: s.balance, overdue: s.overdue, docs: docs.filter((d) => d.customer_id === c.id).length };
  }).filter((r) => r.docs || r.balance || r.collected).sort((a, b) => b.net - a.net);
  const pm = {};
  docs.filter((d) => d.type === 'INV').forEach((d) => d.items.forEach((i) => { const k = i.product_id || i.name; pm[k] = pm[k] || { name: i.name, qty: 0, value: 0 }; pm[k].qty = round2(pm[k].qty + num(i.qty)); pm[k].value = round2(pm[k].value + num(i.qty) * num(i.price)); }));
  const inv = val('INV'); const dn = val('DN'); const cn = val('CN');
  return {
    docs: docs.slice().sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no)), months, byCustomer, products: Object.values(pm).sort((a, b) => b.value - a.value),
    kpi: { quotes: cnt('QT'), quoteValue: val('QT'), orders: cnt('SO'), orderValue: val('SO'), deliveries: cnt('DO'), invoices: cnt('INV'), inv, dn, cn, net: round2(inv + dn - cn), collected: round2(pays.reduce((a, p) => a + num(p.amount), 0)),
      balance: round2(accts.reduce((a, x) => a + x.s.balance, 0)), overdue: round2(accts.reduce((a, x) => a + x.s.overdue, 0)), conversion: quotes.length ? Math.round((quotes.filter((q) => q.status === 'Converted').length / quotes.length) * 100) : 0 },
  };
}

export function creditReport(data, f, kind = '') {
  const accts = allAccounts(data, kind);
  const rows = accts.map(({ c, kind: k, s }) => {
    const per = s.entries.filter((e) => inPeriod(e.date, f));
    const pays = s.entries.filter((e) => e.type === 'Payment received');
    return { c, kind: k, limit: num(c.credit_limit), charged: round2(per.reduce((a, e) => a + e.debit, 0)), paid: round2(per.reduce((a, e) => a + e.credit, 0)), balance: s.balance, overdue: s.overdue, aging: aging(s.charges), last: pays.length ? pays[pays.length - 1].date : '', count: per.filter((e) => e.debit > 0).length };
  }).sort((a, b) => b.balance - a.balance);
  const history = accts.flatMap(({ c, kind: k, s }) => s.entries.filter((e) => inPeriod(e.date, f)).map((e) => ({ ...e, name: c.name, kind: k }))).sort((a, b) => b.date.localeCompare(a.date) || String(b.at).localeCompare(String(a.at)));
  const t = (key) => round2(rows.reduce((a, r) => a + r[key], 0));
  const ag = (key) => round2(rows.reduce((a, r) => a + r.aging[key], 0));
  return { rows, history, totals: { charged: t('charged'), paid: t('paid'), balance: t('balance'), overdue: t('overdue'), aging: { current: ag('current'), d30: ag('d30'), d60: ag('d60'), d90: ag('d90'), d90p: ag('d90p') } } };
}

export function supplierEntries(data, s) {
  const key = (x) => String(x || '').trim().toLowerCase();
  const orders = data.supplierOrders.filter((o) => o.supplier_id === s.id || key(o.supplier) === key(s.name));
  const e = [];
  orders.forEach((o) => {
    e.push({ id: o.id, date: o.order_date, at: o.created_at, type: 'Invoice', ref: o.invoice_no || o.order_ref, note: o.order_ref && o.invoice_no ? o.order_ref : '', due: o.due_date || '', debit: num(o.total_amount), credit: 0 });
    (o.payments || []).forEach((p) => e.push({ id: p.id, date: p.date, at: p.date, type: 'Payment', ref: p.ref || o.invoice_no, note: p.method, debit: 0, credit: num(p.amount) }));
    (o.credits || []).forEach((c) => e.push({ id: c.id, date: c.date, at: c.date, type: 'Goods returned', ref: c.no, note: `against ${o.invoice_no || o.order_ref}`, debit: 0, credit: num(c.amount) }));
  });
  return e.sort((a, b) => a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)));
}
