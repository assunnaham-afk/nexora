import { cn } from '../lib/utils';
import { CUR } from '../lib/payroll';

const cl = (s) => (typeof s === 'string' ? s.replace(/\bRM\b/g, CUR.symbol) : s);

export const PageHeader = ({ eyebrow, title, children }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8 fade-up">
    <div>
      {eyebrow && <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700 mb-2">{eyebrow}</div>}
      <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">{title}</h1>
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Panel = ({ className, children, ...rest }) => (
  <div className={cn('bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)} {...rest}>
    {children}
  </div>
);

export const Kpi = ({ label, value, icon: Icon, testid, tone = 'emerald', delay = 0 }) => (
  <Panel className="p-5 fade-up relative overflow-hidden group" style={{ animationDelay: `${delay}ms` }}>
    <div className="flex items-start justify-between">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</div>
      {Icon && (
        <div className={cn('h-9 w-9 rounded-xl grid place-items-center transition-transform duration-300 group-hover:scale-110',
          tone === 'emerald' ? 'bg-emerald-50 text-emerald-700' : tone === 'amber' ? 'bg-amber-50 text-amber-700' : tone === 'rose' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700')}>
          <Icon className="h-4 w-4" />
        </div>
      )}
    </div>
    <div className="mt-4 font-mono text-2xl font-bold tracking-tight text-slate-900" data-testid={testid}>{value}</div>
  </Panel>
);

export const Field = ({ label, children, className, hint, as: Tag = 'label' }) => (
  <Tag className={cn('block min-w-0', className)}>
    <span className="block text-xs font-semibold text-slate-600 mb-1.5">{cl(label)}</span>
    {children}
    {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
  </Tag>
);

const inputBase = 'w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10';

export const TextInput = ({ className, ...p }) => <input className={cn(inputBase, className)} {...p} />;
export const MoneyInput = ({ className, ...p }) => <input type="number" step="0.01" className={cn(inputBase, 'font-mono text-right', className)} {...p} />;
export const Select = ({ className, children, ...p }) => <select className={cn(inputBase, 'pr-8 cursor-pointer', className)} {...p}>{children}</select>;
export const TextArea = ({ className, ...p }) => <textarea className={cn(inputBase, 'h-auto py-2', className)} {...p} />;

const variants = {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm shadow-emerald-900/10',
  ghost: 'bg-slate-100 text-slate-800 hover:bg-slate-200',
  outline: 'bg-white border border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  dangerGhost: 'bg-rose-50 text-rose-700 hover:bg-rose-100',
};
export const Btn = ({ variant = 'primary', size = 'md', className, icon: Icon, children, ...p }) => (
  <button
    type="button"
    className={cn('inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.97] disabled:opacity-50',
      size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm', variants[variant], className)}
    {...p}
  >
    {Icon && <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
    {children}
  </button>
);

export const MonthOptions = ({ all }) => (
  <>
    {all && <option value="">All months</option>}
    {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => (
      <option key={m} value={i + 1}>{m}</option>
    ))}
  </>
);

export const Th = ({ children, right }) => (
  <th className={cn('px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 bg-slate-50/80 border-b border-slate-200', right ? 'text-right' : 'text-left')}>{cl(children)}</th>
);
export const Td = ({ children, right, mono, className, ...rest }) => (
  <td {...rest} className={cn('px-4 py-3 text-sm text-slate-700 border-b border-slate-100', right && 'text-right', mono && 'font-mono', className)}>{children}</td>
);
export const EmptyRow = ({ cols, text }) => (
  <tr><td colSpan={cols} className="px-4 py-12 text-center text-sm text-slate-400">{text}</td></tr>
);
