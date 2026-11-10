export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const BANKS = ['Maybank', 'CIMB Bank', 'Public Bank', 'RHB Bank', 'Hong Leong Bank', 'Bank Islam', 'Bank Simpanan Nasional (BSN)', 'AmBank', 'Affin Bank', 'Alliance Bank', 'OCBC Bank', 'United Overseas Bank (UOB)', 'HSBC', 'Standard Chartered', 'Bank Rakyat', 'Other'];
export const PAID_BY = ['Online Transfer', 'Cash', 'Cheque'];

export const num = (v) => Number(v) || 0;
export const RMnum = (n) => num(n).toFixed(2);
export const CUR = { code: 'MYR', symbol: 'RM' };
export const setBaseCur = (c) => { CUR.code = c.code; CUR.symbol = c.symbol || c.code; };
export const RM = (n) => CUR.symbol + ' ' + RMnum(n);
export const RMfmt = (n) => (num(n) < 0 ? '-' : '') + CUR.symbol + ' ' + Math.abs(num(n)).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const period = (p) => `${MONTHS[p.pay_month - 1]} ${p.pay_year}`;

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ddmmyyyy(iso) {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
export const dateDisplay = (iso) => (iso ? ddmmyyyy(iso) : '—');

export function ageFrom(dob) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob || '');
  if (!m) return null;
  const t = new Date();
  let a = t.getFullYear() - Number(m[1]);
  const mo = t.getMonth() + 1;
  if (mo < Number(m[2]) || (mo === Number(m[2]) && t.getDate() < Number(m[3]))) a--;
  return a >= 0 ? a : null;
}

export function yearOptions() {
  const y = new Date().getFullYear();
  return Array.from({ length: 7 }, (_, i) => y - 3 + i);
}

export function lastPayrollMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return { m: d.getMonth() + 1, y: d.getFullYear() };
}

export function shiftMonth({ m, y }, delta) {
  const d = new Date(y, m - 1 + delta, 1);
  return { m: d.getMonth() + 1, y: d.getFullYear() };
}

export function computeTotals(p) {
  const total_earnings = p.basic_salary + p.overtime + p.bonus + p.other_payment;
  const total_deductions = p.kwsp + p.socso + p.eis + p.advances;
  return { ...p, total_earnings, total_deductions, net_salary: total_earnings - total_deductions };
}

export function numberToWords(n) {
  n = Math.round(num(n) * 100);
  const neg = n < 0;
  n = Math.abs(n);
  const sen = n % 100;
  const int = Math.floor(n / 100);
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const below1000 = (x) => {
    let s = '';
    if (x >= 100) { s += ones[Math.floor(x / 100)] + ' Hundred'; x %= 100; if (x) s += ' '; }
    if (x >= 20) { s += tens[Math.floor(x / 10)]; if (x % 10) s += ' ' + ones[x % 10]; } else if (x > 0) s += ones[x];
    return s;
  };
  const inWords = (x) => {
    if (x === 0) return 'Zero';
    const out = [];
    for (const [v, name] of [[1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']]) {
      if (x >= v) { out.push(below1000(Math.floor(x / v)) + ' ' + name); x %= v; }
    }
    if (x > 0) out.push(below1000(x));
    return out.join(' ');
  };
  let words = inWords(int) + (CUR.code === 'MYR' ? (int === 1 ? ' Ringgit' : ' Ringgits') : ' ' + CUR.code) + (sen > 0 ? ' and ' + inWords(sen) + (sen === 1 ? ' Cent' : ' Cents') : '') + ' Only';
  if (neg) words = 'Minus ' + words;
  return words.replace(/\s+/g, ' ').trim();
}

export function downloadFile(content, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
}
export const toCSV = (rows) => rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

export function printArea(id, landscape = false) {
  const old = document.getElementById('print-root');
  if (old) old.innerHTML = '';
  const el = document.getElementById(id);
  if (!el) return;
  let root = document.getElementById('print-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'print-root';
    document.body.appendChild(root);
  }
  const page = landscape ? '@page{size:A4 landscape;margin:8mm}' : '@page{size:A4 portrait;margin:8mm 10mm}';
  root.innerHTML = `<style>${page}</style>` + el.outerHTML;
  window.print();
}
