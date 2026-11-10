import { num } from './payroll';
import { inPeriod, round2 } from './finance';
import { salePays, toRM, lineTotal, CREDIT } from './pos';

const bump = (m, k, init, fn) => { m[k] = m[k] || init(); fn(m[k]); };
const sorted = (m, key) => Object.values(m).sort((a, b) => b[key] - a[key]);

export function posReport(data, f) {
  const inB = (r) => !f.branch || r.branch_id === f.branch;
  const sales = data.sales.filter((s) => s.status !== 'void' && inB(s) && inPeriod(s.day, f));
  const refunds = data.refunds.filter((r) => inB(r) && inPeriod(r.day, f));
  const cost = (i) => num(i.cost ?? data.products.find((p) => p.id === i.product_id)?.cost);
  const days = {}; const prods = {}; const cashiers = {}; const methods = {};
  const day0 = (d) => () => ({ day: d, receipts: 0, sales: 0, refunds: 0, net: 0 });
  const prod0 = (i) => () => ({ id: i.product_id, name: i.name, qty: 0, revenue: 0, cost: 0, profit: 0 });
  const cash0 = (n) => () => ({ name: n, receipts: 0, sales: 0, refunds: 0, net: 0 });
  const meth0 = (n) => () => ({ name: n, count: 0, amount: 0 });

  sales.forEach((s) => {
    const rm = toRM(s.total, s);
    const factor = s.subtotal ? s.total / s.subtotal : 1;
    bump(days, s.day, day0(s.day), (d) => { d.receipts += 1; d.sales += rm; });
    bump(cashiers, s.cashier_name, cash0(s.cashier_name), (c) => { c.receipts += 1; c.sales += rm; });
    s.items.forEach((i) => bump(prods, i.product_id, prod0(i), (p) => { p.qty += num(i.qty); p.revenue += toRM(lineTotal(i) * factor, s); p.cost += cost(i) * num(i.qty); }));
    salePays(s).forEach((p) => bump(methods, p.method, meth0(p.method), (m) => { m.count += 1; m.amount += toRM(p.base, s); }));
  });
  refunds.forEach((r) => {
    const rm = toRM(r.amount, r);
    bump(days, r.day, day0(r.day), (d) => { d.refunds += rm; });
    bump(cashiers, r.cashier_name, cash0(r.cashier_name), (c) => { c.refunds += rm; });
    r.items.forEach((i) => bump(prods, i.product_id, prod0(i), (p) => { p.qty -= num(i.qty); p.revenue -= toRM(i.amount, r); p.cost -= cost(i) * num(i.qty); }));
    const name = r.method === CREDIT ? `${CREDIT} (returned)` : `Refund · ${r.method}`;
    bump(methods, name, meth0(name), (m) => { m.count += 1; m.amount -= rm; });
  });
  const fix = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? round2(v) : v]));
  Object.values(days).forEach((d) => { d.net = d.sales - d.refunds; });
  Object.values(cashiers).forEach((c) => { c.net = c.sales - c.refunds; });
  Object.values(prods).forEach((p) => { p.profit = p.revenue - p.cost; });
  const byDay = Object.values(days).map(fix).sort((a, b) => b.day.localeCompare(a.day));
  const products = sorted(prods, 'revenue').map(fix);
  const totals = fix({
    receipts: sales.length, sales: sales.reduce((t, s) => t + toRM(s.total, s), 0), refunds: refunds.reduce((t, r) => t + toRM(r.amount, r), 0),
    refundCount: refunds.length, profit: products.reduce((t, p) => t + p.profit, 0),
  });
  totals.net = round2(totals.sales - totals.refunds);
  return { byDay, products, cashiers: sorted(cashiers, 'net').map(fix), methods: sorted(methods, 'amount').map(fix), totals };
}
