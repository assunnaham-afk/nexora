import { num, todayISO } from './payroll';
import { daysTo, stockOf, totalStock } from './pos';

export function lowStockRows(data) {
  const rows = [];
  data.products.filter((p) => p.status !== 'Inactive').forEach((p) => {
    const low = num(p.low_stock);
    if (low > 0) {
      data.branches.forEach((b) => {
        const s = stockOf(p, b.id);
        if (s <= low) rows.push({ p, branch: b, stock: s, low, order: num(p.reorder_qty) || Math.max(1, low * 2 - s) });
      });
    } else if (totalStock(p) <= 0) {
      rows.push({ p, branch: null, stock: 0, low: 0, order: num(p.reorder_qty) || 1 });
    }
  });
  return rows.sort((a, b) => a.stock - b.stock);
}

export function expiryRows(data) {
  const days = num(data.pos.expiry_days) || 30;
  const left = {};
  return data.batches
    .filter((b) => b.qty > 0)
    .sort((a, b) => a.expiry.localeCompare(b.expiry))
    .map((b) => {
      const p = data.products.find((x) => x.id === b.product_id);
      const k = `${b.product_id}|${b.branch_id}`;
      if (left[k] === undefined) left[k] = p ? stockOf(p, b.branch_id) : 0;
      const qty = Math.min(b.qty, Math.max(0, left[k]));
      left[k] -= qty;
      return { b, p, branch: data.branches.find((x) => x.id === b.branch_id), qty, days: daysTo(b.expiry) };
    })
    .filter((r) => r.p && r.qty > 0 && r.days <= days);
}

export const alertCounts = (data) => {
  const ex = expiryRows(data);
  return { low: lowStockRows(data).length, expired: ex.filter((r) => r.days < 0).length, expiring: ex.filter((r) => r.days >= 0).length, today: todayISO() };
};
