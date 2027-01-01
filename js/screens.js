// Stash — screens.
import { app, esc, icon } from './ui.js';
import * as M from './data.js';
import { store, CATS, CARD_STYLES, ACCOUNT_KINDS, BILL_FREQ, money } from './data.js';
import { THEMES } from './themes.js';
import * as S from './sync.js';
import { cloudButton, syncLabel } from './cloud.js';

const D = () => store.data;

// ---------- Shared pieces ----------

export const hexA = (hex, a) => {
  if (!hex.startsWith('#')) return `color-mix(in srgb, ${hex} ${Math.round(a * 100)}%, transparent)`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
export const grad = style => `linear-gradient(135deg, ${CARD_STYLES[style][0]}, ${CARD_STYLES[style][1]})`;

export const catIcon = (cat, size = 42) => {
  const c = CATS[cat] || CATS.other;
  return `<div class="cat-icon" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px;background:${hexA(c.color, 0.17)}">${c.emoji}</div>`;
};

const bankNote = a => { const f = a.id ? M.inFunds(a.id) : 0; return f > 0 ? `<div class="in-bank num">${money(a.balance + f)} in bank</div>` : ''; };

export function accCard(a, compact = false, act = 'open-account') {
  const [c0] = CARD_STYLES[a.style] || CARD_STYLES.aurora;
  return `<button class="acc-card tap ${compact ? 'compact' : ''}" data-act="${act}" data-id="${a.id}"
      style="background:${grad(a.style)};box-shadow:0 12px 28px ${hexA(c0, 0.33)}">
    <div class="top"><div class="kind">${ACCOUNT_KINDS[a.kind]?.emoji ?? '💳'}</div>${esc(a.bank)}
      ${a.lastFour ? `<span class="digits">•• ${esc(a.lastFour)}</span>` : ''}</div>
    <div><div class="name">${esc(a.name)}</div><div class="bal num">${money(a.balance)}</div>${bankNote(a)}</div>
  </button>`;
}

export function txRow(tx, showAccount = true) {
  let iconHtml, sub;
  const time = new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const fund = tx.fundID && M.fund(tx.fundID);
  if (tx.type === 'fund') {
    iconHtml = `<div class="cat-icon" style="background:${hexA(CATS.savings.color, 0.16)};color:${CATS.savings.color}">${icon('lock', 18)}</div>`;
    const acc = esc(M.account(tx.accountID)?.name ?? '');
    sub = `${tx.dir === 'in' ? 'Set aside' : 'Taken out'}${acc ? ` · ${acc}` : ''}`;
  } else if (tx.type === 'transfer') {
    iconHtml = `<div class="cat-icon" style="background:${hexA('#00c7ff', 0.16)};color:#00c7ff">${icon('swap', 19)}</div>`;
    sub = `${esc(M.account(tx.accountID)?.name ?? '?')} → ${esc(M.account(tx.toAccountID)?.name ?? '?')}`;
  } else {
    iconHtml = catIcon(tx.category);
    const acc = M.account(tx.accountID);
    sub = fund ? `${CATS[tx.category].title} · from ${fund.emoji} ${esc(fund.name)}` : showAccount && acc ? `${CATS[tx.category].title} · ${esc(acc.name)}` : `${CATS[tx.category].title} · ${time}`;
  }
  const amt = tx.type === 'income' ? money(tx.amount, { sign: true }) : tx.type === 'expense' ? money(-tx.amount) : money(tx.amount);
  return `<button class="tx tap" data-act="${tx.type === 'fund' ? 'fund-tx' : 'edit-tx'}" data-id="${tx.id}">
    ${iconHtml}
    <div class="grow"><div class="t ellipsis">${esc(tx.title)}</div><div class="s ellipsis">${sub}</div></div>
    <div class="a num ${tx.type === 'income' ? 'pos' : ''}">${amt}</div>
  </button>`;
}

export function txList(txs, showAccount = true) {
  const groups = new Map();
  txs.forEach(t => {
    const k = M.startOfDay(t.date).getTime();
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  });
  const dayTitle = k => {
    const d = new Date(k), n = M.dayDiff(d, new Date());
    if (n === 0) return 'Today';
    if (n === 1) return 'Yesterday';
    return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  };
  return `<div class="stack">${[...groups.entries()].sort((a, b) => b[0] - a[0]).map(([k, items]) => {
    const net = items.filter(t => t.type !== 'transfer' && t.type !== 'fund').reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
    return `<div><div class="day-head"><span>${dayTitle(k)}</span><span class="num">${money(net, { sign: true })}</span></div>
      <div class="card tight">${items.map(t => txRow(t, showAccount)).join('<div class="divider"></div>')}</div></div>`;
  }).join('')}</div>`;
}

let ringId = 0;
export function ring(value, size, width, colors, inner) {
  const r = (size - width) / 2, c = 2 * Math.PI * r, id = 'rg' + (++ringId);
  const v = Math.min(Math.max(value, 0.002), 1);
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${colors.map((col, i) => `<stop offset="${i / (colors.length - 1)}" style="stop-color:${col}"/>`).join('')}</linearGradient></defs>
      <circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${width}"/>
      <circle class="bar" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${width}" stroke="url(#${id})" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c}" data-offset="${c * (1 - v)}"/>
    </svg>
    <div class="inner">${inner}</div></div>`;
}

export const stat = (label, value, emoji, tint) =>
  `<div class="card stat"><div class="badge" style="background:${hexA(tint, 0.16)}">${emoji}</div><div class="label ellipsis">${label}</div><div class="value num">${value}</div></div>`;

export const progress = (v, color, h = 8) =>
  `<div class="progress" style="height:${h}px"><i style="width:${Math.min(Math.max(v, 0), 1) * 100}%;background:linear-gradient(90deg, ${hexA(color, 0.7)}, ${color})"></i></div>`;

export const empty = (emoji, title, msg, btn, act, extra = '') =>
  `<div class="card empty"><div class="big">${emoji}</div><h3>${title}</h3><p>${msg}</p>${btn ? `<button class="pill-btn tap" data-act="${act}" ${extra}>${btn}</button>` : ''}</div>`;

export function segmented(id, options, current, act, extra = '') {
  const i = Math.max(options.findIndex(o => o.value === current), 0);
  return `<div class="segmented" data-seg="${id}" data-index="${i}" data-n="${options.length}">
    <div class="thumb" style="width:calc((100% - 6px) / ${options.length});transform:translateX(${i * 100}%)"></div>
    ${options.map(o => `<button class="${o.value === current ? 'on' : ''}" data-act="${act}" data-value="${o.value}" ${extra}>${o.label}</button>`).join('')}
  </div>`;
}

const sectionHead = (title, btn, act, extra = '') =>
  `<div class="section-head"><h2>${title}</h2>${btn ? `<button class="tap" data-act="${act}" ${extra}>${btn}</button>` : ''}</div>`;

// ---------- Home ----------

const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const installHint = () => isStandalone() || D().settings.installHintDismissed ? '' : `
  <div class="card row phone-only" style="margin-top:16px;position:relative;border-color:rgba(0,199,255,.35)">
    <div style="font-size:26px">📲</div>
    <div class="grow small"><b style="font-size:15px">Install Stash</b><div class="muted" style="margin-top:3px;line-height:1.4">In Safari, tap <b>Share</b> → <b>Add to Home Screen</b> to use it like a real app.</div></div>
    <button class="tap muted" data-act="dismiss-install" style="align-self:flex-start;padding:2px">${icon('close', 18)}</button>
  </div>`;

export const isWide = () => matchMedia('(min-width: 1180px)').matches;

function recapCard() {
  if (!M.recapDue()) return '';
  const x = M.monthRecap(-1), name = x.r.start.toLocaleDateString(undefined, { month: 'long' });
  return `<div class="card recap-card tap" data-act="open-recap" data-offset="-1">
    <button class="tap recap-x" data-act="dismiss-recap" aria-label="Dismiss">${icon('close', 16)}</button>
    <div class="recap-spark">✨</div>
    <div class="grow"><b>Your ${name} recap is ready</b>
      <div class="small" style="opacity:.85;margin-top:3px">You spent ${money(x.total, { decimals: false })}${x.change !== null ? `, ${Math.round(Math.abs(x.change) * 100)}% ${x.change <= 0 ? 'less' : 'more'} than the month before` : ''}. Tap to see it.</div></div>
  </div>`;
}

// ---------- Funds: pieces shared by Home, Plan and the dashboard ----------

const balanceLabel = () => M.totalInFunds() > 0 ? 'Available to spend' : 'Total balance';
const fundsLine = () => M.totalInFunds() > 0 ? `<button class="funds-line tap num" data-act="push" data-view="funds">${icon('lock', 14)} ${money(M.totalInFunds())} in funds · ${money(M.totalBalance() + M.totalInFunds())} total</button>` : '';
const fundPct = g => g.target > 0 ? Math.min(g.saved / g.target, 1) : 0;
const fundColor = g => (CARD_STYLES[g.style] || CARD_STYLES.mint)[1];
const fundMini = g => `<button class="card goal fund-mini tap" data-act="push" data-view="fund" data-id="${g.id}" style="border-color:${hexA(fundColor(g), 0.4)}">
  <div class="bgtint" style="background:${grad(CARD_STYLES[g.style] ? g.style : 'mint')}"></div>
  <b class="ellipsis" style="max-width:100%">${g.emoji} ${esc(g.name)}</b>
  <span class="num" style="font-size:21px;font-weight:750">${money(g.saved)}</span>
  ${g.target > 0 ? `<div style="width:100%">${progress(fundPct(g), fundColor(g), 6)}</div><span class="muted small">of ${money(g.target, { decimals: false })}</span>` : '<span class="muted small">No target</span>'}
</button>`;
function fundPace(g) {
  if (!(g.target > 0)) return '';
  if (g.saved >= g.target) return '<span class="pos small" style="font-weight:650">Target reached 🎉</span>';
  if (!g.deadline) return '';
  const weeks = Math.max(Math.ceil(M.dayDiff(new Date(), g.deadline) / 7), 1);
  return `<span class="small ellipsis" style="font-weight:650;color:${fundColor(g)}">${money((g.target - g.saved) / weeks, { decimals: false })}/week to hit it</span>`;
}

function fundsList() {
  if (!D().goals.length) return empty('🔒', 'Set money aside', "Make a fund for a trip, gifts or emergencies. Money you put in leaves your balance, so you don't spend it by accident.", 'Create a fund', 'sheet', 'data-sheet="goal"');
  return `<div class="card"><div class="muted small">Set aside in funds</div><div class="num" style="font-size:32px;font-weight:750">${money(M.totalInFunds())}</div>
      <div class="muted small" style="margin-top:4px">Not counted in the ${money(M.totalBalance())} you have to spend.</div></div>
    <div class="grid2">${D().goals.map(g => `<div class="card goal tap" role="button" data-act="push" data-view="fund" data-id="${g.id}" style="border-color:${hexA(fundColor(g), 0.4)}">
        <div class="bgtint" style="background:${grad(CARD_STYLES[g.style] ? g.style : 'mint')}"></div>
        <span style="font-size:28px">${g.emoji}</span>
        <b class="ellipsis">${esc(g.name)}</b>
        <span class="num" style="font-size:21px;font-weight:750">${money(g.saved)}</span>
        <span class="muted small">${g.target > 0 ? `of ${money(g.target, { decimals: false })} · ${Math.round(fundPct(g) * 100)}%` : 'No target'}</span>
        ${g.target > 0 ? progress(fundPct(g), fundColor(g), 6) : ''}
        ${fundPace(g)}
        <button class="chip tap" style="margin-top:auto" data-act="sheet" data-sheet="fund" data-type="in" data-id="${g.id}">＋ Add money</button>
      </div>`).join('')}</div>`;
}

app.views.funds = {
  title: () => 'Funds',
  right: () => `<button class="nav-icon tap" data-act="sheet" data-sheet="goal" aria-label="New fund">${icon('plus', 20)}</button>`,
  render: () => `<div class="stack">${fundsList()}</div>`,
};

app.views.fund = {
  title: p => M.fund(p.id)?.name ?? 'Fund',
  largeTitle: false,
  right: p => M.fund(p.id) ? `<button class="nav-icon tap" data-act="goal-menu" data-id="${p.id}" aria-label="Fund options">${icon('more', 20)}</button>` : '',
  render(p) {
    const g = M.fund(p.id);
    if (!g) return empty('🔒', 'Fund removed', 'This fund no longer exists.');
    const txs = D().transactions.filter(t => t.fundID === g.id);
    const held = Object.entries(g.parts).filter(([id]) => M.account(id));
    return `
      <div class="card goal fund-hero" style="border-color:${hexA(fundColor(g), 0.4)}">
        <div class="bgtint" style="background:${grad(CARD_STYLES[g.style] ? g.style : 'mint')}"></div>
        <div style="font-size:50px;line-height:1.1">${g.emoji}</div>
        <b style="font-size:17px">${esc(g.name)}</b>
        <div class="num" style="font-size:40px;font-weight:750;letter-spacing:-1px">${money(g.saved)}</div>
        ${g.target > 0 ? `<div style="width:100%;max-width:320px">${progress(fundPct(g), fundColor(g), 8)}</div>
          <span class="muted small">${Math.round(fundPct(g) * 100)}% of ${money(g.target)}${g.deadline ? ` · by ${new Date(g.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</span>` : ''}
        ${fundPace(g)}
      </div>
      <div class="quick three">
        <button class="tap" data-act="sheet" data-sheet="fund" data-type="in" data-id="${g.id}"><div class="circle">${icon('plus', 22)}</div>Add</button>
        <button class="tap" data-act="fund-spend" data-id="${g.id}"><div class="circle">${icon('chart', 21)}</div>Spend</button>
        <button class="tap" data-act="fund-out" data-id="${g.id}"><div class="circle">${icon('down', 22)}</div>Take out</button>
      </div>
      ${held.length ? `<div class="card section" style="margin-top:22px"><div class="muted small">Where this money sits</div>
        <div class="stack" style="gap:8px;margin-top:10px">${held.map(([id, v]) => `<div class="row small"><span class="grow ellipsis" style="font-weight:600">${esc(M.account(id).name)}</span><b class="num">${money(v)}</b></div>`).join('')}</div></div>` : ''}
      <div class="section">${txs.length ? sectionHead('History') + txList(txs) : empty('🧾', 'No history yet', "Money you add, spend or take out will show up here.")}</div>`;
  },
};

app.views.home = {
  largeTitle: false,
  title: () => 'Home',
  mount(el) { el.classList.toggle('dash', isWide()); },
  render() {
    if (isWide()) return dashboard();
    const s = D().settings, m = M.monthInterval();
    const initials = (s.name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('') || 'S').toUpperCase();
    const h = new Date().getHours();
    const greet = h >= 5 && h < 12 ? 'Good morning' : h < 17 && h >= 12 ? 'Good afternoon' : h < 22 && h >= 17 ? 'Good evening' : 'Up late?';
    const ins = M.insights();
    const days = M.daysUntilPayday();
    return `
      <div class="glow"></div>
      <div class="home-head">
        <button class="avatar tap" data-act="push" data-view="settings">${esc(initials)}</button>
        <div class="grow"><div class="muted small">${greet}</div><div style="font-weight:750;font-size:17px">${esc(s.name || 'Welcome')}</div></div>
        ${cloudButton()}
        <button class="nav-icon tap" data-act="toggle-hide">${icon(s.hideBalances ? 'eyeOff' : 'eye', 19)}</button>
      </div>
      ${installHint()}
      ${recapCard()}
      <div class="hero">
        <div class="label">${balanceLabel()}</div>
        <div class="amount num" data-act="toggle-hide" data-count="${M.totalBalance()}" data-key="total">${money(M.totalBalance())}</div>
        <div class="chips">
          <span class="pos">↙ ${money(M.earned(m), { decimals: false })}</span>
          <span class="neg">↗ ${money(M.spent(m), { decimals: false })}</span>
          <span class="muted">this month</span>
        </div>
        ${fundsLine()}
      </div>
      <div class="quick">
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="expense"><div class="circle">${icon('plus', 22)}</div>Add</button>
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="income"><div class="circle">${icon('down', 22)}</div>Income</button>
        <button class="tap" data-act="${D().accounts.length > 1 ? 'sheet' : 'sheet'}" data-sheet="${D().accounts.length > 1 ? 'tx' : 'account'}" data-type="transfer"><div class="circle">${icon('swap', 22)}</div>Move</button>
        <button class="tap" data-act="tab" data-tab="spending"><div class="circle">${icon('chart', 22)}</div>Spending</button>
      </div>

      <div class="section">
        ${!M.hasPayday() ? `
        <button class="card pay-mini tap" data-act="sheet" data-sheet="payday">
          <div class="income-emoji" style="width:64px;height:64px;font-size:30px">💸</div>
          <div class="grow"><div style="font-weight:750;font-size:16px">Set up your payday</div>
            <div class="muted small" style="margin-top:3px">Add your income to get a countdown and a daily budget.</div></div>
          <span class="muted">${icon('chevronR', 18)}</span>
        </button>` : `
        <button class="card pay-mini tap" data-act="tab" data-tab="payday">
          ${ring(M.payCycleProgress(), 64, 7, ['var(--accent)', 'var(--accent-2)'], `<b style="font-size:20px">${days}</b>`)}
          <div class="grow">
            <div style="font-weight:750;font-size:16px" class="ellipsis">${days === 0 ? 'Payday is today 🎉' : `${days} day${days === 1 ? '' : 's'} until payday`}</div>
            <div class="num" style="font-family:ui-monospace,Menlo,monospace;font-size:13px;font-weight:600;color:var(--accent-2);margin:3px 0" data-cd="short"></div>
            <div class="muted small ellipsis">${esc(M.nextPaydaySources().map(x => x.src.label).join(' + '))} · Safe: ${money(Math.max(M.safeToSpendPerDay(), 0), { decimals: false })}/day</div>
          </div>
          <span class="muted">${icon('chevronR', 18)}</span>
        </button>`}
      </div>

      <div class="grid2 section">
        <button class="card tile-btn tap" data-act="sheet" data-sheet="afford">
          <span class="tile-emoji">🤔</span><b>Can I afford it?</b><span class="muted small">Check before you buy</span>
        </button>
        <button class="card tile-btn tap" data-act="push" data-view="achievements">
          <span class="tile-emoji">🏆</span><b>Achievements</b><span class="muted small">${Object.keys(D().achievements).length} of ${M.ACHIEVEMENTS.length} unlocked</span>
        </button>
      </div>

      <div class="section">
        ${sectionHead('Funds', D().goals.length ? 'See all' : '', 'push', 'data-view="funds"')}
        <div class="hscroll">
          ${D().goals.map(fundMini).join('')}
          <button class="add-card fund-add tap" data-act="sheet" data-sheet="goal" style="${D().goals.length ? '' : 'width:232px'}"><div class="circle">${icon('plus', 20)}</div>${D().goals.length ? 'New fund' : 'Set money aside'}</button>
        </div>
      </div>

      <div class="section">
        ${sectionHead('Accounts', D().accounts.length ? 'See all' : '', 'push', 'data-view="accounts"')}
        <div class="hscroll">
          ${D().accounts.map(a => accCard(a, true)).join('')}
          <button class="add-card tap" data-act="sheet" data-sheet="account" style="${D().accounts.length ? '' : 'width:232px'}"><div class="circle">${icon('plus', 22)}</div>Add account</button>
        </div>
      </div>

      ${ins.length ? `<div class="section" style="margin-top:12px">
        ${sectionHead('Insights')}
        <div class="hscroll">${ins.map(i => `<div class="card insight"><div class="badge" style="background:${hexA(i.tint, 0.16)}">${i.emoji}</div><b>${esc(i.title)}</b><span>${esc(i.detail)}</span></div>`).join('')}</div>
      </div>` : ''}

      <div class="section" style="margin-top:${ins.length ? 12 : 26}px">
        ${sectionHead('Recent', D().transactions.length ? 'See all' : '', 'push', 'data-view="allTx"')}
        ${!D().accounts.length
          ? empty('💳', 'Add your first account', 'Add your bank accounts and their balances to see everything in one place.', 'Add account', 'sheet', 'data-sheet="account"')
          : !D().transactions.length
            ? empty('✨', 'Nothing here yet', 'Log what you spend and Stash will show you where your money goes.', 'Add a transaction', 'sheet', 'data-sheet="tx" data-type="expense"')
            : txList(D().transactions.slice(0, 8))}
      </div>`;
  },
};

// ---------- Accounts ----------

// ---------- Wide dashboard (big laptop screens) ----------

function dashboard() {
  const s = D().settings, m = M.monthInterval();
  const initials = (s.name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('') || 'S').toUpperCase();
  const h = new Date().getHours();
  const greet = h >= 5 && h < 12 ? 'Good morning' : h < 17 && h >= 12 ? 'Good afternoon' : h < 22 && h >= 17 ? 'Good evening' : 'Up late?';
  const nd = v => money(v, { decimals: false });
  const cats = M.byCategory(m), total = cats.reduce((t, c) => t + c.amount, 0);
  const days = M.daysUntilPayday(), safe = Math.max(M.safeToSpendPerDay(), 0), left = safe - M.spentToday();
  const bills = M.billsBeforePayday().slice(0, 5);
  const ins = M.insights();
  const mp = new Date().getDate() / M.daysInMonth(new Date());
  const head = (t, extra = '') => `<div class="dash-head"><b>${t}</b>${extra}</div>`;
  const link = (label, act, attrs) => `<button class="tap dash-link" data-act="${act}" ${attrs}>${label}</button>`;

  const balance = `<div class="card dash-balance">
      <div class="muted small">${balanceLabel()}</div>
      <div class="amount num" data-act="toggle-hide" data-count="${M.totalBalance()}" data-key="total">${money(M.totalBalance())}</div>
      <div class="chips"><span class="pos">↙ ${nd(M.earned(m))}</span><span class="neg">↗ ${nd(M.spent(m))}</span><span class="muted">this month</span></div>
      ${fundsLine()}
      <div class="quick">
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="expense"><div class="circle">${icon('plus', 20)}</div>Add<kbd>N</kbd></button>
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="income"><div class="circle">${icon('down', 20)}</div>Income<kbd>I</kbd></button>
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="transfer"><div class="circle">${icon('swap', 20)}</div>Move<kbd>T</kbd></button>
        <button class="tap" data-act="sheet" data-sheet="afford"><div class="circle">🤔</div>Afford?<kbd>A</kbd></button>
      </div></div>`;

  const accounts = `<div class="card">${head('Accounts', link('See all', 'push', 'data-view="accounts"'))}
      <div class="stack" style="gap:4px">${D().accounts.map(a => `
        <button class="row tap dash-row" data-act="open-account" data-id="${a.id}">
          <div class="acc-dot" style="background:${grad(a.style)}">${esc((a.bank || a.name)[0] || '•')}</div>
          <div class="grow" style="min-width:0"><div class="ellipsis" style="font-weight:650">${esc(a.name)}</div><div class="muted small ellipsis">${esc(a.bank || '')}</div></div>
          <div style="text-align:right"><b class="num bal">${money(a.balance)}</b>${M.inFunds(a.id) > 0 ? `<div class="muted small num">${money(a.balance + M.inFunds(a.id))} in bank</div>` : ''}</div></button>`).join('') || '<div class="muted small">No accounts yet.</div>'}
        <button class="add-row tap" data-act="sheet" data-sheet="account">${icon('plus', 16)} Add account</button></div></div>`;

  const funds = `<div class="card">${head('Funds', link('See all', 'push', 'data-view="funds"'))}
      <div class="stack" style="gap:4px">${D().goals.slice(0, 5).map(g => `
        <button class="row tap dash-row" data-act="push" data-view="fund" data-id="${g.id}">
          <span style="font-size:22px;width:30px;text-align:center">${g.emoji}</span>
          <div class="grow" style="min-width:0"><div class="row" style="gap:6px"><span class="grow ellipsis" style="font-weight:650">${esc(g.name)}</span><b class="num">${money(g.saved)}</b></div>
            ${g.target > 0 ? `<div style="margin-top:7px">${progress(fundPct(g), fundColor(g), 5)}</div>` : ''}</div></button>`).join('')}
        <button class="add-row tap" data-act="sheet" data-sheet="goal">${icon('plus', 16)} New fund</button></div></div>`;

  const recent = `<div class="card">${head('Recent', link('See all', 'push', 'data-view="allTx"'))}
      ${D().transactions.length ? txList(D().transactions.slice(0, 8)) : '<div class="muted small">Nothing logged yet. Press N to add an expense.</div>'}</div>`;

  const spending = `<div class="card">${head(`${m.start.toLocaleDateString(undefined, { month: 'long' })} spending`, link('Details', 'tab', 'data-tab="spending"'))}
      ${total ? `<div class="dash-donut">
        <div class="donut-wrap"><svg viewBox="0 0 250 250" class="donut">${donutPaths(cats, total, '')}</svg>
          <div class="donut-center" style="padding:0 30px"><span class="muted small">Spent</span><span class="num" style="font-weight:750;font-size:19px">${nd(total)}</span></div></div>
        <div class="grow stack" style="gap:9px">${cats.slice(0, 5).map(c => `
          <button class="row tap" style="gap:8px;width:100%;text-align:left" data-act="push" data-view="category" data-cat="${c.category}" data-offset="0">
            <span class="cat-dot" style="background:${CATS[c.category].color}"></span><span class="grow ellipsis small" style="font-weight:600">${CATS[c.category].title}</span>
            <span class="num small" style="font-weight:650">${nd(c.amount)}</span></button>`).join('')}</div>
      </div>` : '<div class="muted small">No spending this month yet.</div>'}</div>`;

  const budgets = D().budgets.length ? `<div class="card">${head('Budgets', link('Plan', 'tab', 'data-tab="plan"'))}
      <div class="stack" style="gap:12px">${D().budgets.map(b => {
        const u = M.spentOn(b.category, m), r = b.limit ? u / b.limit : 0;
        const col = r > 1 ? '#ff5c66' : r > mp + 0.1 ? '#ff9933' : CATS[b.category].color;
        return `<div><div class="row small" style="margin-bottom:6px"><span class="grow" style="font-weight:600">${CATS[b.category].emoji} ${CATS[b.category].title}</span>
          <span class="num ${r > 1 ? 'neg' : 'muted'}">${nd(u)} / ${nd(b.limit)}</span></div>${progress(r, col, 6)}</div>`;
      }).join('')}</div></div>` : '';

  const payday = M.hasPayday() ? `<button class="card dash-pay tap" data-act="tab" data-tab="payday">
      ${ring(M.payCycleProgress(), 128, 12, ['var(--accent)', 'var(--accent-2)', 'var(--pos)'], `<b class="num" style="font-size:34px;line-height:1">${days}</b><div class="muted" style="font-size:12px;font-weight:600">${days === 1 ? 'day' : 'days'} to payday</div>`)}
      <div class="grow" style="min-width:0">
        <div class="num" style="font-family:ui-monospace,Menlo,monospace;font-size:14px;font-weight:600;color:var(--accent-2)" data-cd="short"></div>
        <div class="ellipsis" style="font-weight:700;margin:6px 0 10px">${esc(M.nextPaydaySources().map(x => `${x.src.emoji} ${x.src.label}`).join(' + '))}</div>
        <div class="row small" style="justify-content:space-between"><span class="muted">Safe / day</span><b class="num">${money(safe)}</b></div>
        <div class="row small" style="justify-content:space-between;margin-top:4px"><span class="muted">Left today</span><b class="num ${left >= 0 ? 'pos' : 'neg'}">${money(left)}</b></div>
      </div></button>`
    : `<button class="card row tap" data-act="sheet" data-sheet="payday"><div style="font-size:30px">💸</div><div class="grow"><b>Set up your payday</b><div class="muted small">Get a countdown and a daily budget.</div></div></button>`;

  const billsCard = `<div class="card">${head('Leaving before payday', `<span class="muted small num">${nd(M.billsBeforePaydayTotal())}</span>`)}
      <div class="stack" style="gap:10px">${bills.length ? bills.map(b => `<div class="row small">${catIcon(b.category, 30)}<span class="grow ellipsis" style="font-weight:600">${esc(b.name)}</span>
        <span class="muted">${M.relativeDay(b.nextDue)}</span><b class="num" style="min-width:64px;text-align:right">${money(b.amount)}</b></div>`).join('') : '<div class="muted small">No bills before your next payout 🙌</div>'}</div></div>`;

  const insights = ins.length ? `<div class="card">${head('Insights')}<div class="stack" style="gap:14px">${ins.slice(0, 4).map(i => `
      <div class="row" style="align-items:flex-start"><div class="badge-sm" style="background:${hexA(i.tint, 0.16)}">${i.emoji}</div>
        <div class="grow"><div style="font-weight:650;font-size:14px">${esc(i.title)}</div><div class="muted small" style="line-height:1.35;margin-top:2px">${esc(i.detail)}</div></div></div>`).join('')}</div></div>` : '';

  const tiles = `<div class="grid2">
      <button class="card tile-btn tap" data-act="open-recap" data-offset="-1"><span class="tile-emoji">✨</span><b>Monthly recap</b><span class="muted small">Last month in a nutshell</span></button>
      <button class="card tile-btn tap" data-act="push" data-view="achievements"><span class="tile-emoji">🏆</span><b>Achievements</b><span class="muted small">${Object.keys(D().achievements).length} of ${M.ACHIEVEMENTS.length}</span></button></div>`;

  return `<div class="glow"></div>
    <div class="home-head dash-top">
      <button class="avatar tap" data-act="push" data-view="settings">${esc(initials)}</button>
      <div class="grow"><div class="muted small">${greet}</div><div style="font-weight:750;font-size:20px">${esc(s.name || 'Welcome')}</div></div>
      <button class="nav-icon tap" data-act="show-shortcuts" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">${icon('keyboard', 19)}</button>
      ${cloudButton()}
      <button class="nav-icon tap" data-act="toggle-hide">${icon(s.hideBalances ? 'eyeOff' : 'eye', 19)}</button>
    </div>
    ${recapCard()}
    <div class="dash-grid">
      <div class="stack dash-col">${balance}${accounts}${recent}</div>
      <div class="stack dash-col">${payday}${funds}${spending}${budgets}</div>
      <div class="stack dash-col">${billsCard}${insights}${tiles}</div>
    </div>`;
}

// ---------- Monthly recap ----------

app.views.recap = {
  title: p => M.monthInterval(+p.offset).start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
  largeTitle: false,
  render(p) {
    p.offset = +(p.offset ?? -1);
    const x = M.monthRecap(p.offset), name = x.r.start.toLocaleDateString(undefined, { month: 'long' });
    const nd = v => money(v, { decimals: false });
    const picker = `<div class="month-picker">
      <button class="tap" data-act="recap-month" data-d="-1">${icon('chevronL', 20)}</button>
      <b>${x.r.start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
      <button class="tap" data-act="recap-month" data-d="1" ${p.offset >= 0 ? 'disabled' : ''}>${icon('chevronR', 20)}</button></div>`;
    if (!x.txCount && !x.income) return picker + empty('🗓️', `Nothing logged in ${name}`, 'Once you log some spending, your recap shows up here.');
    const fact = (emoji, label, value, sub = '') => `<div class="card recap-fact"><div class="recap-emoji">${emoji}</div><div class="muted small">${label}</div><div class="v">${value}</div>${sub ? `<div class="muted small">${sub}</div>` : ''}</div>`;
    const top3 = x.cats.slice(0, 3);
    return `${picker}
      <div class="card recap-hero">
        <div class="recap-kicker">${p.offset === 0 ? `${name} so far` : `Your ${name}`}</div>
        <div class="muted" style="margin-top:14px">You spent</div>
        <div class="recap-big num" data-count="${x.total}" data-key="recap-${p.offset}">${money(x.total)}</div>
        ${x.change !== null ? `<div class="recap-chip ${x.change <= 0 ? 'good' : 'bad'}">${x.change <= 0 ? '▼' : '▲'} ${Math.round(Math.abs(x.change) * 100)}% vs ${M.monthInterval(p.offset - 1).start.toLocaleDateString(undefined, { month: 'long' })}</div>` : ''}
        <div class="recap-verdict">${x.income > 0 ? (x.saved >= 0 ? `You kept <b class="pos">${nd(x.saved)}</b> of what came in 🌱` : `You spent <b class="neg">${nd(-x.saved)}</b> more than came in`) : `${x.txCount} expenses logged`}</div>
      </div>
      <div class="recap-grid">
        ${fact('💰', 'Money in', nd(x.income))}
        ${fact('📆', 'Daily average', money(x.avg))}
        ${x.biggest ? fact('🧾', 'Biggest expense', money(x.biggest.amount), esc(x.biggest.title)) : ''}
        ${x.topPlace ? fact('📍', 'Most visited', esc(x.topPlace.name), `${x.topPlace.count}× · ${nd(x.topPlace.total)}`) : ''}
        ${x.busiestDay ? fact('📅', 'Big spending day', x.busiestDay) : ''}
        ${x.budgets.length ? fact('🎯', 'Budgets kept', `${x.budgetsOk} of ${x.budgets.length}`, x.budgetsOk === x.budgets.length ? 'All on track 👏' : '') : ''}
      </div>
      ${top3.length ? `<div class="card section" style="margin-top:14px"><b style="font-size:17px">Where it went</b>
        <div class="stack" style="margin-top:14px;gap:14px">${top3.map((c, i) => `<div class="row">
          <span class="recap-rank">${['🥇', '🥈', '🥉'][i]}</span>${catIcon(c.category, 36)}
          <div class="grow"><div class="row" style="gap:6px"><b class="grow">${CATS[c.category].title}</b><b class="num">${nd(c.amount)}</b></div>
            <div style="margin-top:7px">${progress(c.amount / x.total, CATS[c.category].color, 6)}</div></div></div>`).join('')}</div></div>` : ''}
      <div class="card section" style="margin-top:14px">
        <div class="row"><b class="grow" style="font-size:17px">No-spend days</b><b class="num pos">${x.noSpendDays}</b><span class="muted small">/ ${x.days}</span></div>
        <div class="nospend-dots">${x.dayDots.map((free, i) => `<i class="${free ? 'free' : ''}" title="${i + 1}"></i>`).join('')}</div>
        <div class="muted small">Green days had no spending apart from bills.</div>
      </div>
      ${x.achievements.length ? `<div class="card section" style="margin-top:14px"><b style="font-size:17px">Unlocked this month</b>
        <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px">${x.achievements.map(a => `<span class="chip">${a.emoji} ${a.title}</span>`).join('')}</div></div>` : ''}`;
  },
};

app.views.accounts = {
  title: () => 'Accounts',
  right: () => `<button class="nav-icon tap" data-act="sheet" data-sheet="account">${icon('plus', 20)}</button>`,
  render() {
    return `
      <div style="text-align:center;margin-bottom:20px">
        <div class="muted small">Across ${D().accounts.length} account${D().accounts.length === 1 ? '' : 's'}</div>
        <div class="num" style="font-size:40px;font-weight:750;margin:2px 0">${money(M.totalBalance())}</div>
        ${fundsLine()}
      </div>
      <div class="stack">${D().accounts.map(a => accCard(a)).join('')}
        <button class="pill-btn secondary tap" data-act="sheet" data-sheet="account">＋ Add account</button>
      </div>`;
  },
};

app.views.account = {
  title: p => M.account(p.id)?.name ?? 'Account',
  right: p => `<button class="nav-icon tap" data-act="sheet" data-sheet="account" data-id="${p.id}">${icon('pencil', 18)}</button>`,
  render(p) {
    const a = M.account(p.id);
    if (!a) return empty('🗂️', 'Account removed', 'This account no longer exists.');
    const txs = D().transactions.filter(t => t.accountID === a.id || t.toAccountID === a.id);
    const m = M.monthInterval();
    const inM = txs.filter(t => new Date(t.date) >= m.start && (t.type === 'income' || t.toAccountID === a.id)).reduce((s, t) => s + t.amount, 0);
    const outM = txs.filter(t => new Date(t.date) >= m.start && t.accountID === a.id && t.type !== 'income' && t.type !== 'fund').reduce((s, t) => s + t.amount, 0);
    return `
      ${accCard(a, false, 'sheet" data-sheet="account')}
      <div class="quick">
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="income" data-account="${a.id}"><div class="circle">${icon('plus', 22)}</div>Income</button>
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="expense" data-account="${a.id}"><div class="circle">${icon('minus', 22)}</div>Expense</button>
        <button class="tap" data-act="sheet" data-sheet="tx" data-type="transfer" data-account="${a.id}"><div class="circle">${icon('swap', 22)}</div>Move</button>
        <button class="tap" data-act="sheet" data-sheet="account" data-id="${a.id}"><div class="circle">${icon('pencil', 20)}</div>Edit</button>
      </div>
      <div class="grid2 section">
        ${stat('In this month', money(inM), '↙', '#33db8c')}
        ${stat('Out this month', money(outM), '↗', '#ff5c66')}
      </div>
      <div class="section">${txs.length ? sectionHead('Transactions') + txList(txs, false) : empty('🧾', 'No transactions yet', "Add income or expenses and they'll show up here.")}</div>`;
  },
};

app.views.allTx = {
  title: () => 'Transactions',
  render(p) {
    p.filter ??= 'all';
    p.q ??= '';
    return `
      <div class="form" style="margin-bottom:12px"><div class="f">${icon('search', 18)}<input data-param="q" placeholder="Search transactions" value="${esc(p.q)}" style="text-align:left"></div></div>
      ${segmented('txfilter', [{ value: 'all', label: 'All' }, { value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfers' }], p.filter, 'set-param', 'data-param="filter"')}
      <div class="partial section" style="margin-top:18px">${this.partial(p)}</div>`;
  },
  partial(p) {
    const q = p.q.toLowerCase();
    const txs = D().transactions.filter(t => (p.filter === 'all' || t.type === p.filter || (p.filter === 'transfer' && t.type === 'fund')) &&
      (!q || t.title.toLowerCase().includes(q) || CATS[t.category].title.toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q)));
    return txs.length ? txList(txs) : empty('🔍', 'No matches', 'Try another search or filter.');
  },
};

// ---------- Spending ----------

function arcPath(cx, cy, r0, r1, a0, a1) {
  const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`;
}

export function donutPaths(cats, total, act = 'donut') {
  let a = -Math.PI / 2;
  const gap = cats.length > 1 ? 0.025 : 0;
  return cats.map(c => {
    const sweep = (c.amount / total) * Math.PI * 2;
    const d = arcPath(125, 125, 84, 118, a + gap / 2, a + Math.max(sweep - gap / 2, gap / 2 + 0.001));
    a += sweep;
    return `<path d="${d}" fill="${CATS[c.category].color}" ${act ? `data-act="${act}" data-cat="${c.category}" data-amount="${c.amount}"` : ''}/>`;
  }).join('');
}

app.views.spending = {
  title: () => 'Spending',
  render(p) {
    p.offset ??= 0;
    const r = M.monthInterval(p.offset);
    const cats = M.byCategory(r);
    const total = cats.reduce((s, c) => s + c.amount, 0);
    const income = M.earned(r);
    // For the current month, compare with the same point in last month so it's fair.
    const lastR = M.monthInterval(p.offset - 1);
    const lastTotal = M.spent(p.offset === 0 ? { start: lastR.start, end: new Date(lastR.start.getTime() + (Date.now() - r.start)) } : lastR);
    const picker = `<div class="month-picker">
      <button class="tap" data-act="month" data-d="-1">${icon('chevronL', 20)}</button>
      <b>${r.start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
      <button class="tap" data-act="month" data-d="1" ${p.offset >= 0 ? 'disabled' : ''}>${icon('chevronR', 20)}</button></div>`;
    if (!total) return picker + empty('🍩', 'No spending this month', 'Expenses you log will be broken down here by category.');

    const paths = donutPaths(cats, total);
    const change = lastTotal > 0 ? (total - lastTotal) / lastTotal : null;

    // Day-by-day bars
    const days = [];
    for (let d = new Date(r.start); d < r.end && d <= new Date(); d = M.addDays(d, 1)) days.push({ d: new Date(d), v: 0 });
    M.txIn(r, 'expense').forEach(t => { const i = new Date(t.date).getDate() - 1; if (days[i]) days[i].v += t.amount; });
    const max = Math.max(...days.map(x => x.v), 1);
    const avg = days.reduce((s, x) => s + x.v, 0) / Math.max(days.length, 1);

    const daysElapsed = p.offset === 0 ? new Date().getDate() : M.daysInMonth(r.start);
    const saved = income - total;
    const merchants = Object.values(M.txIn(r, 'expense').reduce((acc, t) => {
      (acc[t.title] ??= { name: t.title, total: 0, count: 0, cat: t.category });
      acc[t.title].total += t.amount; acc[t.title].count++;
      return acc;
    }, {})).sort((x, y) => y.total - x.total).slice(0, 5);

    return `${picker}
      ${p.offset < 0 ? `<button class="card row tap recap-cta" style="width:100%;text-align:left;margin-bottom:14px" data-act="open-recap" data-offset="${p.offset}">
        <div style="font-size:26px">✨</div><div class="grow"><b>${r.start.toLocaleDateString(undefined, { month: 'long' })} recap</b><div class="muted small">Your month in a nutshell</div></div><span class="muted">${icon('chevronR', 18)}</span></button>` : ''}
      <div class="card" style="padding:22px 16px 16px">
        <div class="donut-wrap"><svg viewBox="0 0 250 250" class="donut">${paths}</svg>
          <div class="donut-center" data-total="${total}">
            <span class="muted small">Spent</span><span class="v num">${money(total)}</span>
            ${change !== null ? `<span class="small ${change >= 0 ? 'neg' : 'pos'}" style="font-weight:650;line-height:1.3">${change >= 0 ? '▲' : '▼'} ${Math.round(Math.abs(change) * 100)}%<br><span class="muted" style="font-weight:550">vs ${p.offset === 0 ? 'this time last month' : 'last month'}</span></span>` : ''}
          </div>
        </div>
        <div class="muted small" style="text-align:center;margin-top:10px;opacity:.7">Tap a slice to explore</div>
      </div>
      <div class="grid2 section" style="margin-top:14px">
        ${stat('Income', money(income, { decimals: false }), '💰', '#33db8c')}
        ${stat('Daily average', money(total / Math.max(daysElapsed, 1)), '📆', 'var(--accent-2)')}
        ${stat(saved >= 0 ? 'Saved' : 'Overspent', money(Math.abs(saved), { decimals: false }), saved >= 0 ? '🌱' : '🔥', saved >= 0 ? '#33db8c' : '#ff5c66')}
        ${stat('Transactions', M.txIn(r, 'expense').length, '🧾', 'var(--accent)')}
      </div>
      <div class="card section" style="margin-top:14px">
        <b style="font-size:17px">Day by day</b>
        <div class="bars" style="margin-top:14px">
          ${days.map((x, i) => `<div class="b ${x.v ? '' : 'zero'}" style="height:${(x.v / max) * 100}%;animation-delay:${i * 12}ms"></div>`).join('')}
          <div class="avg" style="bottom:${(avg / max) * 140}px"><span>avg ${money(avg, { hide: false, decimals: false })}</span></div>
        </div>
        <div class="bar-labels"><span>1</span><span>${Math.ceil(days.length / 2)}</span><span>${days.length}</span></div>
      </div>
      <div class="card section" style="margin-top:14px">
        <b style="font-size:17px">By category</b>
        <div style="margin-top:8px">${cats.map(c => `
          <button class="row tap" style="width:100%;padding:8px 0;text-align:left" data-act="push" data-view="category" data-cat="${c.category}" data-offset="${p.offset}">
            ${catIcon(c.category, 38)}
            <div class="grow">
              <div class="row" style="gap:6px"><b class="grow ellipsis" style="font-size:15px">${CATS[c.category].title}</b><b class="num" style="font-size:15px">${money(c.amount)}</b></div>
              <div class="row" style="gap:8px;margin-top:7px"><div class="grow">${progress(c.amount / total, CATS[c.category].color, 6)}</div>
              <span class="muted small num" style="width:34px;text-align:right;font-weight:650">${Math.round(c.amount / total * 100)}%</span></div>
            </div>
          </button>`).join('')}</div>
      </div>
      <div class="card section" style="margin-top:14px">
        <b style="font-size:17px">Where it went most</b>
        <div class="stack" style="margin-top:12px">${merchants.map((m, i) => `
          <div class="row"><span class="muted" style="width:16px;font-weight:700">${i + 1}</span>${catIcon(m.cat, 34)}
            <div class="grow"><div class="ellipsis" style="font-weight:650">${esc(m.name)}</div><div class="muted small">${m.count}× this month</div></div>
            <b class="num">${money(m.total)}</b></div>`).join('')}</div>
      </div>`;
  },
};

app.views.category = {
  title: p => CATS[p.cat].title,
  render(p) {
    const r = M.monthInterval(+p.offset || 0);
    const txs = M.txIn(r, 'expense').filter(t => t.category === p.cat);
    const total = txs.reduce((s, t) => s + t.amount, 0);
    const b = D().budgets.find(x => x.category === p.cat);
    return `
      <div style="text-align:center;margin-bottom:20px;display:flex;flex-direction:column;align-items:center;gap:8px">
        ${catIcon(p.cat, 64)}
        <div class="num" style="font-size:38px;font-weight:750">${money(total)}</div>
        <div class="muted small">${txs.length} transactions in ${r.start.toLocaleDateString(undefined, { month: 'long' })}</div>
      </div>
      ${b ? `<div class="card" style="margin-bottom:18px"><div class="row" style="margin-bottom:10px"><b class="grow">Budget</b>
        <span class="muted small num">${money(total, { decimals: false })} / ${money(b.limit, { decimals: false })}</span></div>
        ${progress(total / b.limit, total > b.limit ? '#ff5c66' : CATS[p.cat].color)}</div>` : ''}
      ${txList(txs)}`;
  },
};

// ---------- Payday ----------

const schedText = src => {
  const n = src.dayOfMonth, th = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  if (src.schedule === 'monthly') return `Monthly on the ${n}${th}`;
  if (src.schedule === 'lastWorkingDay') return 'Last working day';
  return src.schedule === 'weekly' ? 'Every week' : 'Every 2 weeks';
};

app.views.payday = {
  title: () => 'Payday',
  right: () => `<button class="nav-icon tap" data-act="sheet" data-sheet="payday">${icon('plus', 20)}</button>`,
  render() {
    if (!M.hasPayday()) return `
      <div class="card" style="text-align:center;padding:34px 20px">
        <div style="font-size:52px">💸</div>
        <div style="font-size:20px;font-weight:750;margin-top:10px">When does money come in?</div>
        <div class="muted" style="margin-top:6px;line-height:1.45">Add your salary, BAföG, money from family or anything else that pays you regularly. Stash counts down to the next one.</div>
        <button class="pill-btn tap" style="margin-top:20px;width:100%" data-act="sheet" data-sheet="payday">Add income</button>
      </div>`;
    const next = M.nextPayday(), proj = M.projectedAtPayday(), ok = proj >= 0;
    const nextSrcs = M.nextPaydaySources();
    const nextAmount = nextSrcs.reduce((t, x) => t + x.src.amount, 0);
    const safe = Math.max(M.safeToSpendPerDay(), 0), left = safe - M.spentToday();
    const bills = M.billsBeforePayday();
    const prev = M.previousPayday();
    const spentCycle = M.spent({ start: prev, end: new Date(Math.max(Date.now(), prev)) });
    const cp = M.countdownParts(next);
    const nd = v => money(v, { decimals: false });
    const days = M.daysUntilPayday();
    const upcoming = M.upcomingIncome();
    return `
      <div class="card" style="display:flex;flex-direction:column;align-items:center;gap:22px;padding:24px 16px">
        ${ring(M.payCycleProgress(), 230, 18, ['var(--accent)', 'var(--accent-2)', 'var(--pos)'],
          `<div class="num" style="font-size:64px;font-weight:750;line-height:1">${days}</div><div class="muted" style="font-weight:550;margin-top:4px">${days === 0 ? 'payday today' : days === 1 ? 'day to go' : 'days to go'}</div>`)}
        <div class="countdown-units">
          ${['d', 'h', 'm', 's'].map((u, i) => `<div><b data-cd="${u}">${String(cp[u]).padStart(2, '0')}</b><span>${['days', 'hours', 'mins', 'secs'][i]}</span></div>`).join('')}
        </div>
        <div style="text-align:center">
          <div style="font-size:18px;font-weight:750">${nextSrcs.map(x => `${x.src.emoji} ${esc(x.src.label)}`).join(' + ')}</div>
          <div class="muted small" style="margin-top:3px">${next.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
          ${nextAmount > 0 ? `<div class="pos num" style="font-size:21px;font-weight:750;margin-top:8px">+ ${money(nextAmount)}</div>` : ''}
        </div>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="row" style="justify-content:space-between">
          <b style="font-size:17px">Your income</b>
          ${M.monthlyIncome() > 0 ? `<span class="muted small num">≈ ${nd(M.monthlyIncome())} / month</span>` : ''}
        </div>
        <div class="stack" style="margin-top:12px">${upcoming.map(({ src, date }) => {
          const d = Math.max(M.dayDiff(new Date(), date), 0);
          return `
          <button class="row tap income-row" data-act="sheet" data-sheet="payday" data-id="${src.id}">
            <div class="income-emoji">${src.emoji}</div>
            <div class="grow" style="min-width:0">
              <div style="font-weight:650" class="ellipsis">${esc(src.label)}</div>
              <div class="muted small ellipsis">${src.autoAdd ? "⚡ " : ""}${schedText(src)}</div>
            </div>
            <div style="text-align:right;flex:none">
              ${src.amount > 0 ? `<b class="num pos">+${nd(src.amount)}</b>` : ''}
              <div class="small" style="color:var(--accent-2);font-weight:600">${d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}</div>
            </div>
            <span class="muted">${icon('chevronR', 16)}</span>
          </button>`; }).join('')}
          <button class="add-row tap" data-act="sheet" data-sheet="payday">${icon('plus', 16)} Add income</button>
        </div>
      </div>
      <div class="card row section" style="margin-top:14px;border-color:${hexA(ok ? '#33db8c' : '#ff5c66', 0.35)}">
        <div style="font-size:28px">${ok ? '✅' : '⚠️'}</div>
        <div class="grow"><b>${ok ? "You'll make it to payday" : 'This month looks tight'}</b>
          <div class="muted small" style="margin-top:4px;line-height:1.4">${ok
            ? `At your usual pace (${nd(M.dailyBurnRate())}/day) you'll have ~${nd(proj)} left over.`
            : `At ${nd(M.dailyBurnRate())}/day you'd run ${nd(-proj)} short. Try staying under ${nd(safe)}/day.`}</div></div>
      </div>
      <button class="card row tap" style="margin-top:14px;width:100%;text-align:left" data-act="sheet" data-sheet="afford">
        <div style="font-size:26px">🤔</div><div class="grow"><b>Can I afford it?</b><div class="muted small">See what a purchase does to your money before payday</div></div>
        <span class="muted">${icon('chevronR', 18)}</span></button>
      <div class="grid2" style="margin-top:14px">
        ${stat('Safe to spend / day', money(safe), '🎯', 'var(--accent-2)')}
        ${stat('Left for today', `<span class="${left >= 0 ? 'pos' : 'neg'}">${money(left)}</span>`, '☀️', left >= 0 ? '#33db8c' : '#ff5c66')}
        ${stat('Bills before payday', money(M.billsBeforePaydayTotal()), '📅', '#ff66a3')}
        ${stat('Free money', money(M.totalBalance() - M.billsBeforePaydayTotal()), '👛', 'var(--accent)')}
      </div>
      <div class="card" style="margin-top:14px">
        <b style="font-size:17px">Leaving before payday</b>
        <div class="stack" style="margin-top:12px">${bills.length ? bills.map(b => `
          <div class="row">${catIcon(b.category, 36)}<div class="grow"><div style="font-weight:650" class="ellipsis">${esc(b.name)}</div>
            <div class="small ${new Date(b.nextDue) < M.startOfDay(new Date()) ? 'neg' : 'muted'}">${new Date(b.nextDue) < M.startOfDay(new Date()) ? 'Overdue' : 'Due ' + M.relativeDay(b.nextDue)}</div></div>
            <b class="num">${money(b.amount)}</b></div>`).join('') : '<div class="muted small">No bills due before your next payout. 🙌</div>'}</div>
      </div>
      <div class="card" style="margin-top:14px">
        <b style="font-size:17px">This pay cycle</b>
        <div style="margin:12px 0 8px">${progress(M.payCycleProgress(), 'var(--accent-2)', 10)}</div>
        <div class="row muted small" style="justify-content:space-between;font-weight:600">
          <span>${prev.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><span>${Math.round(M.payCycleProgress() * 100)}% through</span><span>${next.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></div>
        <div style="margin-top:12px;font-weight:550">Spent since last payout: <span class="num">${money(spentCycle)}</span></div>
      </div>`;
  },
};

// ---------- Plan ----------

app.views.plan = {
  title: () => 'Plan',
  right: p => `<button class="nav-icon tap" data-act="plan-add" data-section="${p.section || 'budgets'}">${icon('plus', 20)}</button>`,
  render(p) {
    p.section ??= 'budgets';
    const seg = segmented('plan', [{ value: 'budgets', label: 'Budgets' }, { value: 'bills', label: 'Bills' }, { value: 'funds', label: 'Funds' }, { value: 'split', label: 'Split' }, { value: 'wishlist', label: 'Wishlist' }], p.section, 'set-param', 'data-param="section"');
    return seg + `<div class="stack" style="margin-top:18px">${this[p.section]()}</div>`;
  },

  budgets() {
    const m = M.monthInterval();
    if (!D().budgets.length) return empty('📊', 'Set monthly budgets', 'Pick categories like groceries or eating out and give each a monthly limit.', 'Create a budget', 'sheet', 'data-sheet="budget"');
    const limit = D().budgets.reduce((s, b) => s + b.limit, 0);
    const used = D().budgets.reduce((s, b) => s + M.spentOn(b.category, m), 0);
    const mp = new Date().getDate() / M.daysInMonth(new Date());
    return `<div class="card">
        <div class="muted small">${m.start.toLocaleDateString(undefined, { month: 'long' })} budgets</div>
        <div class="row" style="align-items:baseline;gap:8px;margin:4px 0 12px"><span class="num" style="font-size:32px;font-weight:750">${money(Math.max(limit - used, 0))}</span><span class="muted small">left of ${money(limit, { decimals: false })}</span></div>
        <div style="position:relative">${progress(limit ? used / limit : 0, used > limit ? '#ff5c66' : 'var(--accent-2)', 10)}<div class="today-line" style="left:calc(${mp * 100}% - 1px)"></div></div>
        <div class="muted small" style="margin-top:10px">The white line marks today. Stay left of it and you're on track.</div>
      </div>` + D().budgets.map(b => {
        const u = M.spentOn(b.category, m), r = b.limit ? u / b.limit : 0;
        const col = r > 1 ? '#ff5c66' : r > mp + 0.1 ? '#ff9933' : CATS[b.category].color;
        return `<button class="card tap" style="text-align:left;width:100%" data-act="sheet" data-sheet="budget" data-id="${b.id}">
          <div class="row" style="margin-bottom:12px">${catIcon(b.category, 40)}
            <div class="grow"><b>${CATS[b.category].title}</b><div class="small ${r > 1 ? 'neg' : 'muted'}">${r > 1 ? 'Over by ' + money(u - b.limit) : money(b.limit - u) + ' left'}</div></div>
            <div style="text-align:right"><b class="num">${money(u, { decimals: false })}</b><div class="muted small">of ${money(b.limit, { decimals: false })}</div></div></div>
          ${progress(r, col)}</button>`;
      }).join('');
  },

  bills() {
    if (!D().bills.length) return empty('🗓️', 'Track bills & subscriptions', 'Rent, Deutschlandticket, Spotify, semester fee… never get surprised again.', 'Add a bill', 'sheet', 'data-sheet="bill"');
    const subs = D().bills.filter(b => b.category === 'subscriptions');
    const subYear = subs.reduce((s, b) => s + b.amount * BILL_FREQ[b.frequency].factor, 0) * 12;
    const today = M.startOfDay(new Date());
    return `<div class="grid2">${stat('Per month', money(M.monthlyBillsTotal(), { decimals: false }), '🔁', 'var(--accent)')}${stat('Per year', money(M.monthlyBillsTotal() * 12, { decimals: false }), '📆', '#ff66a3')}</div>
      ${subs.length ? `<div class="card row small muted" style="padding:14px">📺 <span>${subs.length} subscriptions cost you ${money(subYear, { decimals: false })} a year. Still using all of them?</span></div>` : ''}
      <div class="card tight">${[...D().bills].sort((a, b) => new Date(a.nextDue) - new Date(b.nextDue)).map(b => {
        const overdue = new Date(b.nextDue) < today;
        return `<div class="row" style="padding:10px 0">${catIcon(b.category, 40)}
          <div class="grow"><div class="ellipsis" style="font-weight:650">${esc(b.name)}${b.autoPay ? ' ⚡️' : ''}</div>
            <div class="small ${overdue ? 'neg' : 'muted'}">${BILL_FREQ[b.frequency].title} · ${overdue ? 'overdue' : 'due ' + M.relativeDay(b.nextDue)}</div></div>
          <b class="num">${money(b.amount)}</b>
          <button class="tap muted" style="padding:6px" data-act="bill-menu" data-id="${b.id}">${icon('more', 20)}</button></div>`;
      }).join('<div class="divider"></div>')}</div>`;
  },

  funds: () => fundsList(),

  wishlist() {
    if (!D().wishlist.length) return empty('⭐', 'Your wishlist', "Save things you want and Stash tells you when you can afford them, and how long it'd take to save up.", 'Add a wish', 'sheet', 'data-sheet="wish"');
    const want = D().wishlist.filter(w => !w.bought), got = D().wishlist.filter(w => w.bought);
    const perDay = M.savingPerDay();
    const tag = { yes: ['Affordable', 'var(--pos)'], tight: ['Tight', '#ffb627'], risky: ['Risky', '#ff9933'], no: ['Not yet', 'var(--neg)'] };
    const item = w => {
      const r = M.affordCheck(w.price), [label, col] = tag[r.level];
      return `<div class="card wish ${w.bought ? 'bought' : ''}">
        <div class="row">
          <div class="wish-emoji">${w.emoji}</div>
          <div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">${esc(w.name)}</b>
            <div class="small muted">${w.bought ? `Bought ${new Date(w.boughtAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : r.savingDays ? `≈ ${r.savingDays} day${r.savingDays === 1 ? '' : 's'} of saving` : 'Added ' + M.relativeDay(w.createdAt).toLowerCase()}</div></div>
          <div style="text-align:right"><b class="num">${money(w.price)}</b>
            ${w.bought ? '' : `<div class="small" style="color:${col};font-weight:650">${label}</div>`}</div>
          <button class="tap muted" style="padding:6px" data-act="wish-menu" data-id="${w.id}">${icon('more', 20)}</button>
        </div>
        ${w.bought ? '' : `<div class="row" style="gap:8px;margin-top:12px">
          ${w.link ? `<a class="chip tap" href="${esc(w.link)}" target="_blank" rel="noopener">Open link ↗</a>` : ''}
          <button class="chip tap grow" data-act="wish-buy" data-id="${w.id}">🛍️ Bought it</button></div>`}
      </div>`;
    };
    const total = want.reduce((t, w) => t + w.price, 0);
    return `<div class="card"><div class="muted small">On your wishlist</div>
        <div class="row" style="align-items:baseline;gap:8px;margin-top:4px"><span class="num" style="font-size:32px;font-weight:750">${money(total, { decimals: false })}</span><span class="muted small">${want.length} item${want.length === 1 ? '' : 's'}</span></div>
        <div class="muted small" style="margin-top:6px">${perDay > 0 ? `You put aside about ${money(perDay)} a day, so all of it would take ~${Math.ceil(total / perDay)} days.` : "Right now you're spending about as much as you earn, so saving up will be slow."}</div></div>
      ${want.map(item).join('')}
      ${got.length ? `<div class="form-label section">Bought</div>${got.map(item).join('')}` : ''}`;
  },

  split() {
    const open = D().ious.filter(i => !i.settled), settled = D().ious.filter(i => i.settled);
    const row = i => `<div class="row" style="padding:9px 0;${i.settled ? 'opacity:.5' : ''}">
      <div class="cat-icon" style="background:${hexA(i.direction === 'owedToMe' ? '#33db8c' : '#ff5c66', 0.2)};font-weight:750;font-size:16px">${esc(i.person[0]?.toUpperCase() ?? '?')}</div>
      <div class="grow"><div style="font-weight:650" class="ellipsis">${esc(i.person)}</div><div class="muted small ellipsis">${esc(i.note || new Date(i.date).toLocaleDateString())}</div></div>
      <b class="num ${i.direction === 'owedToMe' ? 'pos' : 'neg'}">${i.direction === 'owedToMe' ? money(i.amount, { sign: true }) : money(-i.amount)}</b>
      <button class="tap muted" style="padding:6px" data-act="iou-menu" data-id="${i.id}">${icon('more', 20)}</button></div>`;
    return `<div class="grid2">${stat('Owed to you', `<span class="pos">${money(M.owedToMe())}</span>`, '↙', '#33db8c')}${stat('You owe', `<span class="neg">${money(M.iOwe())}</span>`, '↗', '#ff5c66')}</div>
      ${open.length ? `<div class="card tight">${open.map(row).join('<div class="divider"></div>')}</div>`
        : empty('🤝', 'All square', 'Split a bill or lend money to a friend and keep track of who owes what.', 'Add IOU', 'sheet', 'data-sheet="iou"')}
      ${settled.length ? `<div class="form-label" style="margin-top:8px">Settled</div><div class="card tight">${settled.map(row).join('<div class="divider"></div>')}</div>` : ''}`;
  },
};

// ---------- Settings ----------

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'PLN', 'RON', 'CZK', 'SEK', 'DKK', 'NOK', 'TRY', 'EGP', 'AED', 'INR', 'CAD', 'AUD'];
const dn = new Intl.DisplayNames(undefined, { type: 'currency' });

app.views.settings = {
  title: () => 'Settings',
  render() {
    const s = D().settings;
    const sw = (setting, on) => `<label class="switch"><input type="checkbox" data-setting="${setting}" ${on ? 'checked' : ''}><i></i></label>`;
    return `
      <div class="form-label">You</div>
      <div class="form">
        <div class="f"><span>Name</span><input data-setting="name" value="${esc(s.name)}" placeholder="Your name" autocapitalize="words"></div>
        <div class="f"><span>Currency</span><select data-setting="currency">${CURRENCIES.map(c => `<option value="${c}" ${c === s.currency ? 'selected' : ''}>${c} · ${dn.of(c)}</option>`).join('')}</select></div>
      </div>
      <div class="form-label section">Cloud sync</div>
      ${!S.configured() ? `<div class="form"><div class="f"><span>☁️ Cloud sync</span><span class="muted">Not set up yet</span></div></div>`
        : S.signedIn() ? `<div class="form">
          <button class="f tap" style="width:100%" data-act="cloud-sync"><span>☁️ Save to cloud now</span><span class="muted small ellipsis" style="max-width:55%" data-sync-label>${esc(syncLabel())}</span></button>
          <button class="f tap" style="width:100%" data-act="cloud-menu"><span>👤 ${esc(S.email())}</span><span class="muted">${icon('more', 18)}</span></button>
        </div>
        <div class="form-note">Changes upload by themselves a few seconds after you make them, and your other devices pick them up when you open Stash.</div>`
        : `<div class="form"><button class="f tap" style="width:100%" data-act="cloud-login" data-type="signup"><span>☁️ Turn on cloud sync</span><span class="muted">${icon('chevronR', 18)}</span></button>
          <button class="f tap" style="width:100%" data-act="cloud-login"><span>🔑 I already have a sync account</span><span class="muted">${icon('chevronR', 18)}</span></button></div>
        <div class="form-note">Sync keeps your phone and laptop in step. Your data is encrypted on this device before it's uploaded.</div>`}
      <div class="form-label section">Appearance</div>
      <div class="form"><button class="f tap" style="width:100%" data-act="push" data-view="themes"><span>🎨 Theme</span><span class="muted row" style="gap:6px">${THEMES[s.theme]?.emoji || '💜'} ${esc(THEMES[s.theme]?.name || 'Stash')} ${icon('chevronR', 18)}</span></button></div>
      <div class="form-label section">Privacy</div>
      <div class="form">
        <div class="f"><span>🙈 Hide balances</span>${sw('hideBalances', s.hideBalances)}</div>
        <div class="f"><span>🔒 Passcode lock</span><label class="switch"><input type="checkbox" data-act-change="toggle-pin" ${s.pinHash ? 'checked' : ''}><i></i></label></div>
      </div>
      <div class="form-note">Tip: tap your total balance on Home to quickly hide or show amounts.</div>
      <div class="form-label section">Learn</div>
      <div class="form"><button class="f tap" style="width:100%" data-act="push" data-view="tips"><span>💡 Student money tips</span><span class="muted">${icon('chevronR', 18)}</span></button>
        <button class="f tap" style="width:100%" data-act="push" data-view="achievements"><span>🏆 Achievements</span><span class="muted row" style="gap:6px">${Object.keys(D().achievements).length}/${M.ACHIEVEMENTS.length} ${icon('chevronR', 18)}</span></button></div>
      <div class="form-label section">Data</div>
      <div class="form">
        <button class="f tap" style="width:100%" data-act="export-csv"><span>📤 Export transactions (CSV)</span></button>
        <button class="f tap" style="width:100%" data-act="backup"><span>💾 Save a backup</span></button>
        <label class="f tap" style="width:100%"><span>📥 Restore from backup</span><input type="file" accept="application/json,.json" data-act-change="restore" style="display:none"></label>
        <button class="f tap" style="width:100%" data-act="sample"><span>🪄 Load sample data</span></button>
        <button class="f tap" style="width:100%" data-act="erase"><span class="neg">🗑️ Erase all data</span></button>
      </div>
      <div class="form-note">${S.signedIn() ? 'Your data is on this device and encrypted in the cloud.' : "Stash keeps everything on this device only, in this app's storage."} Save a backup now and then so you never lose it.</div>
      <div class="muted small" style="text-align:center;margin-top:30px">Stash 1.0 · made for students</div>`;
  },
};

app.views.themes = {
  title: () => 'Themes',
  render() {
    const cur = THEMES[D().settings.theme] ? D().settings.theme : 'stash';
    return `<div class="theme-grid">${Object.entries(THEMES).map(([id, t]) => `
      <button class="theme-tile tap ${id === cur ? 'on' : ''}" data-act="set-theme" data-theme="${id}" style="--t-bg:${t.bg};--t-s:${t.surface};--t-a:${t.accent};--t-a2:${t['accent-2']};--t-p:${t.pos};--t-glow:${t.glow ?? 1}">
        <div class="theme-mock">
          <div class="tm-glow"></div>
          <div class="tm-amount"></div>
          <div class="tm-card"><div class="tm-ring"></div><div class="grow"><i></i><i style="width:60%"></i></div></div>
          <div class="tm-btn"></div>
        </div>
        <div class="theme-name"><span>${t.emoji}</span>${esc(t.name)}${id === cur ? `<span class="theme-check">${icon('check', 14, 3)}</span>` : ''}</div>
      </button>`).join('')}</div>
      <div class="form-note" style="text-align:center">Themes change colours across the whole app. Your account cards keep their own colours.</div>`;
  },
};

app.views.achievements = {
  title: () => 'Achievements',
  render() {
    const got = D().achievements, n = Object.keys(got).length, all = M.ACHIEVEMENTS;
    const sorted = [...all].sort((a, b) => (got[b.id] ? 1 : 0) - (got[a.id] ? 1 : 0) || (got[b.id] || '').localeCompare(got[a.id] || ''));
    const latest = all.filter(a => got[a.id]).sort((a, b) => got[b.id].localeCompare(got[a.id]))[0];
    return `
      <div class="card row" style="gap:18px;padding:20px">
        ${ring(n / all.length, 96, 10, ['var(--accent)', 'var(--accent-2)'], `<b class="num" style="font-size:24px">${n}</b><div class="muted" style="font-size:11px;font-weight:600">of ${all.length}</div>`)}
        <div class="grow"><div style="font-size:20px;font-weight:750">${n === all.length ? 'All done! 🎉' : n ? 'Nice progress' : 'Start collecting'}</div>
          <div class="muted small" style="margin-top:4px;line-height:1.4">${latest ? `Latest: ${latest.emoji} ${latest.title}` : 'Use Stash and badges unlock by themselves.'}</div></div>
      </div>
      <div class="ach-grid" style="margin-top:14px">${sorted.map(a => {
        const on = !!got[a.id], [cur, goal] = a.progress(D());
        return `<div class="card ach ${on ? 'on' : ''}">
          <div class="ach-badge">${a.emoji}</div>
          <b>${a.title}</b>
          <span class="muted small">${a.desc()}</span>
          ${on ? `<span class="small pos" style="font-weight:650">✓ ${new Date(got[a.id]).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>`
            : goal > 1 ? `${progress(Math.min(cur / goal, 1), 'var(--accent)', 5)}<span class="muted small num">${Math.floor(Math.min(cur, goal)).toLocaleString()} / ${goal.toLocaleString()}</span>` : '<span class="muted small">🔒 Locked</span>'}
        </div>`;
      }).join('')}</div>`;
  },
};

app.views.tips = {
  title: () => 'Money tips',
  render() {
    const tips = [
      ['🚋', 'Deutschlandticket / Semesterticket', 'Check if your semester fee already includes a transport ticket or a discounted Deutschlandticket upgrade before buying one.'],
      ['🍽️', 'Eat at the Mensa', 'A Mensa lunch is usually €2–4. Cooking twice a week instead of eating out can save €80+ a month.'],
      ['📺', 'Rundfunkbeitrag exemption', "If you get BAföG and don't live with your parents, you can apply to be exempt from the €18.36/month broadcasting fee."],
      ['🎓', 'BAföG & scholarships', "Apply for BAföG even if you're unsure. Also look at Deutschlandstipendium and foundation scholarships."],
      ['🏷️', 'Student discounts', 'Spotify, Apple Music, Amazon Prime, Adobe, GitHub, museums and cinemas all have student prices. Always ask!'],
      ['🔁', 'Audit your subscriptions', "Check the Bills tab every few months and cancel anything you didn't use in the last 30 days."],
      ['💸', 'Pay yourself first', "On payday move a fixed amount into a fund straight away, even €20. You won't miss what you don't see."],
      ['🛒', 'Shop with a list', 'Plan meals for the week, shop at Aldi/Lidl and avoid shopping hungry. Basic, but it works.'],
      ['🧾', 'File a tax return', 'Working student? You may get tax back, and uni costs can count as expenses for later years.'],
      ['🤝', 'Settle up quickly', 'Use Split to log who owes what straight away. Small IOUs add up and are easy to forget.'],
    ];
    return `<div class="stack">${tips.map(([e, t, d]) => `<div class="card row" style="align-items:flex-start"><div class="cat-icon" style="background:var(--surface-hi)">${e}</div>
      <div class="grow"><b>${t}</b><div class="muted small" style="margin-top:4px;line-height:1.45">${d}</div></div></div>`).join('')}</div>`;
  },
};
