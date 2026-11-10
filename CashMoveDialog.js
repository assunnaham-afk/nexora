import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { useStore, useSession } from '../../store';
import { logAct } from '../../lib/activity';
import { num, todayISO } from '../../lib/payroll';
import { round2, uid } from '../../lib/finance';
import { curOf, money, nextNo, shiftSummary } from '../../lib/pos';
import { Btn, Field, MoneyInput, Select, TextArea } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export const CASH_REASONS = {
  in: [['Float / change top-up', false], ['Owner deposit', false], ['Other income', true]],
  out: [['Petty cash / supplies', true], ['Staff meal', true], ['Delivery / transport', true], ['Bank deposit', false], ['Owner withdrawal', false], ['Other expense', true]],
};
export const CASH_OUT_CAT = 'Cash out (POS)';

export function CashMoveDialog({ shifts, initialType = 'out', onClose }) {
  const { data, update } = useStore();
  const { user } = useSession();
  const [shiftId, setShiftId] = useState(shifts[0]?.id || '');
  const [f, setF] = useState({ type: initialType, amount: '', reason: CASH_REASONS[initialType][0][0], finance: CASH_REASONS[initialType][0][1], notes: '' });
  const shift = shifts.find((s) => s.id === shiftId);
  const cur = curOf(data.pos, shift?.currency);
  const drawer = shift ? shiftSummary(shift, data.sales, data.refunds, data.cashMoves, data.bookings).expected : 0;
  const setType = (type) => setF({ ...f, type, reason: CASH_REASONS[type][0][0], finance: CASH_REASONS[type][0][1] });
  const setReason = (reason) => setF({ ...f, reason, finance: CASH_REASONS[f.type].find((r) => r[0] === reason)[1] });
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '—';

  const save = () => {
    const amt = round2(f.amount);
    if (!shift) { toast.error('Open a shift first'); return; }
    if (!(amt > 0)) { toast.error('Enter an amount more than 0'); return; }
    if (f.type === 'out' && amt > drawer) { toast.error(`Only ${money(drawer, cur)} is expected in the drawer`); return; }
    const id = uid('CM');
    const no = nextNo(data.cashMoves, 'CM');
    const rate = num(cur.rate) || 1;
    const expenseId = f.type === 'out' && f.finance ? uid('EX') : null;
    const rec = { id, no, type: f.type, amount: amt, reason: f.reason, notes: f.notes.trim(), finance: f.finance, branch_id: shift.branch_id, shift_id: shift.id, user_id: user.id, cashier_name: user.name, at: new Date().toISOString(), day: todayISO(), currency: cur.code, rate, expense_id: expenseId };
    update((d) => {
      d.cashMoves.push(rec);
      logAct(d, f.type === 'in' ? 'Cash in' : 'Cash out', `${no} · ${money(amt, cur)} · ${f.reason}${rec.notes ? ` — ${rec.notes}` : ''}`, { branch_id: shift.branch_id });
      if (expenseId) {
        if (!d.expenseCategories.includes(CASH_OUT_CAT)) d.expenseCategories.push(CASH_OUT_CAT);
        d.expenses.push({ id: expenseId, branch_id: shift.branch_id, category: CASH_OUT_CAT, description: `${no} · ${f.reason}${rec.notes ? ` · ${rec.notes}` : ''}`, amount: round2(amt * rate), payment_date: rec.day, method: 'Cash', remarks: `By ${user.name}`, cash_id: id, created_at: rec.at });
      }
      return d;
    });
    toast.success(`${f.type === 'in' ? 'Cash in' : 'Cash out'} ${no} recorded`);
    onClose(rec);
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md" data-testid="cash-move-dialog">
        <DialogHeader><DialogTitle className="font-display">Cash in / out</DialogTitle><DialogDescription>Money added to or taken from the cash drawer.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {[['in', 'Cash in', ArrowDownToLine], ['out', 'Cash out', ArrowUpFromLine]].map(([k, l, Icon]) => (
            <button key={k} type="button" onClick={() => setType(k)} data-testid={`cash-type-${k}`}
              className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-colors ${f.type === k ? (k === 'in' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-rose-400 bg-rose-50 text-rose-700') : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
              <Icon className="h-4 w-4" />{l}
            </button>
          ))}
        </div>
        {shifts.length > 1 && <Field label="Shift"><Select value={shiftId} onChange={(e) => setShiftId(e.target.value)} data-testid="cash-shift-select">{shifts.map((s) => <option key={s.id} value={s.id}>{bName(s.branch_id)} · {s.cashier_name}</option>)}</Select></Field>}
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Amount (${cur.code}) *`}><MoneyInput autoFocus min="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className="h-11 text-lg" data-testid="cash-amount-input" /></Field>
          <Field label="Reason *"><Select value={f.reason} onChange={(e) => setReason(e.target.value)} data-testid="cash-reason-select">{CASH_REASONS[f.type].map(([r]) => <option key={r}>{r}</option>)}</Select></Field>
        </div>
        <div className="text-xs text-slate-500" data-testid="cash-drawer-now">Expected in drawer now: <span className="font-mono font-semibold text-slate-800">{money(drawer, cur)}</span></div>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" checked={f.finance} onChange={(e) => setF({ ...f, finance: e.target.checked })} className="h-4 w-4 accent-blue-600" data-testid="cash-finance-checkbox" />
          {f.type === 'in' ? 'Count as other income in Finance' : 'Record as a company expense in Finance'}
        </label>
        <Field label="Notes"><TextArea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} data-testid="cash-notes-input" /></Field>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={() => onClose()}>Cancel</Btn><Btn variant={f.type === 'out' ? 'danger' : 'primary'} onClick={save} data-testid="cash-save-button">Save {f.type === 'in' ? 'cash in' : 'cash out'}</Btn></div>
      </DialogContent>
    </Dialog>
  );
}
