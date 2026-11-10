import { PageHeader } from '../components/kit';
import { UsersPanel } from '../components/admin/UsersPanel';
import { CurrencyPanel } from '../components/admin/CurrencyPanel';
import { PrinterPanel } from '../components/admin/PrinterPanel';
import { RecoveryPanel } from '../components/admin/RecoveryPanel';

export default function Admin() {
  return (
    <div>
      <PageHeader eyebrow="System" title="Admin & Users" />
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6"><UsersPanel /><RecoveryPanel /></div>
        <div className="xl:col-span-5 space-y-6"><CurrencyPanel /><PrinterPanel /></div>
      </div>
      <p className="mt-6 text-xs text-slate-400 max-w-3xl">PIN codes stop casual access on a shared computer. Because all data is kept in this browser, someone with full access to the computer could still get around them.</p>
    </div>
  );
}
