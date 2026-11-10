import { useState } from 'react';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { useStore } from '../store';
import { checkCode, hashPin, validPin, recoveryLockLeft } from '../lib/pin';

const inputCls = 'w-full h-12 rounded-xl bg-white/5 border border-white/15 px-4 text-white focus:outline-none focus:border-cyan-400';

export function RecoverPin({ user, onBack, onDone }) {
  const { data, update } = useStore();
  const [step, setStep] = useState('code');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const verify = async (e) => {
    e.preventDefault();
    if (recoveryLockLeft() > 0) { setErr('Too many wrong tries. Please wait a few minutes.'); return; }
    setBusy(true);
    const r = await checkCode(data.security, code);
    setBusy(false);
    if (r.ok) { setErr(''); setStep('pin'); } else setErr(r.error);
  };
  const savePin = async (e) => {
    e.preventDefault();
    if (!validPin(pin)) { setErr('PIN must be 4 to 12 digits'); return; }
    if (pin !== pin2) { setErr('The two PINs do not match'); return; }
    setBusy(true);
    const h = await hashPin(pin);
    update((d) => { const u = d.users.find((x) => x.id === user.id); Object.assign(u, { salt: h.salt, hash: h.hash, iter: h.iter, updated_at: new Date().toISOString() }); return d; });
    try { const a = JSON.parse(localStorage.getItem('nexora_pin_attempts') || '{}'); delete a[user.id]; localStorage.setItem('nexora_pin_attempts', JSON.stringify(a)); } catch (x) { /* ignore */ }
    setBusy(false);
    onDone();
  };

  return (
    <div className="w-full max-w-xs fade-up" data-testid="recover-pin">
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-xs text-blue-100/60 hover:text-white mb-4" data-testid="recover-back-button"><ArrowLeft className="h-3.5 w-3.5" /> Back to PIN</button>
      <div className="h-12 w-12 rounded-2xl bg-cyan-400/15 text-cyan-300 grid place-items-center mb-4"><KeyRound className="h-5 w-5" /></div>
      <div className="text-white font-display text-xl font-bold">Reset PIN · {user.name}</div>
      {step === 'code' ? (
        <form onSubmit={verify} className="mt-4 space-y-3">
          <p className="text-sm text-blue-100/60">Enter the special recovery code.</p>
          <input autoFocus type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} className={inputCls} placeholder="Recovery code" data-testid="recover-code-input" />
          <button type="submit" disabled={!code.trim() || busy} className="w-full h-12 rounded-xl bg-cyan-400 text-[#0a1a3f] font-bold disabled:opacity-40" data-testid="recover-code-submit">{busy ? 'Checking…' : 'Continue'}</button>
        </form>
      ) : (
        <form onSubmit={savePin} className="mt-4 space-y-3">
          <p className="text-sm text-blue-100/60">Code accepted. Choose a new PIN.</p>
          <input autoFocus type="password" inputMode="numeric" value={pin} maxLength={12} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} className={`${inputCls} font-mono tracking-[0.4em] text-center`} placeholder="New PIN" data-testid="recover-pin-input" />
          <input type="password" inputMode="numeric" value={pin2} maxLength={12} onChange={(e) => { setPin2(e.target.value.replace(/\D/g, '')); setErr(''); }} className={`${inputCls} font-mono tracking-[0.4em] text-center`} placeholder="Confirm PIN" data-testid="recover-pin2-input" />
          <button type="submit" disabled={busy} className="w-full h-12 rounded-xl bg-cyan-400 text-[#0a1a3f] font-bold disabled:opacity-40" data-testid="recover-pin-save">{busy ? 'Saving…' : 'Save PIN & sign in'}</button>
        </form>
      )}
      {err && <div role="alert" className="mt-4 text-center text-sm text-rose-300" data-testid="recover-error">{err}</div>}
    </div>
  );
}
