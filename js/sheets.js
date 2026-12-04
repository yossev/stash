// Stash — form sheets.
import { app, esc, actionSheet, closeSheet, toast } from './ui.js';
import * as M from './data.js';
import { store, CATS, EXPENSE_CATS, INCOME_CATS, CARD_STYLES, ACCOUNT_KINDS, BILL_FREQ, PAY_SCHEDULES, money, parseMoney, uid } from './data.js';
import { catIcon, accCard, grad, segmented } from './screens.js';

const D = () => store.data;

// ---------- Helpers ----------

const pad = n => String(n).padStart(2, '0');
export const toLocalInput = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const toDateInput = d => toLocalInput(d).slice(0, 10);
const editText = v => (!v ? '' : Number.isInteger(v) ? String(v) : v.toFixed(2));

const amountField = (key, value, color = '#fff') =>
  `<div class="amount-input"><span class="sym">${esc(M.currencySymbol())}</span>
    <input data-bind="${key}" data-money inputmode="decimal" placeholder="0" value="${esc(value)}" style="color:${color};width:${Math.max(String(value).length, 1) + 0.6}ch" autocomplete="off"></div>`;

const field = (label, control) => `<div class="f"><span>${label}</span>${control}</div>`;
const textInput = (key, value, placeholder = '', extra = '') => `<input data-bind="${key}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" ${extra}>`;
const moneyInput = (key, value) => `<input data-bind="${key}" data-money inputmode="decimal" value="${esc(value)}" placeholder="0.00" autocomplete="off">`;
const select = (key, options, value, rerender = false) =>
  `<select data-bind="${key}" ${rerender ? 'data-rerender' : ''}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const toggle = (key, on, rerender = false) => `<label class="switch"><input type="checkbox" data-bind="${key}" ${on ? 'checked' : ''} ${rerender ? 'data-rerender' : ''}><i></i></label>`;
const accountOptions = (none = 'Not set') => [['', none], ...D().accounts.map(a => [a.id, a.name])];

const catGrid = (key, cats, value) => `<div class="cat-grid">${cats.map(c => `
  <button class="tap ${c === value ? 'on' : ''}" data-act="set" data-key="${key}" data-value="${c}">
    <div style="border-radius:50%;${c === value ? `box-shadow:0 0 0 2px ${CATS[c].color}` : ''}">${catIcon(c, 48)}</div><span>${CATS[c].title}</span></button>`).join('')}</div>`;

const swatches = (key, value) => `<div class="swatches">${Object.keys(CARD_STYLES).map(s =>
  `<button class="${s === value ? 'on' : ''}" style="background:${grad(s)}" data-act="set" data-key="${key}" data-value="${s}"></button>`).join('')}</div>`;

const focusAmount = body => { const i = body.querySelector('.amount-input input'); if (i) { i.focus(); } };

// ---------- Transaction ----------

const QUICK = [['Mensa', 3.5, 'eatingOut'], ['Coffee', 3.8, 'coffee'], ['Groceries', 20, 'groceries'], ['Döner', 7.5, 'eatingOut'], ['Drinks', 12, 'entertainment'], ['Snacks', 4, 'groceries']];

app.sheets.tx = {
  init(p) {
    if (p.id) {
      const t = D().transactions.find(x => x.id === p.id);
      return { ...t, existing: true, amount: editText(t.amount), date: toLocalInput(t.date), toAccountID: t.toAccountID ?? '' };
    }
    const type = p.type || 'expense';
    const accountID = p.account || D().accounts[0]?.id || '';
    return { type, amount: '', title: '', category: type === 'income' ? 'salary' : 'groceries', accountID,
      toAccountID: type === 'transfer' ? (D().accounts.find(a => a.id !== accountID)?.id ?? '') : '',
      date: toLocalInput(new Date()), note: '' };
  },
  title: s => s.existing ? 'Edit' : `New ${s.type}`,
  canSave: s => parseMoney(s.amount) > 0 && s.accountID && (s.type !== 'transfer' || (s.toAccountID && s.toAccountID !== s.accountID)),
  render(s) {
    if (!D().accounts.length) return `<div class="card empty"><div class="big">💳</div><h3>Add an account first</h3><p>Transactions need an account to come from.</p>
      <button class="pill-btn tap" data-act="sheet" data-sheet="account">Add account</button></div>`;
    return `
      ${segmented('txtype', [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfer' }], s.type, 'set', 'data-key="type"')}
      ${amountField('amount', s.amount, s.type === 'income' ? 'var(--pos)' : '#fff')}
      ${s.type === 'expense' && !s.existing ? `<div class="hscroll" style="padding-bottom:4px">${QUICK.map(([t, a, c]) =>
        `<button class="chip tap" data-act="quick-add" data-title="${t}" data-amount="${a}" data-cat="${c}">${CATS[c].emoji} ${t} · ${money(a, { hide: false })}</button>`).join('')}</div>` : ''}
      <div class="form">
        ${field('Title', textInput('title', s.title, s.type === 'transfer' ? 'Transfer' : 'e.g. REWE'))}
        ${field(s.type === 'transfer' ? 'From' : 'Account', select('accountID', accountOptions('Choose'), s.accountID))}
        ${s.type === 'transfer' ? field('To', select('toAccountID', accountOptions('Choose'), s.toAccountID)) : ''}
        ${field('Date', `<input type="datetime-local" data-bind="date" value="${s.date}">`)}
        ${field('Note', textInput('note', s.note, 'Optional'))}
      </div>
      ${s.type !== 'transfer' ? `<div><div class="form-label">Category</div><div class="card">${catGrid('category', s.type === 'income' ? INCOME_CATS : EXPENSE_CATS, s.category)}</div></div>` : ''}
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-tx" data-id="${s.id}">Delete transaction</button>` : ''}`;
  },
  onSet(s, key) {
    if (key === 'type') {
      if (s.type === 'income' && !CATS[s.category].income) s.category = 'salary';
      if (s.type === 'expense' && CATS[s.category].income) s.category = 'groceries';
      if (s.type === 'transfer' && !s.toAccountID) s.toAccountID = D().accounts.find(a => a.id !== s.accountID)?.id ?? '';
    }
  },
  mount(body, s) { if (!s.existing && !s.amount) focusAmount(body); },
  save(s) {
    const tx = {
      id: s.existing ? s.id : uid(),
      title: s.title.trim() || (s.type === 'transfer' ? 'Transfer' : CATS[s.category].title),
      amount: parseMoney(s.amount), type: s.type,
      category: s.type === 'transfer' ? 'other' : s.category,
      accountID: s.accountID, toAccountID: s.type === 'transfer' ? s.toAccountID : null,
      date: new Date(s.date).toISOString(), note: s.note,
    };
    s.existing ? M.updateTx(tx) : M.addTx(tx);
    toast(s.existing ? 'Updated' : 'Saved');
  },
};

app.actions['quick-add'] = d => {
  const s = app.sheet.state;
  s.title = d.title; s.amount = editText(+d.amount); s.category = d.cat;
};

app.actions['delete-tx'] = d => {
  actionSheet({ title: 'Delete this transaction?', actions: [{ label: 'Delete', role: 'destructive', run: () => {
    M.deleteTx(d.id); closeSheet(); store.save(); toast('Deleted', '🗑️');
  } }] });
};

// ---------- Account ----------

const BANKS = ['Sparkasse', 'N26', 'Revolut', 'ING', 'DKB', 'Commerzbank', 'Deutsche Bank', 'Volksbank', 'Trade Republic', 'C24', 'Cash'];

app.sheets.account = {
  init(p) {
    const a = p.id ? M.account(p.id) : null;
    if (a) return { ...a, existing: true, balance: a.balance.toFixed(2) };
    const styles = Object.keys(CARD_STYLES);
    return { name: '', bank: '', balance: '', kind: 'current', style: styles[D().accounts.length % styles.length], lastFour: '', includeInTotal: true };
  },
  title: s => s.existing ? 'Edit account' : 'Add account',
  canSave: s => s.name.trim().length > 0,
  render(s) {
    const preview = { ...s, name: s.name || 'Account name', bank: s.bank || 'Bank', balance: parseMoney(s.balance) };
    return `
      <div class="preview" style="pointer-events:none">${accCard(preview)}</div>
      <div class="form">
        ${field('Name', textInput('name', s.name, 'e.g. Everyday', 'autocapitalize="words" data-live'))}
        ${field('Bank', textInput('bank', s.bank, 'e.g. Sparkasse', 'autocapitalize="words" data-live'))}
        ${field(s.existing ? 'Balance' : 'Current balance', `<input data-bind="balance" data-live inputmode="decimal" value="${esc(s.balance)}" placeholder="0.00">`)}
        ${field('Last 4 digits', `<input data-bind="lastFour" data-live inputmode="numeric" maxlength="4" value="${esc(s.lastFour)}" placeholder="Optional">`)}
        ${field('Type', select('kind', Object.entries(ACCOUNT_KINDS).map(([k, v]) => [k, v.title]), s.kind, true))}
        ${field('Count in total', toggle('includeInTotal', s.includeInTotal !== false))}
      </div>
      <div class="hscroll" style="padding-bottom:0">${BANKS.map(b => `<button class="chip tap ${s.bank === b ? 'on' : ''}" data-act="set" data-key="bank" data-value="${b}">${b}</button>`).join('')}</div>
      <div><div class="form-label">Card colour</div><div class="card">${swatches('style', s.style)}</div></div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-account" data-id="${s.id}">Delete account</button>` : ''}`;
  },
  onInput(s, key, body) {
    if (key === 'lastFour') s.lastFour = s.lastFour.replace(/\D/g, '').slice(0, 4);
    // Live-update the preview card without re-rendering the form (keeps the keyboard up).
    const preview = { ...s, name: s.name || 'Account name', bank: s.bank || 'Bank', balance: parseMoney(s.balance) };
    body.querySelector('.preview').innerHTML = accCard(preview);
  },
  onSet(s, key) { if (key === 'bank' && s.bank === 'Cash') s.kind = 'cash'; },
  mount(body, s) { if (!s.existing) setTimeout(() => body.querySelector('[data-bind="name"]')?.focus(), 50); },
  save(s) {
    const a = {
      id: s.existing ? s.id : uid(), name: s.name.trim(), bank: s.bank.trim() || ACCOUNT_KINDS[s.kind].title,
      balance: parseMoney(s.balance), kind: s.kind, style: s.style, lastFour: s.lastFour, includeInTotal: s.includeInTotal !== false,
    };
    const i = D().accounts.findIndex(x => x.id === a.id);
    if (i >= 0) D().accounts[i] = a; else D().accounts.push(a);
    toast(s.existing ? 'Account updated' : 'Account added');
  },
};

app.actions['delete-account'] = d => {
  actionSheet({ title: 'Delete this account?', message: "Its transactions will be deleted too. This can't be undone.", actions: [{
    label: 'Delete account', role: 'destructive', run: () => {
      M.deleteAccount(d.id); closeSheet(); store.save(); toast('Account deleted', '🗑️');
      // Leave the account's detail page if it is open.
      const stack = app.stacks[app.tab];
      if (stack[stack.length - 1].params.id === d.id) app.actions.back();
    },
  }] });
};

// ---------- Payday ----------

app.sheets.payday = {
  init(p) {
    const src = p.id ? D().paydays.find(x => x.id === p.id) : null;
    const base = src || { ...M.PAYDAY_DEFAULTS, label: '', dayOfMonth: new Date().getDate(), accountID: D().accounts[0]?.id ?? null };
    return { ...base, existing: !!src, amount: editText(base.amount), anchorDate: toDateInput(base.anchorDate), accountID: base.accountID ?? '' };
  },
  title: s => s.existing ? 'Edit income' : 'New income',
  canSave: s => s.label.trim().length > 0 || parseMoney(s.amount) > 0,
  onSet(s, key) {
    // Picking a type fills in a name if you haven't typed one.
    if (key === 'emoji') {
      const kind = M.INCOME_KINDS.find(([e]) => e === s.emoji);
      const names = M.INCOME_KINDS.map(([, n]) => n);
      if (kind && (!s.label.trim() || names.includes(s.label))) s.label = kind[1];
    }
  },
  mount: (body, s) => { if (!s.existing) focusAmount(body); },
  render(s) {
    const preview = M.nextPayFor({ ...s, dayOfMonth: +s.dayOfMonth, hour: +s.hour, anchorDate: new Date(s.anchorDate + 'T00:00') });
    return `
      ${amountField('amount', s.amount, '#33db8c')}
      <div class="muted small" style="text-align:center;margin-top:-6px">each payout</div>
      <div><div class="form-label">Type</div>
        <div class="income-kinds">${M.INCOME_KINDS.map(([e, n]) =>
          `<button class="chip tap ${s.emoji === e ? 'on' : ''}" data-act="set" data-key="emoji" data-value="${e}">${e} ${n}</button>`).join('')}</div></div>
      <div class="form">
        ${field('Name', textInput('label', s.label, 'Salary, BAföG…'))}
        ${field('Goes into', select('accountID', accountOptions(), s.accountID, true))}
        ${field('Add to balance on payday', toggle('autoAdd', s.autoAdd, true))}
      </div>
      ${s.autoAdd ? `<div class="form-note">${s.accountID ? `On payday Stash adds it to ${esc(D().accounts.find(a => a.id === s.accountID)?.name || 'that account')} for you, so don't log it yourself.` : '<span class="neg">Pick an account above so Stash knows where to add it.</span>'}</div>` : ''}
      <div class="form-label section">Schedule</div>
      <div class="form">
        ${field('Repeats', select('schedule', Object.entries(PAY_SCHEDULES), s.schedule, true))}
        ${s.schedule === 'monthly' ? field('Day of month', select('dayOfMonth', Array.from({ length: 31 }, (_, i) => [i + 1, `${i + 1}.`]), s.dayOfMonth, true)) +
          field('Friday if on a weekend', toggle('moveOffWeekends', s.moveOffWeekends, true)) : ''}
        ${s.schedule === 'weekly' || s.schedule === 'biweekly' ? field('A recent payday', `<input type="date" data-bind="anchorDate" data-rerender value="${s.anchorDate}">`) : ''}
        ${field('Arrives around', select('hour', Array.from({ length: 24 }, (_, i) => [i, `${pad(i)}:00`]), s.hour, true))}
      </div>
      <div class="card row"><div style="font-size:24px">📅</div><div class="grow"><div class="muted small">Next payout</div>
        <b>${preview.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b></div></div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-item" data-list="paydays" data-id="${s.id}">Delete income</button>` : ''}`;
  },
  save(s) {
    const src = { id: s.id || uid(), label: s.label.trim() || 'Payday', emoji: s.emoji, schedule: s.schedule, dayOfMonth: +s.dayOfMonth, hour: +s.hour,
      anchorDate: new Date(s.anchorDate + 'T00:00').toISOString(), amount: parseMoney(s.amount),
      moveOffWeekends: !!s.moveOffWeekends, accountID: s.accountID || null, autoAdd: !!s.autoAdd,
      // Start counting from now when auto-add is first switched on, so past paydays aren't added twice.
      lastAdded: s.autoAdd ? (s.existing && s.lastAdded ? s.lastAdded : new Date().toISOString()) : null };
    const list = D().paydays, i = list.findIndex(x => x.id === src.id);
    if (i >= 0) list[i] = src; else list.push(src);
    toast(i >= 0 ? 'Income updated' : 'Income added', src.emoji);
  },
};

// ---------- Budget ----------

app.sheets.budget = {
  init(p) {
    const b = p.id ? D().budgets.find(x => x.id === p.id) : null;
    if (b) return { ...b, existing: true, limit: editText(b.limit) };
    return { category: EXPENSE_CATS.find(c => !D().budgets.some(b => b.category === c)) || 'groceries', limit: '' };
  },
  title: s => s.existing ? 'Edit budget' : 'New budget',
  canSave: s => parseMoney(s.limit) > 0,
  render(s) {
    const last = M.spentOn(s.category, M.monthInterval(-1));
    return `
      ${amountField('limit', s.limit)}
      <div class="muted small" style="text-align:center;margin-top:-6px">per month${last > 0 ? ` · last month you spent ${money(last, { hide: false })}` : ''}</div>
      <div><div class="form-label">Category</div><div class="card">${catGrid('category', EXPENSE_CATS, s.category)}</div></div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-item" data-list="budgets" data-id="${s.id}">Delete budget</button>` : ''}`;
  },
  mount(body, s) { if (!s.existing) focusAmount(body); },
  save(s) {
    D().budgets = D().budgets.filter(b => b.id !== s.id && b.category !== s.category);
    D().budgets.push({ id: s.id || uid(), category: s.category, limit: parseMoney(s.limit) });
    toast('Budget saved');
  },
};

// ---------- Bill ----------

const BILL_PRESETS = [
  ['Rent', 400, 'rent', 'monthly'], ['Deutschlandticket', 58, 'transport', 'monthly'], ['Spotify', 5.99, 'subscriptions', 'monthly'],
  ['Netflix', 4.99, 'subscriptions', 'monthly'], ['Phone plan', 10, 'phone', 'monthly'], ['Gym', 20, 'sport', 'monthly'],
  ['Semester fee', 300, 'education', 'semester'], ['Health insurance', 130, 'health', 'monthly'], ['Rundfunkbeitrag', 18.36, 'utilities', 'monthly'],
  ['Electricity', 35, 'utilities', 'monthly'],
];

app.sheets.bill = {
  init(p) {
    const b = p.id ? D().bills.find(x => x.id === p.id) : null;
    if (b) return { ...b, existing: true, amount: editText(b.amount), nextDue: toDateInput(b.nextDue), accountID: b.accountID ?? '' };
    return { name: '', amount: '', category: 'subscriptions', frequency: 'monthly', nextDue: toDateInput(M.addDays(new Date(), 7)), accountID: D().accounts[0]?.id ?? '', autoPay: false };
  },
  title: s => s.existing ? 'Edit bill' : 'New bill',
  canSave: s => s.name.trim() && parseMoney(s.amount) > 0,
  render(s) {
    return `
      ${s.existing ? '' : `<div><div class="form-label">Quick pick</div><div class="hscroll" style="padding-bottom:0">${BILL_PRESETS.map(([n, a, c, f]) =>
        `<button class="chip tap ${s.name === n ? 'on' : ''}" data-act="bill-preset" data-name="${n}" data-amount="${a}" data-cat="${c}" data-freq="${f}">${CATS[c].emoji} ${n}</button>`).join('')}</div></div>`}
      <div class="form">
        ${field('Name', textInput('name', s.name, 'e.g. Spotify'))}
        ${field('Amount', moneyInput('amount', s.amount))}
        ${field('Category', select('category', EXPENSE_CATS.map(c => [c, `${CATS[c].emoji} ${CATS[c].title}`]), s.category))}
        ${field('Repeats', select('frequency', Object.entries(BILL_FREQ).map(([k, v]) => [k, v.title]), s.frequency))}
        ${field('Next due', `<input type="date" data-bind="nextDue" value="${s.nextDue}">`)}
      </div>
      <div>
        <div class="form">
          ${field('Paid from', select('accountID', accountOptions(), s.accountID))}
          ${field('Auto-log when due', toggle('autoPay', s.autoPay))}
        </div>
        <div class="form-note">With auto-log on, Stash records the payment and deducts it from the account automatically on the due date.</div>
      </div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-item" data-list="bills" data-id="${s.id}">Delete bill</button>` : ''}`;
  },
  save(s) {
    const b = { id: s.id || uid(), name: s.name.trim(), amount: parseMoney(s.amount), category: s.category, frequency: s.frequency,
      nextDue: new Date(s.nextDue + 'T00:00').toISOString(), accountID: s.accountID || null, autoPay: !!s.autoPay };
    const i = D().bills.findIndex(x => x.id === b.id);
    if (i >= 0) D().bills[i] = b; else D().bills.push(b);
    toast('Bill saved');
  },
};

app.actions['bill-preset'] = d => {
  Object.assign(app.sheet.state, { name: d.name, amount: editText(+d.amount), category: d.cat, frequency: d.freq });
};

// ---------- Vault (savings goal) ----------

const EMOJIS = ['🎯', '🏝️', '💻', '📱', '🛟', '🎓', '🚗', '✈️', '🎧', '🏠', '🎁', '👟', '🎮', '📚', '🚲', '💍'];

app.sheets.goal = {
  init(p) {
    const g = p.id ? D().goals.find(x => x.id === p.id) : null;
    if (g) return { ...g, existing: true, target: editText(g.target), hasDeadline: !!g.deadline, deadline: toDateInput(g.deadline || M.addMonths(new Date(), 6)) };
    return { name: '', emoji: '🎯', target: '', hasDeadline: false, deadline: toDateInput(M.addMonths(new Date(), 6)), style: 'mint', saved: 0 };
  },
  title: s => s.existing ? 'Edit vault' : 'New vault',
  canSave: s => s.name.trim() && parseMoney(s.target) > 0,
  render(s) {
    return `
      <div style="text-align:center;font-size:54px">${s.emoji}</div>
      <div class="form">
        ${field('Name', textInput('name', s.name, 'e.g. Summer trip', 'autocapitalize="words"'))}
        ${field('Target', moneyInput('target', s.target))}
        ${field('Deadline', toggle('hasDeadline', s.hasDeadline, true))}
        ${s.hasDeadline ? field('Reach it by', `<input type="date" data-bind="deadline" value="${s.deadline}">`) : ''}
      </div>
      <div><div class="form-label">Icon</div><div class="card emoji-grid">${EMOJIS.map(e => `<button class="tap ${e === s.emoji ? 'on' : ''}" data-act="set" data-key="emoji" data-value="${e}">${e}</button>`).join('')}</div></div>
      <div><div class="form-label">Colour</div><div class="card">${swatches('style', s.style)}</div></div>`;
  },
  save(s) {
    const g = { id: s.id || uid(), name: s.name.trim(), emoji: s.emoji, target: parseMoney(s.target), saved: s.saved || 0,
      deadline: s.hasDeadline ? new Date(s.deadline + 'T00:00').toISOString() : null, style: s.style };
    const i = D().goals.findIndex(x => x.id === g.id);
    if (i >= 0) D().goals[i] = g; else D().goals.push(g);
    toast('Vault saved');
  },
};

app.sheets.fund = {
  init(p) { return { id: p.id, mode: 'add', amount: '', accountID: D().accounts[0]?.id ?? '' }; },
  title: () => 'Vault',
  saveLabel: 'Done',
  canSave: s => parseMoney(s.amount) > 0,
  render(s) {
    const g = D().goals.find(x => x.id === s.id);
    return `
      <div style="text-align:center"><div style="font-size:54px">${g.emoji}</div><b style="font-size:20px">${esc(g.name)}</b>
        <div class="muted small" style="margin-top:4px">${money(g.saved)} of ${money(g.target)}</div></div>
      ${segmented('fund', [{ value: 'add', label: 'Add money' }, { value: 'withdraw', label: 'Withdraw' }], s.mode, 'set', 'data-key="mode"')}
      ${amountField('amount', s.amount)}
      <div class="row" style="gap:8px">${[5, 10, 25, 50].map(v => `<button class="chip tap grow" data-act="set" data-key="amount" data-value="${v}">${money(v, { hide: false, decimals: false })}</button>`).join('')}</div>
      <div class="form">${field(s.mode === 'add' ? 'Take from' : 'Send to', select('accountID', accountOptions('Nowhere (just track)'), s.accountID))}</div>`;
  },
  mount: focusAmount,
  save(s) {
    const g = D().goals.find(x => x.id === s.id);
    const v = parseMoney(s.amount);
    M.fundGoal(s.id, s.mode === 'add' ? v : -Math.min(v, g.saved), s.accountID || null);
    const done = g.saved >= g.target;
    toast(done ? 'Goal reached! 🎉' : s.mode === 'add' ? `Added to ${g.name}` : 'Withdrawn', done ? '🏆' : '✓');
  },
};

// ---------- IOU / Split ----------

app.sheets.iou = {
  init() { return { direction: 'owedToMe', person: '', amount: '', note: '', split: false, people: 2 }; },
  title: () => 'New IOU',
  canSave: s => s.person.trim() && parseMoney(s.amount) > 0,
  render(s) {
    const total = parseMoney(s.amount), share = s.split ? total / s.people : total;
    return `
      ${segmented('iou', [{ value: 'owedToMe', label: 'They owe me' }, { value: 'iOwe', label: 'I owe them' }], s.direction, 'set', 'data-key="direction"')}
      ${amountField('amount', s.amount)}
      ${s.split ? `<div class="muted small" style="text-align:center;margin-top:-6px" data-share>Total bill · each pays <b>${money(share, { hide: false })}</b></div>` : ''}
      <div class="form">
        ${field(s.split ? 'Names' : 'Friend', textInput('person', s.person, s.split ? 'Lena, Jonas, Mara' : 'Name', 'autocapitalize="words"'))}
        ${field('What for?', textInput('note', s.note, 'Optional'))}
      </div>
      <div>
        <div class="form">
          ${field('Split a bill evenly', toggle('split', s.split, true))}
          ${s.split ? field('People incl. you', select('people', Array.from({ length: 19 }, (_, i) => [i + 2, i + 2]), s.people, true)) : ''}
        </div>
        ${s.split ? '<div class="form-note">Write every friend\'s name separated by commas. Each one gets an IOU for their share.</div>' : ''}
      </div>`;
  },
  onInput(s, key, body) {
    if (key === 'amount' && s.split) {
      const el = body.querySelector('[data-share] b');
      if (el) el.textContent = money(parseMoney(s.amount) / s.people, { hide: false });
    }
  },
  mount: focusAmount,
  save(s) {
    const total = parseMoney(s.amount), share = Math.round((s.split ? total / s.people : total) * 100) / 100;
    s.person.split(',').map(n => n.trim()).filter(Boolean).forEach(person =>
      D().ious.push({ id: uid(), person, amount: share, direction: s.direction, note: s.note, date: new Date().toISOString(), settled: false }));
    toast('IOU added');
  },
};

app.actions['delete-item'] = d => {
  actionSheet({ title: 'Delete this?', actions: [{ label: 'Delete', role: 'destructive', run: () => {
    D()[d.list] = D()[d.list].filter(x => x.id !== d.id); closeSheet(); store.save(); toast('Deleted', '🗑️');
  } }] });
};
