import { useState } from 'react';
import { toast } from 'sonner';
import { Banknote, CreditCard, Smartphone, Plus, X, Gift, HandCoins } from 'lucide-react';
import { useStore } from '../../store';
import { ACCOUNT, accountSummary } from '../../lib/wholesale';
import { num, todayISO, RMfmt } from '../../lib/payroll';
import { round2, uid, addDays } from '../../lib/finance';
import { CREDIT, POS_METHODS, convert, curOf, money } from '../../lib/pos';
import { Btn, Field, MoneyInput, Select, TextInput } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

const ICONS = { Cash: Banknote, Card: CreditCard, 'Bank transfer / e-wallet': Smartphone, [ACCOUNT]: HandCoins };
const METHODS = [...POS_METHODS, ACCOUNT];
const slug = (m) => m.split(' ')[0].toLowerCase();

function PayLine({ i, line, set, remove, payCur, quick }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 space-y-2" data-testid={`pay-line-${i}`}>
      <div className="flex items-center gap-2">
        {METHODS.map((m) => {
          const I = ICONS[m];
          return (
            <button key={m} type="button" onClick={() => set({ method: m })}
              className={`flex-1 rounded-lg border px-2 py-2 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${line.method === m ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
              data-testid={`pay-line-${i}-method-${slug(m)}`}>
              <I className="h-4 w-4" /><span>{m === 'Bank transfer / e-wallet' ? 'Bank' : m === ACCOUNT ? 'Credit' : m}</span>
            </button>
          );
        })}
        {remove && <button type="button" onClick={remove} className="text-slate-400 hover:text-rose-600" data-testid={`pay-line-${i}-remove`}><X className="h-4 w-4" /></button>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <MoneyInput min="0" value={line.amount} onChange={(e) => set({ amount: e.target.value })} placeholder={payCur.code} className="h-11 text-base" data-testid={`pay-line-${i}-amount`} />
        {line.method === 'Cash'
          ? <div className="flex flex-wrap gap-1">{quick.slice(0, 3).map((v) => <Btn key={v} size="sm" variant="outline" onClick={() => set({ amount: String(v) })} data-testid={`pay-line-${i}-quick-${v}`}>{v}</Btn>)}</div>
          : <TextInput value={line.ref} onChange={(e) => set({ ref: e.target.value })} placeholder="Reference (optional)" className="h-11" data-testid={`pay-line-${i}-ref`} />}
      </div>
    </div>
  );
}

export function CheckoutDialog({ pos, total, credit = 0, onCancel, onComplete }) {
  const { data } = useStore();
  const [acct, setAcct] = useState('');
  const base = curOf(pos, pos.currency);
  const [code, setCode] = useState(base.code);
  const toPayIn = (c) => { const pc = curOf(pos, c); const d = convert(total, base, pc); return round2(d - (credit ? Math.min(d, convert(credit, base, pc)) : 0)); };
  const [lines, setLines] = useState(() => [{ key: uid('P'), method: 'Cash', amount: String(toPayIn(base.code)), ref: '' }]);
  const payCur = curOf(pos, code);
  const due = convert(total, base, payCur);
  const creditPay = credit ? Math.min(due, convert(credit, base, payCur)) : 0;
  const toPay = round2(due - creditPay);
  const entered = round2(lines.reduce((t, l) => t + num(l.amount), 0));
  const nonCash = round2(lines.filter((l) => l.method !== 'Cash').reduce((t, l) => t + num(l.amount), 0));
  const cashIn = round2(entered - nonCash);
  const remaining = round2(toPay - entered);
  const onAccount = round2(lines.filter((l) => l.method === ACCOUNT).reduce((t, l) => t + num(l.amount), 0));
  const acc = data.wsCustomers.find((c) => c.id === acct) || data.customers.find((c) => c.id === acct);
  const accBal = acc ? accountSummary(data, acc.id).balance : 0;
  const change = Math.max(0, round2(entered - toPay));
  const quick = [...new Set([Math.max(0, remaining) || toPay, Math.ceil(toPay / 10) * 10, Math.ceil(toPay / 50) * 50])].filter((v) => v > 0);
  const setL = (i) => (patch) => setLines(lines.map((l, j) => {
    if (j !== i) return l;
    if (!patch.method || patch.method === l.method) return { ...l, ...patch };
    const others = round2(lines.reduce((t, x, k) => (k === i ? t : t + num(x.amount)), 0));
    return { ...l, ...patch, amount: String(Math.max(0, round2(toPay - others))) };
  }));

  const done = () => {
    if (toPay > 0 && entered + 0.001 < toPay) { toast.error(`Still ${money(remaining, payCur)} to pay`); return; }
    if (nonCash > toPay + 0.001) { toast.error('Card / bank amounts cannot be more than the amount due — only cash gives change'); return; }
    if (change > cashIn + 0.001) { toast.error('Change can only be given from cash'); return; }
    const accRM = round2(onAccount * num(payCur.rate));
    if (onAccount > 0 && !acc) { toast.error('Choose the customer account for the credit sale'); return; }
    if (acc && num(acc.credit_limit) > 0 && accBal + accRM > num(acc.credit_limit) + 0.001) { toast.error(`Over ${acc.name}'s credit limit of ${RMfmt(acc.credit_limit)} (already owes ${RMfmt(accBal)})`); return; }
    let left = change;
    const payments = lines.filter((l) => num(l.amount) > 0).map((l) => {
      let amt = round2(l.amount);
      if (l.method === 'Cash' && left > 0) { const take = Math.min(left, amt); amt = round2(amt - take); left = round2(left - take); }
      return { method: l.method, amount: amt, ref: l.ref.trim() };
    }).filter((p) => p.amount > 0);
    if (creditPay > 0) payments.unshift({ method: CREDIT, amount: creditPay, ref: '' });
    const real = payments.filter((p) => p.method !== CREDIT);
    onComplete({
      method: payments.length === 1 ? payments[0].method : payments.length ? 'Split' : 'Loyalty points', payments, pay_currency: payCur.code, pay_rate: num(payCur.rate), pay_amount: due,
      tendered: round2(entered + creditPay), change, ref: real.map((p) => p.ref).filter(Boolean).join(', '),
      ...(onAccount > 0 ? { account_id: acc.id, account_name: acc.name, account_kind: data.wsCustomers.includes(acc) ? 'wholesale' : 'retail', on_account: accRM, due_date: addDays(todayISO(), num(acc.payment_terms) || 30) } : {}),
    });
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" data-testid="checkout-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Take payment</DialogTitle>
          <DialogDescription>Sale total {money(total, base)}. Add more lines to split the payment.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Customer pays in">
            <Select value={code} onChange={(e) => { setCode(e.target.value); setLines([{ key: uid('P'), method: lines[0].method, amount: String(toPayIn(e.target.value)), ref: '' }]); }} data-testid="pay-currency-select">
              {pos.currencies.map((c) => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
            </Select>
          </Field>
          <div className="rounded-xl bg-[#0a1a3f] text-white px-4 py-2.5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-cyan-300/80">Amount due</div>
            <div className="font-mono text-xl font-bold" data-testid="pay-due">{money(due, payCur)}</div>
          </div>
        </div>
        {payCur.code !== base.code && <div className="text-xs text-slate-500 -mt-1" data-testid="pay-rate-note">Rate: 1 {payCur.code} = {num(payCur.rate) / num(base.rate)} {base.code}</div>}
        {creditPay > 0 && (
          <div className="flex justify-between items-center rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800" data-testid="pay-credit-line">
            <span className="flex items-center gap-2"><Gift className="h-4 w-4" />{CREDIT}</span><span className="font-mono">-{money(creditPay, payCur)}</span>
          </div>
        )}
        {toPay > 0 && lines.map((l, i) => <PayLine key={l.key} i={i} line={l} set={setL(i)} remove={lines.length > 1 ? () => setLines(lines.filter((_, j) => j !== i)) : null} payCur={payCur} quick={quick} />)}
        {toPay > 0 && <Btn variant="ghost" size="sm" icon={Plus} onClick={() => setLines([...lines, { key: uid('P'), method: 'Card', amount: remaining > 0 ? String(remaining) : '', ref: '' }])} className="self-start" data-testid="pay-add-line">Split — add another payment</Btn>}
        {onAccount > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2" data-testid="pay-account-box">
            <div className="text-xs font-semibold text-amber-900">Credit sale — {money(onAccount, payCur)} will be owed by:</div>
            <Select value={acct} onChange={(e) => setAcct(e.target.value)} data-testid="pay-account-select">
              <option value="">— Choose customer account —</option>
              <optgroup label="Wholesale customers">{data.wsCustomers.filter((c) => c.status !== 'Inactive').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              <optgroup label="Loyalty customers (retail credit)">{data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}</optgroup>
            </Select>
            {!data.wsCustomers.length && !data.customers.length && <div className="text-xs text-amber-900">No customers yet — add one under Wholesale Customers or Loyalty Customers.</div>}
            {acc && <div className="text-xs text-amber-900" data-testid="pay-account-info">Owes {RMfmt(accBal)}{num(acc.credit_limit) ? ` · limit ${RMfmt(acc.credit_limit)}` : ' · no limit'}</div>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <div className="text-xs font-semibold text-slate-500">Still to pay</div>
            <div className={`font-mono text-xl font-bold ${remaining > 0 ? 'text-rose-600' : 'text-slate-900'}`} data-testid="pay-remaining">{money(Math.max(0, remaining), payCur)}</div>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <div className="text-xs font-semibold text-slate-500">Change to give</div>
            <div className="font-mono text-xl font-bold text-emerald-700" data-testid="pay-change">{money(change, payCur)}</div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onCancel} data-testid="checkout-cancel-button">Back</Btn>
          <Btn onClick={done} className="px-6" data-testid="checkout-complete-button">Complete sale</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
