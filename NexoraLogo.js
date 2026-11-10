export function NexoraMark({ size = 40, className = '' }) {
  return <img src="/brand/nexora-mark.png" width={size} height={size} alt="NEXORA" className={`object-contain ${className}`} style={{ width: size, height: size }} draggable={false} />;
}

export function NexoraLogo({ size = 36, dark = false, tagline = false, sub }) {
  if (!dark) {
    return (
      <div className="leading-none">
        <img src="/brand/nexora-logo-full.png" alt="NEXORA" style={{ height: size * 1.6 }} className="w-auto object-contain" draggable={false} data-testid="nexora-full-logo" />
        {sub && <div className="text-[10px] font-semibold tracking-[0.2em] uppercase mt-1 text-blue-600">{sub}</div>}
        {tagline && <div className="text-xs mt-1.5 text-slate-500">One Business. Everything Connected.</div>}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <NexoraMark size={size * 1.15} />
      <div className="leading-none">
        <div className="font-display font-extrabold tracking-[0.18em] text-white" style={{ fontSize: size * 0.5 }}>NEXORA</div>
        {sub && <div className="text-[10px] font-semibold tracking-[0.2em] uppercase mt-1 text-cyan-300/80">{sub}</div>}
        {tagline && <div className="text-xs mt-1.5 text-blue-100/70">One Business. Everything Connected.</div>}
      </div>
    </div>
  );
}
