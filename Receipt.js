import { useEffect, useState } from 'react';
import { Printer, Plus, Gift } from 'lucide-react';
import { useStore } from '../../store';
import { CREDIT, RC_FONT, curOf, money, lineTotal, printReceipt, salePays } from '../../lib/pos';
import { ddmmyyyy, num } from '../../lib/payroll';
import { Btn } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';

const Row = ({ l, v, b }) => <div className={`flex justify-between gap-2 ${b ? 'font-bold' : ''}`}><span>{l}</span><span>{v}</span></div>;
const stamp = (rec) => `${ddmmyyyy(rec.day)} ${new Date(rec.at).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}`;

export function ReceiptHead({ branchId }) {
  const { data } = useStore();
  const branch = data.branches.find((b) => b.id === branchId);
  return (
    <div className="text-center">
      {data.company.logo && data.pos.receipt_logo !== false && <img src={data.company.logo} alt="" className="h-12 mx-auto mb-1 object-contain" data-testid="receipt-logo" />}
      <div className="font-bold text-[13px]">{data.company.name}</div>
      {branch && <div>{branch.name}{branch.address ? ` · ${branch.address}` : ''}</div>}
      <div>{data.company.tel}</div>
      {data.pos.printer?.header && <div className="whitespace-pre-line mt-1" data-testid="receipt-header-text">{data.pos.printer.header}</div>}
    </div>
  );
}

export function ReceiptDoc({ sale, gift }) {
  const { data } = useStore();
  const cur = curOf(data.pos, sale.currency);
  const payCur = curOf(data.pos, sale.pay_currency);
  const pays = salePays(sale);
  return (
    <div id="receiptArea" className="receipt-doc" style={{ fontSize: RC_FONT[data.pos.printer?.font] }} data-testid="receipt-doc">
      <ReceiptHead branchId={sale.branch_id} />
      <div className="rc-rule" />
      {gift && <div className="text-center font-bold tracking-[0.3em] my-1" data-testid="gift-receipt-title">GIFT RECEIPT</div>}
      <Row l={`Receipt ${sale.no}`} v={stamp(sale)} />
      {!gift && <Row l="Cashier" v={sale.cashier_name} />}
      {sale.status === 'void' && <div className="text-center font-bold my-1">*** VOIDED ***</div>}
      <div className="rc-rule" />
      {sale.items.map((i, n) => (
        <div key={n} className="mb-1">
          {gift ? <Row l={i.name} v={`× ${i.qty}`} /> : (
            <>
              <div>{i.name}</div>
              <Row l={`  ${i.qty} × ${money(i.price, cur)}`} v={money(lineTotal(i) + num(i.disc), cur)} />
              {num(i.promo_amt) > 0 && <Row l={`  Offer: ${i.promo}`} v={`-${money(i.promo_amt, cur)}`} />}
              {num(i.disc) - num(i.promo_amt) > 0.004 && <Row l="  Item discount" v={`-${money(num(i.disc) - num(i.promo_amt), cur)}`} />}
            </>
          )}
        </div>
      ))}
      <div className="rc-rule" />
      {gift ? (
        <div className="text-center">A gift for you, chosen with care.<br />Exchange within 7 days with this receipt.</div>
      ) : (
        <>
          <Row l="Subtotal" v={money(sale.subtotal, cur)} />
          {sale.discount > 0 && <Row l={`Discount${sale.disc_label ? ` (${sale.disc_label})` : ''}`} v={`-${money(sale.discount, cur)}`} />}
          {sale.points_discount > 0 && <Row l={`Points used (${sale.points_used})`} v={`-${money(sale.points_discount, cur)}`} />}
          <Row l="TOTAL" v={money(sale.total, cur)} b />
          {sale.pay_currency !== sale.currency && <Row l={`Due in ${payCur.code}`} v={money(sale.pay_amount, payCur)} />}
          <div className="rc-rule" />
          {pays.map((p, n) => <Row key={n} l={`Paid · ${p.method}`} v={money(p.amount, payCur)} />)}
          {sale.account_name && <Row l="On account of" v={sale.account_name} />}
          {sale.change > 0 && <Row l="Cash given" v={money(sale.tendered - pays.filter((p) => p.method !== 'Cash').reduce((t, p) => t + p.amount, 0), payCur)} />}
          {pays.some((p) => p.method === 'Cash') && <Row l="Change" v={money(sale.change, payCur)} />}
          {sale.ref && <Row l="Ref" v={sale.ref} />}
        </>
      )}
      <div className="rc-rule" />
      {sale.customer_id && !gift && (
        <>
          <Row l="Member" v={sale.customer_name} />
          <Row l="Points earned" v={`+${sale.points_earned}`} />
          <Row l="Points balance" v={sale.points_balance} />
          <div className="rc-rule" />
        </>
      )}
      <div className="text-center">{data.pos.receipt_footer}</div>
      <div className="text-center mt-2 text-[8px] tracking-widest opacity-60">POWERED BY NEXORA</div>
    </div>
  );
}

export function RefundDoc({ refund }) {
  const { data } = useStore();
  const cur = curOf(data.pos, refund.currency);
  return (
    <div id="receiptArea" className="receipt-doc" style={{ fontSize: RC_FONT[data.pos.printer?.font] }} data-testid="refund-doc">
      <ReceiptHead branchId={refund.branch_id} />
      <div className="rc-rule" />
      <div className="text-center font-bold tracking-[0.2em] my-1">{refund.method === CREDIT ? 'EXCHANGE SLIP' : 'REFUND SLIP'}</div>
      <Row l={refund.no} v={stamp(refund)} />
      <Row l="Original receipt" v={refund.sale_no} />
      <Row l="Cashier" v={refund.cashier_name} />
      {refund.approved_by && <Row l="Approved by" v={refund.approved_by} />}
      <div className="rc-rule" />
      {refund.items.map((i, n) => <Row key={n} l={`${i.name} × ${i.qty}`} v={money(i.amount, cur)} />)}
      <div className="rc-rule" />
      <Row l={refund.method === CREDIT ? 'Credit for new items' : `Refunded · ${refund.method}`} v={money(refund.amount, cur)} b />
      {refund.reason && <div className="mt-1">Reason: {refund.reason}</div>}
    </div>
  );
}

export function ReceiptDialog({ sale, refund, onClose, newSale }) {
  const { data } = useStore();
  const [gift, setGift] = useState(false);
  const auto = newSale && data.pos.printer?.auto;
  useEffect(() => {
    if (!auto) return undefined;
    const t = setTimeout(() => printReceipt('receiptArea'), 400);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm max-h-[92vh] overflow-y-auto" data-testid="receipt-dialog">
        <DialogHeader><DialogTitle className="font-display">{refund ? `Slip ${refund.no}` : newSale ? 'Sale complete' : `Receipt ${sale.no}`}</DialogTitle></DialogHeader>
        {newSale && sale.change > 0 && (
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-center" data-testid="receipt-change-banner">
            <div className="text-xs font-semibold text-emerald-800">Give change</div>
            <div className="font-mono text-2xl font-bold text-emerald-800">{sale.change.toFixed(2)} {sale.pay_currency}</div>
          </div>
        )}
        <div className="rounded-xl border border-slate-200 p-1 bg-white">{refund ? <RefundDoc refund={refund} /> : <ReceiptDoc sale={sale} gift={gift} />}</div>
        <div className="flex flex-wrap justify-end gap-2">
          {!refund && (
            <Btn variant={gift ? 'primary' : 'ghost'} icon={Gift} onClick={() => setGift(!gift)} data-testid="receipt-gift-toggle">{gift ? 'Gift receipt on' : 'Gift receipt'}</Btn>
          )}
          <Btn variant="outline" icon={Printer} onClick={() => printReceipt('receiptArea')} data-testid="receipt-print-button">Print / PDF</Btn>
          <Btn icon={newSale ? Plus : undefined} onClick={onClose} data-testid="receipt-close-button">{newSale ? 'New sale' : 'Close'}</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
