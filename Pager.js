import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function usePaged(rows, size = 10, resetKey = '') {
  const [page, setPage] = useState(0);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) { setKey(resetKey); setPage(0); }
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pages - 1);
  return { rows: rows.slice(p * size, (p + 1) * size), page: p, pages, setPage, total: rows.length, size };
}

const arrow = 'h-8 w-8 grid place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-transparent transition-colors';

export function Pager({ pg, testid = 'pager' }) {
  if (pg.pages <= 1) return null;
  const from = pg.page * pg.size + 1;
  const to = Math.min(pg.total, from + pg.size - 1);
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-100 text-xs text-slate-500" data-testid={testid}>
      <span data-testid={`${testid}-info`}>Showing {from}–{to} of {pg.total}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={arrow} onClick={() => pg.setPage(pg.page - 1)} disabled={pg.page === 0} aria-label="Previous page" data-testid={`${testid}-prev`}><ChevronLeft className="h-4 w-4" /></button>
        <span className="font-mono font-semibold text-slate-700 px-1" data-testid={`${testid}-page`}>{pg.page + 1} / {pg.pages}</span>
        <button type="button" className={arrow} onClick={() => pg.setPage(pg.page + 1)} disabled={pg.page >= pg.pages - 1} aria-label="Next page" data-testid={`${testid}-next`}><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function StepArrows({ onPrev, onNext, prevDisabled, nextDisabled, testid = 'period' }) {
  return (
    <div className="flex items-center gap-1.5 pb-0.5">
      <button type="button" className={arrow + ' h-11 w-11 rounded-xl'} onClick={onPrev} disabled={prevDisabled} aria-label="Previous period" data-testid={`${testid}-prev`}><ChevronLeft className="h-4 w-4" /></button>
      <button type="button" className={arrow + ' h-11 w-11 rounded-xl'} onClick={onNext} disabled={nextDisabled} aria-label="Next period" data-testid={`${testid}-next`}><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}
