import '@/App.css';
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { LayoutDashboard, FileText, Users, History as HistoryIcon, UserCheck, BarChart3, Settings as SettingsIcon, AlertTriangle, PieChart, Store, TrendingUp, Zap, Package, Receipt, ClipboardList, ShoppingCart, Boxes, ScrollText, Truck, Contact, ShieldCheck, Lock, ArrowLeftRight, Undo2, BellRing, Moon, Star, Warehouse, PackageX, BadgePercent, CalendarClock, Banknote, ListChecks, FileBarChart, SlidersHorizontal, ClipboardCheck, Layers, ListTodo, BookOpen, Building2, FileSignature, PackageCheck, FilePlus2, FileMinus2, Wallet } from 'lucide-react';
import SupplierStatement from './pages/SupplierStatement';
import WholesaleReport from './pages/WholesaleReport';
import CreditReport from './pages/CreditReport';
import WsCustomers from './pages/WsCustomers';
import Accounts from './pages/Accounts';
import SalesDocs from './pages/SalesDocs';
import CustomerDisplay from './pages/CustomerDisplay';
import StockTake from './pages/StockTake';
import ActivityLog from './pages/ActivityLog';
import StockCount from './pages/StockCount';
import MonthPack from './pages/MonthPack';
import FinancialReport from './pages/FinancialReport';
import StockAdjust from './pages/StockAdjust';
import InventoryReport from './pages/InventoryReport';
import SupplierReport from './pages/SupplierReport';
import Bookings from './pages/Bookings';
import CashBook from './pages/CashBook';
import { NAV, canSee } from './lib/access';
import Inventory from './pages/Inventory';
import Losses from './pages/Losses';
import Promotions from './pages/Promotions';
import StockAlerts from './pages/StockAlerts';
import EndOfDay from './pages/EndOfDay';
import Customers from './pages/Customers';
import SupplierReturns from './pages/SupplierReturns';
import BranchReport from './pages/BranchReport';
import { NexoraLogo, NexoraMark } from './components/NexoraLogo';
import { Splash, AboutButton } from './components/Brand';
import { ThemeToggle } from './components/ThemeToggle';
import { LockScreen } from './components/LockScreen';
import Finance from './pages/Finance';
import Income from './pages/Income';
import Suppliers from './pages/Suppliers';
import SupplierList from './pages/SupplierList';
import Purchases from './pages/Purchases';
import POS from './pages/POS';
import Products from './pages/Products';
import PosSales from './pages/PosSales';
import PosReports from './pages/PosReports';
import Transfers from './pages/Transfers';
import Admin from './pages/Admin';
import { Branches, Utilities, Expenses } from './pages/FinanceLedgers';
import { Toaster } from './components/ui/sonner';
import { StoreProvider, NavProvider, SessionProvider, useNav, useStore, useSession } from './store';
import { isPersistent } from './lib/db';
import Dashboard from './pages/Dashboard';
import Generate from './pages/Generate';
import Employees from './pages/Employees';
import History from './pages/History';
import StaffReport from './pages/StaffReport';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

const PAGES = {
  finance: [PieChart, Finance], branchreport: [ClipboardList, BranchReport], branches: [Store, Branches], income: [TrendingUp, Income], utilities: [Zap, Utilities], expenses: [Receipt, Expenses],
  inventory: [Warehouse, Inventory], products: [Boxes, Products], transfers: [ArrowLeftRight, Transfers], losses: [PackageX, Losses], stockalerts: [BellRing, StockAlerts],
  pos: [ShoppingCart, POS], bookings: [CalendarClock, Bookings], cashbook: [Banknote, CashBook], promotions: [BadgePercent, Promotions], possales: [ScrollText, PosSales], posreports: [BarChart3, PosReports], eod: [Moon, EndOfDay], customers: [Star, Customers],
  supplierlist: [Contact, SupplierList], purchases: [Truck, Purchases], suppliers: [Package, Suppliers], supplierreturns: [Undo2, SupplierReturns],
  dashboard: [LayoutDashboard, Dashboard], generate: [FileText, Generate], employees: [Users, Employees], history: [HistoryIcon, History], staffreport: [UserCheck, StaffReport], reports: [BarChart3, Reports],
  admin: [ShieldCheck, Admin], settings: [SettingsIcon, Settings], activity: [ListChecks, ActivityLog], finreport: [FileBarChart, FinancialReport], adjust: [SlidersHorizontal, StockAdjust], invreport: [ClipboardList, InventoryReport], supplierreport: [FileBarChart, SupplierReport],
  stockcount: [ClipboardCheck, StockCount], stocktake: [ListTodo, StockTake], monthpack: [Layers, MonthPack],
  supplierstatement: [BookOpen, SupplierStatement], wscustomers: [Building2, WsCustomers], accounts: [Wallet, Accounts], wsreport: [FileBarChart, WholesaleReport], creditreport: [FileBarChart, CreditReport],
  quotations: [FileSignature, () => <SalesDocs type="QT" />], salesorders: [ClipboardList, () => <SalesDocs type="SO" />], deliveryorders: [PackageCheck, () => <SalesDocs type="DO" />],
  invoices: [Receipt, () => <SalesDocs type="INV" />], debitnotes: [FilePlus2, () => <SalesDocs type="DN" />], creditnotes: [FileMinus2, () => <SalesDocs type="CN" />],
};
const VIEWS = NAV.map(([id, label, group]) => [id, label, PAGES[id][0], PAGES[id][1], group]);
const persistent = isPersistent();
window.addEventListener('hashchange', () => window.location.reload());

function UserChip() {
  const { user, open, logout } = useSession();
  return (
    <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2" data-testid="session-user-chip">
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-semibold text-white truncate" data-testid="session-user-name">{user.name}</div>
        <div className="text-[10px] uppercase tracking-[0.14em] text-cyan-300/70" data-testid="session-user-role">{user.role}{open ? ' · no PIN set' : ''}</div>
      </div>
      {!open && (
        <button type="button" onClick={logout} title="Lock" className="h-8 w-8 grid place-items-center rounded-lg text-blue-100/70 hover:text-white hover:bg-white/10 transition-colors" data-testid="lock-button">
          <Lock className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function MobileLock() {
  const { user, open, logout } = useSession();
  if (open) return null;
  return (
    <button type="button" onClick={logout} title={`Lock (${user.name})`} className="flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-blue-100/80 hover:bg-white/10" data-testid="lock-button-mobile">
      <Lock className="h-3.5 w-3.5" /><span className="max-w-[80px] truncate">{user.name}</span>
    </button>
  );
}

function Sidebar({ views }) {
  const { view, go } = useNav();
  const { data } = useStore();
  const groups = [];
  views.forEach((v) => { const g = groups.find((x) => x[0] === v[4]); if (g) g[1].push(v); else groups.push([v[4], [v]]); });
  const groupOf = (id) => views.find((v) => v[0] === id)?.[4] || groups[0]?.[0];
  const [single, setSingle] = useState(() => window.localStorage.getItem('nexora_nav_mode') !== 'multi');
  const [open, setOpen] = useState(() => [groupOf(view)]);
  useEffect(() => { const g = groupOf(view); setOpen((o) => (o.includes(g) ? o : single ? [g] : [...o, g])); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (g) => setOpen((o) => (o.includes(g) ? o.filter((x) => x !== g) : single ? [g] : [...o, g]));
  const switchMode = () => { const s = !single; setSingle(s); window.localStorage.setItem('nexora_nav_mode', s ? 'single' : 'multi'); if (s) setOpen([groupOf(view)]); };
  return (
    <aside className="no-print lg:w-64 lg:h-screen lg:sticky lg:top-0 shrink-0 bg-[#0a1a3f] text-emerald-50 flex flex-wrap lg:flex-nowrap lg:flex-col">
      <div className="hidden lg:block px-5 pt-6 pb-5 border-b border-white/10">
        <NexoraLogo size={36} dark sub="Business Suite" />
        <div className="mt-5 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-300/70">Company</div>
          <div className="font-display font-bold text-[13px] leading-tight mt-0.5 truncate" data-testid="sidebar-company-name">{data.company.name || 'Set up your company in Settings'}</div>
          <div className="text-[11px] text-blue-100/50 mt-0.5">{data.branches.length} branch{data.branches.length === 1 ? '' : 'es'}</div>
        </div>
      </div>
      <div className="lg:hidden flex flex-1 items-center gap-2 px-3 py-2.5"><NexoraMark size={26} /><span className="font-display font-extrabold text-xs tracking-[0.18em]">NEXORA</span></div>
      <nav className="order-last lg:order-none basis-full lg:basis-auto border-t border-white/10 lg:border-0 flex lg:flex-col gap-1 p-2 lg:p-3 overflow-x-auto lg:overflow-y-auto flex-1">
        {groups.map(([group, items]) => {
          const isOpen = open.includes(group);
          const active = items.some((v) => v[0] === view);
          return (
            <div key={group} className="contents lg:block">
              <button type="button" onClick={() => toggle(group)} data-testid={`nav-group-${group.toLowerCase().replace(/\s+/g, '-')}`} aria-expanded={isOpen}
                className={`hidden lg:flex w-full items-center justify-between px-3 pt-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors ${active ? 'text-emerald-200/80' : 'text-emerald-200/40 hover:text-emerald-200/80'}`}>
                {group}<ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`} />
              </button>
              <div className={`contents ${isOpen ? 'lg:flex' : 'lg:hidden'} lg:flex-col lg:gap-1`} data-testid={`nav-group-items-${group.toLowerCase().replace(/\s+/g, '-')}`}>
                {items.map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => go(id)}
                    data-testid={`nav-item-${id}`}
                    className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-150 ${view === id ? 'bg-emerald-400/15 text-white' : 'text-emerald-100/70 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Icon className={`h-4 w-4 transition-colors ${view === id ? 'text-emerald-300' : 'text-emerald-200/50 group-hover:text-emerald-200'}`} />
                    {label}
                    {view === id && <span className="hidden lg:block ml-auto h-1.5 w-1.5 rounded-full bg-emerald-300" />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="hidden lg:flex items-center justify-between px-5 py-2 border-t border-white/10 text-[10px] text-blue-100/50">
        <span>Menu groups</span>
        <button type="button" onClick={switchMode} className="font-semibold text-cyan-300/80 hover:text-white" data-testid="nav-mode-toggle">{single ? 'One at a time' : 'Many open'}</button>
      </div>
      <div className="lg:hidden flex items-center gap-2 px-3"><ThemeToggle compact /><MobileLock /></div>
      <div className="hidden lg:flex flex-col gap-3 p-4 text-[11px] text-blue-100/50 border-t border-white/10">
        <UserChip />
        <div className="flex items-center justify-between gap-2">
          <AboutButton />
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}

function Shell() {
  const { view, params, hideNav } = useNav();
  const { user } = useSession();
  if (!user) return <LockScreen />;
  const views = VIEWS.filter((v) => canSee(user, v[0]));
  const current = views.find((v) => v[0] === view) || views[0];
  const Page = current[3];
  const full = current[0] === 'pos' && hideNav;
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f5f7fb]">
      {!full && <Sidebar views={views} />}
      <main className={`flex-1 min-w-0 ${full ? 'px-3 sm:px-5 py-4' : 'px-4 sm:px-8 lg:px-10 py-8 lg:py-10'}`} data-testid={full ? 'main-pos-full' : 'main-content'}>
        {!persistent && (
          <div className="mb-6 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="storage-warning">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            Browser storage is unavailable here, so data will only last while this tab stays open.
          </div>
        )}
        <Page key={current[0] === 'generate' ? 'generate' : current[0] + (params._t || '')} />
      </main>
    </div>
  );
}

export default function App() {
  if (window.location.hash === '#customer-display') return <CustomerDisplay />;
  return (
    <StoreProvider>
      <SessionProvider>
        <NavProvider>
          <Shell />
          <Splash />
          <Toaster position="bottom-right" richColors />
        </NavProvider>
      </SessionProvider>
    </StoreProvider>
  );
}
