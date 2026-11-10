import { useState } from 'react';
import { SlidersHorizontal, PencilLine } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

const Seg = ({ value, onChange, testid }) => (
  <div className="flex gap-1 p-1 bg-slate-100 rounded-lg mb-3">
    {['left', 'center', 'right'].map((a) => (
      <button
        key={a}
        type="button"
        onClick={() => onChange(a)}
        data-testid={`${testid}-align-${a}`}
        className={`flex-1 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${value === a ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-white'}`}
      >{a}</button>
    ))}
  </div>
);

export function RowTools({ rowKey, align, label, onApply }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(align);
  const [l, setL] = useState(label || '');
  const tid = `row-tools-${rowKey}`;
  const onOpenChange = (o) => { if (o) { setA(align); setL(label || ''); } setOpen(o); };
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button type="button" className="row-tools no-print" data-testid={tid} title="Edit / align row">
          {label !== null ? <PencilLine className="h-3 w-3" /> : <SlidersHorizontal className="h-3 w-3" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 rounded-xl" align="end">
        <div className="text-xs font-semibold text-slate-800 mb-2">Row settings</div>
        <div className="text-[11px] text-slate-500 mb-1">Alignment</div>
        <Seg value={a} onChange={setA} testid={tid} />
        {label !== null && (
          <>
            <div className="text-[11px] text-slate-500 mb-1">Label (this payslip)</div>
            <input value={l} onChange={(e) => setL(e.target.value)} data-testid={`${tid}-label`}
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm mb-3 focus:outline-none focus:border-emerald-500" />
          </>
        )}
        <button type="button" data-testid={`${tid}-apply`}
          onClick={() => { onApply(rowKey, a, label !== null ? l.trim() : null); setOpen(false); }}
          className="w-full h-9 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800">Apply</button>
      </PopoverContent>
    </Popover>
  );
}

const HEADER_FIELDS = [['name', 'Company name'], ['reg', 'Registration'], ['addr', 'Address'], ['tel', 'Telephone'], ['date', 'Issue date']];

export function HeaderEditor({ values, onApply }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(values);
  return (
    <Popover open={open} onOpenChange={(o) => { if (o) setV(values); setOpen(o); }}>
      <PopoverTrigger asChild>
        <button type="button" className="head-tools no-print" data-testid="edit-header-button">
          <PencilLine className="h-3 w-3" /> Edit header
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3 rounded-xl" align="end">
        <div className="text-xs font-semibold text-slate-800 mb-3">Company header (this payslip only)</div>
        {HEADER_FIELDS.map(([k, ph]) => (
          <input key={k} placeholder={ph} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} data-testid={`header-edit-${k}`}
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm mb-2 focus:outline-none focus:border-emerald-500" />
        ))}
        <button type="button" data-testid="header-edit-apply" onClick={() => { onApply(v); setOpen(false); }}
          className="w-full h-9 mt-1 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800">Apply</button>
      </PopoverContent>
    </Popover>
  );
}
