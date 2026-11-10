import { useState } from 'react';
import { CalendarDays, Receipt, Undo2, Wallet, Trophy } from 'lucide-react';
import { useStore } from '../../store';
import { RMfmt, todayISO } from '../../lib/payroll';
import { round2 } from '../../lib/finance';
import { posReport } from '../../lib/posReports';
import { curOf, money } from '../../lib/pos';
import { Btn, Panel, TextInput, Th, Td } from '../kit';
import { StepArrows } from '../Pager';
import { WeekView } from './WeeklySummary';

const shiftDay = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

function TopProducts({ products }) {
  const max = Math.max(1, ...products.map((p) => p.revenue));
  return (
    <Panel className="p-5" data-testid="daily-top-products">
      <div className="flex items-center gap-2 mb-4"><Trophy className="h-4 w-4 text-emerald-700" /><h3 className="font-display text-sm font-bold text-slate-900">Top products</h3></div>
      {products.length === 0 && <div className="py-6 text-center text-sm text-slate-400">No sales on this day</div>}
      <div className="space-y-3">
        {products.slice(0, 5).map((p, i) => (
          <div key={p.id} data-testid={`daily-top-${i}`}>
            <div className="flex justify-between text-sm"><span className="font-medium text-slate-800 truncate">{i + 1}. {p.name}</span><span className="font-mono text-slate-900 font-semibold">{RMfmt(p.revenue)}</span></div>
            <div className="flex items-center gap-2 mt-1"><div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(p.revenue / max) * 100}%` }} /></div><span className="text-[11px] text-slate-500 w-14 text-right">{p.qty} sold</span></div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function DayView({ toggle }) {
  const { data } = useStore();
  const [day, setDay] = useState(todayISO());
  const f = { mode: 'range', from: day, to: day, branch: '' };
  const all = posReport(data, f);
  const shiftsOf = (b) => data.shifts.filter((s) => s.closed_at && new Date(s.closed_at).toLocaleDateString('en-CA') === day && (!b || s.branch_id === b));
  const overShort = (list) => list.map((s) => ({ c: curOf(data.pos, s.currency), v: s.difference || 0 }));
  const rows = data.branches.map((b) => ({ b, r: posReport(data, { ...f, branch: b.id }).totals, shifts: shiftsOf(b.id), open: data.shifts.filter((s) => !s.closed_at && s.branch_id === b.id).length }));
  const os = overShort(shiftsOf());
  const osSum = round2(os.reduce((t, x) => t + x.v * x.c.rate, 0));
  const long = new Date(day + 'T00:00').toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const label = day === todayISO() ? 'Today' : day === shiftDay(todayISO(), -1) ? `Yesterday · ${long}` : long;
  const stat = [['Net sales', RMfmt(all.totals.net), Receipt, 'daily-net'], ['Receipts', all.totals.receipts, CalendarDays, 'daily-receipts'], ['Refunds', RMfmt(all.totals.refunds), Undo2, 'daily-refunds'], ['Cash over / short', RMfmt(osSum), Wallet, 'daily-overshort']];

  return (
    <section className="mb-8 fade-up" data-testid="daily-summary">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Daily sales summary</div>
          <h2 className="font-display text-2xl font-bold text-slate-900" data-testid="daily-label">{label}</h2>
        </div>
        <div className="flex items-center gap-2">
          {toggle}
          <StepArrows testid="daily" onPrev={() => setDay(shiftDay(day, -1))} onNext={() => setDay(shiftDay(day, 1))} nextDisabled={day >= todayISO()} />
          <TextInput type="date" value={day} max={todayISO()} onChange={(e) => setDay(e.target.value || todayISO())} className="w-44" data-testid="daily-date-input" />
          {day !== todayISO() && <Btn size="sm" variant="ghost" onClick={() => setDay(todayISO())} data-testid="daily-today-button">Today</Btn>}
        </div>
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
        {stat.map(([l, v, I, t], i) => (
          <Panel key={l} className="p-4 fade-up" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{l}<I className="h-4 w-4 text-emerald-700" /></div>
            <div className={`mt-3 font-mono text-xl font-bold ${t === 'daily-overshort' && osSum < 0 ? 'text-rose-600' : 'text-slate-900'}`} data-testid={t}>{v}</div>
          </Panel>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel className="xl:col-span-2 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full" data-testid="daily-branch-table">
              <thead><tr><Th>Branch</Th><Th right>Receipts</Th><Th right>Sales</Th><Th right>Refunds</Th><Th right>Net</Th><Th right>Over / short</Th><Th right>Shifts</Th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-400">No branches yet</td></tr>}
                {rows.map(({ b, r, shifts, open }) => (
                  <tr key={b.id} data-testid={`daily-row-${b.id}`}>
                    <Td className="font-semibold text-slate-900">{b.name}</Td><Td right mono>{r.receipts}</Td><Td right mono>{RMfmt(r.sales)}</Td><Td right mono>{RMfmt(r.refunds)}</Td>
                    <Td right mono className="font-bold text-slate-900">{RMfmt(r.net)}</Td>
                    <Td right mono>{shifts.length ? overShort(shifts).map((x, i) => <span key={i} className={`block ${x.v < 0 ? 'text-rose-600' : x.v > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>{money(x.v, x.c)}</span>) : '—'}</Td>
                    <Td right className="text-xs">{shifts.length} closed{open ? <span className="ml-1 text-emerald-700 font-semibold">· {open} open</span> : ''}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <TopProducts products={all.products.filter((p) => p.qty > 0)} />
      </div>
    </section>
  );
}

function ModeToggle({ mode, setMode }) {
  return (
    <div className="inline-flex h-11 rounded-xl border border-slate-200 p-1 bg-white" data-testid="summary-mode-toggle">
      {[['day', 'Day'], ['week', 'Week']].map(([k, l]) => (
        <button key={k} type="button" onClick={() => setMode(k)} data-testid={`summary-mode-${k}`}
          className={`px-3 rounded-lg text-xs font-bold transition-colors ${mode === k ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{l}</button>
      ))}
    </div>
  );
}

export function DailySummary() {
  const [mode, setMode] = useState('day');
  const toggle = <ModeToggle mode={mode} setMode={setMode} />;
  return mode === 'day' ? <DayView toggle={toggle} /> : <WeekView toggle={toggle} />;
}
