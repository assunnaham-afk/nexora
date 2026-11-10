import { useEffect, useState } from 'react';
import { Delete, ShieldCheck, ShoppingCart, ArrowLeft } from 'lucide-react';
import { useStore, useSession } from '../store';
import { checkPin, lockLeft } from '../lib/pin';
import { NexoraLogo } from './NexoraLogo';
import { ThemeToggle } from './ThemeToggle';
import { RecoverPin } from './RecoverPin';

function PinPad({ user, onBack, onOk, onForgot }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(lockLeft(user.id));
  useEffect(() => { const t = setInterval(() => setLeft(lockLeft(user.id)), 1000); return () => clearInterval(t); }, [user.id]);

  const submit = async () => {
    if (pin.length < 4 || busy || left > 0) return;
    setBusy(true);
    const r = await checkPin(user, pin);
    setBusy(false);
    setPin('');
    if (r.ok) onOk(); else { setErr(r.error); setLeft(lockLeft(user.id)); }
  };
  const press = (k) => { if (left) return; setErr(''); setPin((p) => (k === 'del' ? p.slice(0, -1) : p.length < 12 ? p + k : p)); };

  return (
    <div className="w-full max-w-xs fade-up" data-testid="pin-pad">
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-xs text-blue-100/60 hover:text-white mb-4" data-testid="pin-back-button"><ArrowLeft className="h-3.5 w-3.5" /> Choose another user</button>
      <div className="text-center text-white font-display text-xl font-bold">{user.name}</div>
      <div className="text-center text-[11px] uppercase tracking-[0.16em] text-cyan-300/80 mb-5">{user.role}</div>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input
          autoFocus type="password" inputMode="numeric" autoComplete="off" value={pin} maxLength={12}
          onChange={(e) => { setErr(''); if (!left) setPin(e.target.value.replace(/\D/g, '')); }}
          className="w-full h-14 rounded-xl bg-white/5 border border-white/15 text-center text-2xl tracking-[0.5em] font-mono text-white focus:outline-none focus:border-cyan-400"
          placeholder="••••" data-testid="pin-input" aria-label="PIN"
        />
        <div className="grid grid-cols-3 gap-2 mt-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) => (
            <button key={k} type={k === 'ok' ? 'submit' : 'button'} onClick={k === 'ok' ? undefined : () => press(k)} disabled={k === 'ok' && (pin.length < 4 || busy || left > 0)}
              className={`h-14 rounded-xl font-mono text-lg font-bold transition-[background-color,transform] active:scale-95 disabled:opacity-40 ${k === 'ok' ? 'bg-cyan-400 text-[#0a1a3f] hover:bg-cyan-300' : 'bg-white/5 text-white hover:bg-white/10'}`}
              data-testid={`pin-key-${k}`}>
              {k === 'del' ? <Delete className="h-5 w-5 mx-auto" /> : k === 'ok' ? (busy ? '…' : 'OK') : k}
            </button>
          ))}
        </div>
      </form>
      {left > 0 && <div className="mt-4 text-center text-sm text-amber-300" data-testid="pin-locked">Locked — try again in {Math.ceil(left / 1000)}s</div>}
      {err && !left && <div role="alert" className="mt-4 text-center text-sm text-rose-300" data-testid="pin-error">{err}</div>}
      {user.role === 'admin' && <button type="button" onClick={onForgot} className="mt-5 w-full text-center text-xs font-semibold text-cyan-300/80 hover:text-cyan-200" data-testid="forgot-pin-button">Forgot PIN? Use recovery code</button>}
    </div>
  );
}

export function LockScreen() {
  const { data } = useStore();
  const { login } = useSession();
  const [sel, setSel] = useState(null);
  const [recover, setRecover] = useState(false);
  const users = data.users.filter((u) => u.active !== false);
  const bName = (id) => data.branches.find((b) => b.id === id)?.name;

  return (
    <div className="min-h-screen bg-[#0a1a3f] flex flex-col" data-testid="lock-screen">
      <div className="flex items-center justify-between px-6 sm:px-10 py-6">
        <NexoraLogo size={34} dark sub="Business Suite" />
        <ThemeToggle />
      </div>
      <div className="flex-1 grid place-items-center px-6 pb-16">
        {sel && recover ? <RecoverPin user={sel} onBack={() => setRecover(false)} onDone={() => login(sel.id)} />
          : sel ? <PinPad user={sel} onBack={() => setSel(null)} onOk={() => login(sel.id)} onForgot={() => setRecover(true)} /> : (
          <div className="w-full max-w-3xl fade-up">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300/80">{data.company.name}</div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-white mt-2">Who's signing in?</h1>
            <p className="text-sm text-blue-100/60 mt-2 mb-8">Tap your name and enter your PIN.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {users.map((u, i) => (
                <button key={u.id} type="button" onClick={() => setSel(u)} style={{ animationDelay: `${i * 40}ms` }}
                  className="fade-up group text-left rounded-2xl bg-white/5 border border-white/10 p-5 hover:bg-white/10 hover:border-cyan-400/50 transition-colors"
                  data-testid={`lock-user-${u.id}`}>
                  <div className={`h-10 w-10 rounded-xl grid place-items-center mb-4 ${u.role === 'admin' ? 'bg-cyan-400/15 text-cyan-300' : 'bg-blue-500/15 text-blue-300'}`}>
                    {u.role === 'admin' ? <ShieldCheck className="h-5 w-5" /> : <ShoppingCart className="h-5 w-5" />}
                  </div>
                  <div className="font-display font-bold text-white">{u.name}</div>
                  <div className="text-xs text-blue-100/60 mt-0.5 capitalize">{u.role}{u.role === 'cashier' && bName(u.branch_id) ? ` · ${bName(u.branch_id)}` : ''}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
