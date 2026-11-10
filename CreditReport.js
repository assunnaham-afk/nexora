import { useState } from 'react';
import { useStore } from '../store';
import { RMfmt, ddmmyyyy } from '../lib/payroll';
import { downloadSheet } from '../lib/finReports';
import { creditReport } from '../lib/wholesale';
import { Field, Select, TextInput, Th, Td, EmptyRow } from '../components/kit';
import { PeriodFilter } from '../components/fin';
import { ReportShell, Sec } from '../components/ReportShell';
import { ReportChart } from '../components/ReportChart';

const now = new Date();
const AG = [['current', 'Not yet due'], ['d30', '1–30 days late'], ['d60', '31–60 days'], ['d90', '61–90 days'], ['d90p', 'Over 90 days']];
const Box = ({ l, v, t, cls = 'text-slate-900' }) => <div className="rounded-xl border border-slate-200 bg-white p-4"><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{l}</div><div className={`font-display text-xl font-bold mt-1 ${cls}`} data-testid={`creditreport-${t}`}>{v}</div></div>;

export default function CreditReport() {
  const { data } = useStore();
  const [f, setF] = useState({ branch: '', mode: 'all', m: now.getMonth() + 1, y: now.getFullYear(), from: '', to: '' });
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const rep = creditReport(data, f, kind);
  const ql = q.trim().toLowerCase();
  const rows = rep.rows.filter((r) => !ql || [r.c.name, r.c.phone].some((x) => String(x || '').toLowerCase().includes(ql)));
  const hist = rep.history.filter((e) => !ql || e.name.toLowerCase().includes(ql));
  const sumR = (k) => Math.round(rows.reduce((a, r) => a + r[k], 0) * 100) / 100;
  const sumA = (k) => Math.round(rows.reduce((a, r) => a + r.aging[k], 0) * 100) / 100;
  const t = { charged: sumR('charged'), paid: sumR('paid'), balance: sumR('balance'), overdue: sumR('overdue'), aging: Object.fromEntries(AG.map(([k]) => [k, sumA(k)])) };
  const excel = () => downloadSheet('Credit Customer Report', ['Customer', 'Type', 'Phone', 'Credit limit', 'Charged (period)', 'Paid / credited (period)', 'Balance now', 'Overdue', ...AG.map((a) => a[1]), 'Last payment'], [
    ...rows.map((r) => [r.c.name, r.kind, r.c.phone || '', r.limit || 'No limit', r.charged, r.paid, r.balance, r.overdue, ...AG.map(([k]) => r.aging[k]), r.last ? ddmmyyyy(r.last) : '']), [],
    ['Date', 'Customer', 'Type', 'Transaction', 'Reference', 'Due', 'Charge', 'Payment / credit'], ...hist.map((e) => [ddmmyyyy(e.date), e.name, e.kind, e.type, e.ref, e.due ? ddmmyyyy(e.due) : '', e.debit || '', e.credit || '']),
  ]);
  return (
    <ReportShell id="creditReport" eyebrow="Wholesale sales" title="Credit Customer Report" f={f} onExcel={excel}
      filters={<PeriodFilter value={f} onChange={setF} branches={data.branches} noBranch>
        <Field label="Customers" className="w-56"><Select value={kind} onChange={(e) => setKind(e.target.value)} data-testid="creditreport-kind-filter"><option value="">Wholesale + retail</option><option value="wholesale">Wholesale credit</option><option value="retail">Retail credit (loyalty)</option></Select></Field>
        <Field label="Search" className="flex-1 min-w-[200px]"><TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer name or phone…" data-testid="creditreport-search" /></Field>
      </PeriodFilter>}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Box l="Balance owed now" v={RMfmt(t.balance)} t="balance" /><Box l="Overdue now" v={RMfmt(t.overdue)} t="overdue" cls="text-rose-600" /><Box l="Charged in period" v={RMfmt(t.charged)} t="charged" /><Box l="Paid / credited in period" v={RMfmt(t.paid)} t="paid" />
      </div>
      <ReportChart title="Aging of money owed" testid="creditreport-aging-chart" rows={AG.map(([k, l]) => ({ name: l, amount: t.aging[k] }))} bars={[{ key: 'amount', label: 'Owed', color: '#f43f5e' }]} height={220} />
      <Sec title="By customer" testid="creditreport-customers">
        <table className="w-full min-w-[1100px] text-sm"><thead><tr><Th>Customer</Th><Th>Type</Th><Th right>Limit</Th><Th right>Charged</Th><Th right>Paid</Th><Th right>Balance</Th>{AG.map(([k, l]) => <Th key={k} right>{l}</Th>)}<Th>Last payment</Th></tr></thead>
          <tbody>{rows.length === 0 && <EmptyRow cols={12} text="No credit customers" />}
            {rows.map((r) => <tr key={r.c.id} data-testid={`creditreport-row-${r.c.id}`}><Td className="font-semibold text-slate-900">{r.c.name}<span className="block text-[11px] text-slate-400">{r.c.phone || ''}</span></Td><Td className="text-xs uppercase font-bold text-slate-500">{r.kind}</Td><Td right mono>{r.limit ? RMfmt(r.limit) : '—'}</Td><Td right mono>{RMfmt(r.charged)}</Td><Td right mono>{RMfmt(r.paid)}</Td><Td right mono className={`font-bold ${r.limit && r.balance > r.limit ? 'text-rose-600' : ''}`}>{RMfmt(r.balance)}</Td>
              {AG.map(([k]) => <Td key={k} right mono className={r.aging[k] ? (k === 'current' ? '' : 'text-rose-600') : 'text-slate-300'}>{r.aging[k] ? RMfmt(r.aging[k]) : '—'}</Td>)}<Td>{r.last ? ddmmyyyy(r.last) : '—'}</Td></tr>)}
            <tr className="bg-slate-50 font-bold"><Td>Total</Td><Td /><Td /><Td right mono>{RMfmt(t.charged)}</Td><Td right mono>{RMfmt(t.paid)}</Td><Td right mono>{RMfmt(t.balance)}</Td>{AG.map(([k]) => <Td key={k} right mono>{RMfmt(t.aging[k])}</Td>)}<Td /></tr>
          </tbody></table>
      </Sec>
      <Sec title={`Credit history (${hist.length})`} testid="creditreport-history">
        <table className="w-full text-sm"><thead><tr><Th>Date</Th><Th>Customer</Th><Th>Type</Th><Th>Transaction</Th><Th>Reference</Th><Th>Note</Th><Th>Due</Th><Th right>Charge</Th><Th right>Payment / credit</Th></tr></thead>
          <tbody>{hist.length === 0 && <EmptyRow cols={9} text="No credit transactions in this period" />}
            {hist.map((e) => <tr key={`${e.kind}-${e.id}`}><Td>{ddmmyyyy(e.date)}</Td><Td className="font-medium text-slate-900">{e.name}</Td><Td className="text-xs uppercase font-bold text-slate-500">{e.kind}</Td><Td>{e.type}</Td><Td mono>{e.ref}</Td><Td className="text-xs text-slate-500">{e.note || '—'}</Td><Td>{e.due ? ddmmyyyy(e.due) : '—'}</Td><Td right mono>{e.debit ? RMfmt(e.debit) : ''}</Td><Td right mono className="text-emerald-700">{e.credit ? RMfmt(e.credit) : ''}</Td></tr>)}
          </tbody></table>
      </Sec>
    </ReportShell>
  );
}
