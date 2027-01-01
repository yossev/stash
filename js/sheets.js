// Stash — form sheets.
import { app, esc, actionSheet, openSheet, closeSheet, toast } from './ui.js';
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

// What a fund can pay for. When editing, the original amount counts as still being there.
const fundLimit = s => Math.round(((M.fund(s.fundID)?.saved ?? 0) + (s.existing ? D().transactions.find(t => t.id === s.id)?.amount ?? 0 : 0)) * 100) / 100;

app.sheets.tx = {
  init(p) {
    if (p.id) {
      const t = D().transactions.find(x => x.id === p.id);
      return { ...t, existing: true, amount: editText(t.amount), date: toLocalInput(t.date), toAccountID: t.toAccountID ?? '' };
    }
    const type = p.type || 'expense';
    const accountID = p.account || D().accounts[0]?.id || '';
    return { type, amount: p.amount ? editText(+p.amount) : '', title: p.title || '', category: p.category || (type === 'income' ? 'salary' : 'groceries'), accountID, wish: p.wish || null, fundID: p.fund || null,
      toAccountID: type === 'transfer' ? (D().accounts.find(a => a.id !== accountID)?.id ?? '') : '',
      date: toLocalInput(new Date()), note: '' };
  },
  title: s => s.existing ? 'Edit' : s.fundID ? 'Spend from fund' : `New ${s.type}`,
  canSave: s => s.fundID ? parseMoney(s.amount) > 0 && parseMoney(s.amount) <= fundLimit(s) : parseMoney(s.amount) > 0 && s.accountID && (s.type !== 'transfer' || (s.toAccountID && s.toAccountID !== s.accountID)),
  render(s) {
    const f = s.fundID && M.fund(s.fundID);
    if (!D().accounts.length && !f) return `<div class="card empty"><div class="big">💳</div><h3>Add an account first</h3><p>Transactions need an account to come from.</p>
      <button class="pill-btn tap" data-act="sheet" data-sheet="account">Add account</button></div>`;
    return `
      ${f ? '' : segmented('txtype', [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfer' }], s.type, 'set', 'data-key="type"')}
      ${amountField('amount', s.amount, s.type === 'income' ? 'var(--pos)' : '#fff')}
      ${f ? `<div class="small" id="fund-note" style="text-align:center">${limitNote(parseMoney(s.amount), fundLimit(s), 'in this fund')}</div>` : ''}
      ${s.type === 'expense' && !s.existing && !f ? `<div class="hscroll" style="padding-bottom:4px">${QUICK.map(([t, a, c]) =>
        `<button class="chip tap" data-act="quick-add" data-title="${t}" data-amount="${a}" data-cat="${c}">${CATS[c].emoji} ${t} · ${money(a, { hide: false })}</button>`).join('')}</div>` : ''}
      <div class="form">
        ${field('Title', textInput('title', s.title, s.type === 'transfer' ? 'Transfer' : 'e.g. REWE'))}
        ${f ? field('Paid from', `<b class="ellipsis">${f.emoji} ${esc(f.name)}</b>`) : field(s.type === 'transfer' ? 'From' : 'Account', select('accountID', accountOptions('Choose'), s.accountID))}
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
  onInput(s, key, body) {
    const note = key === 'amount' && s.fundID && body.querySelector('#fund-note');
    if (note) note.innerHTML = limitNote(parseMoney(s.amount), fundLimit(s), 'in this fund');
  },
  mount(body, s) { if (!s.existing && !s.amount) focusAmount(body); },
  save(s) {
    const tx = {
      id: s.existing ? s.id : uid(),
      title: s.title.trim() || (s.type === 'transfer' ? 'Transfer' : CATS[s.category].title),
      amount: parseMoney(s.amount), type: s.type,
      category: s.type === 'transfer' ? 'other' : s.category,
      ...(s.fundID && { fundID: s.fundID }),
      accountID: s.accountID, toAccountID: s.type === 'transfer' ? s.toAccountID : null,
      date: new Date(s.date).toISOString(), note: s.note,
    };
    s.existing ? M.updateTx(tx) : M.addTx(tx);
    const w = s.wish && D().wishlist.find(x => x.id === s.wish);
    if (w) { w.bought = true; w.boughtAt = new Date().toISOString(); toast('Enjoy it!', '🛍️'); }
    else toast(s.existing ? 'Updated' : 'Saved');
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
    if (a) return { ...a, existing: true, held: M.inFunds(a.id), balance: (a.balance + M.inFunds(a.id)).toFixed(2) };
    const styles = Object.keys(CARD_STYLES);
    return { name: '', bank: '', balance: '', kind: 'current', style: styles[D().accounts.length % styles.length], lastFour: '', includeInTotal: true };
  },
  title: s => s.existing ? 'Edit account' : 'Add account',
  canSave: s => s.name.trim().length > 0,
  render(s) {
    const preview = { ...s, name: s.name || 'Account name', bank: s.bank || 'Bank', balance: parseMoney(s.balance) - (s.held || 0) };
    return `
      <div class="preview" style="pointer-events:none">${accCard(preview)}</div>
      <div class="form">
        ${field('Name', textInput('name', s.name, 'e.g. Everyday', 'autocapitalize="words" data-live'))}
        ${field('Bank', textInput('bank', s.bank, 'e.g. Sparkasse', 'autocapitalize="words" data-live'))}
        ${field(s.held ? 'Balance in bank' : s.existing ? 'Balance' : 'Current balance', `<input data-bind="balance" data-live inputmode="decimal" value="${esc(s.balance)}" placeholder="0.00">`)}
        ${field('Last 4 digits', `<input data-bind="lastFour" data-live inputmode="numeric" maxlength="4" value="${esc(s.lastFour)}" placeholder="Optional">`)}
        ${field('Type', select('kind', Object.entries(ACCOUNT_KINDS).map(([k, v]) => [k, v.title]), s.kind, true))}
        ${field('Count in total', toggle('includeInTotal', s.includeInTotal !== false))}
      </div>
      ${s.held ? `<div class="form-note">Type what your bank app shows. ${money(s.held)} of it is set aside in funds.</div>` : ''}
      <div class="hscroll" style="padding-bottom:0">${BANKS.map(b => `<button class="chip tap ${s.bank === b ? 'on' : ''}" data-act="set" data-key="bank" data-value="${b}">${b}</button>`).join('')}</div>
      <div><div class="form-label">Card colour</div><div class="card">${swatches('style', s.style)}</div></div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-account" data-id="${s.id}">Delete account</button>` : ''}`;
  },
  onInput(s, key, body) {
    if (key === 'lastFour') s.lastFour = s.lastFour.replace(/\D/g, '').slice(0, 4);
    // Live-update the preview card without re-rendering the form (keeps the keyboard up).
    const preview = { ...s, name: s.name || 'Account name', bank: s.bank || 'Bank', balance: parseMoney(s.balance) - (s.held || 0) };
    body.querySelector('.preview').innerHTML = accCard(preview);
  },
  onSet(s, key) { if (key === 'bank' && s.bank === 'Cash') s.kind = 'cash'; },
  mount(body, s) { if (!s.existing) setTimeout(() => body.querySelector('[data-bind="name"]')?.focus(), 50); },
  save(s) {
    const a = {
      id: s.existing ? s.id : uid(), name: s.name.trim(), bank: s.bank.trim() || ACCOUNT_KINDS[s.kind].title,
      balance: Math.round((parseMoney(s.balance) - (s.held || 0)) * 100) / 100, kind: s.kind, style: s.style, lastFour: s.lastFour, includeInTotal: s.includeInTotal !== false,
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

// ---------- Can I afford it? ----------

const nd = v => money(v, { decimals: false, hide: false });
function affordResult(s) {
  const price = parseMoney(s.price);
  if (!(price > 0)) return `<div class="afford-hint">Type a price and Stash checks it against your balance, bills and next payday.</div>`;
  const r = M.affordCheck(price);
  const col = { yes: 'var(--pos)', tight: '#ffb627', risky: '#ff9933', no: 'var(--neg)' }[r.level];
  const detail = {
    no: `You'd be ${nd(-r.after)} short after the bills due before payday. ` + (r.coveredByPayday ? `Wait ${r.days === 1 ? 'a day' : `${r.days} days`} until payday and it should work.`
      : r.savingDays ? `Save up for it: about ${r.savingDays} days at your current pace. Add it to your wishlist to keep track.` : 'Put it on your wishlist and save up for it.'),
    risky: `You can pay for it, but at your usual pace you'd run about ${nd(-r.atPayday)} short before payday.`,
    tight: `You'd have about ${nd(Math.max(r.atPayday, 0))} left at payday, so keep the rest of the cycle chill.`,
    yes: `You'd still have about ${nd(r.atPayday)} left when payday comes.`,
  }[r.level];
  const facts = [
    ['🎯', 'Safe per day', `${nd(r.safeNow)} → <b style="color:${r.safeAfter < r.safeNow * 0.5 ? '#ff9933' : 'inherit'}">${nd(r.safeAfter)}</b>`],
    ['📅', 'Payday in', `${r.days} day${r.days === 1 ? '' : 's'}`],
    r.pctIncome != null ? ['💼', 'Of your monthly income', `${Math.round(r.pctIncome * 100)}%`] : null,
    r.savingDays ? ['🐷', 'Time to save for it', r.savingDays <= 1 ? 'about a day' : `about ${r.savingDays} days`] : null,
    ['🍽️', 'Same as', `${Math.round(r.meals)} Mensa meal${Math.round(r.meals) === 1 ? '' : 's'}`],
  ].filter(Boolean);
  return `
    <div class="card afford-verdict" style="border-color:color-mix(in srgb, ${col} 45%, transparent)">
      <div class="afford-emoji">${r.emoji}</div>
      <div><div style="font-size:19px;font-weight:750;color:${col}">${r.title}</div>
        <div class="muted" style="margin-top:4px;line-height:1.4;font-size:15px">${detail}</div></div>
    </div>
    <div class="form">${facts.map(([e, l, v]) => `<div class="f"><span>${e} ${l}</span><span class="num">${v}</span></div>`).join('')}</div>
    <div class="row" style="gap:10px">
      <button class="chip tap grow" style="padding:14px" data-act="afford-wish">⭐ Add to wishlist</button>
      ${r.level !== 'no' ? `<button class="chip tap grow" style="padding:14px" data-act="afford-buy">🛍️ Buy it</button>` : ''}
    </div>`;
}

app.sheets.afford = {
  init: () => ({ price: '', name: '' }),
  title: () => 'Can I afford it?',
  render(s) {
    if (!D().accounts.length) return `<div class="card empty"><div class="big">💳</div><h3>Add an account first</h3><p>Stash needs to know how much you have.</p>
      <button class="pill-btn tap" data-act="sheet" data-sheet="account">Add account</button></div>`;
    return `
      ${amountField('price', s.price)}
      <div class="form">${field('What is it?', textInput('name', s.name, 'Optional'))}</div>
      <div id="afford-result" class="stack">${affordResult(s)}</div>`;
  },
  mount: (body, s) => { if (!s.price) focusAmount(body); },
  onInput(s, key, body) {
    if (key !== 'price') return;
    if (parseMoney(s.price) > 0) D().settings.usedAfford = true;
    body.querySelector('#afford-result').innerHTML = affordResult(s);
  },
};

app.actions['afford-wish'] = () => {
  const s = app.sheet.state;
  D().wishlist.push({ id: uid(), name: s.name.trim() || 'Something nice', emoji: '⭐', price: parseMoney(s.price), link: '', createdAt: new Date().toISOString(), bought: false });
  closeSheet(); store.save(); toast('Added to wishlist', '⭐');
};
app.actions['afford-buy'] = () => {
  const s = app.sheet.state;
  store.save();
  openSheet('tx', { type: 'expense', title: s.name.trim(), amount: parseMoney(s.price), category: 'shopping' });
};

// ---------- Wishlist ----------

const WISH_EMOJI = ['⭐', '👟', '🎧', '📱', '💻', '🎮', '👕', '📚', '✈️', '🎟️', '🪴', '🎸', '📷', '⌚', '🛋️', '🎁'];

app.sheets.wish = {
  init(p) {
    const w = p.id ? D().wishlist.find(x => x.id === p.id) : null;
    if (w) return { ...w, existing: true, price: editText(w.price) };
    return { name: '', emoji: '⭐', price: '', link: '' };
  },
  title: s => s.existing ? 'Edit wish' : 'New wish',
  canSave: s => s.name.trim().length > 0 && parseMoney(s.price) > 0,
  mount: (body, s) => { if (!s.existing && !s.price) focusAmount(body); },
  render(s) {
    return `
      ${amountField('price', s.price)}
      <div class="form">
        ${field('Name', textInput('name', s.name, 'New headphones'))}
        ${field('Link', textInput('link', s.link, 'Optional', 'type="url" inputmode="url" autocapitalize="off"'))}
      </div>
      <div><div class="form-label">Icon</div><div class="card emoji-grid">${WISH_EMOJI.map(e =>
        `<button class="tap ${e === s.emoji ? 'on' : ''}" data-act="set" data-key="emoji" data-value="${e}">${e}</button>`).join('')}</div></div>
      ${s.existing ? `<button class="danger-btn tap" data-act="delete-item" data-list="wishlist" data-id="${s.id}">Delete wish</button>` : ''}`;
  },
  save(s) {
    const link = /^https?:\/\//i.test(s.link.trim()) ? s.link.trim() : (s.link.trim() ? 'https://' + s.link.trim() : '');
    const w = { id: s.id || uid(), name: s.name.trim(), emoji: s.emoji, price: parseMoney(s.price), link, createdAt: s.createdAt || new Date().toISOString(), bought: !!s.bought, boughtAt: s.boughtAt || null };
    const i = D().wishlist.findIndex(x => x.id === w.id);
    if (i >= 0) D().wishlist[i] = w; else D().wishlist.push(w);
    toast(i >= 0 ? 'Updated' : 'Added to wishlist', w.emoji);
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

// ---------- Funds (money set aside) ----------

const EMOJIS = ['🎯', '🏝️', '💻', '📱', '🛟', '🎓', '🚗', '✈️', '🎧', '🏠', '🎁', '👟', '🎮', '📚', '🚲', '💍'];

// Live "€x available" line under an amount; red when it's more than there is.
const limitNote = (v, max, what) => `<span class="${v > max ? 'neg' : 'muted'}">${v > max ? `Only ${money(max, { hide: false })} ${what}` : `${money(max, { hide: false })} ${what}`}</span>`;
const accMax = id => (id ? Math.max(M.account(id)?.balance ?? 0, 0) : Infinity);
const accNote = (v, id) => (id ? limitNote(v, accMax(id), 'available') : '<span class="muted">Your account balances stay the same.</span>');

app.sheets.goal = {
  init(p) {
    const g = p.id ? M.fund(p.id) : null;
    if (g) return { ...g, existing: true, target: editText(g.target), hasDeadline: !!g.deadline, deadline: toDateInput(g.deadline || M.addMonths(new Date(), 6)) };
    return { name: '', emoji: '🎯', start: '', accountID: D().accounts[0]?.id ?? '', target: '', hasDeadline: false, deadline: toDateInput(M.addMonths(new Date(), 6)), style: 'mint' };
  },
  title: s => s.existing ? 'Edit fund' : 'New fund',
  canSave: s => s.name.trim() && (s.existing || parseMoney(s.start) <= accMax(s.accountID)),
  render(s) {
    return `
      <div style="text-align:center;font-size:54px">${s.emoji}</div>
      <div class="form">
        ${field('Name', textInput('name', s.name, 'e.g. Summer trip', 'autocapitalize="words"'))}
        ${s.existing ? '' : field('Put in now', moneyInput('start', s.start)) + field('Take from', select('accountID', accountOptions('Not from an account'), s.accountID, true))}
      </div>
      ${s.existing ? '' : `<div class="form-note" id="fund-note">${accNote(parseMoney(s.start), s.accountID)}</div>`}
      <div class="form">
        ${field('Target (optional)', moneyInput('target', s.target))}
        ${field('Deadline', toggle('hasDeadline', s.hasDeadline, true))}
        ${s.hasDeadline ? field('Reach it by', `<input type="date" data-bind="deadline" value="${s.deadline}">`) : ''}
      </div>
      <div><div class="form-label">Icon</div><div class="card emoji-grid">${EMOJIS.map(e => `<button class="tap ${e === s.emoji ? 'on' : ''}" data-act="set" data-key="emoji" data-value="${e}">${e}</button>`).join('')}</div></div>
      <div><div class="form-label">Colour</div><div class="card">${swatches('style', s.style)}</div></div>`;
  },
  onInput(s, key, body) { if (key === 'start') body.querySelector('#fund-note').innerHTML = accNote(parseMoney(s.start), s.accountID); },
  save(s) {
    const info = { name: s.name.trim(), emoji: s.emoji, target: parseMoney(s.target),
      deadline: s.hasDeadline && s.deadline ? new Date(s.deadline + 'T00:00').toISOString() : null, style: s.style };
    const g = s.existing && M.fund(s.id);
    if (g) Object.assign(g, info);
    else {
      const id = uid();
      D().goals.push({ id, ...info, saved: 0, parts: {} });
      M.moveFund(id, 'in', parseMoney(s.start), s.accountID);
    }
    toast(g ? 'Fund updated' : 'Fund created', s.emoji);
  },
};

const fundMax = s => (s.mode === 'in' ? accMax(s.accountID) : M.fund(s.id)?.saved ?? 0);
const fundNote = s => (s.mode === 'in' ? accNote(parseMoney(s.amount), s.accountID) : limitNote(parseMoney(s.amount), fundMax(s), 'in this fund'));

app.sheets.fund = {
  init(p) {
    const mode = p.type === 'out' ? 'out' : 'in';
    const parts = M.fund(p.id).parts;
    const biggest = Object.keys(parts).filter(id => M.account(id)).sort((a, b) => parts[b] - parts[a])[0];
    return { id: p.id, mode, amount: '', accountID: (mode === 'out' && biggest) || (D().accounts[0]?.id ?? '') };
  },
  title: s => s.mode === 'in' ? 'Add money' : 'Take money out',
  canSave: s => parseMoney(s.amount) > 0 && parseMoney(s.amount) <= fundMax(s),
  render(s) {
    const g = M.fund(s.id);
    if (!g) return '<div class="form-note">This fund no longer exists.</div>';
    const quick = s.mode === 'in' ? [5, 10, 25, 50].map(v => [v, money(v, { hide: false, decimals: false })]) : [[g.saved, 'Everything']];
    return `
      <div style="text-align:center"><div style="font-size:54px">${g.emoji}</div><b style="font-size:20px">${esc(g.name)}</b>
        <div class="muted small" style="margin-top:4px">${money(g.saved)}${g.target > 0 ? ` of ${money(g.target)}` : ' in this fund'}</div></div>
      ${amountField('amount', s.amount)}
      <div class="small" id="fund-note" style="text-align:center">${fundNote(s)}</div>
      <div class="row" style="gap:8px">${quick.map(([v, l]) => `<button class="chip tap grow" data-act="set" data-key="amount" data-value="${v}">${l}</button>`).join('')}</div>
      <div class="form">${field(s.mode === 'in' ? 'Take from' : 'Put back into', select('accountID', accountOptions('Not an account'), s.accountID, true))}</div>`;
  },
  onInput(s, key, body) { if (key === 'amount') body.querySelector('#fund-note').innerHTML = fundNote(s); },
  mount: (body, s) => { if (!s.amount) focusAmount(body); },
  save(s) {
    const g = M.fund(s.id), was = g.saved;
    M.moveFund(s.id, s.mode, parseMoney(s.amount), s.accountID);
    const reached = g.target > 0 && was < g.target && g.saved >= g.target;
    toast(reached ? 'Target reached! 🎉' : s.mode === 'in' ? `Set aside in ${g.name}` : 'Back in your balance', reached ? '🏆' : s.mode === 'in' ? '🔒' : '✓');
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
