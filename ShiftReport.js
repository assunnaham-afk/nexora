import { Printer } from 'lucide-react';
import { useStore } from '../../store';
import { num, printArea } from '../../lib/payroll';
import { round2 } from '../../lib/finance';
import { curOf, lineTotal, money, shiftSummary } from '../../lib/pos';
import { Btn } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

const dt = (iso) => (iso ? new Date(iso).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const H = ({ children }) => <div className="text-[11px] font-bold uppercase tracking-[0.14em] border-b border-slate-400 pb-1 mb-2 mt-5">{children}</div>;
const R = ({ l, v, b, t }) => <div className={`flex justify-between py-1 text-sm ${b ? 'font-bold' : ''}`}><span>{l}</span><span className="font-mono" data-testid={t}>{v}</span></div>;

function itemsSold(sales) {
  const m = {};
  sales.forEach((s) => s.items.forEach((i) => {
    const r = m[i.product_id] || (m[i.product_id] = { name: i.name, qty: 0, amount: 0 });
    r.qty = round2(r.qty + num(i.qty));
    r.amount = round2(r.amount + lineTotal(i));
  }));
  return Object.values(m).sort((a, b) => b.amount - a.amount);
}

export function ShiftReportDialog({ shiftId, onClose }) {
  const { data } = useStore();
  const shift = data.shifts.find((x) => x.id === shiftId);
  if (!shift) return null;
  const cur = curOf(data.pos, shift.currency);
  const s = shiftSummary(shift, data.sales, data.refunds, data.cashMoves, data.bookings);
  const sales = data.sales.filter((x) => x.shift_id === shift.id && x.status !== 'void');
  const voids = data.sales.filter((x) => x.shift_id === shift.id && x.status === 'void').length;
  const sum = (k) => round2(sales.reduce((t, x) => t + num(x[k]), 0));
  const items = itemsSold(sales);
  const branch = data.branches.find((b) => b.id === shift.branch_id)?.name || '—';
  const diff = num(shift.difference);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="shift-report-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Shift sales report</DialogTitle>
          <DialogDescription>{shift.cashier_name} · {branch}</DialogDescription>
        </DialogHeader>
        <div id="shiftReport" className="report-doc text-slate-900 text-sm">
          <div className="flex justify-between items-start border-b-2 border-slate-800 pb-3">
            <div><div className="font-bold text-lg">{data.company.name}</div><div className="text-xs">{branch}</div></div>
            <div className="text-right"><div className="font-bold tracking-widest">SHIFT REPORT</div><div className="text-xs">{shift.cashier_name}</div></div>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-3 text-xs">
            <div><div className="font-bold uppercase tracking-wider text-[10px]">Opened</div>{dt(shift.opened_at)}</div>
            <div><div className="font-bold uppercase tracking-wider text-[10px]">Closed</div>{dt(shift.closed_at)}</div>
          </div>
          <H>Sales</H>
          <R l="Number of sales" v={s.count} t="shift-report-count" />
          <R l="Total sales" v={money(s.total, cur)} b t="shift-report-total" />
          {s.refundCount > 0 && <R l={`Refunds (${s.refundCount})`} v={`-${money(s.refundTotal, cur)}`} t="shift-report-refunds" />}
          <R l="Net sales" v={money(s.total - s.refundTotal, cur)} b t="shift-report-net" />
          {voids > 0 && <R l="Voided sales" v={voids} />}
          <H>Payments</H>
          {Object.entries(s.byMethod).map(([m, v]) => <R key={m} l={m} v={money(v, cur)} />)}
          <H>Discounts</H>
          <R l="Item & offer discounts" v={money(sum('item_discount'), cur)} />
          <R l="Sale discounts" v={money(sum('discount'), cur)} />
          <R l="Loyalty points redeemed" v={money(sum('points_discount'), cur)} />
          <H>Cash drawer ({cur.code})</H>
          <R l="Opening cash" v={money(shift.opening_cash, cur)} />
          <R l="Cash sales" v={money(s.cashLocal, cur)} />
          {s.cashRefunds > 0 && <R l="Cash refunds" v={`-${money(s.cashRefunds, cur)}`} />}
          {s.cashIn > 0 && <R l="Cash in" v={money(s.cashIn, cur)} t="shift-report-cash-in" />}
          {s.cashOut > 0 && <R l="Cash out" v={`-${money(s.cashOut, cur)}`} t="shift-report-cash-out" />}
          {s.depositCash > 0 && <R l="Booking deposits (cash)" v={money(s.depositCash, cur)} />}
          {s.depositRefunds > 0 && <R l="Deposits refunded (cash)" v={`-${money(s.depositRefunds, cur)}`} />}
          <R l="Expected in drawer" v={money(shift.expected_cash ?? s.expected, cur)} b />
          {shift.closed_at && <R l="Counted" v={money(shift.counted_cash, cur)} />}
          {shift.closed_at && <R l={diff === 0 ? 'Balanced' : diff > 0 ? 'Over' : 'Short'} v={money(diff, cur)} b t="shift-report-diff" />}
          {Object.entries(s.foreign).map(([c, v]) => <R key={c} l={`Foreign cash (${c})`} v={money(v, curOf(data.pos, c))} />)}
          <H>Items sold</H>
          <table className="w-full border-collapse" data-testid="shift-report-items">
            <thead><tr><th className="text-left py-1 border-b border-slate-300">Product</th><th className="text-right py-1 border-b border-slate-300">Qty</th><th className="text-right py-1 border-b border-slate-300">Amount</th></tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={3} className="py-2 text-center text-xs">No items sold</td></tr>}
              {items.map((i) => <tr key={i.name}><td className="py-1 border-b border-slate-100">{i.name}</td><td className="py-1 border-b border-slate-100 text-right font-mono">{i.qty}</td><td className="py-1 border-b border-slate-100 text-right font-mono">{money(i.amount, cur)}</td></tr>)}
            </tbody>
          </table>
          {shift.notes && <div className="mt-3 text-xs">Notes: {shift.notes}</div>}
          <div className="grid grid-cols-2 gap-10 mt-12 text-xs text-center"><div className="border-t border-slate-600 pt-1">Cashier ({shift.cashier_name})</div><div className="border-t border-slate-600 pt-1">Supervisor</div></div>
        </div>
        <div className="flex justify-end gap-2"><Btn variant="outline" icon={Printer} onClick={() => printArea('shiftReport')} data-testid="shift-report-print">Print / PDF</Btn><Btn onClick={onClose} data-testid="shift-report-close">Done</Btn></div>
      </DialogContent>
    </Dialog>
  );
}
