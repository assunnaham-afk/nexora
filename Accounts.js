import { useState } from 'react';
import { toast } from 'sonner';
import { HandCoins, FileText, Printer, Search } from 'lucide-react';
import { useNav, useStore, useSession } from '../store';
import { RMfmt, ddmmyyyy, todayISO, num, printArea } from '../lib/payroll';
import { PAY_METHODS, round2, uid } from '../lib/finance';
import { nextNo } from '../lib/pos';
import { logAct } from '../lib/activity';
import { accountSummary, allAccounts } from '../lib/wholesale';
import { PageHeader, Panel, Btn, Field, MoneyInput, Select, TextInput, Th, Td, EmptyRow, Kpi } from '../components/kit';
import { PeriodFilter } from '../components/fin';
import { StatementDoc } from '../components/Statement';
import { useAdminGuard } from '../components/pos/AdminPin';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';

const now = new Date();

export function PayDialog({ c, onClose }) {
  const { data, update } = useStore();
  const { user } = useSession();
  const bal = accountSummary(data, c.id).balance;
  const [f, setF] = useState({ date: todayISO(), amount: bal > 0 ? String(bal) : '', method: 'Online Transfer', ref: '', notes: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = () => {
    if (!(num(f.amount) > 0)) { toast.error('Enter the amount received'); return; }
    if (!f.date || f.date > todayISO()) { toast.error('Choose a date that is not in the future'); return; }
    const no = nextNo(data.customerPayments, 'RC');
    update((d) => { d.customerPayments.push({ id: uid('CP'), no, customer_id: c.id, date: f.date, amount: round2(f.amount), method: f.method, ref: f.ref.trim(), notes: f.notes.trim(), by: user.name, created_at: new Date().toISOString() }); logAct(d, 'Payment', `${no} · ${c.name} paid ${RMfmt(f.amount)}`); return d; });
    toast.success(`${no} saved — ${RMfmt(f.amount)} received from ${c.name}`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md" data-testid="receive-payment-dialog">
        <DialogHeader><DialogTitle className="font-display">Receive payment · {c.name}</DialogTitle><DialogDescription>Balance owed {RMfmt(bal)}. Payments are applied to the oldest invoices first.</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Date *"><TextInput type="date" max={todayISO()} value={f.date} onChange={set('date')} data-testid="receive-date-input" /></Field>
          <Field label="Amount (RM) *"><MoneyInput min="0" value={f.amount} onChange={set('amount')} data-testid="receive-amount-input" /></Field>
          <Field label="Method"><Select value={f.method} onChange={set('method')} data-testid="receive-method-select">{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
          <Field label="Reference"><TextInput value={f.ref} onChange={set('ref')} data-testid="receive-ref-input" /></Field>
          <Field label="Notes" className="col-span-2"><TextInput value={f.notes} onChange={set('notes')} data-testid="receive-notes-input" /></Field>
        </div>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={save} data-testid="receive-save-button">Save payment</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

export function StatementDialog({ c, onClose }) {
  const { data } = useStore();
  const [f, setF] = useState({ branch: '', mode: 'year', m: now.getMonth() + 1, y: now.getFullYear(), from: '', to: '' });
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto" data-testid="customer-statement-dialog">
        <DialogHeader><DialogTitle className="font-display">Customer statement · {c.name}</DialogTitle><DialogDescription>Invoices, debit and credit notes, POS credit sales and payments.</DialogDescription></DialogHeader>
        <div className="flex flex-wrap items-end gap-3"><PeriodFilter value={f} onChange={setF} branches={data.branches} noBranch /><Btn icon={Printer} onClick={() => printArea('customerStatement')} data-testid="customer-statement-print">Print / PDF</Btn></div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <StatementDoc id="customerStatement" title="STATEMENT OF ACCOUNT" party={c.name} lines={[c.contact_person && `Attn: ${c.contact_person}`, c.address, [c.phone, c.email].filter(Boolean).join(' · '), c.payment_terms && `Terms: ${c.payment_terms} days`]} entries={accountSummary(data, c.id).entries} f={f} labels={{ debit: 'Charges', credit: 'Payments / credits', balance: 'Balance due' }} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Accounts() {
  const { data, update } = useStore();
  const { go } = useNav();
  const [q, setQ] = useState('');
  const [pay, setPay] = useState(null);
  const [stmt, setStmt] = useState(null);
  const [guard, guardDialog] = useAdminGuard();
  const [kind, setKind] = useState('');
  const ql = q.trim().toLowerCase();
  const rows = allAccounts(data, kind).filter(({ c }) => !ql || [c.name, c.contact_person, c.phone].some((x) => String(x || '').toLowerCase().includes(ql))).sort((a, b) => b.s.balance - a.s.balance);
  const cName = (id) => data.wsCustomers.find((c) => c.id === id)?.name || data.customers.find((c) => c.id === id)?.name || '—';
  const recent = data.customerPayments.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 15);
  const delPay = (p) => guard(`Delete payment ${p.no} (${RMfmt(p.amount)})? The customer will owe this amount again.`, (by) => {
    update((d) => { d.customerPayments = d.customerPayments.filter((x) => x.id !== p.id); logAct(d, 'Delete', `Customer payment ${p.no} deleted`, { approved_by: by }); return d; });
    toast.success(`${p.no} deleted`);
  });
  const tot = (k) => round2(rows.reduce((t, r) => t + r.s[k], 0));
  return (
    <div>
      <PageHeader eyebrow="Wholesale sales" title="Customer Accounts">
        <Select value={kind} onChange={(e) => setKind(e.target.value)} className="w-56 rounded-full" data-testid="accounts-kind-filter"><option value="">Wholesale + retail credit</option><option value="wholesale">Wholesale only</option><option value="retail">Retail (loyalty) only</option></Select>
        <Btn variant="outline" onClick={() => go('wscustomers')} data-testid="accounts-go-customers">Manage customers</Btn>
      </PageHeader>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Kpi label="Total owed to you" value={RMfmt(tot('balance'))} icon={HandCoins} testid="accounts-kpi-balance" />
        <Kpi label="Overdue" value={RMfmt(tot('overdue'))} tone="rose" testid="accounts-kpi-overdue" delay={60} />
        <Kpi label="Paid / credited (all time)" value={RMfmt(tot('received'))} tone="slate" testid="accounts-kpi-received" delay={120} />
      </div>
      <Panel className="p-5 mb-6 fade-up"><Field label="Search" className="max-w-xl"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, contact or phone…" data-testid="accounts-search-input" /></div></Field></Panel>
      <Panel className="overflow-hidden fade-up mb-6">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="accounts-table">
            <thead><tr><Th>Customer</Th><Th right>Charged</Th><Th right>Paid / credited</Th><Th right>Balance</Th><Th right>Overdue</Th><Th right>Credit limit</Th><Th right>Actions</Th></tr></thead>
            <tbody>
              {rows.length === 0 && <EmptyRow cols={7} text="No credit customers yet" />}
              {rows.map(({ c, s, kind: k }) => (
                <tr key={c.id} className="hover:bg-slate-50/70" data-testid={`accounts-row-${c.id}`}>
                  <Td className="font-semibold text-slate-900">{c.name}<span className="block text-[11px] text-slate-400"><span className="font-bold uppercase tracking-wider" data-testid={`accounts-kind-${c.id}`}>{k}</span>{c.phone ? ` · ${c.phone}` : ''}</span></Td>
                  <Td right mono>{RMfmt(s.invoiced)}</Td><Td right mono>{RMfmt(s.received)}</Td>
                  <Td right mono className="font-bold" data-testid={`accounts-balance-${c.id}`}>{RMfmt(s.balance)}</Td>
                  <Td right mono className={s.overdue ? 'text-rose-600 font-bold' : 'text-slate-400'}>{s.overdue ? RMfmt(s.overdue) : '—'}</Td>
                  <Td right mono className={Number(c.credit_limit) && s.balance > Number(c.credit_limit) ? 'text-rose-600 font-bold' : ''}>{Number(c.credit_limit) ? RMfmt(c.credit_limit) : 'No limit'}</Td>
                  <Td right><div className="flex justify-end gap-1.5">
                    <Btn size="sm" icon={HandCoins} onClick={() => setPay(c)} data-testid={`accounts-pay-${c.id}`}>Receive</Btn>
                    <Btn size="sm" variant="outline" icon={FileText} onClick={() => setStmt(c)} data-testid={`accounts-statement-${c.id}`}>Statement</Btn>
                  </div></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel className="overflow-hidden fade-up">
        <div className="px-5 py-3 border-b border-slate-100 font-display text-sm font-bold text-slate-900">Recent payments received</div>
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="accounts-payments-table">
            <thead><tr><Th>No</Th><Th>Date</Th><Th>Customer</Th><Th>Method</Th><Th>Reference</Th><Th right>Amount</Th><Th right> </Th></tr></thead>
            <tbody>
              {recent.length === 0 && <EmptyRow cols={7} text="No payments yet" />}
              {recent.map((p) => (
                <tr key={p.id}><Td mono className="font-semibold">{p.no}</Td><Td>{ddmmyyyy(p.date)}</Td><Td>{cName(p.customer_id)}</Td><Td>{p.method}</Td><Td>{p.ref || '—'}</Td><Td right mono className="font-bold">{RMfmt(p.amount)}</Td>
                  <Td right><Btn size="sm" variant="dangerGhost" onClick={() => delPay(p)} data-testid={`accounts-payment-delete-${p.id}`}>Del</Btn></Td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {pay && <PayDialog c={pay} onClose={() => setPay(null)} />}
      {stmt && <StatementDialog c={stmt} onClose={() => setStmt(null)} />}
      {guardDialog}
    </div>
  );
}
