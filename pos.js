import { num } from './payroll';
import { round2 } from './finance';

export const DEFAULT_POS = {
  currency: 'MYR',
  receipt_footer: 'Thank you for shopping with us!',
  receipt_logo: true,
  refund_needs_admin: true,
  expiry_days: 30,
  loyalty: { enabled: true, earn_per_rm: 1, redeem_points: 100, redeem_value: 1 },
  printer: { paper: '80', auto: false, copies: 1, font: 'normal', header: '', wa_cc: '60' },
  currencies: [{ code: 'MYR', symbol: 'RM', rate: 1 }],
};
export const POS_METHODS = ['Cash', 'Card', 'Bank transfer / e-wallet'];

export const curOf = (pos, code) => pos.currencies.find((c) => c.code === code) || pos.currencies[0];
export const posCur = (data) => curOf(data.pos, data.pos.currency);

export const money = (n, cur) => {
  const v = num(n);
  return `${v < 0 ? '-' : ''}${cur?.symbol || cur?.code || ''} ${Math.abs(v).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
export const convert = (amt, from, to) => round2((num(amt) * num(from.rate)) / num(to.rate || 1));

export const stockOf = (p, branch) => num(p.stock?.[branch]);
export const totalStock = (p) => round2(Object.values(p.stock || {}).reduce((s, v) => s + num(v), 0));
export function adjustStock(d, productId, branch, delta, expiry, source) {
  const p = d.products.find((x) => x.id === productId);
  if (!p) return [];
  p.stock = { ...(p.stock || {}), [branch]: round2(num(p.stock?.[branch]) + delta) };
  d.batches = d.batches || [];
  if (delta > 0) {
    if (expiry) d.batches.push({ id: `BT${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, product_id: productId, branch_id: branch, expiry, qty: round2(delta), source: source || '', received: new Date().toISOString().slice(0, 10) });
    return [];
  }
  let left = -delta;
  const taken = [];
  d.batches.filter((b) => b.product_id === productId && b.branch_id === branch && b.qty > 0).sort((a, b) => a.expiry.localeCompare(b.expiry)).forEach((b) => {
    if (left <= 0) return;
    const t = Math.min(b.qty, left);
    b.qty = round2(b.qty - t);
    left = round2(left - t);
    taken.push({ expiry: b.expiry, qty: t, source: b.source });
  });
  d.batches = d.batches.filter((b) => b.qty > 0);
  return taken;
}

export function moveStock(d, productId, from, to, qty, source) {
  const taken = adjustStock(d, productId, from, -qty);
  taken.forEach((t) => adjustStock(d, productId, to, t.qty, t.expiry, t.source || source));
  const rest = round2(qty - taken.reduce((s, t) => s + t.qty, 0));
  if (rest > 0) adjustStock(d, productId, to, rest);
}

export const daysTo = (iso) => Math.round((new Date(iso + 'T00:00') - new Date(new Date().toDateString())) / 86400000);
export const normPhone = (s) => String(s || '').replace(/\D/g, '');
export const pointsRM = (pts, pos) => round2((num(pts) * num(pos.loyalty.redeem_value)) / Math.max(1, num(pos.loyalty.redeem_points)));
export const pointsEarned = (rm, pos) => (pos.loyalty.enabled ? Math.floor(num(rm) * num(pos.loyalty.earn_per_rm)) : 0);

export const discAmt = (d, base) => {
  const v = Math.max(0, num(d?.value));
  return round2(Math.min(base, d?.type === 'pct' ? (base * Math.min(v, 100)) / 100 : v));
};
export const lineGross = (l) => round2(num(l.price) * num(l.qty));
export const lineDisc = (l) => (l.disc !== undefined ? num(l.disc) : round2(num(l.promo?.amt) + discAmt(l.d, round2(lineGross(l) - num(l.promo?.amt)))));

export const PROMO_TYPES = { pct: 'Percent off', amt: 'Amount off each', bxgy: 'Buy X get Y free', bundle: 'Bundle price' };
export const promoActive = (pr, branch, day) => pr.active !== false && (!pr.branch_id || pr.branch_id === branch) && (!pr.start || pr.start <= day) && (!pr.end || pr.end >= day);
export function promoDisc(pr, price, qty) {
  const p = num(price);
  const q = num(qty);
  if (pr.type === 'pct') return round2((p * q * Math.min(100, num(pr.value))) / 100);
  if (pr.type === 'amt') return round2(Math.min(p, num(pr.value)) * q);
  if (pr.type === 'bxgy') { const n = num(pr.buy) + num(pr.get); return n > 0 && num(pr.get) > 0 ? round2(Math.floor(q / n) * num(pr.get) * p) : 0; }
  if (pr.type === 'bundle') { const n = num(pr.bundle_qty); return n > 0 ? round2(Math.max(0, Math.floor(q / n) * (n * p - num(pr.bundle_price)))) : 0; }
  return 0;
}
export const promosFor = (promos, productId, branch, day) => (promos || []).filter((pr) => (pr.product_ids || []).includes(productId) && promoActive(pr, branch, day));
export function bestPromo(promos, productId, branch, day, price, qty) {
  let best = null;
  promosFor(promos, productId, branch, day).forEach((pr) => {
    const amt = promoDisc(pr, price, qty);
    if (amt > 0 && (!best || amt > best.amt)) best = { id: pr.id, name: pr.name, amt };
  });
  return best;
}
export const promoLabel = (pr, cur) => ({
  pct: `${num(pr.value)}% off`, amt: `${money(pr.value, cur)} off`, bxgy: `Buy ${num(pr.buy)} get ${num(pr.get)} free`, bundle: `${num(pr.bundle_qty)} for ${money(pr.bundle_price, cur)}`,
}[pr.type] || '');
export const lineTotal = (l) => round2(lineGross(l) - lineDisc(l));
export const cartTotals = (lines, saleDisc, pointsValue = 0) => {
  const subtotal = round2(lines.reduce((s, l) => s + lineTotal(l), 0));
  const disc = discAmt(saleDisc, subtotal);
  const pts = round2(Math.max(0, Math.min(num(pointsValue), subtotal - disc)));
  return { subtotal, discount: disc, points_discount: pts, total: round2(subtotal - disc - pts), item_discount: round2(lines.reduce((s, l) => s + lineDisc(l), 0)) };
};

export function nextNo(list, prefix, key = 'no') {
  const max = list.reduce((m, r) => Math.max(m, parseInt(String(r[key] || '').replace(/\D/g, ''), 10) || 0), 0);
  return prefix + String(max + 1).padStart(5, '0');
}

export const CREDIT = 'Exchange credit';
export const toRM = (amt, rec) => round2(num(amt) * num(rec.rate || 1));

export function salePays(s) {
  const list = s.payments || [{ method: s.method, amount: s.pay_amount }];
  const paid = list.reduce((t, p) => t + num(p.amount), 0);
  let left = num(s.total);
  return list.map((p, i) => {
    const base = i === list.length - 1 ? round2(left) : round2(paid ? (num(p.amount) * num(s.total)) / paid : 0);
    left -= base;
    return { ...p, base };
  });
}

export const returnedQty = (refunds, saleId, productId) => round2(refunds.filter((r) => r.sale_id === saleId).reduce((t, r) => t + r.items.filter((i) => i.product_id === productId).reduce((a, i) => a + num(i.qty), 0), 0));

export function shiftSummary(shift, sales, refunds = [], moves = [], bookings = []) {
  const mine = sales.filter((s) => s.shift_id === shift.id && s.status !== 'void');
  const back = refunds.filter((r) => r.shift_id === shift.id);
  let cashLocal = 0;
  const foreign = {};
  const byMethod = Object.fromEntries(POS_METHODS.map((m) => [m, 0]));
  mine.forEach((s) => salePays(s).forEach((p) => {
    byMethod[p.method] = round2((byMethod[p.method] || 0) + p.base);
    if (p.method !== 'Cash') return;
    if (s.pay_currency === s.currency) cashLocal = round2(cashLocal + num(p.amount));
    else foreign[s.pay_currency] = round2((foreign[s.pay_currency] || 0) + num(p.amount));
  }));
  const refundTotal = round2(back.reduce((t, r) => t + num(r.paid_out), 0));
  const cashRefunds = round2(back.filter((r) => r.method === 'Cash').reduce((t, r) => t + num(r.paid_out), 0));
  const mv = moves.filter((m) => m.shift_id === shift.id);
  const cashIn = round2(mv.filter((m) => m.type === 'in').reduce((t, m) => t + num(m.amount), 0));
  const cashOut = round2(mv.filter((m) => m.type === 'out').reduce((t, m) => t + num(m.amount), 0));
  const deps = bookings.filter((b) => b.deposit_shift_id === shift.id && num(b.deposit) > 0);
  const depositTotal = round2(deps.reduce((t, b) => t + num(b.deposit), 0));
  const depositCash = round2(deps.filter((b) => b.deposit_method === 'Cash').reduce((t, b) => t + num(b.deposit), 0));
  const depositRefunds = round2(bookings.filter((b) => b.cancel_shift_id === shift.id && b.refund_method === 'Cash').reduce((t, b) => t + num(b.deposit), 0));
  return {
    count: mine.length, total: round2(mine.reduce((t, s) => t + num(s.total), 0)), cashLocal, foreign, byMethod,
    refundCount: back.length, refundTotal, cashRefunds, cashIn, cashOut, depositTotal, depositCash, depositRefunds,
    expected: round2(num(shift.opening_cash) + cashLocal - cashRefunds + cashIn - cashOut + depositCash - depositRefunds),
  };
}

export const PRINTER = { ...DEFAULT_POS.printer };
export const setPrinter = (p) => Object.assign(PRINTER, DEFAULT_POS.printer, p || {});
const PAPER = { 58: ['58mm auto', '50mm'], 80: ['80mm auto', '72mm'], a4: ['A4', '100%'] };
export const RC_FONT = { small: '10px', normal: '11px', large: '13px' };

export function printReceipt(id) {
  const old = document.getElementById('print-root');
  if (old) old.innerHTML = '';
  const el = document.getElementById(id);
  if (!el) return;
  let root = document.getElementById('print-root');
  if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  const [size, w] = PAPER[PRINTER.paper] || PAPER[80];
  const copies = Math.min(5, Math.max(1, parseInt(PRINTER.copies, 10) || 1));
  const one = `<div class="rc-print" style="width:${w};font-size:${RC_FONT[PRINTER.font] || RC_FONT.normal}">${el.outerHTML}</div>`;
  root.innerHTML = `<style>@page{size:${size};margin:4mm} #print-root .receipt-doc{width:100% !important;font-size:inherit !important} .rc-print{margin:0 auto;break-after:page} .rc-print:last-child{break-after:auto}</style>` + Array(copies).fill(one).join('');
  window.print();
}
