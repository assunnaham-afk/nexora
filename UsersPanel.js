import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, KeyRound, ShieldAlert } from 'lucide-react';
import { useStore, useSession } from '../../store';
import { logAct } from '../../lib/activity';
import { hashPin, validPin } from '../../lib/pin';
import { uid } from '../../lib/finance';
import { Panel, Btn, Field, TextInput, Select, Th, Td, EmptyRow } from '../kit';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { NAV, OWN_ONLY } from '../../lib/access';

const GROUPS = [...new Set(NAV.map((n) => n[2]))];

function AccessPicker({ value, onChange }) {
  const flip = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="rounded-xl border border-slate-200 p-4" data-testid="access-picker">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div><div className="text-sm font-bold text-slate-900">Access</div><div className="text-xs text-slate-500">Ticked sections work like they do for an admin.</div></div>
        <div className="flex gap-1.5">
          <Btn size="sm" variant="outline" onClick={() => onChange(NAV.map((n) => n[0]))} data-testid="access-all-button">Full access</Btn>
          <Btn size="sm" variant="ghost" onClick={() => onChange([])} data-testid="access-none-button">POS only</Btn>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 max-h-64 overflow-y-auto pr-1">
        {GROUPS.map((g) => (
          <div key={g}>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1">{g}</div>
            {NAV.filter((n) => n[2] === g).map(([id, label]) => (
              <label key={id} className="flex items-center gap-2 py-0.5 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={value.includes(id)} onChange={() => flip(id)} className="h-4 w-4 accent-blue-600" data-testid={`access-${id}`} />
                <span>{label}</span>{OWN_ONLY[id] && !value.includes(id) && <span className="text-[10px] text-slate-400">({OWN_ONLY[id]})</span>}
                {id === 'admin' && value.includes(id) && <span className="text-[10px] font-semibold text-rose-600" data-testid="access-admin-warning">(can manage users & PINs)</span>}
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function UserDialog({ edit, onClose }) {
  const { data, update } = useStore();
  const { user: me, login } = useSession();
  const pinOnly = edit?.pinOnly;
  const [f, setF] = useState(edit?.user || { name: '', role: data.users.some((u) => u.role === 'admin') ? 'cashier' : 'admin', branch_id: data.branches[0]?.id || '' });
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    if (!pinOnly && !f.name.trim()) { toast.error('Name is required'); return; }
    if (!pinOnly && f.role === 'cashier' && !f.branch_id) { toast.error('Choose the branch this cashier works at'); return; }
    const needPin = pinOnly || !f.id || pin;
    if (needPin && !validPin(pin)) { toast.error('PIN must be 4 to 12 digits'); return; }
    if (needPin && pin !== pin2) { toast.error('The two PINs do not match'); return; }
    setBusy(true);
    const h = needPin ? await hashPin(pin) : { salt: f.salt, hash: f.hash, iter: f.iter };
    const id = f.id || uid('US');
    update((d) => {
      const rec = { ...f, id, name: f.name.trim(), branch_id: f.role === 'cashier' ? f.branch_id : '', access: f.role === 'cashier' ? f.access || [] : [], salt: h.salt, hash: h.hash, iter: h.iter, active: f.active !== false };
      const i = d.users.findIndex((u) => u.id === id);
      if (i >= 0) d.users[i] = { ...d.users[i], ...rec, updated_at: new Date().toISOString() };
      else d.users.push({ ...rec, created_at: new Date().toISOString() });
      return d;
    });
    if (me.open && f.role === 'admin') login(id);
    setBusy(false);
    toast.success(pinOnly ? 'PIN changed' : `${f.role === 'admin' ? 'Admin' : 'Cashier'} saved`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto" data-testid="user-dialog">
        <DialogHeader>
          <DialogTitle className="font-display">{pinOnly ? `Change PIN · ${f.name}` : f.id ? 'Edit user' : 'New user'}</DialogTitle>
          <DialogDescription>PINs are stored scrambled in this browser. Use 4 to 12 digits.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {!pinOnly && (
            <>
              <Field label="Name *" className="sm:col-span-2"><TextInput value={f.name} onChange={set('name')} data-testid="user-name-input" /></Field>
              <Field label="Role *">
                <Select value={f.role} onChange={set('role')} disabled={f.id === me.id} data-testid="user-role-select"><option value="admin">Admin</option><option value="cashier">Cashier</option></Select>
              </Field>
              {f.role === 'cashier' && (
                <Field label="Branch *">
                  <Select value={f.branch_id} onChange={set('branch_id')} data-testid="user-branch-select">
                    <option value="">— Select —</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </Select>
                </Field>
              )}
            </>
          )}
          <Field label={f.id && !pinOnly ? 'New PIN (leave blank to keep)' : 'PIN *'}><TextInput type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} maxLength={12} data-testid="user-pin-input" /></Field>
          <Field label={f.id && !pinOnly ? 'Confirm new PIN' : 'Confirm PIN *'}><TextInput type="password" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} maxLength={12} data-testid="user-pin2-input" /></Field>
        </div>
        {!pinOnly && f.role === 'cashier' && <AccessPicker value={f.access || []} onChange={(access) => setF({ ...f, access })} />}
        <div className="flex justify-end gap-2 pt-2">
          <Btn variant="ghost" onClick={onClose} data-testid="user-cancel-button">Cancel</Btn>
          <Btn onClick={save} disabled={busy} data-testid="user-save-button">{busy ? 'Saving…' : 'Save'}</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function UsersPanel() {
  const { data, update } = useStore();
  const { user: me } = useSession();
  const [edit, setEdit] = useState(null);
  const activeAdmins = data.users.filter((u) => u.role === 'admin' && u.active !== false);
  const bName = (id) => data.branches.find((b) => b.id === id)?.name || '—';
  const isLastAdmin = (u) => u.role === 'admin' && u.active !== false && activeAdmins.length === 1;

  const toggle = (u) => {
    if (isLastAdmin(u)) { toast.error('Keep at least one active admin'); return; }
    if (u.id === me.id) { toast.error('You cannot deactivate yourself'); return; }
    update((d) => { const x = d.users.find((y) => y.id === u.id); x.active = x.active === false; return d; });
  };
  const remove = (u) => {
    if (isLastAdmin(u) || u.id === me.id) { toast.error(u.id === me.id ? 'You cannot delete yourself' : 'Keep at least one active admin'); return; }
    if (!window.confirm(`Delete ${u.name}? Their past sales stay in the records.`)) return;
    update((d) => { d.users = d.users.filter((y) => y.id !== u.id); logAct(d, 'Delete', `User ${u.name} (${u.role}) deleted`); return d; });
    toast.success('User deleted');
  };

  return (
    <Panel className="overflow-hidden fade-up" data-testid="users-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Admins & cashiers</h2>
          <div className="text-xs text-slate-500">Admins see everything. Cashiers see the POS, bookings, cash in/out and their own sales — plus any sections you tick for them.</div>
        </div>
        <Btn icon={Plus} onClick={() => setEdit({})} disabled={false} data-testid="add-user-button">Add user</Btn>
      </div>
      {me.open && (
        <div className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="no-admin-warning">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" /> No admin PIN yet — anyone using this computer has full access. Add an admin first; you will stay signed in as that admin.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full" data-testid="users-table">
          <thead><tr><Th>Name</Th><Th>Role</Th><Th>Branch</Th><Th>Status</Th><Th right>Actions</Th></tr></thead>
          <tbody>
            {data.users.length === 0 && <EmptyRow cols={5} text="No users yet" />}
            {data.users.map((u) => (
              <tr key={u.id} data-testid={`user-row-${u.id}`}>
                <Td className="font-semibold text-slate-900">{u.name}{u.id === me.id && <span className="ml-2 text-[10px] font-bold uppercase text-emerald-700">You</span>}</Td>
                <Td className="capitalize">{u.role}{u.role === 'cashier' && <span className="block text-[11px] normal-case text-slate-400" data-testid={`user-access-${u.id}`}>{(u.access || []).length >= NAV.length ? 'Full access' : (u.access || []).length ? `+${u.access.length} section(s)` : 'POS only'}</span>}</Td>
                <Td>{u.role === 'cashier' ? bName(u.branch_id) : 'All'}</Td>
                <Td><span className={`text-xs font-semibold ${u.active === false ? 'text-slate-400' : 'text-emerald-700'}`}>{u.active === false ? 'Inactive' : 'Active'}</span></Td>
                <Td right>
                  <div className="flex justify-end gap-1.5">
                    <Btn size="sm" variant="ghost" icon={KeyRound} onClick={() => setEdit({ user: u, pinOnly: true })} data-testid={`user-pin-${u.id}`}>PIN</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setEdit({ user: u })} data-testid={`user-edit-${u.id}`}>Edit</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => toggle(u)} data-testid={`user-toggle-${u.id}`}>{u.active === false ? 'Activate' : 'Deactivate'}</Btn>
                    <Btn size="sm" variant="dangerGhost" onClick={() => remove(u)} data-testid={`user-delete-${u.id}`}>Del</Btn>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <UserDialog edit={edit.user || edit.pinOnly ? edit : null} onClose={() => setEdit(null)} />}
    </Panel>
  );
}
