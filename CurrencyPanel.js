import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2, Save } from 'lucide-react';
import { useStore } from '../../store';
import { num } from '../../lib/payroll';
import { Panel, Btn, Field, TextInput, Select, Th, Td } from '../kit';
import { curOf } from '../../lib/pos';

export function CurrencyPanel() {
  const { data, update } = useStore();
  const [pos, setPos] = useState(data.pos);
  const [n, setN] = useState({ code: '', symbol: '', rate: '' });
  const base = curOf(data.pos, data.pos.currency);
  const setCur = (i, k, v) => setPos({ ...pos, currencies: pos.currencies.map((c, j) => (j === i ? { ...c, [k]: v } : c)) });
  const setLoy = (patch) => setPos({ ...pos, loyalty: { ...pos.loyalty, ...patch } });

  const add = () => {
    const code = n.code.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) { toast.error('Currency code must be 3 letters, e.g. USD'); return; }
    if (pos.currencies.some((c) => c.code === code)) { toast.error(`${code} is already in the list`); return; }
    if (!(num(n.rate) > 0)) { toast.error(`Enter how many ${base.symbol} one unit is worth`); return; }
    setPos({ ...pos, currencies: [...pos.currencies, { code, symbol: n.symbol.trim() || code, rate: num(n.rate) }] });
    setN({ code: '', symbol: '', rate: '' });
  };
  const del = (c) => {
    if (c.code === pos.currency || c.code === data.pos.currency) { toast.error('Choose and save a different system currency first'); return; }
    setPos({ ...pos, currencies: pos.currencies.filter((x) => x.code !== c.code) });
  };
  const save = () => {
    if (pos.currencies.some((c) => !(num(c.rate) > 0))) { toast.error('Every rate must be more than 0'); return; }
    if (!(num(pos.expiry_days) >= 1)) { toast.error('Expiry alert days must be at least 1'); return; }
    if (num(pos.loyalty.earn_per_rm) < 0 || !(num(pos.loyalty.redeem_points) >= 1) || num(pos.loyalty.redeem_value) < 0) { toast.error('Check the loyalty numbers'); return; }
    const changed = pos.currency !== data.pos.currency;
    const next = curOf(pos, pos.currency);
    if (changed && !window.confirm(`Switch the whole system to ${next.code} (${next.symbol})? POS, finance dashboard, payroll and reports will all show ${next.symbol}. Amounts already saved keep their numbers — only the symbol changes. Exchange rates will be re-based to ${next.code}.`)) return;
    const f = changed ? num(next.rate) : 1;
    const currencies = pos.currencies.map((c) => ({ ...c, rate: c.code === pos.currency ? 1 : Math.round((num(c.rate) / f) * 1e6) / 1e6 }));
    update((d) => { d.pos = { ...pos, printer: d.pos.printer, receipt_footer: d.pos.receipt_footer, receipt_logo: d.pos.receipt_logo, expiry_days: num(pos.expiry_days), loyalty: { enabled: !!pos.loyalty.enabled, earn_per_rm: num(pos.loyalty.earn_per_rm), redeem_points: num(pos.loyalty.redeem_points), redeem_value: num(pos.loyalty.redeem_value) }, currencies }; return d; });
    setPos((p) => ({ ...p, currencies }));
    toast.success(changed ? `System currency is now ${next.code}` : 'POS settings saved');
  };

  return (
    <Panel className="p-6 fade-up" style={{ animationDelay: '60ms' }} data-testid="currency-panel">
      <h2 className="font-display text-base font-bold text-slate-900">System currency & POS</h2>
      <p className="text-xs text-slate-500 mt-1 mb-5">The system currency is used everywhere — POS, finance dashboard, payroll and reports. Customers can also pay at the POS in any other currency below.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="System currency">
          <Select value={pos.currency} onChange={(e) => setPos({ ...pos, currency: e.target.value })} data-testid="pos-currency-select">
            {pos.currencies.map((c) => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"><input type="checkbox" checked={pos.refund_needs_admin !== false} onChange={(e) => setPos({ ...pos, refund_needs_admin: e.target.checked })} className="h-4 w-4 accent-blue-600" data-testid="refund-needs-admin-checkbox" />Cashier refunds need an admin PIN</label>
        <Field label="Expiry alert (days before)"><TextInput type="number" min="1" value={pos.expiry_days} onChange={(e) => setPos({ ...pos, expiry_days: e.target.value })} data-testid="expiry-days-input" /></Field>
        <div className="sm:col-span-2 rounded-xl border border-slate-200 p-4 space-y-3" data-testid="loyalty-settings">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer"><input type="checkbox" checked={pos.loyalty.enabled} onChange={(e) => setLoy({ enabled: e.target.checked })} className="h-4 w-4 accent-blue-600" data-testid="loyalty-enabled-checkbox" />Loyalty points</label>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Points per RM 1"><TextInput type="number" min="0" step="0.1" value={pos.loyalty.earn_per_rm} onChange={(e) => setLoy({ earn_per_rm: e.target.value })} data-testid="loyalty-earn-input" /></Field>
            <Field label="Points to redeem"><TextInput type="number" min="1" value={pos.loyalty.redeem_points} onChange={(e) => setLoy({ redeem_points: e.target.value })} data-testid="loyalty-redeem-points-input" /></Field>
            <Field label="…worth RM"><TextInput type="number" min="0" step="0.01" value={pos.loyalty.redeem_value} onChange={(e) => setLoy({ redeem_value: e.target.value })} data-testid="loyalty-redeem-value-input" /></Field>
          </div>
        </div>
      </div>
      <div className="mt-5 rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full" data-testid="currency-table">
          <thead><tr><Th>Code</Th><Th>Symbol</Th><Th right>1 unit = RM</Th><Th right> </Th></tr></thead>
          <tbody>
            {pos.currencies.map((c, i) => (
              <tr key={c.code} data-testid={`currency-row-${c.code}`}>
                <Td mono className="font-bold text-slate-900">{c.code}</Td>
                <Td><TextInput value={c.symbol} onChange={(e) => setCur(i, 'symbol', e.target.value)} className="h-8 w-20" data-testid={`currency-symbol-${c.code}`} /></Td>
                <Td right>{c.code === data.pos.currency ? <span className="font-mono text-slate-500">1.0000 (base)</span> : <TextInput type="number" step="0.0001" value={c.rate} onChange={(e) => setCur(i, 'rate', e.target.value)} className="h-8 w-28 ml-auto text-right font-mono" data-testid={`currency-rate-${c.code}`} />}</Td>
                <Td right>{c.code !== data.pos.currency && <button type="button" onClick={() => del(c)} className="text-slate-400 hover:text-rose-600" data-testid={`currency-delete-${c.code}`}><Trash2 className="h-4 w-4" /></button>}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid grid-cols-3 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
        <Field label="Code"><TextInput value={n.code} onChange={(e) => setN({ ...n, code: e.target.value })} placeholder="USD" maxLength={3} data-testid="new-currency-code" /></Field>
        <Field label="Symbol"><TextInput value={n.symbol} onChange={(e) => setN({ ...n, symbol: e.target.value })} placeholder="$" data-testid="new-currency-symbol" /></Field>
        <Field label="1 unit = RM"><TextInput type="number" step="0.0001" value={n.rate} onChange={(e) => setN({ ...n, rate: e.target.value })} placeholder="4.70" data-testid="new-currency-rate" /></Field>
        <Btn variant="outline" icon={Plus} onClick={add} className="col-span-3 sm:col-span-1" data-testid="add-currency-button">Add</Btn>
      </div>
      <div className="mt-6"><Btn icon={Save} onClick={save} data-testid="save-pos-settings-button">Save POS settings</Btn></div>
    </Panel>
  );
}
