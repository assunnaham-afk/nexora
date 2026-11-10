import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, ShoppingCart, Tag, BadgePercent, PauseCircle, ListRestart, CalendarClock } from 'lucide-react';
import { money, lineGross, lineDisc, lineTotal } from '../../lib/pos';
import { Panel, Btn, MoneyInput } from '../kit';

function QtyInput({ id, qty, setQty }) {
  const [v, setV] = useState(String(qty));
  useEffect(() => setV(String(qty)), [qty]);
  const commit = (s) => {
    const n = parseInt(s, 10);
    if (n > 0) setQty(id, n);
  };
  return (
    <input type="number" inputMode="numeric" min="1" step="1" value={v}
      onChange={(e) => { setV(e.target.value); commit(e.target.value); }}
      onBlur={() => setV(String(qty))} onFocus={(e) => e.target.select()}
      className="w-12 h-7 rounded-lg border border-slate-200 bg-white text-center font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      data-testid={`cart-qty-${id}`} aria-label="Quantity" />
  );
}

export function DiscountInput({ value, onChange, cur, testid }) {
  const d = value || { type: 'amt', value: '' };
  return (
    <div className="flex items-center gap-1">
      <div className="flex rounded-lg border border-slate-200 overflow-hidden text-[11px] font-bold">
        {[['amt', cur.symbol || cur.code], ['pct', '%']].map(([t, l]) => (
          <button key={t} type="button" onClick={() => onChange({ ...d, type: t })} className={`px-2 h-8 transition-colors ${d.type === t ? 'bg-[#0a1a3f] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`} data-testid={`${testid}-type-${t}`}>{l}</button>
        ))}
      </div>
      <MoneyInput min="0" value={d.value} onChange={(e) => onChange({ ...d, value: e.target.value })} className="h-8 w-24" placeholder="0" data-testid={`${testid}-input`} />
    </div>
  );
}

function CartLine({ l, setQty, setLineDisc, remove, cur }) {
  const [open, setOpen] = useState(!!l.d?.value);
  const disc = lineDisc(l);
  return (
    <div className="py-3" data-testid={`cart-line-${l.product_id}`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-slate-900 leading-snug break-words">{l.name}</div>
          <div className="text-xs font-mono text-slate-500">{money(l.price, cur)} each</div>
          {l.promo && <div className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-semibold text-emerald-700" data-testid={`cart-promo-${l.product_id}`}><BadgePercent className="h-3 w-3" />{l.promo.name} · -{money(l.promo.amt, cur)}</div>}
        </div>
        <div className="w-24 text-right shrink-0">
          {disc > 0 && <div className="text-[11px] font-mono text-slate-400 line-through">{money(lineGross(l), cur)}</div>}
          <div className="font-mono text-sm font-bold text-slate-900" data-testid={`cart-line-total-${l.product_id}`}>{money(lineTotal(l), cur)}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setQty(l.product_id, l.qty - 1)} className="h-7 w-7 grid place-items-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200" data-testid={`cart-dec-${l.product_id}`}><Minus className="h-3.5 w-3.5" /></button>
          <QtyInput id={l.product_id} qty={l.qty} setQty={setQty} />
          <button type="button" onClick={() => setQty(l.product_id, l.qty + 1)} className="h-7 w-7 grid place-items-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200" data-testid={`cart-inc-${l.product_id}`}><Plus className="h-3.5 w-3.5" /></button>
        </div>
        <div className="flex-1" />
        <button type="button" onClick={() => setOpen(!open)} title="Item discount" className={`${open || disc > 0 ? 'text-emerald-700' : 'text-slate-300'} hover:text-emerald-700`} data-testid={`cart-disc-toggle-${l.product_id}`}><Tag className="h-4 w-4" /></button>
        <button type="button" onClick={() => remove(l.product_id)} className="text-slate-300 hover:text-rose-600" data-testid={`cart-remove-${l.product_id}`}><Trash2 className="h-4 w-4" /></button>
      </div>
      {open && (
        <div className="flex items-center justify-end gap-2 mt-2 text-xs text-slate-500">
          Item discount <DiscountInput value={l.d} onChange={(d) => setLineDisc(l.product_id, d)} cur={cur} testid={`cart-disc-${l.product_id}`} />
        </div>
      )}
    </div>
  );
}

export function CartPanel({ lines, setQty, setLineDisc, remove, clear, discount, setDiscount, totals, cur, onPay, customerSlot, onHold, onBook, heldCount = 0, onShowHeld }) {
  return (
    <Panel className="flex flex-col fade-up lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]" style={{ animationDelay: '60ms' }} data-testid="pos-cart">
      <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2 font-display font-bold text-slate-900"><ShoppingCart className="h-4 w-4 text-emerald-700" /> Current sale</div>
        <div className="flex items-center gap-1.5">
          {onShowHeld && (
            <button type="button" onClick={onShowHeld} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition-colors" data-testid="pos-held-button">
              <ListRestart className="h-3.5 w-3.5" />Held{heldCount > 0 && <span className="ml-0.5 h-4 min-w-4 px-1 grid place-items-center rounded-full bg-emerald-600 text-white text-[10px]" data-testid="pos-held-count">{heldCount}</span>}
            </button>
          )}
          {onHold && lines.length > 0 && (
            <button type="button" onClick={onHold} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors" data-testid="pos-hold-button"><PauseCircle className="h-3.5 w-3.5" />Hold</button>
          )}
          {onBook && lines.length > 0 && (
            <button type="button" onClick={onBook} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-amber-50 text-[11px] font-bold text-amber-800 hover:bg-amber-100 transition-colors" data-testid="pos-book-button"><CalendarClock className="h-3.5 w-3.5" />Book</button>
          )}
          {lines.length > 0 && <button type="button" onClick={clear} className="text-xs font-semibold text-slate-400 hover:text-rose-600 ml-1" data-testid="pos-clear-cart">Clear</button>}
        </div>
      </div>
      {customerSlot}
      <div className="flex-1 overflow-y-auto px-5 divide-y divide-slate-100 min-h-[120px]">
        {lines.length === 0 && <div className="py-12 text-center text-sm text-slate-400" data-testid="pos-cart-empty">Tap a product to add it</div>}
        {lines.map((l) => <CartLine key={l.product_id} l={l} setQty={setQty} setLineDisc={setLineDisc} remove={remove} cur={cur} />)}
      </div>
      <div className="border-t border-slate-100 px-5 py-4 space-y-2 text-sm">
        {totals.item_discount > 0 && <div className="flex justify-between text-slate-500"><span>Item discounts</span><span className="font-mono" data-testid="pos-item-discount">-{money(totals.item_discount, cur)}</span></div>}
        <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono" data-testid="pos-subtotal">{money(totals.subtotal, cur)}</span></div>
        <div className="flex justify-between items-center text-slate-600">
          <span>Sale discount</span>
          <DiscountInput value={discount} onChange={setDiscount} cur={cur} testid="pos-discount" />
        </div>
        {totals.discount > 0 && <div className="flex justify-between text-slate-500"><span /><span className="font-mono text-xs" data-testid="pos-discount-amount">-{money(totals.discount, cur)}</span></div>}
        {totals.points_discount > 0 && <div className="flex justify-between text-emerald-700"><span>Loyalty points</span><span className="font-mono" data-testid="pos-points-discount">-{money(totals.points_discount, cur)}</span></div>}
        <div className="flex justify-between items-end pt-2">
          <span className="font-semibold text-slate-900">Total</span>
          <span className="font-mono text-3xl font-bold text-slate-900" data-testid="pos-total">{money(totals.total, cur)}</span>
        </div>
        <Btn onClick={onPay} disabled={!lines.length || (totals.total <= 0 && !(totals.points_discount > 0))} className="w-full h-12 text-base mt-2" data-testid="pos-pay-button">Take payment</Btn>
      </div>
    </Panel>
  );
}
