import { Printer } from 'lucide-react';
import { Btn, Panel } from './kit';
import { printArea } from '../lib/payroll';
import PayslipDoc from './PayslipDoc';

export default function PayslipPreview({ v, company, layout, ov, onRow, onHeader, onRatio }) {
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-100">
        <div>
          <div className="text-sm font-semibold text-slate-900">A4 Live Preview</div>
          <div className="text-[11px] text-slate-500">Hover a row and use the small icon to edit or align it.</div>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
            Split
            <input type="range" min="30" max="85" step="5" value={layout.ratio} onChange={(e) => onRatio(Number(e.target.value))}
              className="w-24 accent-emerald-700" data-testid="ratio-slider" />
            <span className="font-mono w-14" data-testid="ratio-value">{layout.ratio}/{100 - layout.ratio}</span>
          </label>
          <Btn size="sm" variant="outline" icon={Printer} onClick={() => printArea('payslipArea')} data-testid="print-preview-button">Print</Btn>
        </div>
      </div>
      <div className="bg-slate-100 p-4 sm:p-6 overflow-auto max-h-[calc(100vh-180px)]">
        <PayslipDoc v={v} company={company} layout={layout} ov={ov} onRow={onRow} onHeader={onHeader} />
      </div>
    </Panel>
  );
}
