import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Search, CalendarClock, Wallet, AlertTriangle, MessageCircle } from 'lucide-react';
import { useStore, useSession } from '../store';
import { logAct } from '../lib/activity';
import { ddmmyyyy, num, todayISO } from '../lib/payroll';
import { round2 } from '../lib/finance';
import { adjustStock, curOf, money, posCur } from '../lib/pos';
import { fullAccess } from '../lib/access';
import { PageHeader, Panel, Btn, Field, Select, TextInput, Th, Td, EmptyRow, Kpi } from '../components/kit';
import { BookingDetailDialog, BookingDialog, BookingSlipDialog, CancelBookingDialog, CollectDialog, balanceOf, waLink } from '../components/pos/Booking';
import { ReceiptDialog } from '../components/pos/Receipt';
import { useAdminGuard } from '../components/pos/AdminPin';

const TONE = { Booked: 'bg-amber-50 text-amber-700', Collected: 'bg-emerald-50 text-emerald-700', Cancelled: 'bg-slate-100 text-slate-600' };

export default function Bookings() {
  const { data, update } = useStore();
  const { user } = useSession();
  const full = fullAccess(user, 'bookings');
  const [status, setStatus] = useState('Booked');
  const [branch, setBranch] = useState('');
  const [q, setQ] = useState('');
  const [dlg, setDlg] = useState(null);
  const [guard, guardDialog] = useAdminGuard();
  const base = posCur(data);
  const today = todayISO();
  const ql = q.trim().toLowerCase();
  const scope = data.bookings.filter((b) => (full ? !branch || b.branch_id === branch : b.branch_id === user.branch_id));
  const list = scope.filter((b) => (!status || b.status === status) && (!ql || [b.no, b.customer_name, b.phone].some((x) => String(x).toLowerCase().includes(ql)))).sort((a, b) => (a.status === 'Booked' && b.status === 'Booked' ? a.pickup_date.localeCompare(b.pickup_date) : b.created_at.localeCompare(a.created_at)));
  const open = scope.filter((b) => b.status === 'Booked');
  const held = round2(open.reduce((s, b) => s + num(b.deposit) * num(b.rate || 1), 0));
  const due = open.filter((b) => b.pickup_date <= today).length;
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '—';

  const remove = (b) => {
    if (b.status === 'Collected') { toast.error('This booking was collected and has a sale. Refund or void the sale instead.'); return; }
    if (num(b.deposit) > 0) { toast.error(b.status === 'Booked' ? 'This booking has a deposit — use Cancel to refund or keep it instead of deleting.' : 'Cancelled bookings with a deposit are kept so the cash records stay correct.'); return; }
    guard(`Delete booking ${b.no} for ${b.customer_name}?${b.status === 'Booked' ? ' The set-aside stock goes back.' : ''}`, (by) => {
      update((d) => {
        if (b.status === 'Booked') b.items.forEach((i) => {
          (i.taken || []).forEach((t) => adjustStock(d, i.product_id, b.branch_id, t.qty, t.expiry, t.source));
          const rest = round2(i.qty - (i.taken || []).reduce((s, t) => s + t.qty, 0));
          if (rest > 0) adjustStock(d, i.product_id, b.branch_id, rest);
        });
        d.bookings = d.bookings.filter((x) => x.id !== b.id);
        logAct(d, 'Delete', `Booking ${b.no} for ${b.customer_name} deleted`, { branch_id: b.branch_id, approved_by: by });
        return d;
      });
      toast.success(`${b.no} deleted${by !== user.name ? ` (approved by ${by})` : ''}`);
    });
  };

  return (
    <div>
      <PageHeader eyebrow={full ? 'Point of Sale' : `Point of Sale · ${bName(user.branch_id)}`} title="Order Bookings">
        {full && data.branches.length > 1 && <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-48 rounded-full" data-testid="booking-branch-filter"><option value="">All branches</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>}
        <Btn icon={Plus} onClick={() => setDlg({ t: 'new' })} disabled={!data.products.length || (!full && !user.branch_id)} data-testid="booking-add-button">New booking</Btn>
      </PageHeader>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Kpi label="Open bookings" value={open.length} icon={CalendarClock} testid="booking-kpi-open" />
        <Kpi label={`Deposits held (${base.code})`} value={money(held, base)} icon={Wallet} testid="booking-kpi-deposits" delay={60} />
        <Kpi label="Due today / overdue" value={due} icon={AlertTriangle} tone="amber" testid="booking-kpi-due" delay={120} />
      </div>
      <Panel className="p-5 mb-6 fade-up flex flex-wrap items-end gap-4">
        <Field label="Status" className="w-44"><Select value={status} onChange={(e) => setStatus(e.target.value)} data-testid="booking-status-filter"><option value="">All (history)</option><option>Booked</option><option>Collected</option><option>Cancelled</option></Select></Field>
        <Field label="Search" className="flex-1 min-w-[220px]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Booking no., name or phone…" data-testid="booking-search-input" /></div></Field>
      </Panel>
      <Panel className="overflow-hidden fade-up">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="booking-table">
            <thead><tr><Th>No</Th><Th>Customer</Th><Th>Branch</Th><Th>Pickup</Th><Th>Items</Th><Th right>Total</Th><Th right>Deposit</Th><Th right>Balance</Th><Th>Status</Th><Th right>Actions</Th></tr></thead>
            <tbody>
              {list.length === 0 && <EmptyRow cols={10} text="No bookings for this filter" />}
              {list.map((b) => {
                const c = curOf(data.pos, b.currency);
                const late = b.status === 'Booked' && b.pickup_date < today;
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70" data-testid={`booking-row-${b.id}`}>
                    <Td mono className="font-semibold text-slate-900">{b.no}<span className="block text-[11px] font-sans text-slate-400">{ddmmyyyy(b.day)} · {b.by}</span></Td>
                    <Td><span className="font-semibold text-slate-900">{b.customer_name}</span><span className="block text-xs text-slate-500">{b.phone}</span></Td>
                    <Td>{bName(b.branch_id)}</Td>
                    <Td className={late ? 'text-rose-600 font-semibold' : ''}>{ddmmyyyy(b.pickup_date)}{late && <span className="block text-[11px]">Overdue</span>}</Td>
                    <Td className="text-xs max-w-[220px]">{b.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</Td>
                    <Td right mono>{money(b.total, c)}</Td>
                    <Td right mono>{num(b.deposit) > 0 ? money(b.deposit, c) : <span className="text-slate-400">None</span>}</Td>
                    <Td right mono className="font-bold" data-testid={`booking-balance-${b.id}`}>{b.status === 'Booked' ? money(balanceOf(b), c) : '—'}</Td>
                    <Td><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${TONE[b.status]}`} data-testid={`booking-status-${b.id}`}>{b.status}</span>{b.sale_no && <span className="block text-[11px] text-slate-400">{b.sale_no}</span>}</Td>
                    <Td right><div className="flex justify-end gap-1.5">
                      <a href={waLink(b, data)} target="_blank" rel="noopener noreferrer" className="h-8 w-8 grid place-items-center rounded-full text-emerald-700 hover:bg-emerald-50" title="WhatsApp the customer" data-testid={`booking-wa-${b.id}`}><MessageCircle className="h-4 w-4" /></a>
                      <Btn size="sm" variant="ghost" onClick={() => setDlg({ t: 'detail', b })} data-testid={`booking-detail-${b.id}`}>Details</Btn>
                      <Btn size="sm" variant="ghost" onClick={() => setDlg({ t: 'slip', b })} data-testid={`booking-slip-${b.id}`}>Slip</Btn>
                      {b.status === 'Booked' && <Btn size="sm" onClick={() => setDlg({ t: 'collect', b })} data-testid={`booking-collect-${b.id}`}>Collect</Btn>}
                      {b.status === 'Booked' && <Btn size="sm" variant="outline" onClick={() => setDlg({ t: 'cancel', b })} data-testid={`booking-cancel-${b.id}`}>Cancel</Btn>}
                      {b.status !== 'Collected' && !(num(b.deposit) > 0) && <Btn size="sm" variant="dangerGhost" onClick={() => remove(b)} data-testid={`booking-delete-${b.id}`}>Del</Btn>}
                    </div></Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      {dlg?.t === 'new' && <BookingDialog onClose={() => setDlg(null)} onSaved={(b) => setTimeout(() => setDlg({ t: 'slip', b }), 0)} />}
      {dlg?.t === 'slip' && <BookingSlipDialog booking={data.bookings.find((x) => x.id === dlg.b.id) || dlg.b} onClose={() => setDlg(null)} />}
      {dlg?.t === 'collect' && <CollectDialog booking={dlg.b} onClose={() => setDlg(null)} onDone={(sale) => setDlg({ t: 'receipt', sale })} />}
      {dlg?.t === 'detail' && <BookingDetailDialog booking={data.bookings.find((x) => x.id === dlg.b.id) || dlg.b} onClose={() => setDlg(null)} />}
      {dlg?.t === 'cancel' && <CancelBookingDialog booking={dlg.b} onClose={() => setDlg(null)} />}
      {dlg?.t === 'receipt' && <ReceiptDialog sale={dlg.sale} onClose={() => setDlg(null)} />}
      {guardDialog}
    </div>
  );
}
