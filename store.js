import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DB_KEY, loadData, normalize, persist } from './lib/db';
import { setBaseCur } from './lib/payroll';
import { posCur, setPrinter } from './lib/pos';
import { setActor } from './lib/activity';
import { getSession, setSession, clearSession } from './lib/pin';

const StoreCtx = createContext(null);
const NavCtx = createContext(null);
const SessionCtx = createContext(null);
export const OPEN_ADMIN = { id: '_open', name: 'Admin', role: 'admin', open: true };

export function StoreProvider({ children }) {
  const [data, setData] = useState(loadData);
  setBaseCur(posCur(data));
  setPrinter(data.pos.printer);
  useEffect(() => {
    const sync = (e) => { if (e.key === DB_KEY) setData(loadData()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const update = useCallback((fn) => {
    setData((prev) => {
      const next = fn(structuredClone(prev));
      if (!persist(next)) toast.error('Browser storage is full — data could not be saved. Try a smaller logo or download a backup.');
      return next;
    });
  }, []);
  const replace = useCallback((d) => {
    const n = normalize(d);
    persist(n);
    setData(n);
  }, []);
  return <StoreCtx.Provider value={{ data, update, replace }}>{children}</StoreCtx.Provider>;
}

export function NavProvider({ children }) {
  const [state, setState] = useState({ view: 'finance', params: {} });
  const [hideNav, setHideNav] = useState(true);
  const go = useCallback((view, params = {}) => { if (view === 'pos') setHideNav(true); setState({ view, params: { ...params, _t: Date.now() } }); }, []);
  return <NavCtx.Provider value={{ ...state, go, hideNav, setHideNav }}>{children}</NavCtx.Provider>;
}

export function SessionProvider({ children }) {
  const { data } = useStore();
  const [sess, setSess] = useState(getSession);
  const open = !data.users.some((u) => u.role === 'admin' && u.active !== false);
  const user = open ? OPEN_ADMIN : data.users.find((u) => u.id === sess?.id && u.active !== false) || null;
  const login = useCallback((id) => { setSession(id); setSess({ id }); }, []);
  const logout = useCallback(() => { clearSession(); setSess(null); }, []);
  setActor(user);
  return <SessionCtx.Provider value={{ user, open, login, logout }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);
export const useStore = () => useContext(StoreCtx);
export const useNav = () => useContext(NavCtx);
