import { useEffect, useState } from 'react';
import { Info, CheckCircle2, CircleDashed } from 'lucide-react';
import { NexoraLogo, NexoraMark } from './NexoraLogo';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';

export const APP_VERSION = '1.1.0 — Phase 1 + POS';

export function Splash() {
  const [stage, setStage] = useState(sessionStorage.getItem('nexora_splash') ? 'done' : 'show');
  useEffect(() => {
    if (stage !== 'show') return undefined;
    sessionStorage.setItem('nexora_splash', '1');
    const a = setTimeout(() => setStage('hide'), 1300);
    const b = setTimeout(() => setStage('done'), 1800);
    return () => { clearTimeout(a); clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (stage === 'done') return null;
  return (
    <div className={`no-print fixed inset-0 z-[100] grid place-items-center bg-[#0a1a3f] transition-opacity duration-500 ${stage === 'hide' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} data-testid="nexora-splash">
      <div className="flex flex-col items-center gap-6 fade-up">
        <NexoraMark size={92} />
        <div className="text-center">
          <div className="font-display text-4xl font-extrabold tracking-[0.3em] text-white">NEXORA</div>
          <div className="mt-2 text-sm text-blue-100/70 tracking-wide">One Business. Everything Connected.</div>
        </div>
        <div className="h-1 w-40 rounded-full bg-white/10 overflow-hidden"><div className="h-full w-1/2 bg-gradient-to-r from-blue-500 to-cyan-400 splash-bar" /></div>
      </div>
    </div>
  );
}

const ROADMAP = [
  ['Payroll, payslips, employees, staff reports', true],
  ['Branches, income, utility bills, supplier payments, expenses', true],
  ['Financial dashboard, branch reports, PDF / Excel exports', true],
  ['POS terminal, cashier shifts, receipts & multi-currency', true],
  ['Products, stock per branch, supplier directory & goods received', true],
  ['Admin & cashier PIN access, light / dark theme', true],
  ['Refunds, exchanges, split payments, gift receipts & POS reports', true],
  ['Stock transfers, supplier returns, expiry batches & stock alerts', true],
  ['Loyalty points & end-of-day reports per branch', true],
  ['Online database, secure login, users, roles & audit log', false],
  ['Multiple companies, warehouses & stock transfers', false],
  ['POS refunds, customers & loyalty', false],
  ['Purchasing, sales, customers & supplier statements', false],
  ['Double-entry accounting & tax (SST)', false],
  ['Attendance, leave, statutory rules (EPF/SOCSO/EIS/PCB)', false],
];

export function AboutButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-blue-100/60 hover:text-white transition-colors" data-testid="about-nexora-button">
        <Info className="h-3.5 w-3.5" /> About
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" data-testid="about-dialog">
          <DialogHeader><DialogTitle className="sr-only">About NEXORA</DialogTitle></DialogHeader>
          <NexoraLogo size={52} tagline sub="Business Suite" />
          <div className="text-xs text-slate-500">Version {APP_VERSION} · Integrated business management, payroll & finance</div>
          <div className="mt-2 rounded-xl border border-slate-200 divide-y divide-slate-100">
            {ROADMAP.map(([t, done]) => (
              <div key={t} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                {done ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> : <CircleDashed className="h-4 w-4 text-slate-300 shrink-0" />}
                <span className={done ? 'text-slate-800' : 'text-slate-400'}>{t}</span>
                <span className={`ml-auto text-[10px] font-bold uppercase tracking-wider ${done ? 'text-emerald-700' : 'text-slate-400'}`}>{done ? 'Available' : 'Planned'}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
