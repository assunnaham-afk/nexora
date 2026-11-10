import { BellRing, ArrowRight } from 'lucide-react';
import { useNav, useStore } from '../store';
import { RMfmt, ddmmyyyy } from '../lib/payroll';
import { dueOrders, dueLabel, round2 } from '../lib/finance';

export function SupplierDueAlert() {
  const { data } = useStore();
  const { go } = useNav();
  const list = dueOrders(data, 7);
  if (!list.length) return null;
  const overdue = list.filter((x) => x.days < 0).length;
  const total = round2(list.reduce((s, x) => s + x.balance, 0));
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '—';
  return (
    <div className="mb-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 fade-up" data-testid="supplier-due-alert">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="flex items-center gap-2 font-display font-bold text-rose-800"><BellRing className="h-4 w-4" />Supplier payments due</span>
        <span className="text-sm font-semibold text-rose-700" data-testid="supplier-due-overdue">{overdue} overdue</span>
        <span className="text-sm font-semibold text-amber-700" data-testid="supplier-due-soon">{list.length - overdue} due within 7 days</span>
        <span className="font-mono text-sm font-bold text-slate-900" data-testid="supplier-due-total">{RMfmt(total)}</span>
        <button type="button" onClick={() => go('suppliers')} className="ml-auto flex items-center gap-1 text-xs font-semibold text-rose-800 hover:underline" data-testid="supplier-due-open">Open supplier payments <ArrowRight className="h-3.5 w-3.5" /></button>
      </div>
      <ul className="mt-3 divide-y divide-rose-200/60 text-sm">
        {list.slice(0, 6).map(({ o, days, balance }) => (
          <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2" data-testid={`supplier-due-row-${o.id}`}>
            <span className="font-semibold text-slate-900 min-w-[160px]">{o.supplier}</span>
            <span className="font-mono text-xs text-slate-500">{o.invoice_no || o.order_ref}</span>
            <span className="text-xs text-slate-500">{bName(o.branch_id)}</span>
            <span className="text-xs text-slate-500">due {ddmmyyyy(o.due_date)}</span>
            <span className={`text-xs font-bold ${days < 0 ? 'text-rose-600' : 'text-amber-700'}`}>{dueLabel(days)}</span>
            <span className="ml-auto font-mono font-bold text-slate-900">{RMfmt(balance)}</span>
          </li>
        ))}
      </ul>
      {list.length > 6 && <div className="text-xs text-rose-700 mt-1">+ {list.length - 6} more</div>}
    </div>
  );
}
