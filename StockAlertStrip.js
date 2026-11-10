import { PackageMinus, CalendarClock, ArrowRight } from 'lucide-react';
import { useNav, useStore } from '../../store';
import { alertCounts } from '../../lib/stockAlerts';

export function StockAlertStrip() {
  const { data } = useStore();
  const { go } = useNav();
  const c = alertCounts(data);
  if (!c.low && !c.expired && !c.expiring) return null;
  const items = [
    [c.low, 'low / out of stock', PackageMinus, 'text-amber-700'],
    [c.expiring, `expiring in ${data.pos.expiry_days} days`, CalendarClock, 'text-amber-700'],
    [c.expired, 'expired', CalendarClock, 'text-rose-600'],
  ].filter((x) => x[0] > 0);
  return (
    <button type="button" onClick={() => go('stockalerts')} className="w-full mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-left text-sm hover:bg-amber-100/60 transition-colors fade-up" data-testid="stock-alert-strip">
      <span className="font-display font-bold text-amber-900">Stock alerts</span>
      {items.map(([n, l, I, cls]) => <span key={l} className={`flex items-center gap-1.5 font-semibold ${cls}`}><I className="h-4 w-4" />{n} {l}</span>)}
      <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-amber-900">Open reorder & expiry list <ArrowRight className="h-3.5 w-3.5" /></span>
    </button>
  );
}
