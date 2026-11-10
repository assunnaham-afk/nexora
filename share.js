import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { RMfmt, period } from './payroll';

export async function payslipPdfBlob(elementId) {
  const src = document.getElementById(elementId);
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;background:#fff;';
  const clone = src.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll('.no-print').forEach((n) => n.remove());
  clone.style.boxShadow = 'none';
  clone.style.margin = '0';
  holder.appendChild(clone);
  document.body.appendChild(holder);
  try {
    const canvas = await html2canvas(clone, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    let w = 210;
    let h = (canvas.height * w) / canvas.width;
    if (h > 297) { w = (w * 297) / h; h = 297; }
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (210 - w) / 2, 0, w, h);
    return pdf.output('blob');
  } finally {
    holder.remove();
  }
}

export function waPhone(raw) {
  let d = (raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '6' + d;
  else if (!d.startsWith('60') && d.length <= 10) d = '60' + d;
  return d;
}

export function payslipMessage(p, companyName) {
  return `Assalamualaikum ${p.employee_name}, here is your payslip for ${period(p)}. Net salary: ${RMfmt(p.net_salary)}. — ${companyName}`;
}

export async function sendPayslipWhatsApp({ p, phone, companyName }) {
  const blob = await payslipPdfBlob('payslipArea');
  const name = `Payslip_${p.staff_id}_${period(p).replace(' ', '_')}.pdf`;
  const file = new File([blob], name, { type: 'application/pdf' });
  const text = payslipMessage(p, companyName);
  const mobile = window.matchMedia('(pointer: coarse)').matches;
  if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  const num = waPhone(phone);
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  return num ? 'opened' : 'no-phone';
}
