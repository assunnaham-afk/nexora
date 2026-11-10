const ATT = 'nexora_pin_attempts';
const SES = 'nexora_session';
const ITER = 210000;
const MAX = 5;
const LOCK_MS = 5 * 60000;

const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const read = (store, k) => { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } };

export const validPin = (p) => /^\d{4,12}$/.test(p || '');

async function derive(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

export async function hashPin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: b64(salt), hash: b64(await derive(pin, salt, ITER)), iter: ITER };
}

export function lockLeft(id) {
  const s = (read(localStorage, ATT) || {})[id];
  return s ? Math.max(0, s.until - Date.now()) : 0;
}

export async function checkPin(user, pin) {
  if (lockLeft(user.id) > 0) return { ok: false, error: 'Too many wrong tries. Please wait.' };
  return record(user.id, b64(await derive(pin, unb64(user.salt), user.iter)) === user.hash, 'PIN');
}

export const DEFAULT_CODE = 'Husain';
const RID = '_recovery';

export async function checkCode(security, code) {
  if (lockLeft(RID) > 0) return { ok: false, error: 'Too many wrong tries. Please wait.' };
  const c = (code || '').trim();
  let ok = security.default_code !== false && c.toLowerCase() === DEFAULT_CODE.toLowerCase();
  for (const x of security.codes || []) {
    if (ok) break;
    ok = b64(await derive(c, unb64(x.salt), x.iter)) === x.hash;
  }
  return record(RID, ok, 'code');
}

function record(id, ok, what) {
  const all = read(localStorage, ATT) || {};
  if (ok) {
    delete all[id];
    localStorage.setItem(ATT, JSON.stringify(all));
    return { ok: true };
  }
  const count = (all[id]?.count || 0) + 1;
  all[id] = { count: count >= MAX ? 0 : count, until: count >= MAX ? Date.now() + LOCK_MS : 0 };
  localStorage.setItem(ATT, JSON.stringify(all));
  const left = MAX - count;
  return { ok: false, error: count >= MAX ? 'Locked for 5 minutes after 5 wrong tries' : `Wrong ${what} (${left} ${left === 1 ? 'try' : 'tries'} left)` };
}

export const recoveryLockLeft = () => lockLeft(RID);

export const getSession = () => read(sessionStorage, SES);
export const setSession = (id) => sessionStorage.setItem(SES, JSON.stringify({ id, at: Date.now() }));
export const clearSession = () => sessionStorage.removeItem(SES);
