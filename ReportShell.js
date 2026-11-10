import { Printer, Download } from 'lucide-react';
import { useStore } from '../store';
import { printArea } from '../lib/payroll';
import { periodLabel } from '../lib/finance';
import { PageHeader, Panel, Btn } from './kit';

export function ReportShell({ id, eyebrow, title, f, filters, onExcel, children }) {
  const { data } = useStore();
  const branch = data.branches.find((b) => b.id === f.branch)?.name || 'All branches';
  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title}>
        <Btn variant="outline" icon={Download} onClick={onExcel} data-testid={`${id}-excel`}>Excel</Btn>
        <Btn icon={Printer} onClick={() => printArea(id, true)} data-testid={`${id}-print`}>Print / PDF</Btn>
      </PageHeader>
      <Panel className="p-5 mb-6 fade-up">{filters}</Panel>
      <div id={id} className="space-y-6" data-testid={id}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-display text-lg font-bold text-slate-900">{data.company.name} — {title}</div>
          <div className="text-sm text-slate-500" data-testid={`${id}-period`}>{periodLabel(f)} · {branch}</div>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Sec = ({ title, children, testid }) => (
  <Panel className="overflow-hidden fade-up" data-testid={testid}>
    <div className="px-5 py-3 border-b border-slate-100 font-display text-sm font-bold text-slate-900">{title}</div>
    <div className="overflow-x-auto">{children}</div>
  </Panel>
);
