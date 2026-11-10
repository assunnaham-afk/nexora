import { HandCoins, BellRing, ArrowRight, Building2, Star } from 'lucide-react';
import { useNav, useStore } from '../store';
import { RMfmt, ddmmyyyy } from '../lib/payroll';
import { round2 } from '../lib/finance';
import { allAccounts, dueCredit } from '../lib/wholesale';
import { Panel, Btn } from './kit';

const label = (late) => (late > 0 ? `Overdue ${late} day${late === 1 ? '' : 's'}` : late === 0 ? 'Due today' : `Due in ${-late} day${late === -1 ? '' : 's'}`);

export function CreditDashboard() {
  const { data } = useStore();
  const { go } = useNav();
  const accts = allAccounts(data);
  if (!accts.length) return null;
  const sumK = (kind, k) => round2(accts.filter((a) => a.kind === kind).reduce((t, a) => t + a.s[k], 0));
  const due = dueCredit(data, 7);
  const hist = accts.flatMap((a) => a.s.entries.map((e) => ({ ...e, name: a.c.name, kind: a.kind }))).sort((x, y) => y.date.localeCompare(x.date) || String(y.at).localeCompare(String(x.at))).slice(0, 8);
  const card = (kind, title, Icon) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid={`credit-card-${kind}`}>
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><Icon className="h-3.5 w-3.5" />{title}</div>
      <div className="font-display text-2xl font-bold text-slate-900 mt-1" data-testid={`credit-owed-${kind}`}>{RMfmt(sumK(kind, 'balance'))}</div>
      <div className="text-xs mt-1"><span className="text-rose-600 font-semibold" data-testid={`credit-overdue-${kind}`}>{RMfmt(sumK(kind, 'overdue'))} overdue</span><span className="text-slate-400"> · {accts.filter((a) => a.kind === kind && a.s.balance > 0).length} customer(s) owe</span></div>
    </div>
  );
  return (
    <div className="mb-8 space-y-4 fade-up" data-testid="credit-dashboard">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Customer credit</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {card('wholesale', 'Wholesale credit owed', Building2)}
        {card('retail', 'Retail credit owed (POS)', Star)}
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between">
          <div><div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500"><HandCoins className="h-3.5 w-3.5" />Total credit owed</div>
            <div className="font-display text-2xl font-bold text-slate-900 mt-1" data-testid="credit-owed-total">{RMfmt(round2(sumK('wholesale', 'balance') + sumK('retail', 'balance')))}</div></div>
          <div className="flex gap-2 mt-2"><Btn size="sm" variant="outline" onClick={() => go('accounts')} data-testid="credit-open-accounts">Accounts</Btn><Btn size="sm" variant="ghost" onClick={() => go('creditreport')} data-testid="credit-open-report">Credit report</Btn></div>
        </div>
      </div>
      {due.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4" data-testid="credit-due-alert">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-2 font-display font-bold text-rose-800"><BellRing className="h-4 w-4" />Customer payments due</span>
            <span className="text-sm font-semibold text-rose-700" data-testid="credit-due-overdue">{due.filter((d) => d.late > 0).length} overdue</span>
            <span className="text-sm font-semibold text-amber-700" data-testid="credit-due-soon">{due.filter((d) => d.late <= 0).length} due within 7 days</span>
            <span className="font-mono text-sm font-bold text-slate-900">{RMfmt(round2(due.reduce((t, d) => t + d.open, 0)))}</span>
            <button type="button" onClick={() => go('accounts')} className="ml-auto flex items-center gap-1 text-xs font-semibold text-rose-800 hover:underline" data-testid="credit-due-open">Collect payments <ArrowRight className="h-3.5 w-3.5" /></button>
          </div>
          <ul className="mt-3 divide-y divide-rose-200/60 text-sm">
            {due.slice(0, 6).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2" data-testid={`credit-due-row-${d.id}`}>
                <span className="font-semibold text-slate-900 min-w-[160px]">{d.name}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{d.kind}</span>
                <span className="text-xs text-slate-500">{d.type} <span className="font-mono">{d.ref}</span></span>
                <span className="text-xs text-slate-500">due {ddmmyyyy(d.due)}</span>
                <span className={`text-xs font-bold ${d.late > 0 ? 'text-rose-600' : 'text-amber-700'}`}>{label(d.late)}</span>
                <span className="ml-auto font-mono font-bold text-slate-900">{RMfmt(d.open)}</span>
              </li>
            ))}
          </ul>
          {due.length > 6 && <div className="text-xs text-rose-700 mt-1">+ {due.length - 6} more</div>}
        </div>
      )}
      <Panel className="overflow-hidden" data-testid="credit-history">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100"><span className="font-display text-sm font-bold text-slate-900">Credit history · latest</span><button type="button" onClick={() => go('creditreport')} className="text-xs font-semibold text-emerald-700 hover:underline" data-testid="credit-history-all">Full history</button></div>
        <ul className="divide-y divide-slate-100 text-sm">
          {hist.map((e) => (
            <li key={`${e.kind}-${e.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
              <span className="text-xs text-slate-500 w-20">{ddmmyyyy(e.date)}</span>
              <span className="font-semibold text-slate-900 min-w-[150px]">{e.name}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{e.kind}</span>
              <span className="text-xs text-slate-600">{e.type} <span className="font-mono">{e.ref}</span></span>
              <span className={`ml-auto font-mono font-bold ${e.debit ? 'text-slate-900' : 'text-emerald-700'}`}>{e.debit ? `+${RMfmt(e.debit)}` : `-${RMfmt(e.credit)}`}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
