import { RowTools, HeaderEditor } from './RowTools';
import { MONTHS, RMfmt, ddmmyyyy, numberToWords, todayISO } from '../lib/payroll';

const Info = ({ k, v, testid }) => (
  <div className="ps-field"><span className="k">{k}</span><span className="v" data-testid={testid}>{v}</span></div>
);
const Bank = ({ k, v, testid }) => (
  <div><div className="k">{k}</div><div className="v" data-testid={testid}>{v}</div></div>
);
const Total = ({ label, val, testid }) => (
  <div className="ps-line total"><span className="lbl">{label}</span><span className="amt al-right" data-testid={testid}>{val}</span></div>
);

export default function PayslipDoc({ v, company, layout, ov, onRow, onHeader }) {
  const al = (k) => layout.align[k] || 'right';
  const lb = (k) => {
    if (ov['label_' + k] !== undefined) return ov['label_' + k];
    if (k === 'ot' && v.ot_hours > 0) return `Over Time (${RMfmt(v.ot_rate)} × ${v.ot_hours} hrs)`;
    return layout.labels[k];
  };
  const hdr = {
    name: ov.psCompanyName ?? company.name,
    reg: ov.psCompanyReg ?? company.reg.replace(/^\(|\)$/g, '').trim(),
    addr: ov.psCompanyAddr ?? company.addr,
    tel: ov.psCompanyTel ?? company.tel,
    date: ov.psDate ?? (v.payment_date || todayISO()),
  };
  const mode = company.logoMode || 'watermark';
  const logo = company.logo && mode !== 'none' ? company.logo : null;
  const money = (k, field, tid) => (
    <div className="ps-line">
      <span className="lbl">{lb(k)}</span>
      <span className={`amt al-${al(k)}`} data-testid={tid}>{RMfmt(v[field])}</span>
      <RowTools rowKey={k} align={al(k)} label={lb(k)} onApply={onRow} />
    </div>
  );

  return (
    <div id="payslipArea" className="payslip" style={{ '--ratio': layout.ratio + '%' }} data-testid="payslip-a4-preview">
      <div className="ps-head">
        {logo && (mode === 'header' || mode === 'both') && <img src={logo} alt="Company logo" className="ps-logo" data-testid="ps-header-logo" />}
        <h3 data-testid="ps-company-name">{hdr.name}</h3>
        <div className="sub">Registration No.: {hdr.reg}</div>
        <div className="sub">{hdr.addr}</div>
        <div className="sub">{hdr.tel}</div>
        <HeaderEditor values={hdr} onApply={onHeader} />
      </div>
      <div className="ps-rule" />
      <div className="ps-slipdate" data-testid="ps-date">Slip date: {hdr.date}</div>

      <div className="ps-info">
        <Info k="Employee name:" v={v.employee_name || '—'} testid="ps-name" />
        <Info k="Staff ID:" v={v.staff_id || '—'} testid="ps-staff-id" />
        <Info k="Designation:" v={v.position || '—'} testid="ps-position" />
        <Info k="Month & Year:" v={`${MONTHS[v.pay_month - 1] || ''} ${v.pay_year}`} testid="ps-period" />
      </div>

      <div className="ps-body">
        {logo && (mode === 'watermark' || mode === 'both') && <img src={logo} alt="" className="ps-watermark" data-testid="ps-watermark" />}
        <div className="ps-sec">EARNINGS</div>
        {money('basic', 'basic_salary', 'ps-basic')}
        {money('ot', 'overtime', 'ps-ot')}
        {money('bonus', 'bonus', 'ps-bonus')}
        {money('other', 'other_payment', 'ps-other')}
        <Total label="Total Additions" val={RMfmt(v.total_earnings)} testid="ps-total-earnings" />
        <div className="ps-sec">DEDUCTIONS</div>
        {money('kwsp', 'kwsp', 'ps-kwsp')}
        {money('socso', 'socso', 'ps-socso')}
        {money('eis', 'eis', 'ps-eis')}
        {money('adv', 'advances', 'ps-adv')}
        <Total label="Total Deductions" val={RMfmt(v.total_deductions)} testid="ps-total-deductions" />
      </div>

      <div className="net"><span>Net salary (RM)</span><span data-testid="ps-net">{RMfmt(v.net_salary)}</span></div>

      <div className="ps-paywrap">
        <div className="words"><b>Salary amount in words:</b> <span data-testid="ps-words">{numberToWords(v.net_salary)}</span></div>
        <div className="bank">
          <Bank k="Bank name" v={v.bank_name} testid="ps-bank" />
          <Bank k="Paid by" v={v.paid_by} testid="ps-paid-by" />
          <Bank k="Account holder name" v={v.bank_acc_name} testid="ps-acc-name" />
          <Bank k="Bank account number" v={v.bank_acc_no} testid="ps-acc-no" />
          {v.paid_by === 'Cheque' && <Bank k="Cheque No." v={v.cheque_no} testid="ps-cheque-no" />}
        </div>
      </div>

      <div className="sign">
        {v.paid && (
          <div className="ps-stamp" data-testid="ps-paid-stamp">
            <div className="t">PAID</div>
            <div className="d">{ddmmyyyy(v.payment_date || todayISO())}</div>
          </div>
        )}
        {['Employee Signature', 'Company Signature / Seal'].map((s) => (
          <div className="sig-side" key={s}><div className="sig-line" />{s}</div>
        ))}
      </div>
      <div className="ps-brand">GENERATED WITH NEXORA BUSINESS SUITE</div>
    </div>
  );
}
