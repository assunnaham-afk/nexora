import { useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Clock, FilePlus2 } from 'lucide-react';
import { useNav, useStore } from '../store';
import { MONTHS, RMfmt } from '../lib/payroll';
import { Panel, Btn } from './kit';

const BADGE = {
  paid: ['Paid', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  unpaid: ['Slip not paid', 'bg-amber-50 text-amber-800 border-amber-200'],
  noslip: ['No payslip yet', 'bg-rose-50 text-rose-700 border-rose-200'],
};

export default function PaidStatus({ m, y }) {
  const { data, update } = useStore();
  const { go } = useNav();
  const [tab, setTab] = useState('pending');

  const rows = data.employees
    .filter((e) => (e.status || 'Active') === 'Active')
    .map((e) => {
      const slips = data.payslips.filter((p) => p.staff_id === e.staff_id && p.pay_month === m && p.pay_year === y);
      const paidSlip = slips.find((p) => p.paid);
      return { e, slip: paidSlip || slips[0], state: paidSlip ? 'paid' : slips.length ? 'unpaid' : 'noslip' };
    })
    .sort((a, b) => a.e.staff_id.localeCompare(b.e.staff_id));
  const paidCount = rows.filter((r) => r.state === 'paid').length;
  const shown = rows.filter((r) => (tab === 'all' ? true : tab === 'paid' ? r.state === 'paid' : r.state !== 'paid'));
  const pct = rows.length ? Math.round((paidCount / rows.length) * 100) : 0;

  const markPaid = (id, name) => {
    update((d) => { const p = d.payslips.find((x) => x.id === id); if (p) p.paid = true; return d; });
    toast.success(`${name} marked as paid`);
  };

  const Tab = ({ id, label }) => (
    <button type="button" onClick={() => setTab(id)} data-testid={`paid-status-tab-${id}`}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${tab === id ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>
  );

  return (
    <Panel className="mb-8 overflow-hidden fade-up" style={{ animationDelay: '250ms' }} data-testid="paid-status-panel">
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Paid vs unpaid staff</h2>
          <div className="text-xs text-slate-500">Active staff for {MONTHS[m - 1]} {y} salary — make sure nobody is missed</div>
        </div>
        <span className="text-xs font-semibold text-slate-700" data-testid="paid-status-summary">{paidCount} of {rows.length} paid · {pct}%</span>
      </div>
      <div className="px-5 pt-4">
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-emerald-600 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex gap-1 mt-4">
          <Tab id="pending" label={`Unpaid (${rows.length - paidCount})`} />
          <Tab id="paid" label={`Paid (${paidCount})`} />
          <Tab id="all" label={`All (${rows.length})`} />
        </div>
      </div>
      <div className="mt-3 max-h-80 overflow-auto divide-y divide-slate-100 border-t border-slate-100">
        {shown.length === 0 && (
          <div className="py-10 text-center text-sm text-slate-400" data-testid="paid-status-empty">
            {rows.length === 0 ? 'No active staff yet.' : tab === 'pending' ? 'Everyone is paid for this month.' : 'Nobody paid yet.'}
          </div>
        )}
        {shown.map(({ e, slip, state }) => (
          <div key={e.staff_id} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50/70" data-testid={`paid-status-row-${e.staff_id}`}>
            {state === 'paid' ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Clock className="h-4 w-4 text-amber-600" />}
            <div className="flex-1 min-w-[160px]">
              <div className="text-sm"><span className="font-mono font-semibold text-emerald-800">{e.staff_id}</span> <span className="font-medium text-slate-900">{e.full_name}</span></div>
              <div className="text-[11px] text-slate-500">{slip ? `Net ${RMfmt(slip.net_salary)}` : `Basic ${RMfmt(e.basic_salary)}`}</div>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${BADGE[state][1]}`} data-testid={`paid-status-badge-${e.staff_id}`}>{BADGE[state][0]}</span>
            <div className="flex gap-1.5">
              {state === 'noslip' && <Btn size="sm" icon={FilePlus2} onClick={() => go('generate', { staffId: e.staff_id, m, y })} data-testid={`paid-status-create-${e.staff_id}`}>Create slip</Btn>}
              {state === 'unpaid' && <Btn size="sm" onClick={() => markPaid(slip.id, e.full_name)} data-testid={`paid-status-mark-${e.staff_id}`}>Mark paid</Btn>}
              {slip && <Btn size="sm" variant="ghost" onClick={() => go('generate', { payslipId: slip.id })} data-testid={`paid-status-open-${e.staff_id}`}>Open</Btn>}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
