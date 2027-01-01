// Stash — bootstrap, event wiring and app-wide features.
import { app, esc, icon, initNav, push, pop, switchTab, renderScreen, rerenderAll, openSheet, renderSheet, updateSheetSave, closeSheet, actionSheet, toast, confetti, haptic } from './ui.js';
import * as M from './data.js';
import { applyTheme, THEMES } from './themes.js';
import { startAutoSync } from './cloud.js';
import { configured as syncConfigured } from './sync.js';
import { store, CATS, money } from './data.js';
import './screens.js';
import './sheets.js';

const D = () => store.data;

// ---------- Helpers ----------

function entryOf(el) {
  const screen = el.closest('.screen');
  for (const stack of Object.values(app.stacks)) for (const e of stack) if (e.el === screen) return e;
  return null;
}

// ---------- Post-render animations ----------

const memory = {};
app.afterRender = (root, key) => {
  // Segmented controls slide their thumb from the previous position.
  root.querySelectorAll('.segmented').forEach(seg => {
    const id = seg.dataset.seg, idx = +seg.dataset.index, thumb = seg.querySelector('.thumb');
    const last = memory['seg:' + id];
    if (last !== undefined && last !== idx) {
      thumb.style.transition = 'none';
      thumb.style.transform = `translateX(${last * 100}%)`;
      void thumb.offsetWidth;
      thumb.style.transition = '';
      thumb.style.transform = `translateX(${idx * 100}%)`;
    }
    memory['seg:' + id] = idx;
  });
  // Rings animate from their previous value.
  root.querySelectorAll('.ring .bar').forEach((c, i) => {
    const k = `ring:${key}:${i}`, target = +c.dataset.offset;
    const from = memory[k] ?? +c.getAttribute('stroke-dasharray');
    c.style.transition = 'none';
    c.style.strokeDashoffset = from;
    void c.getBoundingClientRect();
    requestAnimationFrame(() => { c.style.transition = ''; c.style.strokeDashoffset = target; });
    memory[k] = target;
  });
  // Big numbers count up / down to their new value.
  root.querySelectorAll('[data-count]').forEach(el => {
    const k = 'count:' + el.dataset.key, to = +el.dataset.count, from = memory[k];
    memory[k] = to;
    if (from === undefined || from === to || D().settings.hideBalances) return;
    const t0 = performance.now(), dur = 700;
    const step = now => {
      const p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = money(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  tickCountdown(root, true);
};

// ---------- Payday countdown ----------

// Toast for income that was just added automatically. Returns false if there was none.
function announceIncome(added) {
  if (!added.length) return false;
  const total = added.reduce((t, a) => t + a.amount, 0);
  const who = added.length === 1 ? added[0].label : `${added.length} payouts`;
  toast(`+${M.money(total, { hide: false })} ${who} added`, added[0].emoji);
  return true;
}

let lastNext = 0;
function tickCountdown(root = document, immediate = false) {
  const next = M.nextPayday();
  if (lastNext && next.getTime() !== lastNext && !immediate && M.hasPayday()) {
    // Payday just happened.
    lastNext = next.getTime();
    const added = M.processAutoPay();
    rerenderAll();
    confetti();
    announceIncome(added) || toast("It's payday! 🎉", '💸');
    return;
  }
  lastNext = next.getTime();
  const p = M.countdownParts(next);
  root.querySelectorAll('[data-cd]').forEach(el => {
    const u = el.dataset.cd;
    if (u === 'short') { el.textContent = `${pad(p.d)}d ${pad(p.h)}h ${pad(p.m)}m ${pad(p.s)}s`; return; }
    const txt = el.closest('.countdown-units') ? pad(p[u]) : String(p[u]);
    if (el.textContent !== txt) {
      el.innerHTML = immediate ? txt : `<span class="tick">${txt}</span>`;
    }
  });
}
const pad = n => String(n).padStart(2, '0');

// ---------- Clicks ----------

const SHEET_RERENDER = new Set(['set', 'quick-add', 'bill-preset']);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = app.actions[el.dataset.act];
  if (!fn) return;
  fn({ ...el.dataset }, el);
  if (SHEET_RERENDER.has(el.dataset.act) && el.closest('#sheets')) renderSheet();
});

function askDeleteFund(g) {
  const remove = acc => () => {
    M.deleteFund(g.id, acc);
    const stack = app.stacks[app.tab], top = stack[stack.length - 1];
    if (top.view === 'fund' && top.params.id === g.id) pop();
    store.save(); toast('Fund deleted', '🗑️');
  };
  const left = money(g.saved, { hide: false });
  actionSheet(g.saved > 0 ? { title: `Delete ${g.name}?`, message: `There's still ${left} in it. Where should it go?`, actions: [
    ...D().accounts.map(a => ({ label: `Put it back into ${a.name}`, run: remove(a.id) })),
    { label: "Delete and don't put it back", role: 'destructive', run: remove(null) }] }
    : { title: `Delete ${g.name}?`, message: 'Things you bought from it stay in your spending.', actions: [{ label: 'Delete fund', role: 'destructive', run: remove(null) }] });
}

Object.assign(app.actions, {
  back: () => pop(),
  tab: d => switchTab(d.tab),
  push: d => { const { act, view, ...params } = d; push(view, params); },
  'open-account': d => push('account', { id: d.id }),
  'edit-tx': d => openSheet('tx', { id: d.id }),
  sheet: d => openSheet(d.sheet, { id: d.id, type: d.type, account: d.account }),
  'sheet-cancel': () => closeSheet(),
  'sheet-save': () => {
    const s = app.sheet;
    if (!s || (s.def.canSave && !s.def.canSave(s.state))) return;
    s.def.save(s.state);
    closeSheet();
    store.save();
  },
  set: (d, el) => {
    const s = app.sheet?.state;
    if (!s) return;
    const cur = s[d.key];
    s[d.key] = typeof cur === 'number' ? +d.value : d.value;
    app.sheet.def.onSet?.(s, d.key);
    haptic(5);
  },
  'set-param': (d, el) => {
    const entry = entryOf(el);
    entry.params[d.param] = d.value;
    renderScreen(entry);
    haptic(5);
  },
  'open-recap': d => {
    const key = M.monthKey(M.monthInterval(+d.offset).start);
    if (+d.offset === -1 && D().settings.recapSeen !== key) { D().settings.recapSeen = key; store.save(); }
    push('recap', { offset: +d.offset });
  },
  'recap-month': (d, el) => {
    const entry = entryOf(el);
    entry.params.offset = Math.min(+entry.params.offset + +d.d, 0);
    renderScreen(entry);
  },
  'dismiss-recap': (d, el) => {
    D().settings.recapSeen = M.monthKey(M.monthInterval(-1).start); store.save(); toast('Find recaps any time on the Spending tab', '✨');
  },
  'show-shortcuts': () => openSheet('shortcuts'),
  month: (d, el) => {
    const entry = entryOf(el);
    entry.params.offset = Math.min((entry.params.offset || 0) + +d.d, 0);
    renderScreen(entry);
  },
  donut: (d, el) => {
    const svg = el.closest('svg'), center = svg.parentElement.querySelector('.donut-center');
    const already = el.classList.contains('sel');
    svg.querySelectorAll('path').forEach(p => { p.classList.toggle('sel', !already && p === el); p.classList.toggle('dim', !already && p !== el); });
    const total = +center.dataset.total;
    if (!center.dataset.orig) center.dataset.orig = center.innerHTML;
    center.innerHTML = already ? center.dataset.orig : `
      <span style="font-size:24px">${CATS[d.cat].emoji}</span><span class="muted small">${CATS[d.cat].title}</span>
      <span class="v num">${money(+d.amount)}</span><span class="muted small" style="font-weight:650">${Math.round(+d.amount / total * 100)}% of spending</span>`;
    haptic(5);
  },
  'side-settings': () => {
    // Sidebar Settings button on laptops: open Settings on the Home tab.
    if (app.tab !== 'home') switchTab('home', true);
    const top = app.stacks.home[app.stacks.home.length - 1];
    if (top.view !== 'settings') push('settings');
  },
  'toggle-hide': () => { D().settings.hideBalances = !D().settings.hideBalances; store.save(); haptic(); },
  'set-theme': d => {
    if (D().settings.theme === d.theme) return;
    D().settings.theme = d.theme;
    applyTheme(d.theme);
    store.save();
    haptic(10);
    toast(`${THEMES[d.theme].name} theme`, THEMES[d.theme].emoji);
  },
  'dismiss-install': () => { D().settings.installHintDismissed = true; store.save(); },
  'plan-add': d => openSheet({ budgets: 'budget', bills: 'bill', funds: 'goal', split: 'iou', wishlist: 'wish' }[d.section]),
  'bill-menu': d => {
    const b = D().bills.find(x => x.id === d.id);
    actionSheet({ title: b.name, message: `${money(b.amount, { hide: false })} · due ${M.relativeDay(b.nextDue)}`, actions: [
      { label: 'Mark as paid', run: () => { M.markBillPaid(b.id); store.save(); toast('Paid & logged'); } },
      { label: 'Edit', run: () => openSheet('bill', { id: b.id }) },
      { label: 'Delete', role: 'destructive', run: () => { D().bills = D().bills.filter(x => x.id !== b.id); store.save(); toast('Deleted', '🗑️'); } },
    ] });
  },
  'wish-buy': d => {
    const w = D().wishlist.find(x => x.id === d.id);
    openSheet('tx', { type: 'expense', title: w.name, amount: w.price, category: 'shopping', wish: w.id });
  },
  'wish-menu': d => {
    const w = D().wishlist.find(x => x.id === d.id);
    const actions = [];
    if (!w.bought) actions.push({ label: 'Can I afford it?', run: () => { openSheet('afford'); Object.assign(app.sheet.state, { price: String(w.price), name: w.name }); renderSheet(); } });
    else actions.push({ label: 'Move back to wishlist', run: () => { w.bought = false; w.boughtAt = null; store.save(); } });
    actions.push({ label: 'Edit', run: () => openSheet('wish', { id: w.id }) });
    actions.push({ label: 'Delete', role: 'destructive', run: () => { D().wishlist = D().wishlist.filter(x => x.id !== w.id); store.save(); toast('Deleted', '🗑️'); } });
    actionSheet({ title: `${w.emoji} ${w.name}`, actions });
  },
  'goal-menu': d => {
    const g = M.fund(d.id);
    actionSheet({ title: `${g.emoji} ${g.name}`, actions: [
      { label: 'Add money', run: () => openSheet('fund', { id: g.id, type: 'in' }) },
      { label: 'Edit fund', run: () => openSheet('goal', { id: g.id }) },
      { label: 'Delete fund', role: 'destructive', run: () => setTimeout(() => askDeleteFund(g), 350) },
    ] });
  },
  'fund-spend': d => {
    if (!(M.fund(d.id).saved > 0)) return toast('This fund is empty', '🔒');
    openSheet('tx', { type: 'expense', fund: d.id, category: 'shopping' });
  },
  'fund-out': d => {
    const g = M.fund(d.id);
    if (!(g.saved > 0)) return toast('This fund is empty', '🔒');
    actionSheet({ title: `Take money out of ${g.name}?`, message: "You set it aside so you wouldn't spend it. It'll count in your balance again.", actions: [
      { label: 'Yes, take money out', run: () => openSheet('fund', { id: g.id, type: 'out' }) }] });
  },
  'fund-tx': d => {
    const t = D().transactions.find(x => x.id === d.id);
    const ok = M.canUndo(t);
    actionSheet({ title: t.title, message: `${money(t.amount)} · ${new Date(t.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}` +
      (ok ? '' : M.fund(t.fundID) ? ". Can't be undone because that money has already left the fund or its account is gone." : '. This fund was deleted.'),
      actions: ok ? [{ label: 'Undo this move', role: 'destructive', run: () => { M.deleteTx(t.id); store.save(); toast('Undone', '↩️'); } }] : [] });
  },
  'iou-menu': d => {
    const i = D().ious.find(x => x.id === d.id);
    const actions = [];
    if (!i.settled) {
      actions.push({ label: 'Mark as settled', run: () => { i.settled = true; store.save(); toast('Settled 🤝'); } });
      if (i.direction === 'owedToMe') actions.push({ label: 'Send a reminder', run: () => {
        const text = `Hey ${i.person}! Just a friendly reminder about the ${money(i.amount, { hide: false })}${i.note ? ` for ${i.note}` : ''} 😊`;
        if (navigator.share) navigator.share({ text }).catch(() => {});
        else navigator.clipboard?.writeText(text).then(() => toast('Message copied'));
      } });
    } else actions.push({ label: 'Mark as open again', run: () => { i.settled = false; store.save(); } });
    actions.push({ label: 'Delete', role: 'destructive', run: () => { D().ious = D().ious.filter(x => x.id !== i.id); store.save(); toast('Deleted', '🗑️'); } });
    actionSheet({ title: i.person, message: `${i.direction === 'owedToMe' ? 'Owes you' : 'You owe'} ${money(i.amount, { hide: false })}`, actions });
  },
  'export-csv': () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Title', 'Type', 'Category', 'Account', 'Amount', 'Note']].concat(D().transactions.map(t => [
      new Date(t.date).toISOString(), t.title, t.type, CATS[t.category].title, M.account(t.accountID)?.name ?? '',
      (t.type === 'income' || t.dir === 'out' ? t.amount : -t.amount).toFixed(2), t.note]));
    shareFile(rows.map(r => r.map(q).join(',')).join('\n'), 'Stash-transactions.csv', 'text/csv');
  },
  backup: () => { D().settings.lastBackup = new Date().toISOString(); store.save(); shareFile(JSON.stringify(D(), null, 2), `Stash-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json'); },
  sample: () => actionSheet({ title: 'Replace your data with sample data?', message: 'Your current data will be replaced.', actions: [
    { label: 'Load sample data', role: 'destructive', run: () => { M.loadSampleData(); toast('Sample data loaded', '🪄'); } }] }),
  erase: () => actionSheet({ title: 'Erase everything?', message: "Accounts, transactions, budgets, bills, funds and IOUs will be deleted. This can't be undone.", actions: [
    { label: 'Erase all data', role: 'destructive', run: () => { M.resetAll(); toast('All data erased', '🗑️'); } }] }),
});

async function shareFile(text, name, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Inputs ----------

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind && app.sheet && el.closest('#sheets')) {
    const s = app.sheet.state, key = el.dataset.bind;
    if (el.dataset.money !== undefined) {
      let v = el.value.replace(',', '.').replace(/[^\d.]/g, '');
      const [a, ...rest] = v.split('.');
      v = rest.length ? `${a}.${rest.join('').slice(0, 2)}` : a;
      if (v !== el.value) el.value = v;
      if (el.closest('.amount-input')) el.style.width = Math.max(v.length, 1) + 0.6 + 'ch';
    }
    s[key] = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.rerender !== undefined) renderSheet();
    else { updateSheetSave(); app.sheet.def.onInput?.(s, key, el.closest('.sheet-body')); }
  }
  if (el.dataset.param) {
    const entry = entryOf(el);
    entry.params[el.dataset.param] = el.value;
    const v = app.views[entry.view];
    entry.el.querySelector('.partial').innerHTML = v.partial(entry.params);
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.bind && app.sheet && el.tagName === 'SELECT') {
    app.sheet.state[el.dataset.bind] = el.value;
    if (el.dataset.rerender !== undefined) renderSheet(); else updateSheetSave();
  }
  if (el.dataset.setting) {
    const k = el.dataset.setting;
    D().settings[k] = el.type === 'checkbox' ? el.checked : el.value;
    store.save();
    if (k === 'currency') toast(`Currency set to ${el.value}`);
  }
  if (el.dataset.actChange === 'toggle-pin') {
    el.checked = !!D().settings.pinHash; // the passcode flow decides the final state
    if (D().settings.pinHash) showLock({ mode: 'disable' }); else showLock({ mode: 'setup' });
  }
  if (el.dataset.actChange === 'restore') {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    file.text().then(text => {
      let data;
      try { data = JSON.parse(text); } catch { return toast("That file isn't a Stash backup", '⚠️'); }
      if (!Array.isArray(data.accounts) || !Array.isArray(data.transactions)) return toast("That file isn't a Stash backup", '⚠️');
      actionSheet({ title: 'Restore this backup?', message: `${data.accounts.length} accounts and ${data.transactions.length} transactions. Your current data will be replaced.`, actions: [
        { label: 'Restore', role: 'destructive', run: () => { store.replace(data); toast('Backup restored'); } }] });
    });
  }
});

// ---------- Passcode lock ----------

async function hashPin(pin) {
  const salted = 'stash:' + pin;
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (const c of salted) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 'f' + (h >>> 0).toString(16);
}

let lockOpen = false;
function showLock({ mode }) {
  // mode: 'unlock' | 'setup' | 'disable'
  if (lockOpen) return;
  lockOpen = true;
  let entered = '', first = null;
  const el = document.createElement('div');
  el.className = 'fullscreen';
  el.style.justifyContent = 'center';
  const title = () => mode === 'unlock' ? 'Enter passcode' : mode === 'disable' ? 'Enter passcode to turn off' : first ? 'Confirm passcode' : 'Choose a 4-digit passcode';
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, mode === 'unlock' ? '' : 'Cancel', 0, '⌫'];
  el.innerHTML = `<div class="glow"></div>
    <div style="text-align:center"><div style="width:72px;height:72px;margin:0 auto 18px;border-radius:22px;background:var(--grad);display:grid;place-items:center">${icon('lock', 32)}</div>
    <div class="lock-title" style="font-size:20px;font-weight:700">${title()}</div></div>
    <div class="pin-dots">${'<i></i>'.repeat(4)}</div>
    <div class="keypad">${keys.map(k => `<button class="${typeof k === 'string' ? 'ghost' : ''}" data-k="${k}">${k}</button>`).join('')}</div>`;
  document.getElementById('overlays').appendChild(el);
  const dots = el.querySelector('.pin-dots');
  const paint = () => dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < entered.length));
  const close = () => { lockOpen = false; el.classList.add('out'); setTimeout(() => el.remove(), 450); };
  const fail = () => { dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); haptic(40); setTimeout(() => { entered = ''; paint(); }, 300); };
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'Cancel') return close();
    if (k === '⌫') { entered = entered.slice(0, -1); return paint(); }
    if (k === '' || entered.length >= 4) return;
    entered += k; paint(); haptic(5);
    if (entered.length < 4) return;
    const h = await hashPin(entered);
    if (mode === 'setup') {
      if (!first) { first = entered; entered = ''; setTimeout(() => { paint(); el.querySelector('.lock-title').textContent = title(); }, 200); return; }
      if (entered !== first) { first = null; el.querySelector('.lock-title').textContent = "Didn't match, try again"; return fail(); }
      D().settings.pinHash = h; store.save(); toast('Passcode on', '🔒'); return setTimeout(close, 200);
    }
    if (h !== D().settings.pinHash) return fail();
    if (mode === 'disable') { D().settings.pinHash = null; store.save(); toast('Passcode off', '🔓'); }
    setTimeout(close, 150);
  });
}

let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (D().settings.pinHash && Date.now() - hiddenAt > 30000) showLock({ mode: 'unlock' });
  const added = M.processAutoPay();
  rerenderAll(); // dates may have moved on while the app was in the background
  if (added.length) { confetti(); announceIncome(added); }
});

// ---------- Onboarding ----------

function showOnboarding() {
  const el = document.createElement('div');
  el.className = 'fullscreen onboarding';
  el.innerHTML = `<div class="glow"></div>
    <div class="ob-cards"><div style="background:linear-gradient(135deg,#0073ff,#00d9f2)"></div><div style="background:linear-gradient(135deg,#0da680,#73f2a6)"></div>
      <div style="background:linear-gradient(135deg,#6b4dff,#d959f2)"><span style="font-weight:700;opacity:.85">Stash</span><b style="font-size:28px">${money(1234.56, { hide: false })}</b></div></div>
    <div class="ob-title">Your money,<br>finally sorted.</div>
    <div class="ob-sub">All your accounts, where your money goes and how long until payday, all in one place.</div>
    <input class="ob-input" placeholder="What should we call you?" autocapitalize="words" autocomplete="given-name">
    <div style="flex:1"></div>
    <div class="stack">
      <button class="pill-btn tap" data-ob="start">Get started</button>
      <button class="pill-btn secondary tap" data-ob="sample">Explore with sample data</button>
      ${syncConfigured() ? '<button class="link-btn tap" data-act="cloud-login">☁️ I already use Stash on another device</button>' : ''}
    </div>`;
  document.getElementById('overlays').appendChild(el);
  setTimeout(() => el.querySelector('.ob-cards').classList.add('fan'), 250);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-ob]'); if (!b) return;
    D().settings.name = el.querySelector('input').value.trim();
    if (b.dataset.ob === 'sample') M.loadSampleData();
    D().settings.onboarded = true;
    store.save();
    el.classList.add('out');
    setTimeout(() => el.remove(), 500);
    haptic(10);
  });
}

// ---------- Boot ----------

document.getElementById('tabbar').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (b) switchTab(b.dataset.tab);
});
// Stop iOS pinch-zoom inside the app.
document.addEventListener('gesturestart', e => e.preventDefault());

applyTheme(D().settings.theme);
// Restoring a backup or erasing data can change the theme too.
store.subscribe(() => { if (document.documentElement.dataset.theme !== (THEMES[D().settings.theme] ? D().settings.theme : 'stash')) applyTheme(D().settings.theme); });
store.subscribe(rerenderAll);
// Achievements: unlock after any change and celebrate.
let achTimer;
function announceAchievements(list, delay = 900) {
  if (!list.length) return;
  clearTimeout(achTimer);
  achTimer = setTimeout(() => {
    confetti(); haptic(20);
    if (list.length === 1) toast(`Achievement: ${list[0].title}`, list[0].emoji);
    else toast(`${list.length} achievements unlocked!`, '🏆');
  }, delay);
}
store.subscribe(() => { const n = M.checkAchievements(); if (n.length) { store.save(); announceAchievements(n); } });
const bootAdded = M.processAutoPay();
if (D().settings.onboarded) { const n = M.checkAchievements(); if (n.length) { store.save(); announceAchievements(n, 2600); } }
initNav({ home: 'home', spending: 'spending', payday: 'payday', plan: 'plan' });
if (!D().settings.onboarded) showOnboarding();
else if (D().settings.pinHash) showLock({ mode: 'unlock' });
if (D().settings.onboarded && (bootAdded.length || M.isPaydayToday()))
  setTimeout(() => { confetti(); announceIncome(bootAdded) || toast("It's payday! 🎉", '💸'); }, 600);
startAutoSync();
// ---------- Keyboard shortcuts (laptops) ----------

const goTab = tab => { if (app.tab !== tab) switchTab(tab, true); document.querySelectorAll('#tabbar button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab)); };
const SHORTCUTS = [
  ['N', 'New expense', () => openSheet('tx', { type: 'expense' })],
  ['I', 'New income', () => openSheet('tx', { type: 'income' })],
  ['T', 'Move money between accounts', () => openSheet('tx', { type: 'transfer' })],
  ['A', 'Can I afford it?', () => openSheet('afford')],
  ['F', 'New fund', () => openSheet('goal')],
  ['W', 'Add to wishlist', () => openSheet('wish')],
  ['/', 'Search transactions', () => {
    goTab('home');
    const top = app.stacks.home[app.stacks.home.length - 1];
    if (top.view !== 'allTx') push('allTx');
    setTimeout(() => app.stacks.home[app.stacks.home.length - 1].el.querySelector('input[data-param="q"]')?.focus(), 380);
  }],
  ['1', 'Home', () => goTab('home')],
  ['2', 'Spending', () => goTab('spending')],
  ['3', 'Payday', () => goTab('payday')],
  ['4', 'Plan', () => goTab('plan')],
  ['R', 'Monthly recap', () => { goTab('home'); app.actions['open-recap']({ offset: -1 }); }],
  ['S', 'Settings', () => app.actions['side-settings']()],
  ['H', 'Hide or show balances', () => app.actions['toggle-hide']()],
  ['C', 'Sync with the cloud now', () => app.actions['cloud-sync']?.()],
  ['⌫', 'Go back', () => { if (app.stacks[app.tab].length > 1) pop(); }],
  ['Esc', 'Close a window', null],
  ['?', 'Show these shortcuts', () => openSheet('shortcuts')],
];

app.sheets.shortcuts = {
  title: () => 'Keyboard shortcuts',
  render: () => `<div class="form">${SHORTCUTS.map(([k, label]) => `<div class="f"><span>${label}</span><kbd class="kbd-lg">${k}</kbd></div>`).join('')}</div>
    <div class="form-note">Shortcuts work whenever you're not typing in a field.</div>`,
};

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (app.sheet) closeSheet(); else if (document.activeElement?.matches('input, textarea, select')) document.activeElement.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (app.sheet || document.querySelector('.fullscreen, .action-wrap')) return;
  const key = e.key === 'Backspace' ? '⌫' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const sc = SHORTCUTS.find(([k, , run]) => run && k === key);
  if (!sc) return;
  e.preventDefault();
  sc[2]();
});

// Switch between the phone-style Home and the wide dashboard when the window is resized.
matchMedia('(min-width: 1180px)').addEventListener('change', () => app.stacks.home.forEach(entry => { if (entry.view === 'home') renderScreen(entry); }));
setInterval(() => tickCountdown(document.querySelector('.tab.active') || document), 1000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
