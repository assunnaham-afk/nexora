import { useState } from 'react';
import { toast } from 'sonner';
import { Printer } from 'lucide-react';
import { useStore } from '../../store';
import { num } from '../../lib/payroll';
import { DEFAULT_POS, printReceipt } from '../../lib/pos';
import { Panel, Btn, Field, Select, TextArea, TextInput } from '../kit';
import { ReceiptHead } from '../pos/Receipt';

const PAPERS = [['58', '58 mm roll'], ['80', '80 mm roll'], ['a4', 'A4 page']];

export function PrinterPanel() {
  const { data, update } = useStore();
  const [p, setP] = useState({ ...DEFAULT_POS.printer, ...data.pos.printer, footer: data.pos.receipt_footer, logo: data.pos.receipt_logo !== false });
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const save = () => {
    const copies = parseInt(p.copies, 10);
    if (!(copies >= 1 && copies <= 5)) { toast.error('Copies must be between 1 and 5'); return; }
    update((d) => {
      d.pos.printer = { paper: p.paper, auto: !!p.auto, copies, font: p.font, header: p.header.trim(), wa_cc: String(p.wa_cc || '').replace(/\D/g, '') || '60' };
      d.pos.receipt_footer = p.footer;
      d.pos.receipt_logo = p.logo;
      return d;
    });
    toast.success('Printer settings saved');
  };
  return (
    <Panel className="p-6 fade-up" style={{ animationDelay: '90ms' }} data-testid="printer-panel">
      <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2"><Printer className="h-4 w-4 text-emerald-700" />Printer settings</h2>
      <p className="text-xs text-slate-500 mt-1 mb-5">Used for receipts, refund slips and booking slips. Choose your printer in the print window that opens.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field label="Paper size"><Select value={p.paper} onChange={set('paper')} data-testid="printer-paper-select">{PAPERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label="Copies"><TextInput type="number" min="1" max="5" value={p.copies} onChange={set('copies')} data-testid="printer-copies-input" /></Field>
        <Field label="Font size"><Select value={p.font} onChange={set('font')} data-testid="printer-font-select"><option value="small">Small</option><option value="normal">Normal</option><option value="large">Large</option></Select></Field>
        <Field label="WhatsApp country code" hint="Added to phone numbers starting with 0, e.g. 60 for Malaysia"><TextInput inputMode="numeric" value={p.wa_cc} onChange={set('wa_cc')} data-testid="printer-wa-cc-input" /></Field>
      </div>
      <div className="grid grid-cols-1 gap-4 mt-4">
        <Field label="Receipt header text" hint="Shown under the shop name, e.g. SST no. or opening hours"><TextArea rows={2} value={p.header} onChange={set('header')} data-testid="printer-header-input" /></Field>
        <Field label="Receipt footer"><TextInput value={p.footer} onChange={set('footer')} data-testid="receipt-footer-input" /></Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"><input type="checkbox" checked={p.logo} onChange={(e) => setP({ ...p, logo: e.target.checked })} className="h-4 w-4 accent-blue-600" data-testid="receipt-logo-checkbox" />Print company logo on receipts</label>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"><input type="checkbox" checked={!!p.auto} onChange={(e) => setP({ ...p, auto: e.target.checked })} className="h-4 w-4 accent-blue-600" data-testid="printer-auto-checkbox" />Print the receipt automatically after each sale</label>
      </div>
      <div className="hidden">
        <div id="printerTest" className="receipt-doc"><ReceiptHead branchId={data.branches[0]?.id} /><div className="rc-rule" /><div className="text-center font-bold">TEST PRINT</div><div className="text-center">Paper {PAPERS.find((x) => x[0] === p.paper)?.[1]} · {num(p.copies)} cop{num(p.copies) === 1 ? 'y' : 'ies'}</div><div className="rc-rule" /><div className="text-center">{p.footer}</div></div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" icon={Printer} onClick={() => printReceipt('printerTest')} data-testid="printer-test-button">Test print (saved settings)</Btn>
        <Btn onClick={save} data-testid="printer-save-button">Save printer settings</Btn>
      </div>
    </Panel>
  );
}
