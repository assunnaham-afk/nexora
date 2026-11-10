import { useState } from 'react';
import { toast } from 'sonner';
import { FileSpreadsheet, Download, Upload, FileDown } from 'lucide-react';
import { useStore } from '../store';
import { logAct } from '../lib/activity';
import { SPECS, applyImport, exportBook, planImport, readBook } from '../lib/sheetIO';
import { Btn } from './kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

const TONE = { add: 'bg-emerald-50 text-emerald-700', update: 'bg-blue-50 text-blue-700', error: 'bg-rose-50 text-rose-700', skip: 'bg-slate-100 text-slate-500' };
const WORD = { add: 'New', update: 'Update', error: 'Error', skip: 'Empty' };

export function ImportExport({ kind }) {
  const { data, update } = useStore();
  const spec = SPECS[kind];
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState('');
  const [withStock, setWithStock] = useState(true);
  const plan = rows ? planImport(kind, rows, data, withStock) : [];
  const n = (a) => plan.filter((p) => p.action === a).length;
  const close = () => { setOpen(false); setRows(null); setFileName(''); setWithStock(true); };

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const r = await readBook(file);
      if (!r.length) { toast.error('That sheet has no rows'); return; }
      setRows(r);
      setFileName(file.name);
    } catch (err) { toast.error('Could not read that file — use .xlsx, .xls or .csv'); }
  };
  const run = () => {
    const done = n('add') + n('update');
    update((d) => { applyImport(d, kind, plan); logAct(d, 'Import', `${spec.title} imported from ${fileName}: ${n('add')} new, ${n('update')} updated${n('error') ? `, ${n('error')} skipped with errors` : ''}`); return d; });
    toast.success(`${done} ${done === 1 ? spec.title.toLowerCase().replace(/s$/, '') : spec.title.toLowerCase()} imported (${n('add')} new, ${n('update')} updated)`);
    close();
  };

  return (
    <>
      <Btn variant="outline" icon={FileSpreadsheet} onClick={() => setOpen(true)} data-testid={`${kind}-io-button`}>Import / Export</Btn>
      {open && (
        <Dialog open onOpenChange={(v) => !v && close()}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid={`${kind}-io-dialog`}>
            <DialogHeader>
              <DialogTitle className="font-display">Import / export {spec.title.toLowerCase()}</DialogTitle>
              <DialogDescription>Export to Excel, edit, and import back. Rows that match an existing item update it; the rest are added. Empty cells don't change anything.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Btn variant="outline" icon={Download} onClick={() => exportBook(kind, data)} disabled={!data[spec.coll].length} data-testid={`${kind}-io-export`}>Export all ({data[spec.coll].length})</Btn>
              <Btn variant="outline" icon={FileDown} onClick={() => exportBook(kind, data, true)} data-testid={`${kind}-io-template`}>Blank template</Btn>
              <label className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full bg-emerald-700 text-white text-sm font-semibold cursor-pointer hover:bg-emerald-800 transition-colors">
                <Upload className="h-4 w-4" />Choose file
                <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={pick} data-testid={`${kind}-io-file`} />
              </label>
            </div>
            {spec.stock && (
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={withStock} onChange={(e) => setWithStock(e.target.checked)} className="h-4 w-4 accent-blue-600" data-testid={`${kind}-io-stock-checkbox`} />
                Also set stock from the "Stock - branch" columns (untick to import details only)
              </label>
            )}
            {rows && (
              <div data-testid={`${kind}-io-preview`}>
                <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                  <span className="font-semibold text-slate-700 mr-1">{fileName}</span>
                  {['add', 'update', 'error'].map((a) => <span key={a} className={`px-2 py-0.5 rounded-full font-bold ${TONE[a]}`} data-testid={`${kind}-io-count-${a}`}>{n(a)} {WORD[a].toLowerCase()}</span>)}
                </div>
                <div className="rounded-xl border border-slate-200 max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {plan.filter((p) => p.action !== 'skip').map((p) => (
                    <div key={p.row} className="flex items-start gap-3 px-3 py-2 text-sm" data-testid={`${kind}-io-row-${p.row}`}>
                      <span className="font-mono text-xs text-slate-400 w-12 shrink-0">Row {p.row}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${TONE[p.action]}`}>{WORD[p.action]}</span>
                      <span className="min-w-0"><span className="font-semibold text-slate-900">{p.label || '—'}</span>{p.errs.length > 0 && <span className="block text-xs text-rose-600">{p.errs.join(' · ')}</span>}</span>
                    </div>
                  ))}
                </div>
                {n('error') > 0 && <div className="text-xs text-rose-600 mt-2">Rows with errors are skipped. Fix them in Excel and import again.</div>}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={close}>Close</Btn>
              {rows && <Btn onClick={run} disabled={!(n('add') + n('update'))} data-testid={`${kind}-io-confirm`}>Import {n('add') + n('update')} row(s)</Btn>}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
