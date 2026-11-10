import { useEffect, useState } from 'react';
import { PanelLeftOpen, PanelLeftClose, Maximize2, Minimize2 } from 'lucide-react';
import { useNav, useStore } from '../../store';
import { NexoraMark } from '../NexoraLogo';

export function PosHeader({ bName, children }) {
  const { data } = useStore();
  const { hideNav, setHideNav } = useNav();
  const [fs, setFs] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
  const icon = 'h-10 w-10 grid place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors';
  const { name, logo } = data.company;
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between mb-5 fade-up" data-testid="pos-header">
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" className={icon} onClick={() => setHideNav(!hideNav)} title={hideNav ? 'Show menu' : 'Hide menu'} data-testid="pos-toggle-nav">
          {hideNav ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <div className="h-12 w-12 shrink-0 grid place-items-center rounded-xl bg-white border border-slate-200 overflow-hidden" data-testid="pos-company-logo">
          {logo ? <img src={logo} alt={name} className="max-h-full max-w-full object-contain p-1" /> : <NexoraMark size={30} />}
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700" data-testid="pos-header-eyebrow">POS Terminal{bName ? ` · ${bName}` : ''}</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate" data-testid="pos-company-name">{name || 'POS Terminal'}</h1>
        </div>
        <button type="button" className={`${icon} ml-auto xl:ml-2`} onClick={toggleFs} title={fs ? 'Exit full screen' : 'Full screen'} data-testid="pos-fullscreen-button">
          {fs ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
