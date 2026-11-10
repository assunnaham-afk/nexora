import { useStore } from '../store';
import { RMfmt, ddmmyyyy, MONTHS } from '../lib/payroll';
import { inPeriod, round2, periodLabel } from '../lib/finance';

const pad = (n) => String(n).padStart(2, '0');
const startOf = (f) => (f.mode === 'month' ? `${f.y}-${pad(f.m)}-01` : f.mode === 'year' ? `${f.y}-01-01` : f.mode === 'range' ? f.from || '' : '');

export function StatementDoc({ id, title, party, lines = [], entries, f, labels }) {
  const { data } = useStore();
  const c = data.company;
  const start = startOf(f);
  const opening = round2(entries.filter((e) => start && e.date < start).reduce((s, e) => s + e.debit - e.credit, 0));
  const rows = entries.filter((e) => inPeriod(e.date, f));
  let bal = opening;
  const shown = rows.map((e) => { bal = round2(bal + e.debit - e.credit); return { ...e, bal }; });
  const dr = round2(rows.reduce((s, e) => s + e.debit, 0));
  const cr = round2(rows.reduce((s, e) => s + e.credit, 0));
  const cell = 'px-2 py-1.5 border-b border-slate-200';
  return (
    <div id={id} className="report-doc text-slate-900 text-sm p-6" data-testid={id}>
      <div className="flex justify-between gap-6 items-start">
        <div className="flex gap-3 items-start">
          {c.logo && <img src={c.logo} alt="" className="h-14 w-14 object-contain" />}
          <div><div className="font-bold text-base">{c.name}</div><div className="text-xs text-slate-600 max-w-sm">{[c.reg, c.addr, c.tel].filter(Boolean).join(' · ')}</div></div>
        </div>
        <div className="text-right"><div className="font-bold text-lg tracking-wide">{title}</div><div className="text-xs text-slate-600">{periodLabel(f)}</div><div className="text-xs text-slate-600">Printed {ddmmyyyy(new Date().toISOString())}</div></div>
      </div>
      <div className="mt-4 rounded-lg border border-slate-300 p-3 text-xs"><div className="font-bold text-sm" data-testid={`${id}-party`}>{party}</div>{lines.filter(Boolean).map((l) => <div key={l}>{l}</div>)}</div>
      <table className="w-full mt-4 text-xs border-collapse">
        <thead><tr className="bg-slate-100 text-left">{['Date', 'Type', 'Reference', 'Note', 'Due', labels.debit, labels.credit, labels.balance].map((h, i) => <th key={h} className={`${cell} ${i > 4 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>
          {start && <tr className="font-semibold"><td className={cell} colSpan={7}>Opening balance{f.mode === 'month' ? ` (before 1 ${MONTHS[f.m - 1]} ${f.y})` : ''}</td><td className={`${cell} text-right font-mono`} data-testid={`${id}-opening`}>{RMfmt(opening)}</td></tr>}
          {shown.length === 0 && <tr><td className={`${cell} text-center text-slate-500`} colSpan={8}>No transactions in this period</td></tr>}
          {shown.map((e) => (
            <tr key={e.id}><td className={cell}>{ddmmyyyy(e.date)}</td><td className={cell}>{e.type}</td><td className={`${cell} font-mono`}>{e.ref}</td><td className={cell}>{e.note}</td><td className={cell}>{e.due ? ddmmyyyy(e.due) : ''}</td>
              <td className={`${cell} text-right font-mono`}>{e.debit ? RMfmt(e.debit) : ''}</td><td className={`${cell} text-right font-mono`}>{e.credit ? RMfmt(e.credit) : ''}</td><td className={`${cell} text-right font-mono font-semibold`}>{RMfmt(e.bal)}</td></tr>
          ))}
          <tr className="font-bold bg-slate-50"><td className={cell} colSpan={5}>Totals for period</td><td className={`${cell} text-right font-mono`}>{RMfmt(dr)}</td><td className={`${cell} text-right font-mono`}>{RMfmt(cr)}</td><td className={`${cell} text-right font-mono`} data-testid={`${id}-closing`}>{RMfmt(bal)}</td></tr>
        </tbody>
      </table>
      <div className="mt-4 flex justify-end"><div className="rounded-lg border-2 border-slate-800 px-4 py-2 text-right"><div className="text-[10px] uppercase tracking-wider">{labels.balance} at end of period</div><div className="font-mono font-bold text-lg">{RMfmt(bal)}</div></div></div>
    </div>
  );
}
