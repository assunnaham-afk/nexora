import { useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { useStore } from '../../store';
import { DEFAULT_CODE, hashPin } from '../../lib/pin';
import { uid } from '../../lib/finance';
import { Panel, Btn, Field, TextInput } from '../kit';

export function RecoveryPanel() {
  const { data, update } = useStore();
  const sec = data.security;
  const [f, setF] = useState({ label: '', code: '', code2: '' });
  const [busy, setBusy] = useState(false);

  const add = async () => {
    const code = f.code.trim();
    if (code.length < 4) { toast.error('Recovery code must be at least 4 characters'); return; }
    if (code !== f.code2.trim()) { toast.error('The two codes do not match'); return; }
    if (code.toLowerCase() === DEFAULT_CODE.toLowerCase()) { toast.error('Choose a code different from the default'); return; }
    setBusy(true);
    const h = await hashPin(code);
    const rec = { id: uid('RC'), label: f.label.trim() || 'Recovery code', ...h, created_at: new Date().toISOString() };
    update((d) => { d.security.codes.push(rec); return d; });
    setBusy(false);
    setF({ label: '', code: '', code2: '' });
    toast.success('Recovery code added');
  };
  const del = (c) => {
    if (sec.default_code === false && sec.codes.length === 1 && !window.confirm('This is your last recovery code. Without one, a forgotten admin PIN cannot be reset. Delete anyway?')) return;
    update((d) => { d.security.codes = d.security.codes.filter((x) => x.id !== c.id); return d; });
    toast.success('Recovery code removed');
  };
  const toggleDefault = () => {
    if (sec.default_code !== false && !sec.codes.length) { toast.error('Add your own recovery code before turning off the default one'); return; }
    update((d) => { d.security.default_code = d.security.default_code === false; return d; });
  };

  return (
    <Panel className="p-6 fade-up" style={{ animationDelay: '120ms' }} data-testid="recovery-panel">
      <div className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-emerald-700" /><h2 className="font-display text-base font-bold text-slate-900">Forgotten PIN recovery codes</h2></div>
      <p className="text-xs text-slate-500 mt-1 mb-4">On the lock screen, an admin taps "Forgot PIN?", enters one of these codes and sets a new PIN.</p>
      {sec.default_code !== false && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900" data-testid="default-code-warning">
          <AlertTriangle className="h-4 w-4 shrink-0" /> The default code "{DEFAULT_CODE}" is on. It is the same on every NEXORA computer, so add your own code below and turn the default off.
        </div>
      )}
      <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 mb-4">
        <div className="flex items-center justify-between px-4 py-3 text-sm">
          <span><span className="font-semibold text-slate-900">Default code</span><span className="ml-2 font-mono text-slate-500">{DEFAULT_CODE}</span></span>
          <Btn size="sm" variant={sec.default_code !== false ? 'outline' : 'primary'} onClick={toggleDefault} data-testid="default-code-toggle">{sec.default_code !== false ? 'Turn off' : 'Turn on'}</Btn>
        </div>
        {sec.codes.map((c) => (
          <div key={c.id} className="flex items-center justify-between px-4 py-3 text-sm" data-testid={`recovery-code-${c.id}`}>
            <span><span className="font-semibold text-slate-900">{c.label}</span><span className="ml-2 font-mono text-slate-400">••••••</span></span>
            <button type="button" onClick={() => del(c)} className="text-slate-400 hover:text-rose-600" data-testid={`recovery-code-delete-${c.id}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
        <Field label="Label"><TextInput value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Owner's code" data-testid="recovery-label-input" /></Field>
        <Field label="New code"><TextInput type="password" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} data-testid="recovery-code-input" /></Field>
        <Field label="Confirm code"><TextInput type="password" value={f.code2} onChange={(e) => setF({ ...f, code2: e.target.value })} data-testid="recovery-code2-input" /></Field>
      </div>
      <Btn icon={Plus} onClick={add} disabled={busy} className="mt-3" data-testid="recovery-add-button">{busy ? 'Saving…' : 'Add recovery code'}</Btn>
    </Panel>
  );
}
