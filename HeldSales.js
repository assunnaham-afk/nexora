import { Play, Trash2 } from 'lucide-react';
import { money } from '../../lib/pos';
import { Btn } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export function HeldSalesDialog({ held, cur, onResume, onDelete, onClose }) {
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto" data-testid="held-sales-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">Sales on hold</DialogTitle>
          <DialogDescription>Pick one to continue. Anything in the current cart is put on hold first.</DialogDescription>
        </DialogHeader>
        {held.length === 0 && <div className="py-10 text-center text-sm text-slate-400" data-testid="held-sales-empty">No sales on hold</div>}
        <div className="divide-y divide-slate-100">
          {held.map((h) => (
            <div key={h.id} className="flex items-center gap-3 py-3" data-testid={`held-sale-${h.id}`}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 truncate">{h.label}</div>
                <div className="text-xs text-slate-500">{h.lines.reduce((s, l) => s + l.qty, 0)} item(s) · {h.cashier_name} · {new Date(h.at).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900">{money(h.total, cur)}</span>
              <Btn size="sm" icon={Play} onClick={() => onResume(h)} data-testid={`held-resume-${h.id}`}>Resume</Btn>
              <button type="button" onClick={() => onDelete(h)} className="text-slate-400 hover:text-rose-600" title="Discard" data-testid={`held-delete-${h.id}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
