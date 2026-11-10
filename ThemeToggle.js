import { useState } from 'react';
import { Moon, Sun, Leaf } from 'lucide-react';
import { applyTheme, getAccent, getTheme } from '../lib/theme';

const OPTS = [['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['green', Leaf, 'Dark Green']];

export function ThemeToggle({ compact }) {
  const [t, setT] = useState(getTheme);
  const [a, setA] = useState(getAccent);
  const pick = (n) => { applyTheme(n, a); setT(n); };
  const flipAccent = () => { const n = a === 'green' ? 'blue' : 'green'; applyTheme(t, n); setA(n); };
  const sfx = compact ? '-mobile' : '';
  return (
    <div className="inline-flex items-center gap-1.5" data-testid={`theme-toggle${sfx}`} data-theme={t} data-accent={a}>
      <div className="inline-flex items-center h-8 rounded-full bg-white/5 border border-white/10 px-1 text-blue-100/80">
        {OPTS.map(([id, Icon, label]) => (
          <button key={id} type="button" onClick={() => pick(id)} title={`${label} theme`} data-testid={`theme-opt-${id}${sfx}`}
            className={`h-6 w-6 grid place-items-center rounded-full transition-colors duration-200 hover:text-white ${t === id ? 'bg-cyan-400 text-[#0a1a3f]' : ''}`}>
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
      </div>
      {t !== 'green' && (
        <button type="button" onClick={flipAccent} title={a === 'green' ? 'Switch accent to blue' : 'Switch accent to green'} data-testid={`accent-toggle${sfx}`}
          className="h-8 w-8 grid place-items-center rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
          <span className={`h-3.5 w-3.5 rounded-full ring-2 ring-white/30 ${a === 'green' ? 'bg-[#10b981]' : 'bg-[#22d3ee]'}`} />
        </button>
      )}
    </div>
  );
}
