import { useState } from 'react';
import { ListFilter } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Btn } from './kit';
import { useStore } from '../store';

export default function StaffPicker({ onPick, testid }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const f = q.trim().toLowerCase();
  const list = data.employees
    .slice()
    .sort((a, b) => a.staff_id.localeCompare(b.staff_id))
    .filter((e) => !f || [e.staff_id, e.full_name, e.department, e.position].some((x) => (x || '').toLowerCase().includes(f)));

  const pick = (e) => { setOpen(false); setQ(''); onPick(e); };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Btn variant="outline" icon={ListFilter} data-testid={testid}>Pick</Btn>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 rounded-xl overflow-hidden">
        <div className="p-2 border-b border-slate-100">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) pick(list[0]); }}
            placeholder="Filter by ID, name, department…"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:border-emerald-500"
            data-testid={`${testid}-filter`}
          />
        </div>
        <div className="max-h-72 overflow-auto">
          {list.length === 0 && <div className="p-6 text-center text-xs text-slate-400">{data.employees.length ? 'No matching employees.' : 'No employees yet. Add one under Employees.'}</div>}
          {list.map((e) => (
            <button
              key={e.staff_id}
              type="button"
              onClick={() => pick(e)}
              className="w-full text-left px-3 py-2.5 border-b border-slate-50 hover:bg-emerald-50 transition-colors"
              data-testid={`${testid}-item-${e.staff_id}`}
            >
              <div className="text-sm"><span className="font-mono font-semibold text-emerald-800">{e.staff_id}</span> <span className="text-slate-800">{e.full_name}</span></div>
              <div className="text-[11px] text-slate-500">{e.position}{e.department ? ' · ' + e.department : ''}</div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
