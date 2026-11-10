import { uid } from './finance';

const ACTOR = { name: '—', role: '' };
export const setActor = (u) => { ACTOR.name = u?.name || '—'; ACTOR.role = u?.role || ''; };

export const ACT_TYPES = ['Delete', 'Refund', 'Void', 'Cash in', 'Cash out', 'Booking', 'Import', 'Adjust', 'Bulk edit', 'Approval'];

export function logAct(d, type, detail, extra = {}) {
  d.activity = d.activity || [];
  const approved = extra.approved_by && extra.approved_by !== ACTOR.name ? extra.approved_by : '';
  d.activity.push({ id: uid('AC'), at: new Date().toISOString(), type, detail, by: ACTOR.name, role: ACTOR.role, ...extra, approved_by: approved });
  if (d.activity.length > 5000) d.activity = d.activity.slice(-5000);
}
