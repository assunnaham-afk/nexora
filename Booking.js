import { useState } from 'react';
import { toast } from 'sonner';
import { Trash2, Printer, MessageCircle } from 'lucide-react';
import { useStore, useSession } from '../../store';
import { logAct } from '../../lib/activity';
import { ddmmyyyy, num, todayISO } from '../../lib/payroll';
import { round2, uid } from '../../lib/finance';
import { POS_METHODS, RC_FONT, adjustStock, curOf, money, nextNo, posCur, printReceipt, stockOf } from '../../lib/pos';
import { fullAccess } from '../../lib/access';
import { Btn, Field, MoneyInput, Select, TextInput, TextArea, Th, Td, EmptyRow } from '../kit';
import { ProductSearch, addPicked } from '../ProductSearch';
import { ReceiptHead } from './Receipt';
import { useAdminGuard } from './AdminPin';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export const DEPOSIT = 'Booking deposit';
const openShiftAt = (data, user, branch) => data.shifts.find((s) => !s.closed_at && s.user_id === user.id && s.branch_id === branch);
export const balanceOf = (b) => round2(num(b.total) - num(b.deposit));

export function waLink(b, data) {
  const cur = curOf(data.pos, b.currency);
  const cc = String(data.pos.printer?.wa_cc || '60').replace(/\D/g, '');
  let ph = String(b.phone || '').replace(/\D/g, '');
  if (ph.startsWith('0')) ph = cc + ph.slice(1);
  const branch = data.branches.find((x) => x.id === b.branch_id)?.name;
  const text = [
    `*${data.company.name}*${branch ? ` – ${branch}` : ''}`, `Order booking *${b.no}*`, `Hi ${b.customer_name}, thank you for your order.`, '',
    ...b.items.map((i) => `• ${i.name} × ${i.qty} = ${money(i.qty * i.price, cur)}`), '',
    `Total: ${money(b.total, cur)}`, `Deposit paid: ${money(b.deposit, cur)}`, `Balance due: ${money(b.status === 'Booked' ? balanceOf(b) : 0, cur)}`, `Pickup date: ${ddmmyyyy(b.pickup_date)}`,
    ...(b.notes ? [`Note: ${b.notes}`] : []), ...(b.status !== 'Booked' ? [`Status: ${b.status}`] : []), '', 'Please show this message when collecting.',
  ].join('\n');
  return `https://wa.me/${ph}?text=${encodeURIComponent(text)}`;
}

export function BookingDialog({ initialLines = [], initialBranch, onClose, onSaved }) {
  const { data, update } = useStore();
  const { user } = useSession();
  const full = fullAccess(user, 'bookings');
  const cur = posCur(data);
  const [f, setF] = useState({ branch: initialBranch || (full ? data.branches[0]?.id : user.branch_id) || '', name: '', phone: '', pickup: todayISO(), notes: '', withDeposit: true, deposit: '', method: 'Cash' });
  const [lines, setLines] = useState(initialLines.map((l) => ({ key: uid('L'), product_id: l.product_id, qty: String(l.qty), price: String(l.price) })));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const prod = (id) => data.products.find((p) => p.id === id);
  const setL = (i, k, v) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const total = round2(lines.reduce((s, l) => s + num(l.qty) * num(l.price), 0));
  const shift = openShiftAt(data, user, f.branch);
  const addProduct = (ps) => setLines((cur) => addPicked(cur, ps, (p) => ({ key: uid('L'), product_id: p.id, qty: '1', price: String(num(p.price)) })));

  const save = () => {
    const dep = f.withDeposit ? round2(f.deposit) : 0;
    if (!f.branch) { toast.error('Choose the branch'); return; }
    if (!f.name.trim() || !f.phone.trim()) { toast.error('Customer name and phone are required'); return; }
    if (!f.pickup || f.pickup < todayISO()) { toast.error('Choose a pickup date from today onwards'); return; }
    if (!lines.length) { toast.error('Add at least one product'); return; }
    if (lines.some((l) => !(num(l.qty) > 0) || !Number.isInteger(num(l.qty)))) { toast.error('Quantities must be whole numbers above 0'); return; }
    const short = lines.find((l) => num(l.qty) > stockOf(prod(l.product_id), f.branch));
    if (short) { toast.error(`Only ${stockOf(prod(short.product_id), f.branch)} ${prod(short.product_id).name} in stock to set aside`); return; }
    if (f.withDeposit && !(dep > 0)) { toast.error('Enter the deposit amount, or choose no deposit'); return; }
    if (dep > total) { toast.error('Deposit cannot be more than the order total'); return; }
    if (dep > 0 && !shift) { toast.error('Open a shift at this branch in the POS to take a deposit'); return; }
    const rec = {
      id: uid('BK'), no: nextNo(data.bookings, 'BK'), branch_id: f.branch, customer_name: f.name.trim(), phone: f.phone.trim(), pickup_date: f.pickup, notes: f.notes.trim(),
      total, deposit: dep, deposit_method: dep > 0 ? f.method : '', deposit_shift_id: dep > 0 ? shift.id : '', currency: cur.code, rate: num(cur.rate) || 1,
      status: 'Booked', user_id: user.id, by: user.name, created_at: new Date().toISOString(), day: todayISO(),
    };
    update((d) => {
      rec.items = lines.map((l) => { const p = d.products.find((x) => x.id === l.product_id); return { product_id: p.id, name: p.name, qty: round2(l.qty), price: round2(l.price), cost: num(p.cost), taken: adjustStock(d, p.id, f.branch, -num(l.qty)) }; });
      d.bookings.push(rec);
      logAct(d, 'Booking', `${rec.no} booked for ${rec.customer_name} · ${money(total, cur)} · ${dep > 0 ? `deposit ${money(dep, cur)} (${f.method})` : 'no deposit'}`, { branch_id: f.branch });
      return d;
    });
    toast.success(`Booking ${rec.no} saved — stock set aside`);
    onSaved?.(rec);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="booking-dialog">
        <DialogHeader><DialogTitle className="font-display">New order booking</DialogTitle><DialogDescription>Booked items are set aside from stock straight away. The customer pays the balance on collection.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Customer name *"><TextInput value={f.name} onChange={set('name')} data-testid="booking-name-input" /></Field>
          <Field label="Phone *"><TextInput value={f.phone} onChange={set('phone')} inputMode="tel" data-testid="booking-phone-input" /></Field>
          <Field label="Branch *"><Select value={f.branch} onChange={set('branch')} disabled={!full || !!initialBranch} data-testid="booking-branch-select">{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="Pickup date *"><TextInput type="date" min={todayISO()} value={f.pickup} onChange={set('pickup')} data-testid="booking-pickup-input" /></Field>
        </div>
        <Field label="Add products" as="div"><ProductSearch products={data.products.filter((p) => p.status !== 'Inactive')} onPick={addProduct} stockAt={(p) => stockOf(p, f.branch)} testid="booking-product-search" /></Field>
        <div className="rounded-xl border border-slate-200 overflow-hidden overflow-x-auto">
          <table className="w-full">
            <thead><tr><Th>Product</Th><Th right>In stock</Th><Th right>Qty</Th><Th right>Price</Th><Th right>Amount</Th><Th right> </Th></tr></thead>
            <tbody>
              {lines.length === 0 && <EmptyRow cols={6} text="Search above to add products" />}
              {lines.map((l, i) => (
                <tr key={l.key}>
                  <Td className="font-semibold text-slate-900">{prod(l.product_id)?.name}</Td>
                  <Td right mono>{stockOf(prod(l.product_id), f.branch)}</Td>
                  <Td right><MoneyInput step="1" min="0" value={l.qty} onChange={(e) => setL(i, 'qty', e.target.value)} className="h-9 w-20 ml-auto" data-testid={`booking-line-qty-${i}`} /></Td>
                  <Td right><MoneyInput min="0" value={l.price} onChange={(e) => setL(i, 'price', e.target.value)} className="h-9 w-24 ml-auto" data-testid={`booking-line-price-${i}`} /></Td>
                  <Td right mono>{money(num(l.qty) * num(l.price), cur)}</Td>
                  <Td right><button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600" data-testid={`booking-line-remove-${i}`}><Trash2 className="h-4 w-4" /></button></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between items-center text-sm"><span className="text-slate-500">Order total</span><span className="font-mono text-lg font-bold text-slate-900" data-testid="booking-total">{money(total, cur)}</span></div>
        <div className="grid grid-cols-2 gap-2">
          {[[true, 'With deposit'], [false, 'No deposit']].map(([v, l]) => (
            <button key={l} type="button" onClick={() => setF({ ...f, withDeposit: v })} data-testid={`booking-deposit-${v ? 'yes' : 'no'}`}
              className={`h-10 rounded-xl border text-sm font-semibold transition-colors ${f.withDeposit === v ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{l}</button>
          ))}
        </div>
        {f.withDeposit && (
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Deposit (${cur.code}) *`}><MoneyInput min="0" value={f.deposit} onChange={set('deposit')} data-testid="booking-deposit-input" /></Field>
            <Field label="Paid by"><Select value={f.method} onChange={set('method')} data-testid="booking-deposit-method">{POS_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
            {!shift && <div className="col-span-2 text-xs text-amber-700" data-testid="booking-no-shift">Open a shift at this branch in the POS to take a deposit.</div>}
          </div>
        )}
        <div className="flex justify-between text-sm"><span className="text-slate-500">Balance on collection</span><span className="font-mono font-bold" data-testid="booking-balance">{money(Math.max(0, total - (f.withDeposit ? num(f.deposit) : 0)), cur)}</span></div>
        <Field label="Notes"><TextArea rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. write 'Happy Birthday' on the cake" data-testid="booking-notes-input" /></Field>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={save} data-testid="booking-save-button">Save booking</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

export function CollectDialog({ booking, onClose, onDone }) {
  const { data, update } = useStore();
  const { user } = useSession();
  const cur = curOf(data.pos, booking.currency);
  const bal = balanceOf(booking);
  const [method, setMethod] = useState('Cash');
  const [given, setGiven] = useState('');
  const shift = openShiftAt(data, user, booking.branch_id);
  const change = method === 'Cash' && given !== '' ? round2(num(given) - bal) : 0;
  const save = () => {
    if (!shift) { toast.error('Open a shift at this branch in the POS first'); return; }
    if (method === 'Cash' && bal > 0 && given !== '' && num(given) < bal) { toast.error('Cash given is less than the balance'); return; }
    const payments = [...(num(booking.deposit) > 0 ? [{ method: DEPOSIT, amount: num(booking.deposit), ref: booking.no }] : []), ...(bal > 0 ? [{ method, amount: bal, ref: '' }] : [])];
    const sale = {
      id: uid('SA'), no: nextNo(data.sales, 'R'), at: new Date().toISOString(), day: todayISO(), branch_id: booking.branch_id, user_id: user.id, cashier_name: user.name, shift_id: shift.id,
      items: booking.items.map((i) => ({ product_id: i.product_id, name: i.name, price: i.price, cost: i.cost, qty: i.qty, disc: 0 })),
      subtotal: booking.total, discount: 0, points_discount: 0, item_discount: 0, total: booking.total, currency: booking.currency, rate: booking.rate,
      method: payments.length > 1 ? 'Split' : payments[0]?.method || DEPOSIT, payments, pay_currency: booking.currency, pay_rate: booking.rate, pay_amount: booking.total,
      tendered: round2(num(booking.deposit) + (method === 'Cash' && given !== '' ? num(given) : bal)), change: Math.max(0, change), ref: booking.no, status: 'completed', booking_id: booking.id, booking_no: booking.no,
      customer_name: booking.customer_name,
    };
    update((d) => {
      d.sales.push(sale);
      logAct(d, 'Booking', `${booking.no} collected · receipt ${sale.no} · balance ${money(bal, cur)}`, { branch_id: booking.branch_id });
      Object.assign(d.bookings.find((x) => x.id === booking.id), { status: 'Collected', sale_id: sale.id, sale_no: sale.no, collected_at: sale.at, balance_paid: bal, balance_method: bal > 0 ? method : '', collected_by: user.name });
      return d;
    });
    toast.success(`${booking.no} collected — receipt ${sale.no}`);
    onDone(sale);
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md" data-testid="collect-dialog">
        <DialogHeader><DialogTitle className="font-display">Collect {booking.no}</DialogTitle><DialogDescription>{booking.customer_name} · {booking.phone}</DialogDescription></DialogHeader>
        <div className="rounded-xl border border-slate-200 px-4 py-2 text-sm divide-y divide-slate-100">
          <div className="flex justify-between py-1.5"><span>Order total</span><span className="font-mono">{money(booking.total, cur)}</span></div>
          <div className="flex justify-between py-1.5"><span>Deposit paid</span><span className="font-mono">-{money(booking.deposit, cur)}</span></div>
          <div className="flex justify-between py-1.5 font-bold"><span>Balance to pay</span><span className="font-mono" data-testid="collect-balance">{money(bal, cur)}</span></div>
        </div>
        {!shift && <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="collect-no-shift">Open a shift at this branch in the POS Terminal first.</div>}
        {bal > 0 && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Paid by"><Select value={method} onChange={(e) => setMethod(e.target.value)} data-testid="collect-method-select">{POS_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
            {method === 'Cash' && <Field label="Cash given"><MoneyInput min="0" value={given} onChange={(e) => setGiven(e.target.value)} placeholder={bal.toFixed(2)} data-testid="collect-given-input" /></Field>}
          </div>
        )}
        {change > 0 && <div className="rounded-xl bg-emerald-50 px-4 py-2 flex justify-between text-sm font-semibold text-emerald-800" data-testid="collect-change"><span>Give change</span><span className="font-mono">{money(change, cur)}</span></div>}
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={save} disabled={!shift} data-testid="collect-confirm-button">Complete collection</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

export function CancelBookingDialog({ booking, onClose }) {
  const { data, update } = useStore();
  const { user } = useSession();
  const cur = curOf(data.pos, booking.currency);
  const hasDep = num(booking.deposit) > 0;
  const [dep, setDep] = useState('refund');
  const [method, setMethod] = useState(booking.deposit_method || 'Cash');
  const [reason, setReason] = useState('');
  const shift = openShiftAt(data, user, booking.branch_id);
  const [guard, guardDialog] = useAdminGuard();
  const save = () => {
    if (hasDep && dep === 'refund' && !shift) { toast.error('Open a shift at this branch to pay the deposit back'); return; }
    if (hasDep && dep === 'refund') guard(`Refund the ${money(booking.deposit, cur)} deposit for ${booking.no}?`, doCancel);
    else doCancel();
  };
  const doCancel = (by) => {
    update((d) => {
      logAct(d, hasDep && dep === 'refund' ? 'Refund' : 'Booking', `${booking.no} cancelled${hasDep ? (dep === 'refund' ? ` · deposit ${money(booking.deposit, cur)} refunded (${method})` : ` · deposit ${money(booking.deposit, cur)} kept`) : ''}${reason.trim() ? ` — ${reason.trim()}` : ''}`, { branch_id: booking.branch_id, approved_by: by || '' });
      booking.items.forEach((i) => {
        (i.taken || []).forEach((t) => adjustStock(d, i.product_id, booking.branch_id, t.qty, t.expiry, t.source));
        const rest = round2(i.qty - (i.taken || []).reduce((s, t) => s + t.qty, 0));
        if (rest > 0) adjustStock(d, i.product_id, booking.branch_id, rest);
      });
      Object.assign(d.bookings.find((x) => x.id === booking.id), { status: 'Cancelled', cancelled_at: new Date().toISOString(), cancel_day: todayISO(), cancelled_by: user.name, cancel_reason: reason.trim(), ...(hasDep && dep === 'refund' ? { refund_method: method, cancel_shift_id: shift.id } : {}) });
      return d;
    });
    toast.success(`${booking.no} cancelled — stock returned`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md" data-testid="cancel-booking-dialog">
        <DialogHeader><DialogTitle className="font-display">Cancel {booking.no}</DialogTitle><DialogDescription>The set-aside items go back into stock.</DialogDescription></DialogHeader>
        {hasDep && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[['refund', `Refund ${money(booking.deposit, cur)}`], ['keep', 'Keep the deposit']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setDep(k)} data-testid={`cancel-deposit-${k}`}
                  className={`h-10 rounded-xl border text-sm font-semibold transition-colors ${dep === k ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>{l}</button>
              ))}
            </div>
            {dep === 'refund' ? <Field label="Pay back by"><Select value={method} onChange={(e) => setMethod(e.target.value)} data-testid="cancel-refund-method">{POS_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
              : <div className="text-xs text-slate-500">A kept deposit is counted as other income in Finance.</div>}
          </>
        )}
        <Field label="Reason"><TextInput value={reason} onChange={(e) => setReason(e.target.value)} data-testid="cancel-reason-input" /></Field>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Back</Btn><Btn variant="danger" onClick={save} data-testid="cancel-booking-confirm">Cancel booking</Btn></div>
        {guardDialog}
      </DialogContent>
    </Dialog>
  );
}

export function BookingSlipDialog({ booking, onClose }) {
  const { data } = useStore();
  const cur = curOf(data.pos, booking.currency);
  const Row = ({ l, v, b }) => <div className={`flex justify-between gap-2 ${b ? 'font-bold' : ''}`}><span>{l}</span><span>{v}</span></div>;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm max-h-[92vh] overflow-y-auto" data-testid="booking-slip-dialog">
        <DialogHeader><DialogTitle className="font-display">Booking slip {booking.no}</DialogTitle></DialogHeader>
        <div className="rounded-xl border border-slate-200 p-1 bg-white">
          <div id="receiptArea" className="receipt-doc" style={{ fontSize: RC_FONT[data.pos.printer?.font] }} data-testid="booking-slip">
            <ReceiptHead branchId={booking.branch_id} />
            <div className="rc-rule" />
            <div className="text-center font-bold tracking-[0.2em] my-1">ORDER BOOKING</div>
            <Row l={booking.no} v={ddmmyyyy(booking.day)} />
            <Row l="Customer" v={booking.customer_name} />
            <Row l="Phone" v={booking.phone} />
            <Row l="Pickup" v={ddmmyyyy(booking.pickup_date)} b />
            <div className="rc-rule" />
            {booking.items.map((i, n) => <div key={n}><div>{i.name}</div><Row l={`  ${i.qty} × ${money(i.price, cur)}`} v={money(i.qty * i.price, cur)} /></div>)}
            <div className="rc-rule" />
            <Row l="TOTAL" v={money(booking.total, cur)} b />
            <Row l={`Deposit${booking.deposit_method ? ` · ${booking.deposit_method}` : ''}`} v={money(booking.deposit, cur)} />
            <Row l="BALANCE DUE" v={money(balanceOf(booking), cur)} b />
            {booking.status !== 'Booked' && <div className="text-center font-bold my-1">*** {booking.status.toUpperCase()} ***</div>}
            {booking.notes && <div className="mt-1">Note: {booking.notes}</div>}
            <div className="rc-rule" />
            <div className="text-center">Please bring this slip when collecting.</div>
          </div>
        </div>
        <div className="flex justify-end gap-2"><a href={waLink(booking, data)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 h-9 px-4 rounded-full bg-[#25D366] text-white text-sm font-semibold hover:brightness-95 transition-[filter]" data-testid="booking-slip-whatsapp"><MessageCircle className="h-4 w-4" />WhatsApp</a><Btn variant="outline" icon={Printer} onClick={() => printReceipt('receiptArea')} data-testid="booking-slip-print">Print</Btn><Btn onClick={onClose}>Close</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export function BookingDetailDialog({ booking: b, onClose }) {
  const { data } = useStore();
  const cur = curOf(data.pos, b.currency);
  const branch = data.branches.find((x) => x.id === b.branch_id)?.name || '—';
  const events = [
    { t: b.created_at, title: 'Booked', text: `by ${b.by} · ${num(b.deposit) > 0 ? `deposit ${money(b.deposit, cur)} (${b.deposit_method})` : 'no deposit'}` },
    b.collected_at && { t: b.collected_at, title: 'Collected', text: `by ${b.collected_by || '—'} · receipt ${b.sale_no}${b.balance_paid ? ` · balance ${money(b.balance_paid, cur)} (${b.balance_method})` : ''}` },
    b.cancelled_at && { t: b.cancelled_at, title: 'Cancelled', text: `by ${b.cancelled_by || '—'}${num(b.deposit) > 0 ? (b.refund_method ? ` · deposit refunded (${b.refund_method})` : ' · deposit kept') : ''}${b.cancel_reason ? ` — ${b.cancel_reason}` : ''}` },
  ].filter(Boolean);
  const log = (data.activity || []).filter((a) => a.detail.includes(b.no)).slice().reverse();
  const Info = ({ l, v }) => <div><div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{l}</div><div className="text-sm font-semibold text-slate-900">{v}</div></div>;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="booking-detail-dialog">
        <DialogHeader><DialogTitle className="font-display">Booking {b.no} · {b.status}</DialogTitle><DialogDescription>{b.customer_name} · {b.phone}</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Info l="Branch" v={branch} /><Info l="Booked on" v={ddmmyyyy(b.day)} /><Info l="Pickup date" v={ddmmyyyy(b.pickup_date)} /><Info l="Booked by" v={b.by} />
          <Info l="Total" v={money(b.total, cur)} /><Info l="Deposit" v={num(b.deposit) > 0 ? `${money(b.deposit, cur)} · ${b.deposit_method}` : 'None'} />
          <Info l="Balance" v={money(b.status === 'Booked' ? balanceOf(b) : 0, cur)} /><Info l="Receipt" v={b.sale_no || '—'} />
        </div>
        {b.notes && <div className="text-sm text-slate-600">Note: {b.notes}</div>}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full"><thead><tr><Th>Item</Th><Th right>Qty</Th><Th right>Price</Th><Th right>Amount</Th></tr></thead>
            <tbody>{b.items.map((i) => <tr key={i.product_id}><Td className="font-semibold">{i.name}</Td><Td right mono>{i.qty}</Td><Td right mono>{money(i.price, cur)}</Td><Td right mono>{money(i.qty * i.price, cur)}</Td></tr>)}</tbody></table>
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">History</div>
          <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3" data-testid="booking-history">
            {events.map((e) => <li key={e.title} className="ml-4"><span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-emerald-600" /><div className="text-sm font-bold text-slate-900">{e.title} <span className="font-normal text-xs text-slate-400">{when(e.t)}</span></div><div className="text-xs text-slate-600">{e.text}</div></li>)}
            {log.filter((a) => a.approved_by).map((a) => <li key={a.id} className="ml-4"><span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-amber-500" /><div className="text-sm font-bold text-slate-900">Admin approval <span className="font-normal text-xs text-slate-400">{when(a.at)}</span></div><div className="text-xs text-slate-600">{a.approved_by} approved: {a.detail}</div></li>)}
          </ol>
        </div>
        <div className="flex justify-end"><Btn onClick={onClose} data-testid="booking-detail-close">Close</Btn></div>
      </DialogContent>
    </Dialog>
  );
}
