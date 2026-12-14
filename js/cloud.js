// Stash — cloud sync screens and buttons.
import { app, esc, icon, actionSheet, openSheet, renderSheet, closeSheet, toast, rerenderAll, haptic } from './ui.js';
import { store } from './data.js';
import * as S from './sync.js';

const D = () => store.data;

// Conflict: both this device and the cloud changed since the last sync.
const ask = ({ local, cloud, cloudAt }) => new Promise(resolve => actionSheet({
  title: 'Which data should Stash keep?',
  message: `This device: ${local}.\nCloud (saved ${new Date(cloudAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}): ${cloud}.\nThe other one gets replaced.`,
  actions: [
    { label: "Keep this device's data", run: () => resolve('local') },
    { label: 'Use the cloud data', run: () => resolve('cloud') },
  ],
  onCancel: () => resolve(null),
}));

const RESULT_TOAST = { pushed: ['Saved to cloud', '☁️'], pulled: ['Synced from cloud', '☁️'], same: ['Everything is synced', '✅'] };

export async function syncWithFeedback(opts = {}, quiet = false) {
  try {
    const r = await S.syncNow({ ask, ...opts });
    if (!quiet || r === 'pulled') { const t = RESULT_TOAST[r]; if (t) toast(...t); }
    if (r === 'pulled') finishOnboardingIfDone();
    return r;
  } catch (e) {
    if (!quiet) toast(e.message, '⚠️');
  }
}

// Logging in from the welcome screen: once synced data arrives, the welcome screen can go.
function finishOnboardingIfDone() {
  const ob = document.querySelector('.fullscreen.onboarding');
  if (ob && D().settings.onboarded) { ob.classList.add('out'); setTimeout(() => ob.remove(), 500); }
  document.body.classList.remove('sheet-over-ob');
}

export const timeAgo = iso => {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export function syncLabel() {
  const { status, lastError, lastSyncAt, dirty } = S.syncInfo();
  if (status === 'syncing') return 'Syncing…';
  if (status === 'offline') return 'Offline, will sync later';
  if (status === 'error') return lastError;
  if (status === 'conflict') return 'Needs your choice, tap to sync';
  if (dirty) return 'Changes waiting to upload';
  return `Synced ${timeAgo(lastSyncAt)}`;
}

// The little cloud button in the Home header.
export const cloudButton = () => S.configured() && S.signedIn()
  ? `<button class="nav-icon tap cloud-btn" data-act="cloud-sync" data-sync-state="${S.syncInfo().status}" aria-label="Sync">${icon('cloud', 19)}</button>` : '';

// Keep sync indicators fresh without re-rendering whole screens (that would steal focus while typing).
S.onStatus(() => {
  const info = S.syncInfo();
  document.querySelectorAll('.cloud-btn').forEach(b => { b.dataset.syncState = info.status; b.classList.toggle('dirty', info.dirty); });
  document.querySelectorAll('[data-sync-label]').forEach(el => { el.textContent = syncLabel(); });
});

// ---------- Log in sheet ----------

app.sheets.cloud = {
  init: p => ({ mode: p.type === 'signup' ? 'signup' : 'login', email: '', password: '', busy: false, error: '', note: '' }),
  title: s => s.mode === 'signup' ? 'Create sync account' : 'Log in to sync',
  render(s) {
    const can = /\S+@\S+\.\S+/.test(s.email) && s.password.length >= 8;
    return `
      <div class="cloud-hero"><div class="cloud-badge">${icon('cloud', 34)}</div>
        <div class="muted" style="line-height:1.45">${s.mode === 'signup'
          ? 'Your data is encrypted with this password before it leaves this device. Use the same email and password on your other devices.'
          : 'Log in with the same email and password you used on your other device.'}</div></div>
      <div class="segmented" data-seg="cloudmode" data-index="${s.mode === 'signup' ? 1 : 0}" data-n="2">
        <div class="thumb" style="width:calc((100% - 6px) / 2);transform:translateX(${s.mode === 'signup' ? 100 : 0}%)"></div>
        <button class="${s.mode === 'login' ? 'on' : ''}" data-act="set" data-key="mode" data-value="login">Log in</button>
        <button class="${s.mode === 'signup' ? 'on' : ''}" data-act="set" data-key="mode" data-value="signup">New account</button>
      </div>
      <div class="form">
        <div class="f"><span>Email</span><input data-bind="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" value="${esc(s.email)}" placeholder="you@example.com"></div>
        <div class="f"><span>Password</span><input data-bind="password" type="password" autocomplete="${s.mode === 'signup' ? 'new-password' : 'current-password'}" value="${esc(s.password)}" placeholder="8+ characters"></div>
      </div>
      ${s.error ? `<div class="form-note neg">${esc(s.error)}</div>` : ''}
      ${s.note ? `<div class="form-note">${esc(s.note)}</div>` : ''}
      <button class="pill-btn tap" data-act="cloud-submit" ${can && !s.busy ? '' : 'disabled'}>${s.busy ? 'One sec…' : s.mode === 'signup' ? 'Create account & sync' : 'Log in & sync'}</button>
      <div class="form-note">${s.mode === 'signup'
        ? "Don't forget this password: it's the only key to your synced data, and nobody can reset it for you."
        : 'Data already on this device is never thrown away without asking you first.'}</div>`;
  },
  onInput(s, key, body) {
    const btn = body.querySelector('[data-act="cloud-submit"]');
    if (btn) btn.disabled = !(/\S+@\S+\.\S+/.test(s.email) && s.password.length >= 8) || s.busy;
  },
};

app.actions['cloud-submit'] = async () => {
  const sh = app.sheet, s = sh.state;
  s.busy = true; s.error = ''; s.note = ''; renderSheet();
  try {
    const r = await S.logIn(s.email.trim(), s.password, s.mode === 'signup');
    if (r.needsConfirm) {
      s.busy = false; s.mode = 'login';
      s.note = 'Check your email and tap the confirmation link, then log in here.';
      if (app.sheet === sh) renderSheet();
      return;
    }
    if (app.sheet === sh) closeSheet();
    haptic(15);
    await syncWithFeedback();
    rerenderAll();
    finishOnboardingIfDone();
  } catch (e) {
    s.busy = false; s.error = e.message;
    if (app.sheet === sh) renderSheet();
  }
};

app.actions['cloud-login'] = d => {
  if (!S.configured()) { toast('Cloud sync is not set up yet', '☁️'); return; }
  if (document.querySelector('.fullscreen.onboarding')) document.body.classList.add('sheet-over-ob');
  openSheet('cloud', { type: d.type });
};

app.actions['cloud-sync'] = async () => { haptic(8); await syncWithFeedback(); };

app.actions['cloud-menu'] = () => actionSheet({
  title: S.email(),
  message: syncLabel(),
  actions: [
    { label: '☁️ Save to cloud now', run: () => syncWithFeedback() },
    { label: '⬇️ Replace this device with cloud data', run: () => actionSheet({
      title: 'Replace data on this device?', message: 'Everything on this device is swapped for the last version saved in the cloud.',
      actions: [{ label: 'Replace with cloud data', role: 'destructive', run: () => syncWithFeedback({ force: 'pull' }) }] }) },
    { label: 'Log out of sync', role: 'destructive', run: () => { S.logOut(); rerenderAll(); toast('Logged out. Your data stays on this device.', '👋'); } },
  ],
});

// ---------- Automatic syncing ----------

export function startAutoSync() {
  if (!S.configured()) return;
  syncWithFeedback({}, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncWithFeedback({}, true); });
  window.addEventListener('online', () => syncWithFeedback({}, true));
  // A laptop tab can stay open for hours: check for changes from the phone now and then.
  setInterval(() => { if (!document.hidden) syncWithFeedback({}, true); }, 60000);
}
