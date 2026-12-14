// Stash — cloud sync through Supabase (auth + one row per user).
// Data is encrypted on the device with a key made from the account password, so the cloud only ever sees ciphertext.
import { store } from './data.js';

// Supabase project. The publishable (anon) key is meant to be public; row-level security keeps each user's row private.
let SUPABASE_URL = 'https://vjtfsdcgqxdemyguhulo.supabase.co';
let SUPABASE_KEY = 'sb_publishable_7iXpxKZ3YM3fHruX-vVmQQ_K69Ey8nN';
// Local testing only: point at a mock server on this machine.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  try { const dev = JSON.parse(localStorage.getItem('stash-sync-dev')); if (dev) ({ url: SUPABASE_URL, key: SUPABASE_KEY } = dev); } catch { /* none */ }
}
export const configured = () => !!(SUPABASE_URL && SUPABASE_KEY);

const LS = 'stash-sync';
const LOCAL_ONLY = ['installHintDismissed'];
let st = load();
let status = 'idle', lastError = '', applying = false, pushTimer = null, busy = null;
const listeners = new Set();

function load() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } }
function persist() { localStorage.setItem(LS, JSON.stringify(st)); }
function setStatus(s, err = '') { status = s; lastError = err; listeners.forEach(fn => fn()); }

export const onStatus = fn => listeners.add(fn);
export const signedIn = () => !!(st.session && st.key);
export const email = () => st.session?.user?.email || '';
export const syncInfo = () => ({ status, lastError, lastSyncAt: st.lastSyncAt || null, dirty: !!st.dirty });

// ---------- Crypto ----------

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const enc = new TextEncoder(), dec = new TextDecoder();

async function deriveKey(password, userId) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('stash-sync:' + userId), iterations: 310000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return b64(await crypto.subtle.exportKey('raw', key));
}
const aesKey = () => crypto.subtle.importKey('raw', unb64(st.key), 'AES-GCM', false, ['encrypt', 'decrypt']);

async function encrypt(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), enc.encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) });
}
async function decrypt(text) {
  const { iv, ct } = JSON.parse(text);
  try {
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesKey(), unb64(ct))));
  } catch {
    throw new Error("Couldn't unlock the cloud data. Was the password changed? Log out and back in with the current password.");
  }
}

// ---------- Supabase REST ----------

async function api(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  if (auth) await ensureSession();
  let res;
  try {
    res = await fetch(SUPABASE_URL + path, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json',
        ...(auth ? { Authorization: 'Bearer ' + st.session.access_token } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("You're offline. Stash will sync when you're back online.");
  }
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(json?.msg || json?.error_description || json?.message || `Cloud error (${res.status})`);
  return json;
}

function keepSession(s) {
  st.session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Date.now() / 1000 + s.expires_in), user: { id: s.user.id, email: s.user.email } };
  persist();
}

async function ensureSession() {
  if (!st.session) throw new Error('Log in to sync.');
  if (st.session.expires_at - 60 > Date.now() / 1000) return;
  try {
    keepSession(await api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: st.session.refresh_token } }));
  } catch (e) {
    if (/offline/.test(e.message)) throw e;
    delete st.session; persist(); setStatus('idle');
    throw new Error('Your login expired. Log in again to keep syncing.');
  }
}

// ---------- Account ----------

export async function logIn(mail, password, create = false) {
  let s;
  if (create) {
    s = await api('/auth/v1/signup', { method: 'POST', auth: false, body: { email: mail, password } });
    if (!s.access_token) return { needsConfirm: true };
  } else {
    s = await api('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: mail, password } });
  }
  st = { key: await deriveKey(password, s.user.id) };
  keepSession(s);
  // A device that already has its own money in it must not silently lose it or silently overwrite the cloud.
  st.dirty = hasData(store.data);
  persist();
  return { ok: true };
}

export function logOut() {
  st = {}; persist(); clearTimeout(pushTimer); setStatus('idle');
}

// ---------- Syncing ----------

const hasData = d => !!(d.accounts?.length || d.transactions?.length);
const describe = d => `${d.accounts.length} account${d.accounts.length === 1 ? '' : 's'}, ${d.transactions.length} transaction${d.transactions.length === 1 ? '' : 's'}`;

function forCloud() {
  const d = structuredClone(store.data);
  LOCAL_ONLY.forEach(k => delete d.settings[k]);
  return d;
}

async function push() {
  const rows = await api('/rest/v1/stash_sync?on_conflict=user_id', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: { user_id: st.session.user.id, data: await encrypt(forCloud()), updated_at: new Date().toISOString(), device: navigator.userAgent.slice(0, 120) },
  });
  st.lastCloud = rows[0].updated_at; st.dirty = false; st.lastSyncAt = new Date().toISOString(); persist();
}

function pull(cloud) {
  try { localStorage.setItem('stash-data-before-sync', JSON.stringify(store.data)); } catch { /* full storage: carry on */ }
  const keep = {}; LOCAL_ONLY.forEach(k => { keep[k] = store.data.settings[k]; });
  applying = true;
  try { store.replace({ ...cloud, settings: { ...cloud.settings, ...keep } }); } finally { applying = false; }
}

// Sync now. `ask(local, cloud)` is called on a conflict and resolves to 'local', 'cloud' or null (cancel).
// Returns 'pushed', 'pulled', 'same' or 'cancelled'.
export function syncNow({ ask, force } = {}) {
  if (!configured() || !signedIn()) return Promise.resolve('same');
  busy ??= (async () => {
    clearTimeout(pushTimer);
    setStatus('syncing');
    try {
      const rows = await api('/rest/v1/stash_sync?select=data,updated_at', { headers: { Accept: 'application/json' } });
      const row = rows[0];
      let result = 'same';
      if (force === 'push' || !row) { await push(); result = 'pushed'; }
      else if (force === 'pull' || row.updated_at !== st.lastCloud) {
        const cloud = await decrypt(row.data);
        let choice = force === 'pull' || !st.dirty ? 'cloud' : null;
        // Never let an empty side win over one with money in it.
        if (!force && !hasData(cloud) && hasData(store.data)) choice = 'local';
        if (!force && hasData(cloud) && !hasData(store.data)) choice = 'cloud';
        if (!choice) choice = ask ? await ask({ local: describe(store.data), cloud: describe(cloud), cloudAt: row.updated_at }) : null;
        if (choice === 'cloud') {
          pull(cloud);
          st.lastCloud = row.updated_at; st.dirty = false; st.lastSyncAt = new Date().toISOString(); persist();
          result = 'pulled';
        } else if (choice === 'local') { await push(); result = 'pushed'; }
        else result = 'cancelled';
      } else if (st.dirty) { await push(); result = 'pushed'; }
      else { st.lastSyncAt = new Date().toISOString(); persist(); }
      setStatus(result === 'cancelled' ? 'conflict' : 'idle');
      return result;
    } catch (e) {
      setStatus(/offline/.test(e.message) ? 'offline' : 'error', e.message);
      throw e;
    } finally { busy = null; }
  })();
  return busy;
}

// Every local change marks the device as ahead of the cloud and uploads a few seconds later.
store.subscribe(() => {
  if (applying || !signedIn()) return;
  if (!st.dirty) { st.dirty = true; persist(); }
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => syncNow().catch(() => {}), 2500);
  listeners.forEach(fn => fn());
});
