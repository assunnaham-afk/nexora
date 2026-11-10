import { useState } from 'react';
import { Search, ListChecks } from 'lucide-react';
import { num } from '../lib/payroll';
import { Btn, Select, TextInput } from './kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

export const addPicked = (cur, ps, make) => {
  const n = [...cur];
  ps.forEach((p) => {
    const i = n.findIndex((l) => l.product_id === p.id);
    if (i >= 0) n[i] = { ...n[i], qty: String(num(n[i].qty) + 1) };
    else n.push(make(p));
  });
  return n;
};

function PickerDialog({ products, stockAt, testid, onDone, onClose }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sel, setSel] = useState([]);
  const cats = [...new Set(products.map((p) => p.category).filter(Boolean))].sort();
  const ql = q.trim().toLowerCase();
  const list = products.filter((p) => (!cat || p.category === cat) && (!ql || [p.name, p.sku].some((x) => String(x || '').toLowerCase().includes(ql))));
  const flip = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const allOn = list.length > 0 && list.every((p) => sel.includes(p.id));
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col" data-testid={`${testid}-picker`}>
        <DialogHeader><DialogTitle className="font-display">Pick items</DialogTitle><DialogDescription>Tick the products to add, then press Add.</DialogDescription></DialogHeader>
        <div className="flex gap-2">
          <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" className="flex-1" data-testid={`${testid}-picker-search`} />
          {cats.length > 0 && <Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-40" data-testid={`${testid}-picker-category`}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 px-1 cursor-pointer">
          <input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? sel.filter((id) => !list.some((p) => p.id === id)) : [...new Set([...sel, ...list.map((p) => p.id)])])} className="h-4 w-4 accent-blue-600" data-testid={`${testid}-picker-all`} />Select all shown ({list.length})
        </label>
        <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
          {list.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-400">No products match</div>}
          {list.map((p) => (
            <label key={p.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-slate-50" data-testid={`${testid}-picker-item-${p.id}`}>
              <input type="checkbox" checked={sel.includes(p.id)} onChange={() => flip(p.id)} className="h-4 w-4 accent-blue-600" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900 truncate">{p.name}</span><span className="block text-[11px] text-slate-400">{[p.sku, p.category].filter(Boolean).join(' · ')}</span></span>
              {stockAt && <span className="text-xs font-mono text-slate-500">{stockAt(p)} in stock</span>}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={() => onDone(products.filter((p) => sel.includes(p.id)))} disabled={!sel.length} data-testid={`${testid}-picker-add`}>Add {sel.length || ''} item{sel.length === 1 ? '' : 's'}</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

export function ProductSearch({ products, onPick, stockAt, testid = 'product-search', placeholder = 'Search product name, barcode or category…' }) {
  const [q, setQ] = useState('');
  const [browse, setBrowse] = useState(false);
  const ql = q.trim().toLowerCase();
  const hits = ql ? products.filter((p) => [p.name, p.sku, p.category].some((x) => String(x || '').toLowerCase().includes(ql))).slice(0, 8) : [];
  const pick = (p) => { onPick([p]); setQ(''); };
  const onKey = (e) => {
    if (e.key !== 'Enter' || !ql) return;
    e.preventDefault();
    const hit = products.find((p) => (p.sku || '').toLowerCase() === ql) || (hits.length === 1 ? hits[0] : null);
    if (hit) pick(hit);
  };
  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder={placeholder} data-testid={testid} />
        {ql && (
          <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg max-h-64 overflow-y-auto" data-testid={`${testid}-results`}>
            {hits.length === 0 && <div className="px-4 py-3 text-sm text-slate-400">No products match</div>}
            {hits.map((p) => (
              <button key={p.id} type="button" onClick={() => pick(p)} className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors" data-testid={`${testid}-result-${p.id}`}>
                <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900 truncate">{p.name}</span>{p.sku && <span className="block text-[11px] font-mono text-slate-400">{p.sku}</span>}</span>
                {stockAt && <span className="shrink-0 text-xs font-mono text-slate-500">{stockAt(p)} in stock</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      <Select value="" onChange={(e) => { const p = products.find((x) => x.id === e.target.value); if (p) onPick([p]); }} className="sm:w-48" data-testid={`${testid}-dropdown`}>
        <option value="">Pick from list…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>
      <Btn variant="outline" icon={ListChecks} onClick={() => setBrowse(true)} data-testid={`${testid}-browse`}>Browse</Btn>
      {browse && <PickerDialog products={products} stockAt={stockAt} testid={testid} onClose={() => setBrowse(false)} onDone={(ps) => { onPick(ps); setBrowse(false); }} />}
    </div>
  );
}
