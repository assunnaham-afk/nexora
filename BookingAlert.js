import { useState } from 'react';
import { CalendarClock, ChevronDown, MessageCircle } from 'lucide-react';
import { useStore } from '../../store';
import { ddmmyyyy, todayISO } from '../../lib/payroll';
import { curOf, money } from '../../lib/pos';
import { Btn } from '../kit';
import { BookingSlipDialog, CollectDialog, balanceOf, waLink } from './Booking';
import { ReceiptDialog } from './Receipt';

const tomorrowISO = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); };
const TAG = { overdue: ['Overdue', 'bg-rose-100 text-rose-700'], today: ['Today', 'bg-amber-100 text-amber-800'], tomorrow: ['Tomorrow', 'bg-blue-100 text-blue-700'] };

export function BookingAlert({ branch }) {
  const { data } = useStore();
  const [open, setOpen] = useState(true);
  const [dlg, setDlg] = useState(null);
  const today = todayISO();
  const tmr = tomorrowISO();
  const list = data.bookings.filter((b) => b.branch_id === branch && b.status === 'Booked' && b.pickup_date <= tmr).sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));
  if (!list.length && !dlg) return null;
  const kind = (b) => (b.pickup_date < today ? 'overdue' : b.pickup_date === today ? 'today' : 'tomorrow');
  const count = (k) => list.filter((b) => kind(b) === k).length;
  return (
    <>
      {list.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50/70 overflow-hidden" data-testid="pos-booking-alert">
          <button type="button" onClick={() => setOpen(!open)} className="w-full flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-amber-900 text-left" data-testid="pos-booking-alert-toggle">
            <CalendarClock className="h-4 w-4" />
            <span className="font-bold">Bookings to get ready</span>
            {['overdue', 'today', 'tomorrow'].map((k) => count(k) > 0 && <span key={k} className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TAG[k][1]}`} data-testid={`pos-booking-count-${k}`}>{count(k)} {TAG[k][0].toLowerCase()}</span>)}
            <ChevronDown className={`h-4 w-4 ml-auto transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          {open && (
            <div className="divide-y divide-amber-200/70 border-t border-amber-200/70 bg-white/60">
              {list.map((b) => {
                const k = kind(b);
                const c = curOf(data.pos, b.currency);
                return (
                  <div key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm" data-testid={`pos-booking-${b.id}`}>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TAG[k][1]}`}>{TAG[k][0]}{k === 'overdue' ? ` · ${ddmmyyyy(b.pickup_date)}` : ''}</span>
                    <span className="font-mono font-semibold text-slate-900">{b.no}</span>
                    <span className="font-semibold text-slate-800">{b.customer_name}</span>
                    <span className="text-xs text-slate-500 min-w-0 flex-1 truncate">{b.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</span>
                    <span className="font-mono text-xs">Balance <b>{money(balanceOf(b), c)}</b></span>
                    <div className="flex gap-1.5">
                      <a href={waLink(b, data)} target="_blank" rel="noopener noreferrer" className="h-8 w-8 grid place-items-center rounded-full text-emerald-700 hover:bg-emerald-50" title="WhatsApp the customer" data-testid={`pos-booking-wa-${b.id}`}><MessageCircle className="h-4 w-4" /></a>
                      <Btn size="sm" variant="ghost" onClick={() => setDlg({ t: 'slip', b })} data-testid={`pos-booking-slip-${b.id}`}>Slip</Btn>
                      <Btn size="sm" onClick={() => setDlg({ t: 'collect', b })} data-testid={`pos-booking-collect-${b.id}`}>Collect</Btn>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {dlg?.t === 'slip' && <BookingSlipDialog booking={dlg.b} onClose={() => setDlg(null)} />}
      {dlg?.t === 'collect' && <CollectDialog booking={dlg.b} onClose={() => setDlg(null)} onDone={(sale) => setDlg({ t: 'receipt', sale })} />}
      {dlg?.t === 'receipt' && <ReceiptDialog sale={dlg.sale} onClose={() => setDlg(null)} />}
    </>
  );
}
