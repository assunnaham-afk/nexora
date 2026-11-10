import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { RMfmt, ddmmyyyy, MONTHS } from './payroll';
import { ymLabel, orderPaid, orderBalance, orderStatus } from './finance';

const n2 = (v) => Math.round(Number(v || 0) * 100) / 100;
const safe = (s) => s.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function buildSections(det, bName) {
  return [
    {
      title: 'Branch Income',
      head: ['Branch', 'Month', 'Sales / Income', 'Other Income', 'Total Income', 'Remarks'],
      rows: det.income.map((i) => [bName(i.branch_id), `${MONTHS[i.month - 1]} ${i.year}`, n2(i.sales), n2(i.other_income), n2(i.total_income), i.remarks || '']),
      money: [2, 3, 4],
    },
    {
      title: 'Staff Salaries',
      head: ['Branch', 'Staff ID', 'Employee', 'Salary Month', 'Gross Salary', 'Deductions', 'Net Paid'],
      rows: det.salaries.map((p) => [bName(p.branch_id), p.staff_id, p.employee_name, `${MONTHS[p.pay_month - 1]} ${p.pay_year}`, n2(p.total_earnings), n2(p.total_deductions), n2(p.net_salary)]),
      money: [4, 5, 6],
    },
    {
      title: 'Utility Bills',
      head: ['Branch', 'Type', 'Provider', 'Account No.', 'Billing Month', 'Payment Date', 'Method', 'Reference', 'Amount'],
      rows: det.utilities.map((u) => [bName(u.branch_id), u.type, u.provider, u.account_no || '', ymLabel(u.billing_month), ddmmyyyy(u.payment_date), u.method, u.payment_ref || '', n2(u.amount)]),
      money: [8],
    },
    {
      title: 'Supplier Stock Payments',
      head: ['Branch', 'Supplier', 'Invoice No.', 'Order Ref', 'Payment Date', 'Method', 'Reference', 'Amount Paid'],
      rows: det.supplierPays.map((p) => [bName(p.branch_id), p.order.supplier, p.order.invoice_no || '', p.order.order_ref || '', ddmmyyyy(p.date), p.method || '', p.ref || '', n2(p.amount)]),
      money: [7],
    },
    {
      title: 'Company Expenses',
      head: ['Branch', 'Category', 'Description', 'Payment Date', 'Method', 'Amount'],
      rows: det.expenses.map((e) => [bName(e.branch_id), e.category, e.description, ddmmyyyy(e.payment_date), e.method, n2(e.amount)]),
      money: [5],
    },
    {
      title: 'Supplier Outstanding Balances',
      head: ['Branch', 'Supplier', 'Invoice No.', 'Order Date', 'Total Order', 'Paid', 'Balance', 'Status'],
      rows: det.outstanding.map((o) => [bName(o.branch_id), o.supplier, o.invoice_no || '', ddmmyyyy(o.order_date), n2(o.total_amount), orderPaid(o), orderBalance(o), orderStatus(o)]),
      money: [4, 5, 6],
    },
  ];
}

const summaryHead = ['Branch', 'Income', 'Staff Salaries', 'Utilities', 'Supplier Stock', 'Other Expenses', 'Total Expenses', 'Net Income'];
const summaryRow = (r, name) => [name, r.income, r.salary, r.utility, r.supplier, r.other, r.expenses, r.net];

export function downloadFinancePdf({ company, label, det, bName }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  doc.setFont('times', 'bold'); doc.setFontSize(17); doc.setTextColor(31, 61, 46);
  doc.text(company.name, W / 2, 14, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(60);
  doc.text(company.addr, W / 2, 19.5, { align: 'center' });
  doc.text(company.tel, W / 2, 24, { align: 'center' });
  doc.setDrawColor(47, 93, 70); doc.setLineWidth(0.8); doc.line(14, 27, W - 14, 27);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(0);
  doc.text(`FINANCIAL REPORT — ${label}`, 14, 35);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`Generated ${new Date().toLocaleString('en-MY')}`, W - 14, 35, { align: 'right' });

  const fmt = (row, cols) => row.map((c, i) => (cols.includes(i) ? RMfmt(c) : c));
  const style = { theme: 'grid', styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: [11, 42, 31] }, footStyles: { fillColor: [238, 243, 239], textColor: 20, fontStyle: 'bold' } };
  const moneyCols = [1, 2, 3, 4, 5, 6, 7];
  autoTable(doc, {
    ...style, startY: 39, head: [summaryHead],
    body: det.rows.map((r) => fmt(summaryRow(r, r.branch.name), moneyCols)),
    foot: [fmt(summaryRow(det.totals, 'ALL BRANCHES COMBINED'), moneyCols)],
    columnStyles: Object.fromEntries(moneyCols.map((i) => [i, { halign: 'right' }])),
  });
  buildSections(det, bName).forEach((s) => {
    if (!s.rows.length) return;
    let y = doc.lastAutoTable.finalY + 9;
    if (y > 175) { doc.addPage(); y = 16; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(s.title, 14, y);
    const total = s.money.length ? s.head.map((_, i) => (i === 0 ? 'TOTAL' : s.money.includes(i) ? RMfmt(s.rows.reduce((a, r) => a + Number(r[i] || 0), 0)) : '')) : null;
    autoTable(doc, {
      ...style, startY: y + 2, head: [s.head], body: s.rows.map((r) => fmt(r, s.money)), foot: total ? [total] : undefined,
      columnStyles: Object.fromEntries(s.money.map((i) => [i, { halign: 'right' }])),
    });
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(37, 99, 235);
    doc.text('NEXORA Business Suite — One Business. Everything Connected.', 14, doc.internal.pageSize.getHeight() - 6);
    doc.setTextColor(120); doc.text(`Page ${i} of ${pages}`, W - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
  }
  doc.save(`finance_report_${safe(label)}.pdf`);
}

export function downloadFinanceExcel({ label, det, bName }) {
  const wb = XLSX.utils.book_new();
  const summary = [[`Financial Report — ${label}`], [], summaryHead, ...det.rows.map((r) => summaryRow(r, r.branch.name)), summaryRow(det.totals, 'ALL BRANCHES COMBINED')];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Summary');
  buildSections(det, bName).forEach((s) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([s.head, ...s.rows]), s.title.slice(0, 31)));
  XLSX.writeFile(wb, `finance_report_${safe(label)}.xlsx`);
}

export function downloadSheet(name, head, rows) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), name.slice(0, 31));
  XLSX.writeFile(wb, `${name.replace(/\s+/g, '_').toLowerCase()}.xlsx`);
}
