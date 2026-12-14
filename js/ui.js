// Stash — tiny app engine: navigation stacks, sheets, action sheets, toasts.

export const app = { views: {}, sheets: {}, actions: {}, tab: 'home', stacks: {}, sheet: null };

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function haptic(ms = 8) {
  try { navigator.vibrate?.(ms); } catch { /* not supported on iOS */ }
}

// ---------- Icons (hand-drawn, stroke-based) ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4.75 4.75 0 0 1-.5 9.5z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  minus: '<path d="M5 12h14"/>',
  down: '<path d="M17 7 7 17M7 9v8h8"/>',
  up: '<path d="M7 17 17 7M9 7h8v8"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  chevronL: '<path d="m15 5-7 7 7 7"/>',
  chevronR: '<path d="m9 5 7 7-7 7"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  cards: '<rect x="2" y="6" width="16" height="11" rx="2"/><path d="M6 3h14a2 2 0 0 1 2 2v9"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  backspace: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="m12 9 6 6M18 9l-6 6"/>',
};
export const icon = (name, size = 22, sw = 2) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;

// ---------- Navigation ----------

const TABS = ['home', 'spending', 'payday', 'plan'];

export function initNav(roots) {
  TABS.forEach(t => {
    const tabEl = document.querySelector(`.tab[data-tab="${t}"]`);
    app.stacks[t] = [];
    const entry = { view: roots[t], params: {} };
    app.stacks[t].push(entry);
    mountScreen(entry, tabEl, true);
  });
  switchTab('home', true);
}

function mountScreen(entry, tabEl, isRoot) {
  const el = document.createElement('div');
  el.className = 'screen' + (isRoot ? ' root' : '');
  el.innerHTML = `
    <header class="navbar">
      <div class="nav-left">${isRoot ? '' : `<button class="nav-back tap" data-act="back">${icon('chevronL', 26, 2.4)}<span>Back</span></button>`}</div>
      <div class="nav-title"></div>
      <div class="nav-right"></div>
    </header>
    <div class="scroller"><div class="content"></div></div>`;
  entry.el = el;
  tabEl.appendChild(el);
  const scroller = el.querySelector('.scroller');
  scroller.addEventListener('scroll', () => {
    el.classList.toggle('scrolled', scroller.scrollTop > 36);
  }, { passive: true });
  if (!isRoot) attachSwipeBack(entry);
  renderScreen(entry);
  return el;
}

export function renderScreen(entry) {
  const v = app.views[entry.view];
  const content = entry.el.querySelector('.content');
  const title = v.title?.(entry.params) ?? '';
  entry.el.querySelector('.nav-title').textContent = title;
  entry.el.querySelector('.nav-right').innerHTML = v.right?.(entry.params) ?? '';
  content.innerHTML = (v.largeTitle === false ? '' : `<h1 class="large-title">${esc(title)}</h1>`) + v.render(entry.params, entry);
  entry.el.classList.toggle('no-large', v.largeTitle === false);
  v.mount?.(entry.el, entry.params, entry);
  app.afterRender?.(content, entry.view);
}

export function rerenderAll() {
  Object.values(app.stacks).forEach(stack => stack.forEach(e => renderScreen(e)));
  if (app.sheet) renderSheet();
}

export function switchTab(tab, silent) {
  if (app.tab === tab && !silent) {
    // Tap on the active tab: pop to root, then scroll to top.
    const stack = app.stacks[tab];
    if (stack.length > 1) { while (stack.length > 1) popImmediate(tab); }
    else stack[0].el.querySelector('.scroller').scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  app.tab = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (!silent) haptic();
}

export function push(view, params = {}) {
  const stack = app.stacks[app.tab];
  const prev = stack[stack.length - 1];
  const entry = { view, params };
  stack.push(entry);
  const tabEl = document.querySelector(`.tab[data-tab="${app.tab}"]`);
  const el = mountScreen(entry, tabEl, false);
  el.classList.add('enter');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.classList.remove('enter');
    prev.el.classList.add('behind');
  }));
  haptic(5);
}

export function pop() {
  const stack = app.stacks[app.tab];
  if (stack.length < 2) return;
  const top = stack.pop();
  const prev = stack[stack.length - 1];
  top.el.classList.add('leave');
  prev.el.classList.remove('behind');
  setTimeout(() => top.el.remove(), 420);
}

function popImmediate(tab) {
  const stack = app.stacks[tab];
  const top = stack.pop();
  top.el.remove();
  stack[stack.length - 1].el.classList.remove('behind');
}

function attachSwipeBack(entry) {
  const el = entry.el;
  let startX = 0, startY = 0, dx = 0, tracking = false, decided = false, t0 = 0;
  el.addEventListener('touchstart', e => {
    const t = e.touches[0];
    if (t.clientX > 28) return;
    tracking = true; decided = false; startX = t.clientX; startY = t.clientY; dx = 0; t0 = Date.now();
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!tracking) return;
    const t = e.touches[0];
    dx = Math.max(t.clientX - startX, 0);
    if (!decided) {
      if (Math.abs(t.clientY - startY) > Math.abs(dx) + 4) { tracking = false; return; }
      if (dx > 6) decided = true; else return;
    }
    const stack = app.stacks[app.tab];
    const prev = stack[stack.length - 2];
    el.style.transition = prev.el.style.transition = 'none';
    el.style.transform = `translateX(${dx}px)`;
    prev.el.style.transform = `translateX(${-30 + (dx / innerWidth) * 30}%)`;
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (!tracking) return;
    tracking = false;
    const stack = app.stacks[app.tab];
    const prev = stack[stack.length - 2];
    el.style.transition = prev.el.style.transition = '';
    el.style.transform = prev.el.style.transform = '';
    const fast = dx / Math.max(Date.now() - t0, 1) > 0.5;
    if (decided && (dx > innerWidth * 0.33 || fast)) pop();
  });
}

// ---------- Sheets ----------

export function openSheet(name, params = {}) {
  if (app.sheet) closeSheet(true);
  const def = app.sheets[name];
  const state = def.init ? def.init(params) : { ...params };
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="backdrop" data-act="sheet-cancel"></div>
    <div class="sheet ${def.full ? 'full' : ''}">
      <div class="grabber-zone"><div class="grabber"></div></div>
      <header class="sheet-head">
        <button class="sheet-btn tap" data-act="sheet-cancel">Cancel</button>
        <div class="sheet-title"></div>
        <button class="sheet-btn primary tap" data-act="sheet-save">${def.saveLabel || 'Save'}</button>
      </header>
      <div class="sheet-body"></div>
    </div>`;
  document.getElementById('sheets').appendChild(wrap);
  app.sheet = { name, def, state, el: wrap };
  renderSheet();
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  attachSheetDrag(wrap);
  haptic(5);
}

export function renderSheet() {
  const s = app.sheet; if (!s) return;
  const body = s.el.querySelector('.sheet-body');
  const top = body.scrollTop;
  s.el.querySelector('.sheet-title').textContent = s.def.title?.(s.state) ?? '';
  const saveBtn = s.el.querySelector('[data-act="sheet-save"]');
  saveBtn.style.visibility = s.def.save ? 'visible' : 'hidden';
  body.innerHTML = s.def.render(s.state);
  body.scrollTop = top;
  updateSheetSave();
  s.def.mount?.(body, s.state);
  app.afterRender?.(body, 'sheet-' + s.name);
}

export function updateSheetSave() {
  const s = app.sheet; if (!s) return;
  const ok = s.def.canSave ? s.def.canSave(s.state) : true;
  s.el.querySelector('[data-act="sheet-save"]').disabled = !ok;
}

export function closeSheet(immediate) {
  const s = app.sheet; if (!s) return;
  app.sheet = null;
  document.activeElement?.blur?.();
  if (immediate) { s.el.remove(); return; }
  s.el.classList.remove('open');
  setTimeout(() => s.el.remove(), 380);
}

function attachSheetDrag(wrap) {
  const sheet = wrap.querySelector('.sheet');
  const zones = [wrap.querySelector('.grabber-zone'), wrap.querySelector('.sheet-head')];
  let y0 = 0, dy = 0, dragging = false, t0 = 0;
  zones.forEach(z => {
    z.addEventListener('touchstart', e => { if (e.target.closest('button')) return; dragging = true; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); sheet.style.transition = 'none'; }, { passive: true });
  });
  // Also allow pulling down from the body when it's scrolled to the top.
  const body = wrap.querySelector('.sheet-body');
  body.addEventListener('touchstart', e => {
    if (body.scrollTop > 0 || e.target.closest('input,textarea,select')) return;
    dragging = 'maybe'; y0 = e.touches[0].clientY; dy = 0; t0 = Date.now();
  }, { passive: true });
  wrap.addEventListener('touchmove', e => {
    if (!dragging) return;
    dy = e.touches[0].clientY - y0;
    if (dragging === 'maybe') {
      if (dy > 8 && body.scrollTop <= 0) { dragging = true; sheet.style.transition = 'none'; } else if (dy < 0) { dragging = false; return; } else return;
    }
    sheet.style.transform = `translateY(${Math.max(dy, dy * 0.15)}px)`;
  }, { passive: true });
  wrap.addEventListener('touchend', () => {
    if (dragging !== true) { dragging = false; return; }
    dragging = false;
    sheet.style.transition = '';
    sheet.style.transform = '';
    const fast = dy / Math.max(Date.now() - t0, 1) > 0.6;
    if (dy > 130 || (fast && dy > 40)) closeSheet();
  });
}

// ---------- Action sheet & toast ----------

export function actionSheet({ title, message, actions, onCancel }) {
  const wrap = document.createElement('div');
  wrap.className = 'action-wrap';
  wrap.innerHTML = `
    <div class="backdrop"></div>
    <div class="action-sheet">
      <div class="action-group">
        ${title || message ? `<div class="action-head">${title ? `<b>${esc(title)}</b>` : ''}${message ? `<span>${esc(message)}</span>` : ''}</div>` : ''}
        ${actions.map((a, i) => `<button class="action-btn tap ${a.role === 'destructive' ? 'destructive' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}
      </div>
      <button class="action-btn cancel tap" data-i="-1">Cancel</button>
    </div>`;
  document.getElementById('overlays').appendChild(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const close = () => { wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 350); };
  wrap.addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b && !e.target.classList.contains('backdrop')) return;
    close();
    const i = b ? +b.dataset.i : -1;
    if (i >= 0) setTimeout(() => actions[i].run(), 120);
    else onCancel?.();
  });
  haptic(5);
}

let toastTimer;
export function toast(text, emoji = '✓') {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.getElementById('overlays').appendChild(el); }
  el.innerHTML = `<span>${emoji}</span>${esc(text)}`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
}

export function confetti() {
  const c = document.createElement('div');
  c.className = 'confetti';
  const cs = getComputedStyle(document.documentElement);
  const colors = [...['--accent', '--accent-2', '--pos'].map(v => cs.getPropertyValue(v).trim()).filter(Boolean), '#ff66a3', '#ffd940', '#ff9933'];
  c.innerHTML = Array.from({ length: 70 }, () => {
    const x = Math.random() * 100, d = Math.random() * 0.7, r = 180 + Math.random() * 540, s = 6 + Math.random() * 6;
    return `<i style="left:${x}%;width:${s}px;height:${s * 1.6}px;background:${colors[Math.floor(Math.random() * colors.length)]};animation-delay:${d}s;--r:${r}deg"></i>`;
  }).join('');
  document.getElementById('overlays').appendChild(c);
  setTimeout(() => c.remove(), 4200);
}
