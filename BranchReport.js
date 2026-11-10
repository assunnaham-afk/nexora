import { useState } from 'react';
import { Printer, FileDown, FileSpreadsheet } from 'lucide-react';
import { useStore } from '../store';
import { RMfmt, printArea } from '../lib/payroll';
import { financeDetails, periodLabel, groupSum, round2 } from '../lib/finance';
import { downloadFinancePdf, downloadFinanceExcel } from '../lib/finReports';
import { PageHeader, Panel, Btn } from '../components/kit';
import { PeriodFilter } from '../components/fin';

const now = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d; })();
const Line = ({ label, value, bold, indent, testid }) => (
  <div className={`flex justify-between py-1.5 border-b border-dotted border-slate-300 text-[13px] ${bold ? 'font-bold text-slate-900' : 'text-slate-700'} ${indent ? 'pl-5' : ''}`}>
    <span>{label}</span><span className="font-mono" data-testid={testid}>{RMfmt(value)}</span>
  </div>
);
const Head = ({ children }) => <div className="mt-5 mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">{children}</div>;

function Statement({ r, det, data, label }) {
  const id = r.branch.id;
  const mine = (list) => list.filter((x) => (id === '_none' ? !data.branches.some((b) => b.id === x.branch_id) : x.branch_id === id));
  const inc = mine(det.income);
  const sal = mine(det.salaries);
  const staff = id === '_none' ? 0 : data.employees.filter((e) => e.branch_id === id && (e.status || 'Active') === 'Active').length;
  const sales = round2(inc.reduce((s, i) => s + Number(i.sales || 0), 0));
  const other = round2(inc.reduce((s, i) => s + Number(i.other_income || 0), 0));
  const tid = `br-${id}`;
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 break-inside-avoid mb-6" data-testid={`branch-statement-${id}`}>
      <div className="flex flex-wrap justify-between items-end gap-2 border-b-[3px] border-[#1d4ed8] pb-3">
        <div>
          <div className="font-serif text-xl font-bold text-[#0a1a3f]">{r.branch.name}</div>
          <div className="text-xs text-slate-500">{[r.branch.address, staff ? `${staff} active staff` : ''].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="text-xs font-semibold text-slate-600">{label}</div>
      </div>
      <Head>Income</Head>
      <Line label="Monthly sales / income" value={sales} indent />
      <Line label="Other income" value={other} indent />
      <Line label="Total income" value={r.income} bold testid={`${tid}-income`} />
      <Head>Expenses</Head>
      <Line label={`Staff salaries (${sal.length} payslip${sal.length === 1 ? '' : 's'}, gross)`} value={r.salary} indent testid={`${tid}-salary`} />
      {groupSum(mine(det.utilities), 'type', 'amount').map(([k, v]) => <Line key={k} label={`Utility — ${k}`} value={v} indent />)}
      <Line label="Supplier stock payments" value={r.supplier} indent testid={`${tid}-supplier`} />
      {groupSum(mine(det.expenses), 'category', 'amount').map(([k, v]) => <Line key={k} label={k} value={v} indent />)}
      <Line label="Total expenses" value={r.expenses} bold testid={`${tid}-expenses`} />
      <div className={`flex justify-between mt-5 px-4 py-3 rounded-lg font-bold ${r.net < 0 ? 'bg-rose-50 text-rose-700' : 'bg-[#eff6ff] text-[#0a1a3f]'}`}>
        <span>Net income</span><span className="font-mono" data-testid={`${tid}-net`}>{RMfmt(r.net)}</span>
      </div>
      {r.outstanding > 0 && <div className="mt-2 text-xs text-amber-700">Still owed to suppliers: {RMfmt(r.outstanding)}</div>}
    </div>
  );
}

export default function BranchReport() {
  const { data } = useStore();
  const [f, setF] = useState({ branch: '', mode: 'month', m: now.getMonth() + 1, y: now.getFullYear(), from: '', to: '' });
  const det = financeDetails(data, f);
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || 'No branch';
  const label = periodLabel(f);
  const fullLabel = (f.branch ? bName(f.branch) + ' — ' : 'All branches — ') + label;
  const t = det.totals;

  return (
    <div>
      <PageHeader eyebrow="Finance" title="Branch Report">
        <Btn variant="outline" icon={Printer} onClick={() => printArea('branchReportArea')} data-testid="branch-report-print">Print</Btn>
        <Btn variant="outline" icon={FileDown} onClick={() => downloadFinancePdf({ company: data.company, label: fullLabel, det, bName })} data-testid="branch-report-pdf">PDF</Btn>
        <Btn variant="outline" icon={FileSpreadsheet} onClick={() => downloadFinanceExcel({ label: fullLabel, det, bName })} data-testid="branch-report-excel">Excel</Btn>
      </PageHeader>
      <Panel className="p-5 mb-6 fade-up"><PeriodFilter value={f} onChange={setF} branches={data.branches} /></Panel>

      <div id="branchReportArea" className="report-doc">
        <div className="text-center mb-6">
          <div className="font-serif text-2xl font-bold text-[#0a1a3f]">{data.company.name}</div>
          <div className="text-xs text-slate-500">Branch income & expenses report · {fullLabel}</div>
        </div>
        {det.rows.length === 0 && <Panel className="p-10 text-center text-sm text-slate-400">No branches yet — add them under Finance → Branches.</Panel>}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6">
          {det.rows.map((r) => <Statement key={r.branch.id} r={r} det={det} data={data} label={label} />)}
        </div>
        {det.rows.length > 1 && (
          <div className="rounded-2xl bg-[#0a1a3f] text-white p-6 grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="branch-report-combined">
            {[['All branches · income', t.income, 'br-all-income'], ['All branches · expenses', t.expenses, 'br-all-expenses'], ['Combined net income', t.net, 'br-all-net']].map(([l, v, id]) => (
              <div key={l}><div className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">{l}</div><div className={`font-mono text-2xl font-bold ${v < 0 ? 'text-rose-300' : ''}`} data-testid={id}>{RMfmt(v)}</div></div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
