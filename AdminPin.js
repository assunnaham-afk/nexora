import { useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { useStore, useSession } from '../../store';
import { checkPin } from '../../lib/pin';
import { Btn, Select, TextInput } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';

export function Approval({ value, onChange, testid = 'refund' }) {
  const { data } = useStore();
  const admins = data.users.filter((u) => u.role === 'admin' && u.active !== false);
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3" data-testid={`${testid}-approval`}>
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 mb-2"><ShieldCheck className="h-4 w-4" /> Admin approval needed</div>
      <div className="grid grid-cols-2 gap-2">
        <Select value={value.admin} onChange={(e) => onChange({ ...value, admin: e.target.value })} data-testid={`${testid}-admin-select`}>
          <option value="">— Admin —</option>{admins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        <TextInput type="password" inputMode="numeric" placeholder="Admin PIN" value={value.pin} onChange={(e) => onChange({ ...value, pin: e.target.value.replace(/\D/g, '') })} data-testid={`${testid}-admin-pin`} />
      </div>
    </div>
  );
}

export async function verifyAdmin(data, appr) {
  const admin = data.users.find((u) => u.id === appr.admin && u.role === 'admin');
  if (!admin || !appr.pin) return { ok: false, error: 'An admin must choose their name and enter their PIN' };
  const r = await checkPin(admin, appr.pin);
  return r.ok ? { ok: true, admin } : r;
}

function AdminPinDialog({ text, onApproved, onClose }) {
  const { data } = useStore();
  const [appr, setAppr] = useState({ admin: '', pin: '' });
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const r = await verifyAdmin(data, appr);
    setBusy(false);
    if (!r.ok) { toast.error(r.error); return; }
    onApproved(r.admin.name);
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm" data-testid="admin-pin-dialog">
        <DialogHeader><DialogTitle className="font-display">Admin permission</DialogTitle><DialogDescription>{text}</DialogDescription></DialogHeader>
        <Approval value={appr} onChange={setAppr} testid="guard" />
        <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Cancel</Btn><Btn variant="danger" onClick={go} disabled={busy} data-testid="guard-approve-button">{busy ? 'Checking…' : 'Approve'}</Btn></div>
      </DialogContent>
    </Dialog>
  );
}

export function useAdminGuard() {
  const { user } = useSession();
  const [ask, setAsk] = useState(null);
  const guard = (text, fn) => {
    if (user.role !== 'cashier') { if (window.confirm(text)) fn(user.name); return; }
    setAsk({ text, fn });
  };
  const dialog = ask && <AdminPinDialog text={ask.text} onClose={() => setAsk(null)} onApproved={(name) => { setAsk(null); ask.fn(name); }} />;
  return [guard, dialog];
}
