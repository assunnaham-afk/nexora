import { useState } from 'react';
import { Search, Download, ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import { ACT_TYPES } from '../lib/activity';
import { downloadSheet } from '../lib/finReports';
import { PageHeader, Panel, Btn, Field, Select, TextInput, Th, Td, EmptyRow } from '../components/kit';
import { Pager, usePaged } from '../components/Pager';

const TONE = { Delete: 'bg-rose-50 text-rose-700', Refund: 'bg-amber-50 text-amber-800', Void: 'bg-rose-50 text-rose-700', 'Cash in': 'bg-emerald-50 text-emerald-700', 'Cash out': 'bg-slate-100 text-slate-700', Booking: 'bg-blue-50 text-blue-700' };
const when = (iso) => new Date(iso).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });

export default function ActivityLog() {
  const { data } = useStore();
  const [type, setType] = useState('');
  const [by, setBy] = useState('');
  const [branch, setBranch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [q, setQ] = useState('');
  const all = data.activity || [];
  const people = [...new Set(all.flatMap((a) => [a.by, a.approved_by]).filter(Boolean))].sort();
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '';
  const day = (iso) => new Date(iso).toLocaleDateString('en-CA');
  const ql = q.trim().toLowerCase();
  const list = all.filter((a) => (!type || (type === 'Approval' ? !!a.approved_by : a.type === type)) && (!by || a.by === by || a.approved_by === by) && (!branch || a.branch_id === branch)
    && (!from || day(a.at) >= from) && (!to || day(a.at) <= to) && (!ql || a.detail.toLowerCase().includes(ql))).slice().reverse();
  const pg = usePaged(list, 25, [type, by, branch, from, to, q].join("|"));
  const exportXlsx = () => downloadSheet('Activity Log', ['When', 'Type', 'Details', 'Branch', 'Done by', 'Role', 'Approved by'], list.map((a) => [when(a.at), a.type, a.detail, bName(a.branch_id), a.by, a.role, a.approved_by]));

  return (
    <div>
      <PageHeader eyebrow="System" title="Activity Log">
        <Btn variant="outline" icon={Download} onClick={exportXlsx} disabled={!list.length} data-testid="activity-export-button">Excel</Btn>
      </PageHeader>
      <Panel className="p-5 mb-6 fade-up flex flex-wrap items-end gap-4">
        <Field label="Type" className="w-44"><Select value={type} onChange={(e) => setType(e.target.value)} data-testid="activity-type-filter"><option value="">Everything</option>{ACT_TYPES.map((t) => <option key={t} value={t}>{t === 'Approval' ? 'Admin approvals only' : t}</option>)}</Select></Field>
        <Field label="Person" className="w-44"><Select value={by} onChange={(e) => setBy(e.target.value)} data-testid="activity-person-filter"><option value="">Anyone</option>{people.map((p) => <option key={p}>{p}</option>)}</Select></Field>
        {data.branches.length > 1 && <Field label="Branch" className="w-44"><Select value={branch} onChange={(e) => setBranch(e.target.value)} data-testid="activity-branch-filter"><option value="">All branches</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        <Field label="From" className="w-40"><TextInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} data-testid="activity-from" /></Field>
        <Field label="To" className="w-40"><TextInput type="date" value={to} onChange={(e) => setTo(e.target.value)} data-testid="activity-to" /></Field>
        <Field label="Search" className="flex-1 min-w-[200px]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Receipt no., name, reason…" data-testid="activity-search" /></div></Field>
      </Panel>
      <Panel className="overflow-hidden fade-up">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="activity-table">
            <thead><tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>Branch</Th><Th>Done by</Th><Th>Approved by</Th></tr></thead>
            <tbody>
              {list.length === 0 && <EmptyRow cols={6} text="No activity recorded for this filter" />}
              {pg.rows.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70" data-testid={`activity-row-${a.id}`}>
                  <Td className="whitespace-nowrap text-xs">{when(a.at)}</Td>
                  <Td><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${TONE[a.type] || 'bg-slate-100 text-slate-700'}`}>{a.type}</span></Td>
                  <Td className="text-sm max-w-[420px]">{a.detail}</Td>
                  <Td className="text-xs">{bName(a.branch_id) || '—'}</Td>
                  <Td><span className="font-semibold text-slate-900">{a.by}</span><span className="block text-[11px] capitalize text-slate-400">{a.role}</span></Td>
                  <Td>{a.approved_by ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800" data-testid={`activity-approved-${a.id}`}><ShieldCheck className="h-3.5 w-3.5" />{a.approved_by}</span> : <span className="text-slate-300">—</span>}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager pg={pg} testid="activity-pager" />
      </Panel>
    </div>
  );
}
