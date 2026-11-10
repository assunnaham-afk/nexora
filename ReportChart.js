import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RMfmt } from '../lib/payroll';
import { Sec } from './ReportShell';

const short = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1)}k` : v);

export function ReportChart({ title, rows, bars, testid, x = 'name', height = 260 }) {
  const empty = !rows.some((r) => bars.some((b) => r[b.key]));
  return (
    <Sec title={title} testid={testid}>
      {empty ? <div className="px-5 py-10 text-center text-sm text-slate-400">Nothing to chart for this filter yet</div> : (
        <div className="p-4" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#94a3b833" />
              <XAxis dataKey={x} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} interval={0} />
              <YAxis tickLine={false} axisLine={false} width={52} tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={short} />
              <Tooltip cursor={{ fill: '#94a3b81f' }} formatter={(v, n) => [RMfmt(v), n]} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12, color: '#0f172a' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {bars.map((b) => <Bar key={b.key} dataKey={b.key} name={b.label} fill={b.color} radius={[5, 5, 0, 0]} maxBarSize={26} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Sec>
  );
}
