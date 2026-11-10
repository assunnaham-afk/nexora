import { MONTHS, num } from './payroll';
import { financeDetails, groupSum, inPeriod, orderBalance, orderPaid, round2 } from './finance';
import { lineTotal, stockOf } from './pos';

const r2 = round2;

export function supplierReport(data, f, supplierId = '') {
  const inB = (r) => !f.branch || r.branch_id === f.branch;
  const supKey = (o) => o.supplier_id || `name:${o.supplier}`;
  const orders = data.supplierOrders.filter((o) => inB(o) && inPeriod(o.order_date, f) && (!supplierId || supKey(o) === supplierId));
  const returns = data.supplierReturns.filter((r) => inB(r) && inPeriod(r.date, f) && (!supplierId || r.supplier_id === supplierId));
  const m = {};
  const row = (key, name) => (m[key] = m[key] || { key, name, orders: 0, ordered: 0, paid: 0, returned: 0, balance: 0, months: Array(12).fill(0) });
  orders.forEach((o) => {
    const r = row(supKey(o), data.suppliers.find((s) => s.id === o.supplier_id)?.name || o.supplier || '—');
    r.orders += 1; r.ordered = r2(r.ordered + num(o.total_amount)); r.paid = r2(r.paid + orderPaid(o)); r.balance = r2(r.balance + orderBalance(o));
    const mi = Number(o.order_date.slice(5, 7)) - 1; r.months[mi] = r2(r.months[mi] + num(o.total_amount));
  });
  returns.forEach((x) => { const r = row(x.supplier_id || `name:${x.supplier}`, x.supplier); r.returned = r2(r.returned + num(x.total_amount)); });
  const rows = Object.values(m).sort((a, b) => b.ordered - a.ordered);
  const items = (o) => data.purchases.find((p) => p.id === o.purchase_id)?.items || [];
  const details = orders.slice().sort((a, b) => b.order_date.localeCompare(a.order_date)).map((o) => ({ o, items: items(o), paid: orderPaid(o), balance: orderBalance(o) }));
  const tot = (k) => r2(rows.reduce((s, r) => s + r[k], 0));
  const y = Number(f.y || new Date().getFullYear());
  const paidMonths = Array(12).fill(0);
  data.supplierOrders.filter((o) => inB(o) && (!supplierId || supKey(o) === supplierId)).forEach((o) => (o.payments || []).forEach((p) => {
    if (Number(String(p.date).slice(0, 4)) === y) { const mi = Number(p.date.slice(5, 7)) - 1; paidMonths[mi] = r2(paidMonths[mi] + num(p.amount)); }
  }));
  return { rows, details, paidMonths, totals: { orders: rows.reduce((s, r) => s + r.orders, 0), ordered: tot('ordered'), paid: tot('paid'), returned: tot('returned'), balance: tot('balance') }, months: MONTHS.map((_, i) => r2(rows.reduce((s, r) => s + r.months[i], 0))) };
}

export function inventoryReport(data, f, cat = '') {
  const inB = (id) => !f.branch || id === f.branch;
  const per = (iso) => inPeriod(iso, f);
  const m = {};
  const prods = data.products.filter((p) => !cat || p.category === cat);
  prods.forEach((p) => { m[p.id] = { p, received: 0, sold: 0, returnedIn: 0, tin: 0, tout: 0, loss: 0, adjust: 0, toSupplier: 0, booked: 0, salesValue: 0 }; });
  const addQ = (id, k, q) => { if (m[id]) m[id][k] = r2(m[id][k] + num(q)); };
  data.purchases.filter((x) => inB(x.branch_id) && per(x.date)).forEach((x) => x.items.forEach((i) => addQ(i.product_id, 'received', i.qty)));
  data.sales.filter((s) => s.status !== 'void' && inB(s.branch_id) && per(s.day)).forEach((s) => s.items.forEach((i) => { addQ(i.product_id, 'sold', i.qty); addQ(i.product_id, 'salesValue', lineTotal(i) * num(s.rate || 1)); }));
  data.refunds.filter((r) => inB(r.branch_id) && per(r.day)).forEach((r) => (r.items || []).forEach((i) => addQ(i.product_id, 'returnedIn', i.qty)));
  data.transfers.filter((t) => per(t.date)).forEach((t) => t.items.forEach((i) => {
    if (f.branch && t.to_branch === f.branch) addQ(i.product_id, 'tin', i.qty);
    if (f.branch && t.from_branch === f.branch) addQ(i.product_id, 'tout', i.qty);
    if (!f.branch) { addQ(i.product_id, 'tin', i.qty); addQ(i.product_id, 'tout', i.qty); }
  }));
  data.losses.filter((l) => inB(l.branch_id) && per(l.date)).forEach((l) => l.items.forEach((i) => addQ(i.product_id, 'loss', i.qty)));
  (data.adjustments || []).filter((a) => inB(a.branch_id) && per(a.date)).forEach((a) => a.items.forEach((i) => addQ(i.product_id, 'adjust', i.delta)));
  data.supplierReturns.filter((r) => inB(r.branch_id) && per(r.date)).forEach((r) => r.items.forEach((i) => addQ(i.product_id, 'toSupplier', i.qty)));
  data.bookings.filter((b) => b.status === 'Booked' && inB(b.branch_id)).forEach((b) => b.items.forEach((i) => addQ(i.product_id, 'booked', i.qty)));
  const rows = Object.values(m).map((r) => {
    const stock = f.branch ? stockOf(r.p, f.branch) : r2(Object.values(r.p.stock || {}).reduce((s, v) => s + num(v), 0));
    return { ...r, stock, cost: r2(Math.max(0, stock) * num(r.p.cost)), retail: r2(Math.max(0, stock) * num(r.p.price)) };
  }).sort((a, b) => a.p.name.localeCompare(b.p.name));
  const keys = ['received', 'sold', 'returnedIn', 'tin', 'tout', 'loss', 'adjust', 'toSupplier', 'booked', 'stock', 'cost', 'retail', 'salesValue'];
  return { rows, totals: Object.fromEntries(keys.map((k) => [k, r2(rows.reduce((s, r) => s + r[k], 0))])) };
}

const OPENING = 'Opening / manual stock';

export function itemMovements(data, f, pid) {
  const inB = (id) => !f.branch || id === f.branch;
  const per = (iso) => inPeriod(iso, f);
  const out = [];
  let at = '';
  const add = (date, type, ref, branch_id, qty, note = '') => out.push({ key: `${type}-${ref}-${branch_id}-${out.length}`, date, at, type, ref, branch_id, qty: r2(qty), note });
  const each = (list, fn) => list.forEach((x) => { at = x.created_at || x.at || ''; (x.items || []).filter((i) => i.product_id === pid).forEach((i) => fn(x, i)); });
  each(data.purchases.filter((x) => inB(x.branch_id) && per(x.date)), (x, i) => add(x.date, 'Received', x.no, x.branch_id, num(i.qty), x.supplier));
  each(data.sales.filter((s) => s.status !== 'void' && inB(s.branch_id) && per(s.day)), (s, i) => add(s.day, 'Sold', s.no, s.branch_id, -num(i.qty), s.cashier_name || ''));
  each(data.refunds.filter((x) => inB(x.branch_id) && per(x.day)), (x, i) => add(x.day, 'Refund return', x.no, x.branch_id, num(i.qty), x.sale_no || ''));
  each(data.transfers.filter((t) => per(t.date)), (t, i) => {
    if (inB(t.from_branch)) add(t.date, 'Transfer out', t.no, t.from_branch, -num(i.qty), 'to another branch');
    if (inB(t.to_branch)) add(t.date, 'Transfer in', t.no, t.to_branch, num(i.qty), 'from another branch');
  });
  each(data.losses.filter((x) => inB(x.branch_id) && per(x.date)), (x, i) => add(x.date, 'Loss / damage', x.no, x.branch_id, -num(i.qty), x.reason));
  each((data.adjustments || []).filter((x) => inB(x.branch_id) && per(x.date)), (x, i) => add(x.date, 'Adjustment', x.no, x.branch_id, num(i.delta), x.reason));
  each(data.supplierReturns.filter((x) => inB(x.branch_id) && per(x.date)), (x, i) => add(x.date, 'Back to supplier', x.no, x.branch_id, -num(i.qty), x.supplier));
  if (f.mode !== 'all') {
    const o = itemMovements(data, { branch: f.branch, mode: 'all' }, pid).find((m) => m.type === OPENING);
    if (o && per(o.date)) out.push(o);
  } else {
    const p = data.products.find((x) => x.id === pid);
    const now = f.branch ? stockOf(p, f.branch) : r2(Object.values(p.stock || {}).reduce((s, v) => s + num(v), 0));
    const opening = r2(now - out.reduce((s, m) => s + m.qty, 0));
    if (opening) { at = p.created_at || ''; add((p.created_at || '').slice(0, 10), OPENING, '—', f.branch || '', opening, 'Opening stock or manual stock edits'); }
  }
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.at).localeCompare(String(a.at)));
}

export function financialReport(data, f) {
  const det = financeDetails(data, f);
  const y = f.y || new Date().getFullYear();
  const months = MONTHS.map((name, i) => {
    const d = financeDetails(data, { branch: f.branch, mode: 'month', m: i + 1, y });
    return { name, income: d.totals.income, expenses: d.totals.expenses, net: d.totals.net };
  });
  const sales = r2(det.income.reduce((s, i) => s + num(i.sales), 0));
  const other = r2(det.income.reduce((s, i) => s + num(i.other_income), 0));
  return {
    det, months, year: y, sales, other,
    expCats: groupSum(det.expenses, 'category', 'amount'),
    utilTypes: groupSum(det.utilities, 'type', 'amount'),
    margin: det.totals.income ? Math.round((det.totals.net / det.totals.income) * 1000) / 10 : 0,
  };
}
