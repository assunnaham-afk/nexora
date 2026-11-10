import { useState } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useStore } from '../../store';
import { RMfmt, todayISO } from '../../lib/payroll';
import { posReport } from '../../lib/posReports';
import { Btn, Panel, Th, Td } from '../kit';
import { StepArrows } from '../Pager';

const add = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const monday = (iso) => { const d = new Date(iso + 'T00:00'); return add(iso, -((d.getDay() + 6) % 7)); };
const fmt = (iso, o) => new Date(iso + 'T00:00').toLocaleDateString('en-MY', o);

function Change({ now, prev, testid }) {
  if (!prev && !now) return <span className="text-xs text-slate-400" data-testid={testid}>—</span>;
  const pct = prev ? ((now - prev) / Math.abs(prev)) * 100 : 100;
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  const tone = pct > 0 ? 'text-emerald-700' : pct < 0 ? 'text-rose-600' : 'text-slate-500';
  return <span className={`inline-flex items-center gap-1 text-xs font-bold ${tone}`} data-testid={testid}><Icon className="h-3.5 w-3.5" />{pct > 0 ? '+' : ''}{pct.toFixed(1)}% vs last week</span>;
}

export function WeekView({ toggle }) {
  const { data } = useStore();
  const [start, setStart] = useState(monday(todayISO()));
  const end = add(start, 6);
  const rep = (from, to, branch = '') => posReport(data, { mode: 'range', from, to, branch });
  const cur = rep(start, end).totals;
  const prev = rep(add(start, -7), add(start, -1)).totals;
  const days = Array.from({ length: 7 }, (_, i) => add(start, i)).map((d) => ({ d, t: rep(d, d).totals, p: rep(add(d, -7), add(d, -7)).totals }));
  const best = days.reduce((a, x) => (x.t.net > (a?.t.net ?? 0) ? x : a), null);
  const thisWeek = start === monday(todayISO());
  const label = `${fmt(start, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const stats = [['Net sales', cur.net, prev.net, RMfmt, 'week-net'], ['Receipts', cur.receipts, prev.receipts, (v) => v, 'week-receipts'], ['Refunds', cur.refunds, prev.refunds, RMfmt, 'week-refunds']];

  return (
    <section className="mb-8 fade-up" data-testid="weekly-summary">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Weekly sales summary</div>
          <h2 className="font-display text-2xl font-bold text-slate-900" data-testid="week-label">{thisWeek ? 'This week · ' : ''}{label}</h2>
        </div>
        <div className="flex items-center gap-2">
          {toggle}
          <StepArrows testid="week" onPrev={() => setStart(add(start, -7))} onNext={() => setStart(add(start, 7))} nextDisabled={thisWeek} />
          {!thisWeek && <Btn size="sm" variant="ghost" onClick={() => setStart(monday(todayISO()))} data-testid="week-this-button">This week</Btn>}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        {stats.map(([l, v, p, f, t]) => (
          <Panel key={l} className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{l}</div>
            <div className="font-display text-2xl font-bold text-slate-900 mt-1" data-testid={t}>{f(v)}</div>
            <div className="flex items-center justify-between mt-1"><span className="text-xs text-slate-400">Last week {f(p)}</span><Change now={v} prev={p} testid={`${t}-change`} /></div>
          </Panel>
        ))}
      </div>
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="week-table">
            <thead><tr><Th>Day</Th><Th right>Receipts</Th><Th right>Refunds</Th><Th right>Net sales</Th><Th right>Same day last week</Th><Th right>Change</Th></tr></thead>
            <tbody>
              {days.map(({ d, t, p }) => (
                <tr key={d} className={d > todayISO() ? 'opacity-40' : 'hover:bg-slate-50/70'} data-testid={`week-row-${d}`}>
                  <Td className="font-semibold text-slate-900">{fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}{best?.d === d && <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Best day</span>}</Td>
                  <Td right mono>{t.receipts}</Td><Td right mono>{RMfmt(t.refunds)}</Td><Td right mono className="font-bold">{RMfmt(t.net)}</Td>
                  <Td right mono className="text-slate-500">{RMfmt(p.net)}</Td>
                  <Td right>{d > todayISO() ? <span className="text-xs text-slate-400" data-testid={`week-change-${d}`}>—</span> : <Change now={t.net} prev={p.net} testid={`week-change-${d}`} />}</Td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold"><Td>Week total</Td><Td right mono>{cur.receipts}</Td><Td right mono>{RMfmt(cur.refunds)}</Td><Td right mono>{RMfmt(cur.net)}</Td><Td right mono>{RMfmt(prev.net)}</Td><Td right><Change now={cur.net} prev={prev.net} testid="week-total-change" /></Td></tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </section>
  );
}
