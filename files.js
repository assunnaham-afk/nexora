const DB_NAME = 'assunnah_files';
const STORE = 'files';

function openDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export const MAX_FILE_MB = 10;

export async function putFile(file, id) {
  const key = id || 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  await run('readwrite', (s) => s.put({ name: file.name, type: file.type, blob: file }, key));
  return { id: key, name: file.name, type: file.type, size: file.size };
}
export const getFile = (id) => run('readonly', (s) => s.get(id));
export const delFile = (id) => (id ? run('readwrite', (s) => s.delete(id)).catch(() => {}) : Promise.resolve());
export const clearFiles = () => run('readwrite', (s) => s.clear());

export async function openFile(meta) {
  const f = await getFile(meta.id);
  if (!f) throw new Error('missing');
  window.open(URL.createObjectURL(f.blob), '_blank', 'noopener');
}

const toDataUrl = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });

export async function exportFiles() {
  const [keys, vals] = await Promise.all([run('readonly', (s) => s.getAllKeys()), run('readonly', (s) => s.getAll())]);
  const out = {};
  for (let i = 0; i < keys.length; i++) out[keys[i]] = { name: vals[i].name, type: vals[i].type, data: await toDataUrl(vals[i].blob) };
  return out;
}

export async function importFiles(files) {
  for (const [id, f] of Object.entries(files || {})) {
    const blob = await (await fetch(f.data)).blob();
    await putFile(new File([blob], f.name, { type: f.type }), id);
  }
}
