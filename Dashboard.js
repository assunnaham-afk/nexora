import { useState } from 'react';
import { Users, FileCheck2, Wallet, Files, ArrowUpRight, Plus, ChevronLeft, ChevronRight, CalendarClock, HandCoins, PieChart } from 'lucide-react';
import { financeDetails } from '../lib/finance';
import { useNav, useStore } from '../store';
import { MONTHS, RMfmt, ddmmyyyy, period, lastPayrollMonth, shiftMonth } from '../lib/payroll';
import { PageHeader, Panel, Kpi, Th, Td, EmptyRow, Btn } from '../components/kit';
import PayrollChart from '../components/PayrollChart';
import PaidStatus from '../components/PaidStatus';

const sum = (list) => list.reduce((s, p) => s + Number(p.net_salary || 0), 0);

function PayrollHero({ sel, setSel, stats }) {
  const def = lastPayrollMonth();
  const isDefault = sel.m === def.m && sel.y === def.y;
  const pay = shiftMonth(sel, 1);
  const pct = stats.active ? Math.round((stats.paidStaff / stats.active) * 100) : 0;
  const arrow = 'h-9 w-9 grid place-items-center rounded-full bg-white/10 hover:bg-white/20 transition-colors';
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0a1a3f] text-white p-6 sm:p-8 mb-6 fade-up" data-testid="payroll-hero">
      <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-500/10" />
      <div className="absolute right-24 -bottom-24 h-48 w-48 rounded-full bg-emerald-400/10" />
      <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
            <CalendarClock className="h-3.5 w-3.5" /> Payroll month {isDefault && <span className="normal-case tracking-normal text-emerald-200/70">· last month</span>}
          </div>
          <div className="flex items-center gap-3 mt-3">
            <button type="button" className={arrow} onClick={() => setSel(shiftMonth(sel, -1))} data-testid="payroll-month-prev"><ChevronLeft className="h-4 w-4" /></button>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight min-w-[230px]" data-testid="payroll-month-label">{MONTHS[sel.m - 1]} {sel.y}</h2>
            <button type="button" className={arrow} onClick={() => setSel(shiftMonth(sel, 1))} data-testid="payroll-month-next"><ChevronRight className="h-4 w-4" /></button>
            {!isDefault && (
              <button type="button" onClick={() => setSel(def)} className="text-xs font-semibold text-emerald-300 hover:text-white" data-testid="payroll-month-reset">Back to last month</button>
            )}
          </div>
          <div className="text-sm text-emerald-100/70 mt-2">Work done in {MONTHS[sel.m - 1]} · salary payable from 1 {MONTHS[pay.m - 1]} {pay.y}</div>
        </div>
        <div className="lg:text-right">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/70">Total net salary</div>
          <div className="font-mono text-3xl sm:text-4xl font-bold mt-1" data-testid="kpi-total-salary">{RMfmt(stats.total)}</div>
          <div className="mt-3 lg:ml-auto w-full lg:w-72">
            <div className="flex justify-between text-[11px] text-emerald-100/80 mb-1.5">
              <span data-testid="payroll-hero-progress">{stats.paidStaff} of {stats.active} staff paid</span><span className="font-mono">{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-emerald-400 transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data } = useStore();
  const { go } = useNav();
  const [sel, setSel] = useState(lastPayrollMonth);
  const now = new Date();

  const slips = data.payslips.filter((p) => p.pay_month === sel.m && p.pay_year === sel.y);
  const activeIds = data.employees.filter((e) => (e.status || 'Active') === 'Active').map((e) => e.staff_id);
  const paidSlips = slips.filter((p) => p.paid);
  const unpaidSlips = slips.filter((p) => !p.paid);
  const withSlip = new Set(slips.map((p) => p.staff_id));
  const noSlip = activeIds.filter((id) => !withSlip.has(id)).length;
  const stats = { total: sum(slips), active: activeIds.length, paidStaff: new Set(paidSlips.map((p) => p.staff_id)).size };
  const recent = data.payslips.slice().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 6);
  const label = MONTHS[sel.m - 1].slice(0, 3);

  return (
    <div data-testid="dashboard-view">
      <PageHeader eyebrow={now.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} title="Dashboard">
        <Btn icon={Plus} onClick={() => go('generate')} data-testid="dashboard-new-payslip-button">New Payslip</Btn>
      </PageHeader>

      <PayrollHero sel={sel} setSel={setSel} stats={stats} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <Kpi label={`Payslips · ${label}`} value={<span>{slips.length}<span className="text-sm text-slate-400 font-medium"> / {activeIds.length} staff</span></span>} icon={FileCheck2} tone="amber" testid="kpi-payslips-issued" delay={60} />
        <Kpi label={`Paid · ${label}`} value={RMfmt(sum(paidSlips))} icon={Wallet} testid="kpi-paid-amount" delay={120} />
        <Kpi label={`Still to pay · ${label}`} value={<span>{RMfmt(sum(unpaidSlips))}{noSlip > 0 && <span className="block text-[11px] font-sans font-semibold text-rose-600 mt-1">+ {noSlip} staff without a slip</span>}</span>} icon={HandCoins} tone="rose" testid="kpi-unpaid-amount" delay={180} />
        <Kpi label="Employees · All slips" value={<span>{data.employees.length}<span className="text-sm text-slate-400 font-medium"> · {data.payslips.length} slips</span></span>} icon={Users} tone="slate" testid="kpi-total-employees" delay={240} />
      </div>

      <PayrollChart payslips={data.payslips} selected={sel} />
      {data.branches.length > 0 && (() => {
        const ft = financeDetails(data, { branch: '', mode: 'month', m: sel.m, y: sel.y }).totals;
        return (
          <Panel className="p-5 mb-8 fade-up flex flex-wrap items-center gap-x-10 gap-y-4" data-testid="dashboard-finance-strip">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 grid place-items-center"><PieChart className="h-5 w-5" /></div>
              <div><div className="font-display font-bold text-slate-900 text-sm">Branch finances · {MONTHS[sel.m - 1]} {sel.y}</div><div className="text-[11px] text-slate-500">All {data.branches.length} branch(es) combined</div></div>
            </div>
            {[['Income', ft.income, 'text-slate-900'], ['Expenses', ft.expenses, 'text-slate-900'], ['Net income', ft.net, ft.net < 0 ? 'text-rose-600' : 'text-emerald-700']].map(([l, v, c]) => (
              <div key={l}><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{l}</div><div className={`font-mono text-lg font-bold ${c}`}>{RMfmt(v)}</div></div>
            ))}
            <Btn variant="outline" size="sm" className="ml-auto" onClick={() => go('finance')} data-testid="dashboard-open-finance">Open financial dashboard</Btn>
          </Panel>
        );
      })()}
      <PaidStatus m={sel.m} y={sel.y} />

      <Panel className="overflow-hidden fade-up" style={{ animationDelay: '280ms' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2"><Files className="h-4 w-4 text-slate-400" />Recently saved payslips</h2>
          <button type="button" onClick={() => go('history')} className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1" data-testid="dashboard-view-all-link">
            View all <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="recent-payslips-table">
            <thead><tr><Th>Staff ID</Th><Th>Name</Th><Th>Salary month</Th><Th right>Net Salary</Th><Th>Status</Th><Th right>Action</Th></tr></thead>
            <tbody>
              {recent.length === 0 && <EmptyRow cols={6} text="No payslips yet — generate your first one." />}
              {recent.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <Td mono className="font-semibold text-emerald-800">{p.staff_id}</Td>
                  <Td className="font-medium text-slate-900">{p.employee_name}</Td>
                  <Td>{period(p)}{p.payment_date && <span className="text-slate-400"> · paid on {ddmmyyyy(p.payment_date)}</span>}</Td>
                  <Td right mono className="font-semibold text-slate-900">{RMfmt(p.net_salary)}</Td>
                  <Td>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${p.paid ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>{p.paid ? 'Paid' : 'Not paid'}</span>
                  </Td>
                  <Td right><Btn size="sm" variant="ghost" onClick={() => go('generate', { payslipId: p.id })} data-testid={`recent-open-${p.id}`}>Open</Btn></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
