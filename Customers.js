import { ImportExport } from '../components/ImportExport';
import LedgerPage from './LedgerPage';
import { useStore } from '../store';
import { RMfmt, ddmmyyyy, num, CUR } from '../lib/payroll';
import { normPhone, pointsRM } from '../lib/pos';

export default function Customers() {
  const { data } = useStore();
  const L = data.pos.loyalty;
  const cfg = {
    coll: 'customers', headerActions: <ImportExport kind="customers" />, title: 'Loyalty Customers', eyebrow: `Point of Sale · earn ${L.earn_per_rm} pt per ${CUR.symbol} 1 · ${L.redeem_points} pts = ${CUR.symbol} ${L.redeem_value}`, noun: 'Customer', tp: 'customer', idPrefix: 'CU', noBranch: true,
    searchKeys: ['name', 'phone', 'email'], searchHint: 'Name or phone…', empty: 'No loyalty members yet — add them here or at the till by phone number.',
    blank: () => ({ points: '0' }),
    fields: [
      { k: 'name', label: 'Customer name', required: true },
      { k: 'phone', label: 'Phone number', required: true, placeholder: 'e.g. 0123456789' },
      { k: 'email', label: 'Email' },
      { k: 'birthday', label: 'Birthday', type: 'date' },
      { k: 'points', label: 'Points balance', type: 'number' },
      { k: 'notes', label: 'Notes', type: 'textarea' },
    ],
    validate: (r, id, d) => {
      const ph = normPhone(r.phone);
      if (ph.length < 6) return 'Enter a valid phone number';
      if (d.customers.some((c) => c.id !== id && normPhone(c.phone) === ph)) return 'Another customer already has this phone number';
      if (num(r.points) < 0 || !Number.isInteger(num(r.points))) return 'Points must be a whole number, 0 or more';
      return null;
    },
    beforeSave: (r) => { const { branch_id, ...rest } = r; return { ...rest, phone: normPhone(r.phone), points: num(r.points) }; },
    columns: [
      { label: 'Customer', render: (r) => r.name, cls: 'font-semibold text-slate-900' },
      { label: 'Phone', mono: true, render: (r) => r.phone },
      { label: 'Points', right: true, render: (r) => <span className="font-mono font-bold text-emerald-700" data-testid={`customer-points-${r.id}`}>{num(r.points)}</span>, x: (r) => num(r.points) },
      { label: 'Worth', right: true, mono: true, render: (r) => RMfmt(pointsRM(r.points, data.pos)), x: (r) => pointsRM(r.points, data.pos) },
      { label: 'Visits', right: true, render: (r) => r.visits || 0 },
      { label: 'Total spent', right: true, mono: true, render: (r) => RMfmt(r.total_spent || 0), x: (r) => num(r.total_spent) },
      { label: 'Last visit', render: (r) => (r.last_visit ? ddmmyyyy(r.last_visit) : '—') },
    ],
  };
  return <LedgerPage cfg={cfg} />;
}
