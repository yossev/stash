// Stash — data model, persistence and all money maths.

const KEY = 'stash-data-v1';

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));

// ---------- Categories ----------

export const CATS = {
  groceries:     { title: 'Groceries',        emoji: '🛒', color: '#4cd973' },
  eatingOut:     { title: 'Eating out',       emoji: '🍔', color: '#ff9933' },
  coffee:        { title: 'Coffee',           emoji: '☕️', color: '#c08559' },
  transport:     { title: 'Transport',        emoji: '🚋', color: '#40a6ff' },
  rent:          { title: 'Rent',             emoji: '🏠', color: '#8c73ff' },
  utilities:     { title: 'Utilities',        emoji: '⚡️', color: '#ffd940' },
  phone:         { title: 'Phone & Internet', emoji: '📶', color: '#59d9e6' },
  subscriptions: { title: 'Subscriptions',    emoji: '📺', color: '#ff4d73' },
  shopping:      { title: 'Shopping',         emoji: '🛍️', color: '#f266cc' },
  entertainment: { title: 'Going out',        emoji: '🎉', color: '#bf66ff' },
  education:     { title: 'Uni & Books',      emoji: '🎓', color: '#668cff' },
  health:        { title: 'Health',           emoji: '💊', color: '#ff6666' },
  sport:         { title: 'Sport & Gym',      emoji: '🏃', color: '#33e6b3' },
  travel:        { title: 'Travel',           emoji: '✈️', color: '#40ccff' },
  gifts:         { title: 'Gifts',            emoji: '🎁', color: '#ff8099' },
  personalCare:  { title: 'Personal care',    emoji: '✨', color: '#d9a6ff' },
  savings:       { title: 'Savings',          emoji: '🔒', color: '#66e699' },
  other:         { title: 'Other',            emoji: '🔹', color: '#999aa8' },
  salary:        { title: 'Salary',           emoji: '💼', color: '#33db8c', income: true },
  allowance:     { title: 'Family support',   emoji: '❤️', color: '#33db8c', income: true },
  scholarship:   { title: 'Scholarship / BAföG', emoji: '🎓', color: '#33db8c', income: true },
  sideHustle:    { title: 'Side hustle',      emoji: '💻', color: '#33db8c', income: true },
  refund:        { title: 'Refund',           emoji: '↩️', color: '#33db8c', income: true },
  otherIncome:   { title: 'Other income',     emoji: '➕', color: '#33db8c', income: true },
};
export const EXPENSE_CATS = Object.keys(CATS).filter(k => !CATS[k].income && k !== 'savings');
export const INCOME_CATS = Object.keys(CATS).filter(k => CATS[k].income);
const BILL_CATS = new Set(['rent', 'utilities', 'phone', 'subscriptions']);

export const CARD_STYLES = {
  aurora:   ['#6b4dff', '#d959f2'],
  ocean:    ['#0073ff', '#00d9f2'],
  mint:     ['#0da680', '#73f2a6'],
  sunset:   ['#ff6b4d', '#ffbf4d'],
  rose:     ['#f2408c', '#ff8ca6'],
  ember:    ['#d92633', '#ff8033'],
  midnight: ['#292e47', '#5c668c'],
  gold:     ['#cc9933', '#ffd973'],
};

export const ACCOUNT_KINDS = {
  current: { title: 'Current', emoji: '💳' },
  savings: { title: 'Savings', emoji: '🏦' },
  cash: { title: 'Cash', emoji: '💵' },
  credit: { title: 'Credit card', emoji: '💳' },
  investment: { title: 'Investments', emoji: '📈' },
};

export const BILL_FREQ = {
  weekly:    { title: 'Weekly',          factor: 52 / 12 },
  monthly:   { title: 'Monthly',         factor: 1 },
  quarterly: { title: 'Every 3 months',  factor: 1 / 3 },
  semester:  { title: 'Every semester',  factor: 1 / 6 },
  yearly:    { title: 'Yearly',          factor: 1 / 12 },
};

export const PAY_SCHEDULES = {
  monthly: 'Same day every month',
  lastWorkingDay: 'Last working day',
  biweekly: 'Every 2 weeks',
  weekly: 'Every week',
};

export const PAYDAY_DEFAULTS = { label: 'Payday', emoji: '💼', schedule: 'monthly', dayOfMonth: 1, anchorDate: new Date().toISOString(),
  hour: 9, amount: 0, moveOffWeekends: true, accountID: null, autoAdd: false, lastAdded: null };

// [emoji, name, transaction category]
export const INCOME_KINDS = [['💼', 'Job', 'salary'], ['🎓', 'BAföG', 'scholarship'], ['👪', 'Family', 'allowance'], ['🏆', 'Scholarship', 'scholarship'],
  ['💸', 'Side hustle', 'sideHustle'], ['🏠', 'Benefits', 'otherIncome'], ['💰', 'Other', 'otherIncome']];

// ---------- Store ----------

export function emptyData() {
  return {
    accounts: [], transactions: [], budgets: [], bills: [], goals: [], ious: [],
    paydays: [], wishlist: [], achievements: {},
    settings: { name: '', currency: 'EUR', hideBalances: false, onboarded: false, pinHash: null, haptics: true, theme: 'stash' },
  };
}

export const store = {
  data: load(),
  listeners: new Set(),
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { console.warn(e); }
    this.listeners.forEach(fn => fn());
  },
  subscribe(fn) { this.listeners.add(fn); },
  replace(d) { this.data = normalize(d); this.save(); },
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return normalize(JSON.parse(raw));
    }
  } catch (e) { console.warn(e); }
  return emptyData();
}

// Fills in defaults and upgrades older saved data (e.g. the single `payday` → `paydays` list).
function normalize(d) {
  const base = emptyData();
  const out = { ...base, ...d, settings: { ...base.settings, ...d.settings } };
  if (!Array.isArray(d.paydays)) {
    out.paydays = d.payday ? [{ ...PAYDAY_DEFAULTS, ...d.payday, id: uid(), emoji: '💼' }] : [];
  }
  delete out.payday;
  out.paydays = out.paydays.map(p => ({ ...PAYDAY_DEFAULTS, ...p }));
  upgradeFunds(out);
  return out;
}

// Funds used to be called vaults. Each fund now remembers which account its money came from
// (`parts`, keyed by account id, '' = unknown), and putting money in no longer counts as spending.
function upgradeFunds(d) {
  const cents = v => Math.round(v * 100) / 100;
  d.goals.filter(g => !g.parts).forEach(g => {
    const moved = {};
    const label = `${g.emoji} ${g.name}`;
    d.transactions.forEach(t => {
      const into = t.type === 'expense' && t.category === 'savings' && t.title === `To ${label}`;
      const out = t.type === 'income' && t.category === 'otherIncome' && t.title === `From ${label}`;
      if (!into && !out) return;
      Object.assign(t, { type: 'fund', dir: into ? 'in' : 'out', fundID: g.id, category: 'savings', split: { [t.accountID]: t.amount } });
      moved[t.accountID] = (moved[t.accountID] || 0) + (into ? t.amount : -t.amount);
    });
    g.parts = {};
    let left = cents(g.saved || 0);
    Object.entries(moved).forEach(([id, v]) => {
      const take = cents(Math.min(v, left));
      if (take > 0) { g.parts[id] = take; left = cents(left - take); }
    });
    if (left > 0) g.parts[''] = left;
  });
}

const D = () => store.data;

// ---------- Formatting ----------

const fmtCache = {};
export function money(v, { hide = true, decimals = true, sign = false } = {}) {
  if (hide && D().settings.hideBalances) return '••••';
  const cur = D().settings.currency;
  const key = cur + decimals;
  fmtCache[key] ??= new Intl.NumberFormat(undefined, {
    style: 'currency', currency: cur,
    minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0,
  });
  const t = fmtCache[key].format(Math.abs(v));
  if (v < 0 && Math.abs(v) >= (decimals ? 0.005 : 0.5)) return '−' + t;
  if (sign && v > 0) return '+' + t;
  return t;
}
export function currencySymbol() {
  const parts = new Intl.NumberFormat(undefined, { style: 'currency', currency: D().settings.currency }).formatToParts(0);
  return parts.find(p => p.type === 'currency')?.value ?? '€';
}
export const parseMoney = s => {
  const v = parseFloat(String(s ?? '').replace(',', '.'));
  return isFinite(v) ? Math.round(v * 100) / 100 : 0;
};

// ---------- Dates ----------

export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const addMonths = (d, n) => {
  const x = new Date(d); const day = x.getDate();
  x.setDate(1); x.setMonth(x.getMonth() + n);
  x.setDate(Math.min(day, daysInMonth(x)));
  return x;
};
export const daysInMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
export const isSameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
export const dayDiff = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / 86400000);
export function monthInterval(offset = 0, base = new Date()) {
  const start = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const end = new Date(base.getFullYear(), base.getMonth() + offset + 1, 1);
  return { start, end };
}
const inRange = (d, r) => { const t = new Date(d); return t >= r.start && t < r.end; };

export function relativeDay(date) {
  const d = new Date(date), now = new Date();
  const diff = dayDiff(now, d);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  if (diff > 1 && diff < 7) return 'on ' + d.toLocaleDateString(undefined, { weekday: 'long' });
  if (diff > 0) return `in ${diff} days`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// ---------- Accounts & transactions ----------

export const account = id => D().accounts.find(a => a.id === id);
export const totalBalance = () => D().accounts.filter(a => a.includeInTotal !== false).reduce((s, a) => s + a.balance, 0);
export const totalInFunds = () => round2(D().goals.reduce((s, g) => s + g.saved, 0));
export const fund = id => D().goals.find(g => g.id === id);
// Money set aside in funds that still sits in this bank account.
export const inFunds = accountID => round2(D().goals.reduce((s, g) => s + (g.parts?.[accountID] || 0), 0));

const signed = tx => (tx.type === 'income' ? tx.amount : -tx.amount);

// Works out which accounts' money leaves a fund: the preferred account first, then the biggest shares.
function drawFrom(g, amount, prefer) {
  const split = {};
  let left = round2(amount);
  Object.keys(g.parts).sort((a, b) => (b === prefer) - (a === prefer) || g.parts[b] - g.parts[a]).forEach(id => {
    const take = round2(Math.min(g.parts[id], left));
    if (take > 0) { split[id] = take; left = round2(left - take); }
  });
  return split;
}
function addParts(g, split, k) {
  Object.entries(split).forEach(([id, v]) => {
    const key = id && !account(id) ? '' : id; // that account may have been deleted since
    g.parts[key] = round2((g.parts[key] || 0) + v * k);
    if (!g.parts[key]) delete g.parts[key];
  });
  g.saved = round2(Object.values(g.parts).reduce((t, v) => t + v, 0));
}

// k = 1 applies the move, -1 undoes it.
function applyFundTx(tx, g, k) {
  if (tx.type === 'fund') {
    const a = account(tx.accountID);
    if (a) a.balance = round2(a.balance + (tx.dir === 'in' ? -1 : 1) * tx.amount * k);
  }
  if (tx.dir === 'in') {
    if (k > 0) addParts(g, { [tx.accountID || '']: tx.amount }, 1);
    else addParts(g, drawFrom(g, tx.amount, tx.accountID || ''), -1);
    return;
  }
  // Taking money out, or spending it straight from the fund (the account balance already went down when it was put in).
  if (k > 0) { tx.split = drawFrom(g, tx.amount, tx.accountID || ''); addParts(g, tx.split, -1); }
  else addParts(g, tx.split || { [tx.accountID || '']: tx.amount }, 1);
}

function applyTx(tx, k) {
  if (tx.type === 'fund' || tx.fundID) {
    const g = fund(tx.fundID);
    if (g) return applyFundTx(tx, g, k);
    if (tx.type === 'fund') return;
  }
  const a = account(tx.accountID);
  if (a) a.balance = round2(a.balance + signed(tx) * k);
  if (tx.type === 'transfer') {
    const b = account(tx.toAccountID);
    if (b) b.balance = round2(b.balance + tx.amount * k);
  }
}
const round2 = v => Math.round(v * 100) / 100;
const sortTx = () => D().transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

export function addTx(tx) {
  tx.id ??= uid();
  applyTx(tx, 1);
  D().transactions.push(tx);
  sortTx();
}
export function updateTx(tx) {
  const i = D().transactions.findIndex(t => t.id === tx.id);
  if (i < 0) return addTx(tx);
  applyTx(D().transactions[i], -1);
  applyTx(tx, 1);
  D().transactions[i] = tx;
  sortTx();
}
export function deleteTx(id) {
  const tx = D().transactions.find(t => t.id === id);
  if (!tx) return;
  applyTx(tx, -1);
  D().transactions = D().transactions.filter(t => t.id !== id);
}
export function deleteAccount(id) {
  D().accounts = D().accounts.filter(a => a.id !== id);
  D().goals.forEach(g => { const v = g.parts[id]; if (v) { delete g.parts[id]; g.parts[''] = round2((g.parts[''] || 0) + v); } });
  D().transactions = D().transactions.filter(t => t.accountID !== id && t.toAccountID !== id);
}

export const txIn = (r, type) => D().transactions.filter(t => inRange(t.date, r) && (!type || t.type === type));
export const spent = r => txIn(r, 'expense').reduce((s, t) => s + t.amount, 0);
export const earned = r => txIn(r, 'income').reduce((s, t) => s + t.amount, 0);
export const spentOn = (cat, r) => txIn(r, 'expense').filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0);
export function byCategory(r) {
  const m = {};
  txIn(r, 'expense').forEach(t => { m[t.category] = (m[t.category] || 0) + t.amount; });
  return Object.entries(m).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}

// ---------- Payday ----------

function monthlyPayDate(s, inMonth) {
  const dim = daysInMonth(inMonth);
  const day = s.schedule === 'lastWorkingDay' ? dim : Math.min(Math.max(s.dayOfMonth, 1), dim);
  let d = new Date(inMonth.getFullYear(), inMonth.getMonth(), day, s.hour, 0, 0);
  if (s.schedule === 'lastWorkingDay' || s.moveOffWeekends) {
    while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, -1);
  }
  return d;
}

// Next / previous payout of one income source.
export function nextPayFor(s, now = new Date()) {
  if (s.schedule === 'monthly' || s.schedule === 'lastWorkingDay') {
    for (let o = -1; o < 14; o++) {
      const c = monthlyPayDate(s, new Date(now.getFullYear(), now.getMonth() + o, 1));
      if (c > now) return c;
    }
    return now;
  }
  const step = s.schedule === 'weekly' ? 7 : 14;
  let d = new Date(s.anchorDate); d.setHours(s.hour, 0, 0, 0);
  if (d > now) { while (addDays(d, -step) > now) d = addDays(d, -step); return d; }
  while (d <= now) d = addDays(d, step);
  return d;
}

export function prevPayFor(s, now = new Date()) {
  const n = nextPayFor(s, now);
  if (s.schedule === 'weekly') return addDays(n, -7);
  if (s.schedule === 'biweekly') return addDays(n, -14);
  return monthlyPayDate(s, new Date(n.getFullYear(), n.getMonth() - 1, 1));
}

export const hasPayday = () => D().paydays.length > 0;

// Every income source with its next payout, soonest first.
export const upcomingIncome = (now = new Date()) =>
  D().paydays.map(src => ({ src, date: nextPayFor(src, now) })).sort((a, b) => a.date - b.date);

// Soonest next payout across all income sources (first of next month if none are set up).
export function nextPayday(now = new Date()) {
  const u = upcomingIncome(now);
  return u.length ? u[0].date : new Date(now.getFullYear(), now.getMonth() + 1, 1, 9);
}
// The income source(s) paying out on that soonest date.
export function nextPaydaySources(now = new Date()) {
  const u = upcomingIncome(now);
  return u.filter(x => isSameDay(x.date, u[0]?.date));
}
// Most recent payout across all sources.
export function previousPayday(now = new Date()) {
  if (!hasPayday()) return new Date(now.getFullYear(), now.getMonth(), 1);
  return new Date(Math.max(...D().paydays.map(s => prevPayFor(s, now))));
}

const PAY_FACTOR = { monthly: 1, lastWorkingDay: 1, biweekly: 26 / 12, weekly: 52 / 12 };
export const monthlyIncome = () => D().paydays.reduce((t, s) => t + s.amount * (PAY_FACTOR[s.schedule] || 1), 0);

export const daysUntilPayday = () => Math.max(dayDiff(new Date(), nextPayday()), 0);
export function payCycleProgress() {
  const p = previousPayday(), n = nextPayday();
  return Math.min(Math.max((Date.now() - p) / (n - p), 0), 1);
}
export const isPaydayToday = () => D().paydays.some(s => { const p = prevPayFor(s); return isSameDay(p, new Date()) && p <= new Date(); });
export const billsBeforePayday = () => D().bills.filter(b => new Date(b.nextDue) <= nextPayday()).sort((a, b) => new Date(a.nextDue) - new Date(b.nextDue));
export const billsBeforePaydayTotal = () => billsBeforePayday().reduce((s, b) => s + b.amount, 0);
export const safeToSpendPerDay = () => (totalBalance() - billsBeforePaydayTotal()) / Math.max(daysUntilPayday(), 1);
export const spentToday = () => D().transactions.filter(t => t.type === 'expense' && !t.fundID && isSameDay(t.date, new Date())).reduce((s, t) => s + t.amount, 0);
export function dailyBurnRate() {
  const start = addDays(new Date(), -30);
  return D().transactions.filter(t => t.type === 'expense' && !t.fundID && new Date(t.date) >= start && !BILL_CATS.has(t.category))
    .reduce((s, t) => s + t.amount, 0) / 30;
}
export const projectedAtPayday = () => totalBalance() - billsBeforePaydayTotal() - dailyBurnRate() * daysUntilPayday();

export function countdownParts(to) {
  const total = Math.max(Math.floor((to - Date.now()) / 1000), 0);
  return { d: Math.floor(total / 86400), h: Math.floor(total % 86400 / 3600), m: Math.floor(total % 3600 / 60), s: total % 60 };
}

// ---------- Streaks, bills, goals, IOUs ----------

export function noSpendStreak() {
  const days = new Set(D().transactions.filter(t => t.type === 'expense' && !BILL_CATS.has(t.category))
    .map(t => startOfDay(t.date).getTime()));
  let streak = 0, d = startOfDay(new Date());
  while (!days.has(d.getTime()) && streak < 365) { streak++; d = addDays(d, -1); }
  return streak;
}
export const monthlyBillsTotal = () => D().bills.reduce((s, b) => s + b.amount * BILL_FREQ[b.frequency].factor, 0);
export const owedToMe = () => D().ious.filter(i => !i.settled && i.direction === 'owedToMe').reduce((s, i) => s + i.amount, 0);
export const iOwe = () => D().ious.filter(i => !i.settled && i.direction === 'iOwe').reduce((s, i) => s + i.amount, 0);

export function advanceBill(date, freq) {
  const d = new Date(date);
  switch (freq) {
    case 'weekly': return addDays(d, 7);
    case 'quarterly': return addMonths(d, 3);
    case 'semester': return addMonths(d, 6);
    case 'yearly': return addMonths(d, 12);
    default: return addMonths(d, 1);
  }
}
export function markBillPaid(id) {
  const b = D().bills.find(x => x.id === id);
  if (!b) return;
  const acc = b.accountID ?? D().accounts[0]?.id;
  if (acc) addTx({ title: b.name, amount: b.amount, type: 'expense', category: b.category, accountID: acc, date: new Date().toISOString(), note: '' });
  b.nextDue = advanceBill(b.nextDue, b.frequency).toISOString();
}
// Logs income sources with auto-add on, for every payout since the last one logged.
// Returns what was added so the app can say so.
export function processIncome(now = new Date()) {
  const added = [];
  for (const src of D().paydays) {
    if (!src.autoAdd || !(src.amount > 0) || !D().accounts.some(a => a.id === src.accountID)) continue;
    if (!src.lastAdded) { src.lastAdded = now.toISOString(); continue; }
    let d = nextPayFor(src, new Date(src.lastAdded)), n = 0;
    while (d <= now && n++ < 60) {
      const cat = (INCOME_KINDS.find(([e]) => e === src.emoji) || [])[2] || 'otherIncome';
      addTx({ title: src.label, amount: src.amount, type: 'income', category: cat, accountID: src.accountID,
        date: d.toISOString(), note: 'Added automatically on payday', auto: true });
      src.lastAdded = d.toISOString();
      added.push({ label: src.label, emoji: src.emoji, amount: src.amount });
      d = nextPayFor(src, d);
    }
  }
  return added;
}

export function processAutoPay() {
  let n = 0, changed = false;
  while (n++ < 50) {
    const b = D().bills.find(x => x.autoPay && new Date(x.nextDue) <= new Date());
    if (!b) break;
    markBillPaid(b.id); changed = true;
  }
  const added = processIncome();
  if (changed || added.length) store.save();
  return added;
}

// ---------- Funds ----------

export function moveFund(id, dir, amount, accountID) {
  const g = fund(id);
  amount = round2(dir === 'out' ? Math.min(amount, g.saved) : amount);
  if (!(amount > 0)) return;
  addTx({ title: `${dir === 'in' ? 'To' : 'From'} ${g.emoji} ${g.name}`, amount, type: 'fund', dir, fundID: id, category: 'savings',
    accountID: accountID || null, date: new Date().toISOString(), note: '' });
}
// A top-up can only be undone while the fund still holds that much.
export const canUndo = tx => { const g = fund(tx.fundID); return !!g && (tx.dir === 'out' ? (!tx.accountID || !!account(tx.accountID)) : g.saved >= tx.amount); };

// Puts what's left back into an account (or nowhere) and removes the fund. Its past purchases stay as normal expenses.
export function deleteFund(id, accountID) {
  if (accountID) moveFund(id, 'out', fund(id).saved, accountID);
  D().transactions.forEach(t => {
    if (t.type !== 'expense' || t.fundID !== id) return;
    t.accountID = Object.keys(t.split || {}).find(k => account(k)) || t.accountID;
    delete t.fundID; delete t.split;
  });
  D().goals = D().goals.filter(g => g.id !== id);
}

// ---------- Can I afford it? ----------

// Roughly how much you put aside per day: income minus spending over the last 30 days.
export function savingPerDay() {
  const r = { start: addDays(new Date(), -30), end: new Date() };
  const income = hasPayday() ? monthlyIncome() : earned(r);
  return (income - spent(r)) / 30;
}

export function affordCheck(price) {
  const days = Math.max(daysUntilPayday(), 1);
  const free = totalBalance() - billsBeforePaydayTotal();
  const after = free - price;
  const atPayday = projectedAtPayday() - price;
  const safeNow = Math.max(free / days, 0), safeAfter = Math.max(after / days, 0);
  const income = monthlyIncome();
  const perDay = savingPerDay();
  let level, emoji, title;
  if (after < 0) { level = 'no'; emoji = '🛑'; title = "Can't afford it right now"; }
  else if (atPayday < 0) { level = 'risky'; emoji = '⚠️'; title = 'Risky before payday'; }
  else if (atPayday < Math.max(50, income * 0.05) || safeAfter < safeNow * 0.5) { level = 'tight'; emoji = '🤏'; title = 'You can, but it gets tight'; }
  else { level = 'yes'; emoji = '✅'; title = 'Yes, you can afford it'; }
  const nextIn = nextPaydaySources().reduce((t, x) => t + x.src.amount, 0);
  return { level, emoji, title, days, free, after, atPayday, coveredByPayday: after + nextIn - dailyBurnRate() * days >= 0, safeNow, safeAfter, pctIncome: income > 0 ? price / income : null,
    meals: price / 3.5, savingDays: perDay > 0 ? Math.ceil(price / perDay) : null, perDay };
}

// ---------- Monthly recap ----------

export const monthKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function monthRecap(offset = -1) {
  const r = monthInterval(offset), prev = monthInterval(offset - 1);
  const exp = txIn(r, 'expense');
  const total = exp.reduce((t, x) => t + x.amount, 0), income = earned(r), prevTotal = spent(prev);
  const cats = byCategory(r);
  const biggest = exp.reduce((b, t) => (!b || t.amount > b.amount ? t : b), null);
  const end = new Date(Math.min(r.end, Date.now()));
  const days = Math.max(dayDiff(r.start, end) + (offset === 0 ? 1 : 0), 1);
  const spendDays = new Set(exp.filter(t => !BILL_CATS.has(t.category)).map(t => new Date(t.date).getDate()));
  const dayDots = Array.from({ length: days }, (_, i) => !spendDays.has(i + 1));
  const places = Object.values(exp.reduce((acc, t) => { (acc[t.title] ??= { name: t.title, count: 0, total: 0, cat: t.category }); acc[t.title].count++; acc[t.title].total += t.amount; return acc; }, {}))
    .sort((a, b) => b.count - a.count || b.total - a.total);
  const byWeekday = Array(7).fill(0);
  exp.filter(t => !BILL_CATS.has(t.category)).forEach(t => { byWeekday[new Date(t.date).getDay()] += t.amount; });
  const wd = byWeekday.indexOf(Math.max(...byWeekday));
  const budgets = D().budgets.map(b => ({ ...b, used: spentOn(b.category, r) }));
  const achievements = ACHIEVEMENTS.filter(a => D().achievements[a.id] && inRange(D().achievements[a.id], r));
  return {
    r, offset, total, income, saved: income - total, change: prevTotal > 0 ? (total - prevTotal) / prevTotal : null, prevTotal,
    cats, biggest, days, dayDots, noSpendDays: dayDots.filter(Boolean).length, avg: total / days, txCount: exp.length,
    topPlace: places[0] || null, busiestDay: Math.max(...byWeekday) > 0 ? new Date(2024, 0, 7 + wd).toLocaleDateString(undefined, { weekday: 'long' }) : null,
    budgets, budgetsOk: budgets.filter(b => b.used <= b.limit).length, achievements,
  };
}

// Show last month's recap on Home during the first days of a new month, until it's opened or dismissed.
export function recapDue() {
  const now = new Date();
  if (now.getDate() > 10) return false;
  const last = monthInterval(-1);
  return D().settings.recapSeen !== monthKey(last.start) && txIn(last, 'expense').length > 0;
}

// ---------- Achievements ----------

const curSym = () => currencySymbol();
const lastMonth = () => monthInterval(-1);
// [id, emoji, title, description, progress -> [current, goal]]
export const ACHIEVEMENTS = [
  ['first-tx', '✍️', 'First entry', () => 'Log your first transaction', d => [d.transactions.length, 1]],
  ['tx-50', '📒', 'Habit builder', () => 'Log 50 transactions', d => [d.transactions.length, 50]],
  ['tx-200', '📚', 'Bookkeeper', () => 'Log 200 transactions', d => [d.transactions.length, 200]],
  ['accounts-2', '🏦', 'Organised', () => 'Add 2 accounts', d => [d.accounts.length, 2]],
  ['payday', '💸', 'Payday ready', () => 'Add your income', d => [d.paydays.length, 1]],
  ['auto-income', '⚡', 'Autopilot', () => 'Turn on auto-add for an income', d => [d.paydays.some(p => p.autoAdd) ? 1 : 0, 1]],
  ['budget', '📊', 'Planner', () => 'Create a budget', d => [d.budgets.length, 1]],
  ['budget-month', '🎯', 'On target', () => 'Finish a month under all your budgets', d => {
    const r = lastMonth();
    const ok = d.budgets.length && spent(r) > 0 && d.budgets.every(b => spentOn(b.category, r) <= b.limit);
    return [ok ? 1 : 0, 1];
  }],
  ['bills-3', '🗓️', 'No surprises', () => 'Track 3 bills', d => [d.bills.length, 3]],
  ['vault', '🔐', 'Saver', () => 'Create a fund', d => [d.goals.length, 1]],
  ['saved-100', '💶', 'First hundred', () => `Save ${curSym()}100 in funds`, () => [totalInFunds(), 100]],
  ['saved-500', '💰', 'Half a grand', () => `Save ${curSym()}500 in funds`, () => [totalInFunds(), 500]],
  ['saved-1000', '💎', 'Four digits', () => `Save ${curSym()}1,000 in funds`, () => [totalInFunds(), 1000]],
  ['goal-done', '🏁', 'Goal crushed', () => 'Fill a fund to its target', d => [d.goals.some(g => g.target > 0 && g.saved >= g.target) ? 1 : 0, 1]],
  ['nospend-3', '🧘', 'Chill streak', () => '3 no-spend days in a row', () => [noSpendStreak(), 3]],
  ['nospend-7', '🔥', 'Iron wallet', () => '7 no-spend days in a row', () => [noSpendStreak(), 7]],
  ['positive-month', '📈', 'In the green', () => 'Earn more than you spend in a month', () => {
    const r = lastMonth(); return [spent(r) > 0 && earned(r) > spent(r) ? 1 : 0, 1];
  }],
  ['iou', '🤝', 'Squared up', () => 'Settle an IOU', d => [d.ious.some(i => i.settled) ? 1 : 0, 1]],
  ['wish', '⭐', 'Dreamer', () => 'Add something to your wishlist', d => [d.wishlist.length, 1]],
  ['wish-bought', '🛍️', 'Treat yourself', () => 'Buy something from your wishlist', d => [d.wishlist.some(w => w.bought) ? 1 : 0, 1]],
  ['afford', '🤔', 'Think twice', () => 'Use "Can I afford it?"', d => [d.settings.usedAfford ? 1 : 0, 1]],
  ['theme', '🎨', 'Fresh look', () => 'Try a new theme', d => [d.settings.theme && d.settings.theme !== 'stash' ? 1 : 0, 1]],
  ['backup', '💾', 'Safety first', () => 'Save a backup', d => [d.settings.lastBackup ? 1 : 0, 1]],
].map(([id, emoji, title, desc, progress]) => ({ id, emoji, title, desc, progress }));

// Unlocks anything newly earned and returns those achievements. Unlocked ones stay unlocked.
export function checkAchievements() {
  const d = D(), out = [];
  for (const a of ACHIEVEMENTS) {
    if (d.achievements[a.id]) continue;
    const [cur, goal] = a.progress(d);
    if (cur >= goal) { d.achievements[a.id] = new Date().toISOString(); out.push(a); }
  }
  return out;
}

// ---------- Insights ----------

export function insights() {
  const out = [];
  const m = monthInterval();
  const last = monthInterval(-1);
  const lastSoFar = { start: last.start, end: new Date(last.start.getTime() + (Date.now() - m.start)) };
  const now = spent(m), then = spent(lastSoFar);
  const nd = v => money(v, { decimals: false });

  if (then > 0) {
    const c = (now - then) / then;
    if (c < -0.05) out.push({ emoji: '📉', tint: '#33db8c', title: `Spending is down ${Math.round(-c * 100)}%`, detail: `You've spent ${nd(then - now)} less than this time last month.` });
    else if (c > 0.05) out.push({ emoji: '📈', tint: '#ff9933', title: `Spending is up ${Math.round(c * 100)}%`, detail: `That's ${nd(now - then)} more than this time last month.` });
  }
  if (D().accounts.length && hasPayday() && daysUntilPayday() > 0) {
    const p = projectedAtPayday();
    if (p >= 0) out.push({ emoji: '✅', tint: '#33db8c', title: "You'll make it to payday", detail: `At your usual pace you'll still have about ${nd(p)} left.` });
    else out.push({ emoji: '⚠️', tint: '#ff5c66', title: 'Heads up: tight month', detail: `At your usual pace you'll be ${nd(-p)} short. Try to keep it under ${nd(Math.max(safeToSpendPerDay(), 0))}/day.` });
  }
  D().budgets.forEach(b => {
    const used = spentOn(b.category, m);
    if (b.limit > 0 && used / b.limit >= 0.85) out.push({
      emoji: CATS[b.category].emoji, tint: used > b.limit ? '#ff5c66' : '#ff9933',
      title: used > b.limit ? `${CATS[b.category].title} budget blown` : `${CATS[b.category].title} budget almost gone`,
      detail: `${nd(used)} of ${nd(b.limit)} used this month.`,
    });
  });
  const top = byCategory(m)[0];
  if (top && now > 0) out.push({ emoji: CATS[top.category].emoji, tint: CATS[top.category].color, title: `${CATS[top.category].title} is your top spend`, detail: `${Math.round(top.amount / now * 100)}% of everything you spent this month.` });
  const coffee = spentOn('coffee', m);
  if (coffee > 15) out.push({ emoji: '☕️', tint: '#c08559', title: 'The coffee maths', detail: `At this rate coffee costs you about ${nd(coffee / new Date().getDate() * 365)} a year.` });
  const streak = noSpendStreak();
  if (streak >= 2) out.push({ emoji: '🔥', tint: '#ff9933', title: `${streak}-day no-spend streak`, detail: 'Nothing spent outside your bills. Keep it going!' });
  if (owedToMe() > 0) out.push({ emoji: '🤝', tint: '#33ccbf', title: `Friends owe you ${nd(owedToMe())}`, detail: 'Send a nudge from Plan → Split.' });
  D().bills.filter(b => { const d = dayDiff(new Date(), b.nextDue); return d >= 0 && d <= 3; })
    .forEach(b => out.push({ emoji: '📅', tint: '#ff66a3', title: `${b.name} is due ${relativeDay(b.nextDue)}`, detail: `${money(b.amount)} will leave your account.` }));
  return out;
}

// ---------- Sample data ----------

export function loadSampleData() {
  const settings = { ...D().settings, onboarded: true };
  const d = emptyData();
  d.settings = settings;
  store.data = d;
  const main = { id: uid(), name: 'Everyday', bank: 'Sparkasse', balance: 612.40, kind: 'current', style: 'aurora', lastFour: '4821', includeInTotal: true };
  const neo = { id: uid(), name: 'Spending', bank: 'N26', balance: 148.90, kind: 'current', style: 'ocean', lastFour: '1107', includeInTotal: true };
  const save = { id: uid(), name: 'Rainy day', bank: 'Trade Republic', balance: 1250, kind: 'savings', style: 'mint', lastFour: '0093', includeInTotal: true };
  const cash = { id: uid(), name: 'Wallet', bank: 'Cash', balance: 35, kind: 'cash', style: 'gold', lastFour: '', includeInTotal: true };
  d.accounts = [main, neo, save, cash];

  const day = (off, h = 12) => { const x = addDays(new Date(), off); x.setHours(h, Math.floor(Math.random() * 60), 0, 0); return x.toISOString(); };
  const exp = [
    ['Mensa', 3.40, 'eatingOut', neo, 0, 12], ['Starbucks', 4.90, 'coffee', neo, -1, 9], ['REWE', 23.65, 'groceries', main, -1, 18],
    ['Mensa', 4.10, 'eatingOut', neo, -2, 13], ['Spotify Student', 5.99, 'subscriptions', main, -3, 8], ['Lidl', 17.32, 'groceries', main, -4, 19],
    ['Cinema', 11.50, 'entertainment', neo, -4, 21], ['Kebab', 7.50, 'eatingOut', cash, -5, 23], ['Amazon – textbook', 34.99, 'education', main, -6, 15],
    ['dm', 9.85, 'personalCare', neo, -7, 17], ['Coffee Fellows', 3.80, 'coffee', neo, -8, 10], ['Bar night', 26.00, 'entertainment', neo, -9, 23],
    ['Aldi', 31.20, 'groceries', main, -10, 18], ['Gym membership', 19.90, 'sport', main, -12, 7], ['Zara', 39.95, 'shopping', main, -13, 16],
    ['Mensa', 3.40, 'eatingOut', neo, -14, 12], ['Pharmacy', 6.45, 'health', cash, -15, 11], ['Rent – WG room', 420, 'rent', main, -16, 9],
    ['Deutschlandticket', 58, 'transport', main, -16, 9], ['Netflix', 4.99, 'subscriptions', main, -17, 8], ['Edeka', 27.80, 'groceries', main, -18, 19],
    ['Burger place', 13.90, 'eatingOut', neo, -20, 20], ['Phone plan', 9.99, 'phone', main, -21, 8], ['Coffee', 3.20, 'coffee', cash, -22, 10],
    ['Birthday gift', 22, 'gifts', neo, -24, 14], ['Lidl', 19.45, 'groceries', main, -26, 18], ['Mensa', 3.40, 'eatingOut', neo, -28, 12],
    ['Flixbus home', 24.99, 'travel', main, -30, 7], ['REWE', 41.10, 'groceries', main, -33, 18], ['Concert ticket', 45, 'entertainment', neo, -36, 20],
    ['Rent – WG room', 420, 'rent', main, -46, 9], ['Deutschlandticket', 58, 'transport', main, -46, 9], ['Aldi', 28.70, 'groceries', main, -40, 18],
    ['H&M', 29.99, 'shopping', main, -42, 15], ['Mensa', 3.40, 'eatingOut', neo, -44, 12],
  ];
  // Pre-compensate so the opening balances above stay as today's balances.
  exp.forEach(([title, amount, category, acc, off, h]) => {
    acc.balance += amount;
    addTx({ title, amount, type: 'expense', category, accountID: acc.id, date: day(off, h), note: '' });
  });
  [['Werkstudent salary', 780, 'salary', main, -17], ['From Mum & Dad', 250, 'allowance', main, -16], ['Tutoring', 60, 'sideHustle', cash, -8], ['Werkstudent salary', 780, 'salary', main, -47]]
    .forEach(([title, amount, category, acc, off]) => {
      acc.balance -= amount;
      addTx({ title, amount, type: 'income', category, accountID: acc.id, date: day(off, 8), note: '' });
    });

  const nextPay = addDays(new Date(), 13);
  const famPay = addDays(new Date(), 15);
  d.paydays = [
    { ...PAYDAY_DEFAULTS, id: uid(), label: 'Werkstudent salary', emoji: '💼', dayOfMonth: nextPay.getDate(), amount: 780, accountID: main.id, autoAdd: true, lastAdded: new Date().toISOString() },
    { ...PAYDAY_DEFAULTS, id: uid(), label: 'From Mum & Dad', emoji: '👪', dayOfMonth: famPay.getDate(), hour: 8, amount: 250, moveOffWeekends: false, accountID: main.id },
  ];
  d.wishlist = [
    { id: uid(), name: 'Noise-cancelling headphones', emoji: '🎧', price: 249, link: '', createdAt: addDays(new Date(), -12).toISOString(), bought: false },
    { id: uid(), name: 'Running shoes', emoji: '👟', price: 89.95, link: '', createdAt: addDays(new Date(), -5).toISOString(), bought: false },
    { id: uid(), name: 'Concert ticket', emoji: '🎟️', price: 45, link: '', createdAt: addDays(new Date(), -30).toISOString(), bought: true, boughtAt: addDays(new Date(), -20).toISOString() },
  ];
  d.budgets = [['groceries', 180], ['eatingOut', 60], ['entertainment', 50], ['coffee', 15], ['shopping', 60]].map(([category, limit]) => ({ id: uid(), category, limit }));
  const fut = n => addDays(startOfDay(new Date()), n).toISOString();
  d.bills = [
    ['Rent – WG room', 420, 'rent', 'monthly', 14], ['Deutschlandticket', 58, 'transport', 'monthly', 14], ['Spotify Student', 5.99, 'subscriptions', 'monthly', 27],
    ['Netflix', 4.99, 'subscriptions', 'monthly', 13], ['Phone plan', 9.99, 'phone', 'monthly', 9], ['Gym membership', 19.90, 'sport', 'monthly', 2],
    ['Semester fee', 312.50, 'education', 'semester', 48],
  ].map(([name, amount, category, frequency, n]) => ({ id: uid(), name, amount, category, frequency, nextDue: fut(n), accountID: main.id, autoPay: false }));
  d.goals = [
    { id: uid(), name: 'Summer trip', emoji: '🏝️', target: 900, saved: 340, deadline: fut(160), style: 'sunset' },
    { id: uid(), name: 'New laptop', emoji: '💻', target: 1200, saved: 515, deadline: fut(240), style: 'midnight' },
    { id: uid(), name: 'Emergency fund', emoji: '🛟', target: 1000, saved: 600, deadline: null, style: 'mint' },
  ];
  d.ious = [
    { id: uid(), person: 'Lena', amount: 18.50, direction: 'owedToMe', note: 'Pizza night', date: day(-3), settled: false },
    { id: uid(), person: 'Jonas', amount: 12, direction: 'owedToMe', note: 'Concert drinks', date: day(-9), settled: false },
    { id: uid(), person: 'Mara', amount: 7.40, direction: 'iOwe', note: 'Mensa lunch', date: day(-2), settled: false },
  ];
  d.accounts.forEach(a => { a.balance = round2(a.balance); });
  const from = [main.id, save.id, save.id];
  d.goals.forEach((g, i) => { g.parts = { [from[i]]: g.saved }; });
  store.save();
}

export function resetAll() {
  const s = D().settings;
  const d = emptyData();
  d.settings = { ...d.settings, name: s.name, currency: s.currency, onboarded: true };
  store.replace(d);
}
