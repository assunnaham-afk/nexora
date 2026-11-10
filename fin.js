import { useState } from 'react';
import { toast } from 'sonner';
import { Paperclip, Upload, X } from 'lucide-react';
import { StepArrows } from './Pager';
import { Field, TextInput, MoneyInput, Select, TextArea, MonthOptions } from './kit';
import { yearOptions, RMfmt, CUR } from '../lib/payroll';
import { putFile, openFile, MAX_FILE_MB } from '../lib/files';

export function ReceiptButton({ meta, testid }) {
  if (!meta) return <span className="text-slate-300">—</span>;
  const open = () => openFile(meta).catch(() => toast.error('Receipt file not found in this browser'));
  return (
    <button type="button" onClick={open} title={meta.name} data-testid={testid}
      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 max-w-[140px]">
      <Paperclip className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{meta.name}</span>
    </button>
  );
}

export function FileField({ value, onChange, testid }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) { toast.error(`File is larger than ${MAX_FILE_MB} MB`); return; }
    setBusy(true);
    try { onChange(await putFile(file)); } catch (err) { toast.error('Could not store the file in this browser'); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-dashed border-slate-300 text-sm font-medium text-slate-700 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/50 transition-colors">
        <Upload className="h-4 w-4" />{busy ? 'Saving…' : value ? 'Replace file' : 'Upload image or PDF'}
        <input type="file" accept="image/*,application/pdf" className="hidden" onChange={pick} data-testid={testid} />
      </label>
      {value && (
        <span className="inline-flex items-center gap-2 text-xs">
          <ReceiptButton meta={value} testid={`${testid}-view`} />
          <button type="button" onClick={() => onChange(null)} className="text-slate-400 hover:text-rose-600" data-testid={`${testid}-remove`}><X className="h-3.5 w-3.5" /></button>
        </span>
      )}
    </div>
  );
}

function YmInput({ value, onChange, testid }) {
  const [yy, mm] = (value || '').split('-');
  const y = yy || String(new Date().getFullYear());
  return (
    <div className="grid grid-cols-2 gap-2">
      <Select value={mm ? Number(mm) : ''} onChange={(e) => onChange(`${y}-${String(e.target.value).padStart(2, '0')}`)} data-testid={`${testid}-month`}>
        <option value="">Month</option><MonthOptions />
      </Select>
      <Select value={yy || ''} onChange={(e) => onChange(`${e.target.value}-${mm || '01'}`)} data-testid={`${testid}-year`}>
        <option value="">Year</option>{yearOptions().map((o) => <option key={o}>{o}</option>)}
      </Select>
    </div>
  );
}

export function RecordForm({ fields, value, set, data, isNew }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {fields.filter((f) => !(f.newOnly && !isNew)).map((f) => {
        if (f.section) return <div key={f.section} className="sm:col-span-2 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">{f.section}</div>;
        const tid = `field-${f.k}`;
        const val = value[f.k] ?? '';
        const on = (e) => { set(f.k, e.target.value); if (f.link) Object.entries(f.link(e.target.value, value) || {}).forEach(([k, x]) => set(k, x)); };
        const opts = typeof f.options === 'function' ? f.options(data) : f.options;
        const inputs = {
          money: () => <MoneyInput min="0" value={val} onChange={on} data-testid={tid} />,
          number: () => <MoneyInput min="0" step="1" value={val} onChange={on} data-testid={tid} />,
          date: () => <TextInput type="date" value={val} onChange={on} data-testid={tid} />,
          textarea: () => <TextArea rows={2} value={val} onChange={on} data-testid={tid} />,
          select: () => (
            <Select value={val} onChange={on} data-testid={tid}>
              <option value="">— Select —</option>
              {(opts || []).map((o) => (typeof o === 'object' ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o}>{o}</option>))}
            </Select>
          ),
          ym: () => <YmInput value={val} onChange={(v) => set(f.k, v)} testid={tid} />,
          file: () => <FileField value={value[f.k] || null} onChange={(v) => set(f.k, v)} testid={tid} />,
          computed: () => <div className="h-10 rounded-lg bg-emerald-50 border border-emerald-100 px-3 flex items-center justify-end font-mono font-bold text-emerald-900" data-testid={tid}>{RMfmt(f.compute(value))}</div>,
          text: () => <TextInput value={val} onChange={on} placeholder={f.placeholder} data-testid={tid} />,
        };
        const wide = f.wide || f.type === 'textarea' || f.type === 'file';
        return (
          <Field key={f.k} as={['file', 'ym', 'computed'].includes(f.type) ? 'div' : 'label'} label={f.label + (f.required ? ' *' : '')} hint={typeof f.hint === 'function' ? f.hint(value) : f.hint} className={wide ? 'sm:col-span-2' : ''}>
            {(inputs[f.type] || inputs.text)()}
          </Field>
        );
      })}
    </div>
  );
}

export function validateFields(fields, rec, isNew) {
  for (const f of fields) {
    if (f.section || (f.newOnly && !isNew)) continue;
    const v = rec[f.k];
    const empty = v === undefined || v === null || String(v).trim() === '';
    if (f.required && empty) return `${f.label} is required`;
    if (f.type === 'ym' && f.required && !/^\d{4}-\d{2}$/.test(v)) return `${f.label} needs both month and year`;
    if ((f.type === 'money' || f.type === 'number') && !empty) {
      const n = Number(v);
      if (Number.isNaN(n) || n < 0) return `${f.label} must be a valid amount`;
      if (f.positive && n <= 0) return `${f.label} must be more than ${CUR.symbol} 0`;
    }
  }
  return null;
}

export function PeriodFilter({ value, onChange, branches, noBranch, noPeriod, children }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const yrs = yearOptions();
  const step = (dir) => {
    if (value.mode === 'year') { onChange({ ...value, y: value.y + dir }); return; }
    let m = value.m + dir;
    let y = value.y;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    onChange({ ...value, m, y });
  };
  const atStart = value.y <= yrs[0] && (value.mode === 'year' || value.m === 1);
  const atEnd = value.y >= yrs[yrs.length - 1] && (value.mode === 'year' || value.m === 12);
  return (
    <div className="flex flex-wrap gap-3 items-end">
      {!noBranch && (
        <Field label="Branch" className="w-52">
          <Select value={value.branch} onChange={(e) => set('branch', e.target.value)} data-testid="filter-branch">
            <option value="">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
      )}
      {!noPeriod && (
        <Field label="Period" className="w-40">
          <Select value={value.mode} onChange={(e) => set('mode', e.target.value)} data-testid="filter-mode">
            <option value="all">All time</option><option value="month">Monthly</option><option value="year">Yearly</option><option value="range">Custom range</option>
          </Select>
        </Field>
      )}
      {value.mode === 'month' && (
        <Field label="Month" className="w-36"><Select value={value.m} onChange={(e) => set('m', Number(e.target.value))} data-testid="filter-month"><MonthOptions /></Select></Field>
      )}
      {(value.mode === 'month' || value.mode === 'year') && (
        <Field label="Year" className="w-28"><Select value={value.y} onChange={(e) => set('y', Number(e.target.value))} data-testid="filter-year">{yearOptions().map((o) => <option key={o}>{o}</option>)}</Select></Field>
      )}
      {!noPeriod && (value.mode === 'month' || value.mode === 'year') && <StepArrows onPrev={() => step(-1)} onNext={() => step(1)} prevDisabled={atStart} nextDisabled={atEnd} />}
      {value.mode === 'range' && (
        <>
          <Field label="From" className="w-44"><TextInput type="date" value={value.from} onChange={(e) => set('from', e.target.value)} data-testid="filter-from" /></Field>
          <Field label="To" className="w-44"><TextInput type="date" value={value.to} onChange={(e) => set('to', e.target.value)} data-testid="filter-to" /></Field>
        </>
      )}
      {children}
    </div>
  );
}

const STATUS = { Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200', 'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200', Unpaid: 'bg-rose-50 text-rose-700 border-rose-200' };
export const StatusBadge = ({ s, testid }) => (
  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${STATUS[s] || 'bg-slate-50 text-slate-600 border-slate-200'}`} data-testid={testid}>{s}</span>
);
