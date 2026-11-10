import { useState } from 'react';
import { toast } from 'sonner';
import { DoorOpen } from 'lucide-react';
import { useStore } from '../../store';
import { num } from '../../lib/payroll';
import { round2, uid } from '../../lib/finance';
import { money, shiftSummary, curOf } from '../../lib/pos';
import { Panel, Btn, Field, MoneyInput, TextArea } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export function OpenShift({ user, branch, cur }) {
  const { data, update } = useStore();
  const [cash, setCash] = useState('');
  const bName = data.branches.find((b) => b.id === branch)?.name;
  const start = () => {
    if (cash === '' || num(cash) < 0) { toast.error('Enter the cash in the drawer (0 if empty)'); return; }
    const rec = { id: uid('SH'), branch_id: branch, user_id: user.id, cashier_name: user.name, currency: cur.code, opened_at: new Date().toISOString(), opening_cash: round2(cash), closed_at: null };
    update((d) => { d.shifts.push(rec); return d; });
    toast.success('Shift started — you can sell now');
  };
  return (
    <Panel className="max-w-lg mx-auto p-8 text-center fade-up" data-testid="open-shift-panel">
      <div className="h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-700 grid place-items-center mx-auto"><DoorOpen className="h-6 w-6" /></div>
      <h2 className="font-display text-2xl font-bold text-slate-900 mt-4">Start your shift</h2>
      <p className="text-sm text-slate-500 mt-1 mb-6">{user.name} · {bName}. Count the cash in the drawer before your first sale.</p>
      <Field label={`Opening cash (${cur.code})`} className="text-left"><MoneyInput autoFocus min="0" value={cash} onChange={(e) => setCash(e.target.value)} className="h-12 text-lg" placeholder="0.00" data-testid="opening-cash-input" /></Field>
      <Btn onClick={start} className="w-full h-12 mt-5" data-testid="start-shift-button">Start shift</Btn>
    </Panel>
  );
}

export function CloseShiftDialog({ shift, onClose }) {
  const { data, update } = useStore();
  const [counted, setCounted] = useState('');
  const [notes, setNotes] = useState('');
  const cur = curOf(data.pos, shift.currency);
  const s = shiftSummary(shift, data.sales, data.refunds, data.cashMoves, data.bookings);
  const diff = counted === '' ? null : round2(num(counted) - s.expected);

  const close = () => {
    if (counted === '' || num(counted) < 0) { toast.error('Enter the cash you counted in the drawer'); return; }
    update((d) => {
      const x = d.shifts.find((y) => y.id === shift.id);
      Object.assign(x, { closed_at: new Date().toISOString(), counted_cash: round2(counted), expected_cash: s.expected, difference: diff, sales_count: s.count, sales_total: s.total, refund_total: s.refundTotal, by_method: s.byMethod, foreign_cash: s.foreign, notes });
      return d;
    });
    toast.success('Shift closed');
    onClose(shift.id);
  };
  const Line = ({ l, v, b, t }) => <div className={`flex justify-between py-1.5 text-sm ${b ? 'font-bold text-slate-900' : 'text-slate-600'}`}><span>{l}</span><span className="font-mono" data-testid={t}>{v}</span></div>;

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md" data-testid="close-shift-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Close shift</DialogTitle>
          <DialogDescription>{shift.cashier_name} · started {new Date(shift.opened_at).toLocaleString('en-MY')}</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-slate-200 px-4 py-2 divide-y divide-slate-100">
          <Line l="Sales" v={`${s.count} · ${money(s.total, cur)}`} t="shift-sales" />
          {Object.entries(s.byMethod).map(([m, v]) => <Line key={m} l={`  ${m}`} v={money(v, cur)} />)}
          {s.refundCount > 0 && <Line l={`Refunds (${s.refundCount})`} v={`-${money(s.refundTotal, cur)}`} t="shift-refunds" />}
          <Line l="Opening cash" v={money(shift.opening_cash, cur)} />
          <Line l={`Cash sales in ${cur.code}`} v={money(s.cashLocal, cur)} />
          {s.cashRefunds > 0 && <Line l="Cash refunds paid out" v={`-${money(s.cashRefunds, cur)}`} />}
          {s.cashIn > 0 && <Line l="Cash in" v={money(s.cashIn, cur)} t="shift-cash-in" />}
          {s.cashOut > 0 && <Line l="Cash out" v={`-${money(s.cashOut, cur)}`} t="shift-cash-out" />}
          {s.depositCash > 0 && <Line l="Booking deposits (cash)" v={money(s.depositCash, cur)} t="shift-deposits" />}
          {s.depositRefunds > 0 && <Line l="Deposits refunded (cash)" v={`-${money(s.depositRefunds, cur)}`} />}
          <Line l="Expected in drawer" v={money(s.expected, cur)} b t="shift-expected" />
          {Object.entries(s.foreign).map(([c, v]) => <Line key={c} l={`Plus foreign cash (${c})`} v={money(v, curOf(data.pos, c))} />)}
        </div>
        <Field label={`Cash counted (${cur.code})`}><MoneyInput autoFocus min="0" value={counted} onChange={(e) => setCounted(e.target.value)} className="h-12 text-lg" data-testid="counted-cash-input" /></Field>
        {diff !== null && (
          <div className={`rounded-xl px-4 py-3 flex justify-between text-sm font-semibold ${diff === 0 ? 'bg-emerald-50 text-emerald-800' : diff > 0 ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`} data-testid="shift-difference">
            <span>{diff === 0 ? 'Drawer balances' : diff > 0 ? 'Over' : 'Short'}</span><span className="font-mono">{money(diff, cur)}</span>
          </div>
        )}
        <Field label="Notes"><TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="shift-notes-input" /></Field>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={() => onClose()}>Cancel</Btn><Btn onClick={close} data-testid="close-shift-confirm">Close shift</Btn></div>
      </DialogContent>
    </Dialog>
  );
}
