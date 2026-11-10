import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { num, RMfmt, todayISO, CUR } from '../lib/payroll';
import { PAY_METHODS, round2, uid, termDays, addDays } from '../lib/finance';
import { adjustStock, nextNo, stockOf } from '../lib/pos';
import { ProductSearch, addPicked } from './ProductSearch';
import { Btn, Field, MoneyInput, Select, TextInput, TextArea, Th, Td } from './kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';

const blankLine = () => ({ key: uid('L'), product_id: '', qty: '1', unit_cost: '', expiry: '' });

function ItemLines({ lines, setLines, products }) {
  const setL = (i, k, v) => setLines(lines.map((l, j) => {
    if (j !== i) return l;
    const n = { ...l, [k]: v };
    if (k === 'product_id' && !l.unit_cost) n.unit_cost = String(products.find((p) => p.id === v)?.cost || '');
    return n;
  }));
  return (
    <div className="sm:col-span-2 rounded-xl border border-slate-200 overflow-x-auto">
      <table className="w-full min-w-[680px]">
        <thead><tr><Th>Product</Th><Th right>Qty</Th><Th right>Unit cost (RM)</Th><Th>Expiry date</Th><Th right>Line total</Th><Th right> </Th></tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={l.key} data-testid={`grn-line-${i}`}>
              <Td><Select value={l.product_id} onChange={(e) => setL(i, 'product_id', e.target.value)} className="h-9 min-w-[180px]" data-testid={`grn-line-product-${i}`}><option value="">— Product —</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Td>
              <Td right><MoneyInput step="1" min="0" value={l.qty} onChange={(e) => setL(i, 'qty', e.target.value)} className="h-9 w-20 ml-auto" data-testid={`grn-line-qty-${i}`} /></Td>
              <Td right><MoneyInput min="0" value={l.unit_cost} onChange={(e) => setL(i, 'unit_cost', e.target.value)} className="h-9 w-28 ml-auto" data-testid={`grn-line-cost-${i}`} /></Td>
              <Td><TextInput type="date" value={l.expiry} onChange={(e) => setL(i, 'expiry', e.target.value)} className="h-9 w-36" data-testid={`grn-line-expiry-${i}`} /></Td>
              <Td right mono className="font-semibold">{RMfmt(num(l.qty) * num(l.unit_cost))}</Td>
              <Td right>{lines.length > 1 && <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600" data-testid={`grn-line-remove-${i}`}><Trash2 className="h-4 w-4" /></button>}</Td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="px-4 py-2 border-t border-slate-100"><Btn size="sm" variant="ghost" icon={Plus} onClick={() => setLines([...lines, blankLine()])} data-testid="grn-add-line">Add item</Btn></div>
    </div>
  );
}

export function PurchaseDialog({ onClose }) {
  const { data, update } = useStore();
  const [f, setF] = useState({ branch_id: data.branches.length === 1 ? data.branches[0].id : '', supplier_id: '', date: todayISO(), due_date: '', invoice_no: '', paid: '0', method: 'Online Transfer', pay_ref: '', remarks: '' });
  const [lines, setLines] = useState([blankLine()]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const terms = (sid) => termDays(data.suppliers.find((s) => s.id === sid)?.payment_terms);
  const withDue = (n) => ({ ...n, due_date: terms(n.supplier_id) && n.date ? addDays(n.date, terms(n.supplier_id)) : n.due_date });
  const setDue = (k) => (e) => setF(withDue({ ...f, [k]: e.target.value }));
  const products = data.products.filter((p) => p.status !== 'Inactive');
  const total = round2(lines.reduce((s, l) => s + num(l.qty) * num(l.unit_cost), 0));

  const save = () => {
    const items = lines.filter((l) => l.product_id);
    if (!f.branch_id) { toast.error('Branch is required'); return; }
    if (!f.supplier_id) { toast.error('Choose the supplier'); return; }
    if (!f.invoice_no.trim()) { toast.error('Supplier invoice no. is required'); return; }
    if (!items.length) { toast.error('Add at least one product'); return; }
    if (items.some((l) => !(num(l.qty) > 0))) { toast.error('Each quantity must be more than 0'); return; }
    if (items.some((l) => l.expiry && l.expiry < f.date)) { toast.error('An expiry date is before the date received'); return; }
    if (!(total > 0)) { toast.error(`Total must be more than ${CUR.symbol} 0`); return; }
    const paid = round2(f.paid);
    if (paid > total) { toast.error('Amount paid cannot be more than the total'); return; }
    if (f.due_date && f.due_date < f.date) { toast.error('Payment due date cannot be before the date received'); return; }
    const sup = data.suppliers.find((s) => s.id === f.supplier_id);
    const id = uid('GR');
    const orderId = uid('SO');
    const no = nextNo(data.purchases, 'GRN');
    const rec = {
      id, no, branch_id: f.branch_id, supplier_id: sup.id, supplier: sup.name, date: f.date, due_date: f.due_date || '', invoice_no: f.invoice_no.trim(), remarks: f.remarks, order_id: orderId, total_amount: total,
      items: items.map((l) => ({ product_id: l.product_id, name: data.products.find((p) => p.id === l.product_id).name, qty: round2(l.qty), unit_cost: round2(l.unit_cost), expiry: l.expiry || '' })),
      created_at: new Date().toISOString(),
    };
    update((d) => {
      d.purchases.push(rec);
      d.supplierOrders.push({
        id: orderId, purchase_id: id, supplier_id: sup.id, branch_id: f.branch_id, supplier: sup.name, invoice_no: rec.invoice_no, order_ref: no, order_date: f.date, due_date: f.due_date || '', total_amount: total, remarks: f.remarks, receipt: null,
        payments: paid > 0 ? [{ id: uid('SP'), date: f.date, amount: paid, method: f.method, ref: f.pay_ref, remarks: 'Paid on delivery', receipt: null }] : [], created_at: rec.created_at,
      });
      rec.items.forEach((l) => { adjustStock(d, l.product_id, f.branch_id, l.qty, l.expiry, no); const p = d.products.find((x) => x.id === l.product_id); if (p) p.cost = l.unit_cost; });
      return d;
    });
    toast.success(`${no} saved — stock added and supplier order created`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="grn-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Record goods received</DialogTitle>
          <DialogDescription>Adds the items to the branch stock and creates a matching order in Supplier Payments.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Branch *"><Select value={f.branch_id} onChange={set('branch_id')} data-testid="grn-branch-select"><option value="">— Select —</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="Supplier *"><Select value={f.supplier_id} onChange={setDue('supplier_id')} data-testid="grn-supplier-select"><option value="">— Select —</option>{data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <Field label="Date received *"><TextInput type="date" value={f.date} onChange={setDue('date')} data-testid="grn-date-input" /></Field>
          <Field label="Supplier invoice no. *"><TextInput value={f.invoice_no} onChange={set('invoice_no')} data-testid="grn-invoice-input" /></Field>
          <Field label="Payment due date" hint={terms(f.supplier_id) ? `From supplier terms: ${terms(f.supplier_id)} days — you can change it` : 'Set payment terms on the supplier to fill this in automatically'}><TextInput type="date" min={f.date} value={f.due_date} onChange={set('due_date')} data-testid="grn-due-input" /></Field>
          <div className="sm:col-span-2"><ProductSearch products={products} onPick={(ps) => setLines((cur) => addPicked(cur.filter((l) => l.product_id), ps, (p) => ({ ...blankLine(), product_id: p.id, unit_cost: String(p.cost || '') })))} stockAt={f.branch_id ? (p) => stockOf(p, f.branch_id) : undefined} testid="grn-product-search" /></div>
          <ItemLines lines={lines} setLines={setLines} products={products} />
          <div className="sm:col-span-2 flex justify-end items-center gap-3 text-sm"><span className="text-slate-500">Total</span><span className="font-mono text-lg font-bold text-slate-900" data-testid="grn-total">{RMfmt(total)}</span></div>
          <div className="sm:col-span-2 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">Payment now (optional)</div>
          <Field label="Amount paid (RM)"><MoneyInput min="0" value={f.paid} onChange={set('paid')} data-testid="grn-paid-input" /></Field>
          <Field label="Payment method"><Select value={f.method} onChange={set('method')} data-testid="grn-method-select">{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</Select></Field>
          <Field label="Payment reference"><TextInput value={f.pay_ref} onChange={set('pay_ref')} data-testid="grn-payref-input" /></Field>
          <Field label="Remarks" className="sm:col-span-2"><TextArea rows={2} value={f.remarks} onChange={set('remarks')} data-testid="grn-remarks-input" /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Btn variant="ghost" onClick={onClose} data-testid="grn-cancel-button">Cancel</Btn>
          <Btn onClick={save} data-testid="grn-save-button">Save & add stock</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
