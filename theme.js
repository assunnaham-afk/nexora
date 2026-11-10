const KEY = 'nexora_theme';
const AKEY = 'nexora_accent';
const THEMES = ['light', 'dark', 'green'];

const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const getTheme = () => (THEMES.includes(read(KEY)) ? read(KEY) : 'light');
export const getAccent = () => (read(AKEY) === 'green' ? 'green' : 'blue');

function paint(t, a) {
  const el = document.documentElement;
  el.classList.toggle('dark', t !== 'light');
  el.classList.toggle('theme-green', t === 'green');
  el.classList.toggle('accent-green', t === 'green' || a === 'green');
}

export function applyTheme(t, a = getAccent()) {
  paint(t, a);
  try { localStorage.setItem(KEY, t); localStorage.setItem(AKEY, a); } catch (e) { /* storage unavailable */ }
}

try { paint(getTheme(), getAccent()); } catch (e) { /* no DOM */ }
