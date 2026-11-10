import { useEffect, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { loadData } from '../lib/db';
import { money } from '../lib/pos';
import { readDisplay, subscribeDisplay } from '../lib/display';
import { NexoraMark } from '../components/NexoraLogo';

export default function CustomerDisplay() {
  const [s, setS] = useState(readDisplay);
  const [company, setCompany] = useState(() => loadData().company);
  useEffect(() => subscribeDisplay((m) => { setS(m); setCompany(loadData().company); }), []);
  useEffect(() => { document.title = `${company.name || 'NEXORA'} · Customer display`; }, [company.name]);
  const cur = s?.cur;
  const lines = s?.mode === 'cart' ? s.lines || [] : [];
  const brand = (
    <div className="flex items-center gap-4">
      <div className="h-16 w-16 rounded-2xl bg-white grid place-items-center overflow-hidden shrink-0" data-testid="display-logo">{company.logo ? <img src={company.logo} alt="" className="max-h-full max-w-full object-contain p-1.5" /> : <NexoraMark size={40} />}</div>
      <div className="font-display text-2xl sm:text-3xl font-bold tracking-tight" data-testid="display-company-name">{company.name || 'Welcome'}</div>
    </div>
  );
  return (
    <div className="min-h-screen bg-[#0a1a3f] text-white flex flex-col" data-testid="customer-display">
      <div className="flex items-center justify-between px-8 py-6 border-b border-white/10">
        {brand}
        <button type="button" onClick={() => document.documentElement.requestFullscreen?.()} className="h-10 w-10 grid place-items-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors" title="Full screen" data-testid="display-fullscreen"><Maximize2 className="h-4 w-4" /></button>
      </div>
      {s?.mode === 'cart' && lines.length > 0 ? (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_420px] min-h-0">
          <div className="p-8 overflow-y-auto">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/80 mb-4">Your items</div>
            <ul className="divide-y divide-white/10" data-testid="display-lines">
              {lines.map((l, i) => (
                <li key={i} className="flex items-baseline gap-4 py-3 text-xl fade-up">
                  <span className="flex-1 font-semibold">{l.name}</span>
                  <span className="text-blue-100/70 font-mono text-base">{l.qty} × {money(l.price, cur)}</span>
                  <span className="font-mono font-bold w-40 text-right">{money(l.total, cur)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-white/5 border-l border-white/10 p-8 flex flex-col justify-end gap-3">
            <div className="flex justify-between text-lg text-blue-100/80"><span>Subtotal</span><span className="font-mono">{money(s.subtotal, cur)}</span></div>
            {s.discount > 0 && <div className="flex justify-between text-lg text-emerald-300"><span>Discount</span><span className="font-mono">-{money(s.discount, cur)}</span></div>}
            <div className="text-sm uppercase tracking-[0.2em] text-cyan-300/80 mt-4">Total to pay</div>
            <div className="font-mono text-6xl font-bold" data-testid="display-total">{money(s.total, cur)}</div>
            <div className="text-sm text-blue-100/60">{lines.reduce((t, l) => t + Number(l.qty || 0), 0)} item(s)</div>
          </div>
        </div>
      ) : s?.mode === 'thanks' ? (
        <div className="flex-1 grid place-items-center text-center p-8" data-testid="display-thanks">
          <div><div className="font-display text-5xl sm:text-6xl font-bold">Thank you!</div>
            <div className="mt-6 text-2xl text-blue-100/80">Paid <span className="font-mono font-bold text-white">{money(s.total, cur)}</span></div>
            {s.change > 0 && <div className="mt-2 text-2xl text-emerald-300">Your change <span className="font-mono font-bold">{money(s.change, s.payCur || cur)}</span></div>}
            {s.footer && <div className="mt-8 text-lg text-blue-100/60">{s.footer}</div>}</div>
        </div>
      ) : (
        <div className="flex-1 grid place-items-center text-center p-8" data-testid="display-idle">
          <div><div className="font-display text-5xl sm:text-6xl font-bold">Welcome</div><div className="mt-4 text-xl text-blue-100/70">Your items will appear here</div></div>
        </div>
      )}
    </div>
  );
}
