import { useState } from 'react';
import { toast } from 'sonner';
import { Layers } from 'lucide-react';
import { useStore } from '../store';
import { newPayslipId, payslipsFor } from '../lib/db';
import { MONTHS, computeTotals, num, todayISO, yearOptions, RMfmt, lastPayrollMonth } from '../lib/payroll';
import { Btn, Field, Select, TextInput, MonthOptions } from './kit';
import { Switch } from './ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

const now = lastPayrollMonth();

export default function BulkDialog() {
  const { data, update } = useStore();
  const [open, setOpen] = useState(false);
  const [m, setM] = useState(now.m);
  const [y, setY] = useState(now.y);
  const [payDate, setPayDate] = useState(todayISO());
  const [paidBy, setPaidBy] = useState('Online Transfer');
  const [paid, setPaid] = useState(false);

  const active = data.employees.filter((e) => (e.status || 'Active') === 'Active');
  const has = new Set(data.payslips.filter((p) => p.pay_month === Number(m) && p.pay_year === Number(y)).map((p) => p.staff_id));
  const todo = active.filter((e) => !has.has(e.staff_id));

  const build = (e) => {
    const prev = payslipsFor(data.payslips, e.staff_id)[0];
    const basic = num(e.basic_salary);
    return computeTotals({
      id: newPayslipId(), created_at: new Date().toISOString(),
      staff_id: e.staff_id, branch_id: e.branch_id || '', employee_name: e.full_name, department: e.department || '', position: e.position || '',
      pay_month: Number(m), pay_year: Number(y), payment_date: payDate,
      basic_salary: basic, ot_rate: num(prev?.ot_rate), ot_hours: 0, overtime: 0, bonus: 0, other_payment: 0,
      kwsp: Math.round(basic * 0.11 * 100) / 100, socso: num(prev?.socso), eis: num(prev?.eis), advances: 0,
      bank_name: e.bank_name || '', bank_acc_name: e.full_name, bank_acc_no: e.bank_accno || '',
      paid_by: paidBy, cheque_no: '', paid,
    });
  };

  const run = () => {
    if (!todo.length) { toast.error('Nothing to create for this month'); return; }
    const created = todo.map(build);
    update((d) => { d.payslips.push(...created); return d; });
    toast.success(`Created ${created.length} payslip(s) for ${MONTHS[m - 1]} ${y}`);
    setOpen(false);
  };

  return (
    <>
      <Btn variant="outline" icon={Layers} onClick={() => setOpen(true)} data-testid="bulk-generate-button">Bulk Generate</Btn>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" data-testid="bulk-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">Bulk generate payslips</DialogTitle>
            <DialogDescription>Creates one payslip per active employee using their basic salary, KWSP at 11%, and SOCSO/EIS from their last slip. Overtime, bonus and advances start at 0 — open any slip later to adjust.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Month"><Select value={m} onChange={(e) => setM(Number(e.target.value))} data-testid="bulk-month-select"><MonthOptions /></Select></Field>
            <Field label="Year"><Select value={y} onChange={(e) => setY(Number(e.target.value))} data-testid="bulk-year-select">{yearOptions().map((yy) => <option key={yy}>{yy}</option>)}</Select></Field>
            <Field label="Payment Date"><TextInput type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} data-testid="bulk-payment-date" /></Field>
            <Field label="Paid By"><Select value={paidBy} onChange={(e) => setPaidBy(e.target.value)} data-testid="bulk-paid-by"><option>Online Transfer</option><option>Cash</option></Select></Field>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-sm font-semibold text-slate-800">Mark all as paid (PAID stamp)</span>
            <Switch checked={paid} onCheckedChange={setPaid} data-testid="bulk-paid-toggle" />
          </label>
          <div className="rounded-xl bg-slate-50 p-4 text-sm" data-testid="bulk-summary">
            <div className="font-semibold text-slate-800">{todo.length} payslip(s) will be created</div>
            <div className="text-xs text-slate-500 mt-0.5">{active.length} active staff · {active.length - todo.length} already have a slip for {MONTHS[m - 1]} {y} (skipped)</div>
            {todo.length > 0 && (
              <div className="mt-3 max-h-40 overflow-auto divide-y divide-slate-200/70">
                {todo.map((e) => (
                  <div key={e.staff_id} className="flex justify-between py-1.5 text-xs">
                    <span><span className="font-mono font-semibold text-emerald-800">{e.staff_id}</span> {e.full_name}</span>
                    <span className="font-mono">{RMfmt(e.basic_salary)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setOpen(false)} data-testid="bulk-cancel-button">Cancel</Btn>
            <Btn onClick={run} disabled={!todo.length} data-testid="bulk-create-button">Create {todo.length} payslip(s)</Btn>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
