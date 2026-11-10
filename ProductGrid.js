import { useState } from 'react';
import { toast } from 'sonner';
import { Search, PackageX, ScanBarcode, BadgePercent } from 'lucide-react';
import { money, promoLabel, promosFor, stockOf } from '../../lib/pos';
import { Panel, TextInput } from '../kit';

export function ProductGrid({ products, branch, cur, inCart, onAdd, promos = [], day }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const cats = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const ql = q.trim().toLowerCase();
  const list = products.filter((p) => (!cat || p.category === cat) && (!ql || [p.name, p.sku, p.category].some((x) => String(x || '').toLowerCase().includes(ql))));
  const onEnter = (e) => {
    if (e.key !== 'Enter' || !ql) return;
    const hit = products.find((p) => (p.sku || '').toLowerCase() === ql) || (list.length === 1 ? list[0] : null);
    if (hit) { onAdd(hit); setQ(''); } else toast.error('No product with that barcode');
  };

  return (
    <Panel className="p-4 sm:p-5 fade-up min-w-0" data-testid="pos-product-grid">
      <div className="relative">
        <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <TextInput autoFocus className="pl-9 h-11" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onEnter} placeholder="Scan barcode or search product, then press Enter" data-testid="pos-search-input" />
      </div>
      {cats.length > 0 && (
        <div className="flex gap-2 overflow-x-auto mt-3 pb-1">
          {['', ...cats].map((c) => (
            <button key={c || '_all'} type="button" onClick={() => setCat(c)}
              className={`shrink-0 h-8 px-3 rounded-full text-xs font-semibold transition-colors ${cat === c ? 'bg-[#0a1a3f] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              data-testid={`pos-cat-${c || 'all'}`}>{c || 'All'}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-3 mt-4">
        {list.length === 0 && (
          <div className="col-span-full py-16 text-center text-sm text-slate-400"><Search className="h-6 w-6 mx-auto mb-2" />{products.length ? 'No products match' : 'No active products yet. An admin can add them in Products & Stock.'}</div>
        )}
        {list.map((p) => {
          const left = stockOf(p, branch) - (inCart[p.id] || 0);
          const out = left <= 0;
          const offer = promosFor(promos, p.id, branch, day)[0];
          return (
            <button key={p.id} type="button" onClick={() => onAdd(p)} disabled={out}
              className="group relative text-left rounded-xl border border-slate-200 bg-white p-3.5 hover:border-emerald-500 hover:shadow-md transition-[border-color,box-shadow,transform] active:scale-[0.98] disabled:opacity-50 disabled:hover:border-slate-200 disabled:hover:shadow-none"
              data-testid={`pos-product-${p.id}`}>
              {offer && <span className="absolute -top-2 right-2 inline-flex items-center gap-1 h-5 px-2 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow-sm" data-testid={`pos-product-offer-${p.id}`}><BadgePercent className="h-3 w-3" />{promoLabel(offer, cur)}</span>}
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 truncate">{p.category || 'Item'}</div>
              <div className="font-semibold text-sm text-slate-900 leading-snug mt-1 line-clamp-2 min-h-[2.5rem]">{p.name}</div>
              <div className="flex items-end justify-between mt-2 gap-2">
                <span className="font-mono font-bold text-emerald-700">{money(p.price, cur)}</span>
                <span className={`text-[11px] font-semibold ${out ? 'text-rose-600' : 'text-slate-400'}`}>{out ? <PackageX className="h-4 w-4" /> : `${left} left`}</span>
              </div>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
