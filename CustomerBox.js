import { useState } from 'react';
import { toast } from 'sonner';
import { UserRound, X, Star, UserPlus } from 'lucide-react';
import { useStore } from '../../store';
import { uid } from '../../lib/finance';
import { money, normPhone, pointsRM } from '../../lib/pos';
import { Btn, TextInput } from '../kit';

export function CustomerBox({ customerId, setCustomerId, usePoints, setUsePoints, cur, maxPoints = 0, used = 0 }) {
  const { data, update } = useStore();
  const [phone, setPhone] = useState('');
  const [newName, setNewName] = useState(null);
  const c = data.customers.find((x) => x.id === customerId);
  const loyalty = data.pos.loyalty;
  if (!loyalty.enabled) return null;

  const find = () => {
    const ph = normPhone(phone);
    if (ph.length < 6) { toast.error('Enter the customer phone number'); return; }
    const hit = data.customers.find((x) => normPhone(x.phone) === ph);
    if (hit) { setCustomerId(hit.id); setPhone(''); setNewName(null); } else setNewName('');
  };
  const create = () => {
    if (!newName.trim()) { toast.error('Enter the customer name'); return; }
    const rec = { id: uid('CU'), name: newName.trim(), phone: normPhone(phone), points: 0, total_spent: 0, visits: 0, created_at: new Date().toISOString() };
    update((d) => { d.customers.push(rec); return d; });
    setCustomerId(rec.id); setPhone(''); setNewName(null);
    toast.success(`${rec.name} joined loyalty`);
  };

  if (c) {
    const val = pointsRM(used, data.pos) / (Number(cur.rate) || 1);
    return (
      <div className="px-5 py-3 border-b border-slate-100 bg-emerald-50/50" data-testid="pos-customer-box">
        <div className="flex items-center gap-2 text-sm">
          <UserRound className="h-4 w-4 text-emerald-700" />
          <span className="font-semibold text-slate-900 truncate" data-testid="pos-customer-name">{c.name}</span>
          <span className="text-xs font-mono text-slate-500">{c.phone}</span>
          <span className="ml-auto flex items-center gap-1 text-xs font-bold text-emerald-700" data-testid="pos-customer-points"><Star className="h-3.5 w-3.5" />{c.points} pts</span>
          <button type="button" onClick={() => { setCustomerId(null); setUsePoints(''); }} className="text-slate-400 hover:text-rose-600" data-testid="pos-customer-remove"><X className="h-4 w-4" /></button>
        </div>
        {c.points >= 1 && (
          <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
            Use points
            <TextInput type="number" min="0" step="1" max={maxPoints} value={usePoints && Number(usePoints) > maxPoints ? String(maxPoints) : usePoints} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setUsePoints(v && Number(v) > maxPoints ? String(maxPoints) : v); }} className="h-8 w-24" placeholder="0" data-testid="pos-use-points-input" />
            <button type="button" onClick={() => setUsePoints(String(maxPoints))} className="font-semibold text-emerald-700" data-testid="pos-use-all-points">Max</button>
            {used > 0 && <span className="ml-auto font-mono font-semibold text-emerald-800" data-testid="pos-points-value">= {money(val, cur)} off</span>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="px-5 py-3 border-b border-slate-100" data-testid="pos-customer-box">
      <div className="flex gap-2">
        <TextInput inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setNewName(null); }} onKeyDown={(e) => e.key === 'Enter' && find()} placeholder="Loyalty: customer phone" className="h-9" data-testid="pos-customer-phone-input" />
        <Btn size="sm" variant="outline" onClick={find} data-testid="pos-customer-find">Find</Btn>
      </div>
      {newName !== null && (
        <div className="flex gap-2 mt-2 items-center">
          <span className="text-xs text-slate-500 shrink-0">New member:</span>
          <TextInput autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Customer name" className="h-9" data-testid="pos-customer-new-name" />
          <Btn size="sm" icon={UserPlus} onClick={create} data-testid="pos-customer-create">Add</Btn>
        </div>
      )}
    </div>
  );
}
