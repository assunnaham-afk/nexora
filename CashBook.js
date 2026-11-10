import { useState } from 'react';
import { toast } from 'sonner';
import { Banknote, Download, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { useStore, useSession } from '../store';
import { logAct } from '../lib/activity';
import { ddmmyyyy, num } from '../lib/payroll';
import { inPeriod, round2 } from '../lib/finance';
import { downloadSheet } from '../lib/finReports';
import { curOf, money, posCur } from '../lib/pos';
import { fullAccess } from '../lib/access';
import { PageHeader, Panel, Btn, Field, Select, Th, Td, EmptyRow, Kpi } from '../components/kit';
import { PeriodFilter } from '../components/fin';
import { CashMoveDialog } from '../components/pos/CashMoveDialog';
import { useAdminGuard } from '../components/pos/AdminPin';

const now = new Date();
const time = (iso) => new Date(iso).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' });

export default function CashBook() {
  const { data, update } = useStore();
  const { user } = useSession();
  const full = fullAccess(user, 'cashbook');
  const [f, setF] = useState({ branch: '', mode: 'month', m: now.getMonth() + 1, y: now.getFullYear(), from: '', to: '' });
  const [type, setType] = useState('');
  const [open, setOpen] = useState(null);
  const [guard, guardDialog] = useAdminGuard();
  const base = posCur(data);
  const myShifts = data.shifts.filter((s) => !s.closed_at && s.user_id === user.id);
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '—';
  const list = data.cashMoves.filter((c) => (full || c.user_id === user.id) && (!f.branch || c.branch_id === f.branch) && (!type || c.type === type) && inPeriod(c.day, f)).sort((a, b) => b.at.localeCompare(a.at));
  const sum = (t) => round2(list.filter((c) => c.type === t).reduce((s, c) => s + num(c.amount) * num(c.rate || 1), 0));

  const remove = (c) => guard(`Delete ${c.no} (${c.type === 'in' ? 'cash in' : 'cash out'} ${money(c.amount, curOf(data.pos, c.currency))})? The drawer and finance records are updated.`, (by) => {
    update((d) => { d.cashMoves = d.cashMoves.filter((x) => x.id !== c.id); d.expenses = d.expenses.filter((x) => x.cash_id !== c.id); logAct(d, 'Delete', `Cash ${c.type} ${c.no} deleted · ${money(c.amount, curOf(data.pos, c.currency))} · ${c.reason} (by ${c.cashier_name})`, { branch_id: c.branch_id, approved_by: by }); return d; });
    toast.success(`${c.no} deleted${by !== user.name ? ` (approved by ${by})` : ''}`);
  });
  const exportXlsx = () => downloadSheet('Cash In Out', ['No', 'Date', 'Time', 'Branch', 'Type', 'Reason', 'Currency', 'Amount', 'In finance', 'By', 'Notes'], list.map((c) => [c.no, ddmmyyyy(c.day), time(c.at), bName(c.branch_id), c.type === 'in' ? 'Cash in' : 'Cash out', c.reason, c.currency, c.amount, c.finance ? 'Yes' : 'No', c.cashier_name, c.notes]));

  return (
    <div>
      <PageHeader eyebrow={full ? 'Point of Sale' : `Point of Sale · ${user.name}`} title="Cash In / Out">
        <Btn variant="outline" icon={Download} onClick={exportXlsx} data-testid="cash-export-button">Excel</Btn>
        <Btn variant="outline" icon={ArrowDownToLine} onClick={() => setOpen('in')} disabled={!myShifts.length} data-testid="cash-in-button">Cash in</Btn>
        <Btn icon={ArrowUpFromLine} onClick={() => setOpen('out')} disabled={!myShifts.length} data-testid="cash-out-button">Cash out</Btn>
      </PageHeader>
      {!myShifts.length && <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="cash-no-shift">Open a shift in the POS Terminal to record cash in or cash out.</div>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Kpi label={`Cash in (${base.code})`} value={money(sum('in'), base)} icon={ArrowDownToLine} testid="cash-kpi-in" />
        <Kpi label={`Cash out (${base.code})`} value={money(sum('out'), base)} icon={ArrowUpFromLine} tone="rose" testid="cash-kpi-out" delay={60} />
        <Kpi label="Net" value={money(sum('in') - sum('out'), base)} icon={Banknote} testid="cash-kpi-net" delay={120} />
      </div>
      <Panel className="p-5 mb-6 fade-up">
        <PeriodFilter value={f} onChange={setF} branches={data.branches} noBranch={!full}>
          <Field label="Type" className="w-40"><Select value={type} onChange={(e) => setType(e.target.value)} data-testid="cash-type-filter"><option value="">In & out</option><option value="in">Cash in</option><option value="out">Cash out</option></Select></Field>
        </PeriodFilter>
      </Panel>
      <Panel className="overflow-hidden fade-up">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="cash-table">
            <thead><tr><Th>No</Th><Th>Date</Th><Th>Branch</Th><Th>Type</Th><Th>Reason</Th><Th right>Amount</Th><Th>Finance</Th><Th>By</Th><Th right>Actions</Th></tr></thead>
            <tbody>
              {list.length === 0 && <EmptyRow cols={9} text="No cash in or out for this filter" />}
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70" data-testid={`cash-row-${c.id}`}>
                  <Td mono className="font-semibold text-slate-900">{c.no}</Td><Td>{ddmmyyyy(c.day)} <span className="text-slate-400">{time(c.at)}</span></Td><Td>{bName(c.branch_id)}</Td>
                  <Td><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${c.type === 'in' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{c.type === 'in' ? 'Cash in' : 'Cash out'}</span></Td>
                  <Td>{c.reason}{c.notes && <span className="block text-xs text-slate-400">{c.notes}</span>}</Td>
                  <Td right mono className="font-bold">{c.type === 'out' ? '-' : ''}{money(c.amount, curOf(data.pos, c.currency))}</Td>
                  <Td className="text-xs">{c.finance ? (c.type === 'in' ? 'Other income' : 'Expense') : '—'}</Td><Td>{c.cashier_name}</Td>
                  <Td right><Btn size="sm" variant="dangerGhost" onClick={() => remove(c)} data-testid={`cash-delete-${c.id}`}>Delete</Btn></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {open && <CashMoveDialog shifts={myShifts} initialType={open} onClose={() => setOpen(null)} />}
      {guardDialog}
    </div>
  );
}
