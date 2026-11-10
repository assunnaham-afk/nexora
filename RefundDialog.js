import { useState } from 'react';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { useStore } from '../../store';
import { logAct } from '../../lib/activity';
import { num, todayISO } from '../../lib/payroll';
import { round2, uid } from '../../lib/finance';
import { checkPin } from '../../lib/pin';
import { CREDIT, POS_METHODS, adjustStock, convert, curOf, lineTotal, money, nextNo, pointsEarned, returnedQty } from '../../lib/pos';
import { ACCOUNT_BACK } from '../../lib/wholesale';
import { Btn, Field, MoneyInput, Select, TextInput, Th, Td } from '../kit';
import { Approval } from './AdminPin';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export function RefundDialog({ shift, branch, user, onClose, onDone }) {
  const { data, update } = useStore();
  const [q, setQ] = useState('');
  const [saleId, setSaleId] = useState(null);
  const [qty, setQty] = useState({});
  const [mode, setMode] = useState('refund');
  const [method, setMethod] = useState('Cash');
  const [reason, setReason] = useState('');
  const [appr, setAppr] = useState({ admin: '', pin: '' });
  const [busy, setBusy] = useState(false);
  const needsAdmin = user.role === 'cashier' && data.pos.refund_needs_admin !== false;
  const recent = data.sales.filter((s) => s.branch_id === branch && s.status !== 'void').sort((a, b) => b.at.localeCompare(a.at));
  const ql = q.trim().toLowerCase();
  const found = recent.filter((s) => !ql || s.no.toLowerCase().includes(ql)).slice(0, 8);
  const sale = data.sales.find((s) => s.id === saleId);
  const factor = sale && sale.subtotal ? sale.total / sale.subtotal : 1;
  const rows = sale ? sale.items.map((i) => ({ ...i, left: round2(i.qty - returnedQty(data.refunds, sale.id, i.product_id)) })) : [];
  const picked = rows.filter((r) => num(qty[r.product_id]) > 0).map((r) => ({ product_id: r.product_id, name: r.name, qty: round2(qty[r.product_id]), price: r.price, amount: round2((lineTotal(r) / r.qty) * num(qty[r.product_id]) * factor) }));
  const amount = round2(picked.reduce((t, i) => t + i.amount, 0));
  const saleCur = sale ? curOf(data.pos, sale.currency) : null;
  const shiftCur = curOf(data.pos, shift.currency);

  const save = async () => {
    if (!picked.length) { toast.error('Enter how many of each item is coming back'); return; }
    if (picked.some((p) => !Number.isInteger(p.qty))) { toast.error('Return quantities must be whole numbers'); return; }
    const over = picked.find((p) => p.qty > rows.find((r) => r.product_id === p.product_id).left);
    if (over) { toast.error(`Only ${rows.find((r) => r.product_id === over.product_id).left} ${over.name} can still be returned`); return; }
    if (mode !== 'exchange' && method === ACCOUNT_BACK) {
      const room = Math.round((num(sale.on_account) - data.refunds.filter((r) => r.sale_id === sale.id).reduce((t, r) => t + num(r.account_credit), 0)) * 100) / 100;
      const want = Math.round(amount * num(sale.rate || 1) * 100) / 100;
      if (want > room + 0.001) { toast.error(`Only RM ${room.toFixed(2)} of this sale is still on the customer account — refund the rest by the method the customer paid with`); return; }
    }
    let approvedBy = '';
    if (needsAdmin) {
      const admin = data.users.find((u) => u.id === appr.admin);
      if (!admin || !appr.pin) { toast.error('An admin must choose their name and enter their PIN'); return; }
      setBusy(true);
      const r = await checkPin(admin, appr.pin);
      setBusy(false);
      if (!r.ok) { toast.error(r.error); return; }
      approvedBy = admin.name;
    }
    const rec = {
      id: uid('RF'), no: nextNo(data.refunds, 'RF'), at: new Date().toISOString(), day: todayISO(), sale_id: sale.id, sale_no: sale.no,
      branch_id: branch, user_id: user.id, cashier_name: user.name, shift_id: shift.id, approved_by: approvedBy || (user.role === 'admin' ? user.name : ''),
      items: picked, amount, currency: sale.currency, rate: num(sale.rate || 1), method: mode === 'exchange' ? CREDIT : method,
      paid_out: mode === 'exchange' || method === ACCOUNT_BACK ? 0 : convert(amount, saleCur, shiftCur), credit: mode === 'exchange' ? convert(amount, saleCur, shiftCur) : 0, reason: reason.trim(),
      ...(mode !== 'exchange' && method === ACCOUNT_BACK ? { account_id: sale.account_id, account_credit: Math.round(amount * num(sale.rate || 1) * 100) / 100 } : {}),
    };
    update((d) => {
      d.refunds.push(rec);
      logAct(d, 'Refund', `${rec.no} for receipt ${sale.no} · ${money(amount, saleCur)}${mode === 'exchange' ? ' (exchange credit)' : ` · ${method}`}${rec.reason ? ` — ${rec.reason}` : ''}`, { branch_id: branch, approved_by: approvedBy });
      rec.items.forEach((i) => adjustStock(d, i.product_id, branch, i.qty));
      const c = sale.customer_id && d.customers.find((x) => x.id === sale.customer_id);
      if (c) { rec.points_reversed = Math.min(c.points, pointsEarned(amount * num(sale.rate || 1), d.pos)); c.points -= rec.points_reversed; c.total_spent = Math.max(0, round2(num(c.total_spent) - amount * num(sale.rate || 1))); }
      return d;
    });
    toast.success(mode === 'exchange' ? `Exchange credit ${money(convert(amount, saleCur, shiftCur), shiftCur)} ready — add the new items` : `Refund ${rec.no} saved, stock returned`);
    onDone(rec, mode === 'exchange' ? convert(amount, saleCur, shiftCur) : 0);
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="refund-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Refund or exchange</DialogTitle>
          <DialogDescription>Find the receipt, choose what's coming back, then refund the money or swap for other items. Returned items go back into stock.</DialogDescription>
        </DialogHeader>
        {!sale ? (
          <div className="space-y-3">
            <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><TextInput autoFocus className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Receipt number, e.g. R00012" data-testid="refund-search-input" /></div>
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
              {found.length === 0 && <div className="p-6 text-center text-sm text-slate-400">No receipts found at this branch</div>}
              {found.map((s) => (
                <button key={s.id} type="button" onClick={() => { setSaleId(s.id); const m = (s.payments || [{ method: s.method }]).find((p) => POS_METHODS.includes(p.method)); setMethod(s.account_id ? ACCOUNT_BACK : m ? m.method : 'Cash'); }} className="w-full flex justify-between items-center px-4 py-3 text-sm hover:bg-slate-50 text-left" data-testid={`refund-pick-${s.no}`}>
                  <span><span className="font-mono font-bold text-slate-900">{s.no}</span><span className="text-slate-500 ml-3">{new Date(s.at).toLocaleString('en-MY')} · {s.items.length} item(s)</span></span>
                  <span className="font-mono font-semibold text-slate-900">{money(s.total, curOf(data.pos, s.currency))}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 min-w-0">
            <div className="flex justify-between items-center text-sm"><span className="font-mono font-bold text-slate-900">{sale.no}</span><button type="button" onClick={() => { setSaleId(null); setQty({}); }} className="text-xs font-semibold text-emerald-700" data-testid="refund-change-receipt">Choose another receipt</button></div>
            <div className="overflow-x-auto -mx-1"><table className="w-full min-w-[420px]">
              <thead><tr><Th>Item</Th><Th right>Sold</Th><Th right>Can return</Th><Th right>Return qty</Th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.product_id}>
                    <Td className="font-medium text-slate-900">{r.name}<span className="block text-xs text-slate-400 font-mono">{money(r.price, saleCur)} each</span></Td>
                    <Td right>{r.qty}</Td><Td right>{r.left}</Td>
                    <Td right><MoneyInput step="1" min="0" max={r.left} disabled={r.left <= 0} value={qty[r.product_id] || ''} onChange={(e) => setQty({ ...qty, [r.product_id]: e.target.value })} className="h-9 w-20 ml-auto" data-testid={`refund-qty-${r.product_id}`} /></Td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[['refund', 'Refund money'], ['exchange', 'Exchange for other items']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setMode(k)} className={`rounded-xl border p-3 text-sm font-semibold transition-colors ${mode === k ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600'}`} data-testid={`refund-mode-${k}`}>{l}</button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mode === 'refund' && <Field label="Pay back by"><Select value={method} onChange={(e) => setMethod(e.target.value)} data-testid="refund-method-select">{[...(sale?.account_id && num(sale.on_account) >= num(sale.total) * num(sale.rate || 1) - 0.001 ? [] : POS_METHODS), ...(sale?.account_id ? [ACCOUNT_BACK] : [])].map((m) => <option key={m}>{m}</option>)}</Select></Field>}
              <Field label="Reason" className={mode === 'refund' ? '' : 'sm:col-span-2'}><TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. damaged, wrong size" data-testid="refund-reason-input" /></Field>
            </div>
            {needsAdmin && <Approval value={appr} onChange={setAppr} />}
            <div className="flex justify-between items-center rounded-xl bg-[#0a1a3f] text-white px-4 py-3">
              <span className="text-sm">{mode === 'exchange' ? 'Credit for new items' : 'Refund to customer'}</span>
              <span className="font-mono text-2xl font-bold" data-testid="refund-amount">{money(amount, saleCur)}</span>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} data-testid="refund-cancel-button">Cancel</Btn>
          {sale && <Btn onClick={save} disabled={busy} data-testid="refund-save-button">{busy ? 'Checking…' : mode === 'exchange' ? 'Return & start exchange' : 'Confirm refund'}</Btn>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
