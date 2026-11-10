import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MONTHS, RMfmt, lastPayrollMonth } from '../lib/payroll';
import { Panel } from './kit';

export default function PayrollChart({ payslips, selected }) {
  const last = lastPayrollMonth();
  const rows = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(last.y, last.m - 12 + i, 1);
    const m = d.getMonth() + 1;
    const y = d.getFullYear();
    const net = payslips.filter((p) => p.pay_month === m && p.pay_year === y).reduce((s, p) => s + Number(p.net_salary || 0), 0);
    return { label: `${MONTHS[m - 1].slice(0, 3)} ${String(y).slice(2)}`, net: Math.round(net * 100) / 100, on: selected && selected.m === m && selected.y === y };
  });
  const total = rows.reduce((s, r) => s + r.net, 0);

  return (
    <Panel className="p-5 mb-8 fade-up" style={{ animationDelay: '220ms' }} data-testid="payroll-chart">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Monthly net payroll</h2>
          <div className="text-xs text-slate-500">Total net salary by salary month — last 12 months</div>
        </div>
        <div className="font-mono text-lg font-bold text-emerald-800" data-testid="payroll-chart-total">{RMfmt(total)}</div>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#eef2ef" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tickLine={false} axisLine={false} width={56} tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : v)} />
            <Tooltip cursor={{ fill: '#eff6ff' }} formatter={(v) => [RMfmt(v), 'Net salary']} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
            <Bar dataKey="net" radius={[6, 6, 0, 0]} maxBarSize={42}>
              {rows.map((r) => <Cell key={r.label} fill={r.on ? '#2563eb' : '#bfdbfe'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
