const KEY = 'nexora_customer_display';
let ch = null;
const channel = () => { if (!ch && 'BroadcastChannel' in window) ch = new BroadcastChannel(KEY); return ch; };

export function publishDisplay(state) {
  const msg = { ...state, t: Date.now() };
  try { window.localStorage.setItem(KEY, JSON.stringify(msg)); } catch (e) { /* storage full */ }
  channel()?.postMessage(msg);
}

export function readDisplay() {
  try { return JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
}

export function subscribeDisplay(fn) {
  const c = channel();
  const onMsg = (e) => fn(e.data);
  const onStore = (e) => { if (e.key === KEY && e.newValue) fn(JSON.parse(e.newValue)); };
  c?.addEventListener('message', onMsg);
  window.addEventListener('storage', onStore);
  return () => { c?.removeEventListener('message', onMsg); window.removeEventListener('storage', onStore); };
}

export const openDisplay = () => window.open(`${window.location.origin}${window.location.pathname}#customer-display`, 'nexora-customer-display', 'popup,width=1280,height=800');
