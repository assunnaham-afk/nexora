import { useState } from 'react';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { useStore } from '../store';
import { num, RMfmt } from '../lib/payroll';
import { round2 } from '../lib/finance';
import { stockOf } from '../lib/pos';
import { logAct } from '../lib/activity';
import { Btn, Field, MoneyInput, Select, TextInput, Th, Td, EmptyRow } from './kit';
import { Pager, usePaged } from './Pager';

const ACTIONS = [
  ['price', 'Set selling price', 'num'], ['price_pct', 'Change selling price by %', 'num'], ['cost', 'Set cost price', 'num'],
  ['category', 'Set category', 'text'], ['status', 'Set status', 'status'], ['low_stock', 'Set low-stock alert', 'num'], ['supplier_id', 'Set supplier', 'supplier'],
];

export function BulkProducts({ testid = 'bulk' }) {
  const { data, update } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [branch, setBranch] = useState('');
  const [sel, setSel] = useState([]);
  const [act, setAct] = useState('price');
  const [val, setVal] = useState('');
  const cats = [...new Set(data.products.map((p) => p.category).filter(Boolean))].sort();
  const ql = q.trim().toLowerCase();
  const list = data.products.filter((p) => (!cat || p.category === cat) && (!branch || (p.stock && branch in p.stock)) && (!ql || [p.name, p.sku, p.category].some((x) => String(x || '').toLowerCase().includes(ql))));
  const pg = usePaged(list, 15, [q, cat, branch].join('|'));
  const allOn = list.length > 0 && list.every((p) => sel.includes(p.id));
  const flip = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const type = ACTIONS.find((a) => a[0] === act)[2];
  const qty = (p) => (branch ? stockOf(p, branch) : round2(Object.values(p.stock || {}).reduce((s, v) => s + num(v), 0)));

  const apply = () => {
    if (!sel.length) { toast.error('Tick at least one product'); return; }
    if (type === 'num' && (val === '' || !Number.isFinite(Number(val)))) { toast.error('Enter a number'); return; }
    if ((act === 'price' && !(num(val) > 0)) || (act !== 'price_pct' && type === 'num' && num(val) < 0)) { toast.error('Enter a value above 0'); return; }
    if (act === 'price_pct' && num(val) <= -100) { toast.error('Percent must be above -100'); return; }
    if (type !== 'num' && act !== 'supplier_id' && !String(val).trim()) { toast.error('Choose or enter a value'); return; }
    const label = ACTIONS.find((a) => a[0] === act)[1];
    update((d) => {
      d.products.filter((p) => sel.includes(p.id)).forEach((p) => {
        if (act === 'price_pct') p.price = round2(num(p.price) * (1 + num(val) / 100));
        else p[act] = type === 'num' ? round2(val) : String(val).trim();
        p.updated_at = new Date().toISOString();
      });
      logAct(d, 'Bulk edit', `${label}${act === 'supplier_id' ? '' : ` → ${val}${act === 'price_pct' ? '%' : ''}`} on ${sel.length} product(s)`);
      return d;
    });
    toast.success(`${label} applied to ${sel.length} product(s)`);
    setSel([]);
    setVal('');
  };

  return (
    <div data-testid={testid}>
      <div className="flex flex-wrap items-end gap-3 mb-3">
        <Field label="Search" className="flex-1 min-w-[200px]"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><TextInput className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, barcode or category…" data-testid={`${testid}-search`} /></div></Field>
        {cats.length > 0 && <Field label="Category" className="w-40"><Select value={cat} onChange={(e) => setCat(e.target.value)} data-testid={`${testid}-category`}><option value="">All</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select></Field>}
        <Field label="Branch" className="w-44"><Select value={branch} onChange={(e) => setBranch(e.target.value)} data-testid={`${testid}-branch`}><option value="">All branches</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
      </div>
      <div className={`flex flex-wrap items-end gap-3 mb-3 rounded-xl border p-3 transition-colors ${sel.length ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200'}`} data-testid={`${testid}-bar`}>
        <span className="text-sm font-bold text-slate-900 self-center" data-testid={`${testid}-count`}>{sel.length} selected</span>
        <Field label="Change" className="w-56"><Select value={act} onChange={(e) => { setAct(e.target.value); setVal(''); }} data-testid={`${testid}-action`}>{ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="New value" className="w-48">
          {type === 'num' && <MoneyInput value={val} onChange={(e) => setVal(e.target.value)} placeholder={act === 'price_pct' ? 'e.g. 10 or -5' : '0.00'} data-testid={`${testid}-value`} />}
          {type === 'text' && <TextInput value={val} onChange={(e) => setVal(e.target.value)} list={`${testid}-cats`} data-testid={`${testid}-value`} />}
          {type === 'status' && <Select value={val} onChange={(e) => setVal(e.target.value)} data-testid={`${testid}-value`}><option value="">— Choose —</option><option>Active</option><option>Inactive</option></Select>}
          {type === 'supplier' && <Select value={val} onChange={(e) => setVal(e.target.value)} data-testid={`${testid}-value`}><option value="">— None —</option>{data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
        </Field>
        <datalist id={`${testid}-cats`}>{cats.map((c) => <option key={c} value={c} />)}</datalist>
        <Btn onClick={apply} disabled={!sel.length} data-testid={`${testid}-apply`}>Apply to {sel.length || ''} selected</Btn>
        {sel.length > 0 && <Btn variant="ghost" onClick={() => setSel([])} data-testid={`${testid}-clear`}>Clear</Btn>}
      </div>
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid={`${testid}-table`}>
            <thead><tr>
              <Th><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? sel.filter((id) => !list.some((p) => p.id === id)) : [...new Set([...sel, ...list.map((p) => p.id)])])} className="h-4 w-4 accent-blue-600" data-testid={`${testid}-all`} /></Th>
              <Th>Product</Th><Th>Category</Th><Th right>Price</Th><Th right>Cost</Th><Th right>{branch ? 'Stock here' : 'Stock (all)'}</Th><Th right>Value at cost</Th><Th>Status</Th>
            </tr></thead>
            <tbody>
              {list.length === 0 && <EmptyRow cols={8} text="No products match" />}
              {pg.rows.map((p) => (
                <tr key={p.id} className={sel.includes(p.id) ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'} data-testid={`${testid}-row-${p.id}`}>
                  <Td><input type="checkbox" checked={sel.includes(p.id)} onChange={() => flip(p.id)} className="h-4 w-4 accent-blue-600" data-testid={`${testid}-check-${p.id}`} /></Td>
                  <Td className="font-semibold text-slate-900">{p.name}{p.sku && <span className="block text-[11px] font-mono text-slate-400">{p.sku}</span>}</Td>
                  <Td>{p.category || '—'}</Td><Td right mono data-testid={`${testid}-price-${p.id}`}>{RMfmt(p.price)}</Td><Td right mono>{RMfmt(p.cost)}</Td>
                  <Td right mono>{qty(p)}</Td><Td right mono>{RMfmt(Math.max(0, qty(p)) * num(p.cost))}</Td>
                  <Td><span className={`text-xs font-semibold ${p.status === 'Inactive' ? 'text-slate-400' : 'text-emerald-700'}`}>{p.status || 'Active'}</span></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager pg={pg} testid={`${testid}-pager`} />
      </div>
    </div>
  );
}
