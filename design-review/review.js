/* Interactive design specification. Sample records live only in this page's memory.
   Do not connect this preview to device storage, authentication, or cloud APIs. */
(() => {
  'use strict';
  const { TOK, ic } = window.HisaabDesign;
  const { av } = window.HisaabAvatars;
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const iso = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const today = () => iso(new Date());
  const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset); return iso(d); };
  const money = paisa => 'Rs ' + (Math.abs(paisa) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: paisa % 100 ? 2 : 0 });
  const signedMoney = value => (value < 0 ? '−' : '') + money(value);
  const dateLabel = value => new Date(value + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const kinds = { lent: { sign: 1, label: 'I lent', icon: 'up' }, borrowed: { sign: -1, label: 'I borrowed', icon: 'down' }, received: { sign: -1, label: 'Got paid', icon: 'down' }, paid: { sign: 1, label: 'I paid back', icon: 'up' } };
  const categories = { food: ['Food', 'orange'], shopping: ['Shopping', 'orchid'], home: ['Home', 'sky'], health: ['Health', 'owe'], transport: ['Transport', 'mango'], bills: ['Bills', 'get'], other: ['Other', 'mute'] };
  const navigation = [['home', 'People', 'people'], ['accounts', 'Accounts', 'wallet'], ['spending', 'Spending', 'chart']];
  const makeSample = () => {
    const people = [
      { id: 'ali', name: 'Ali Raza', rel: 'Friend', seed: 11, due: day(-2) },
      { id: 'sara', name: 'Sara Khan', rel: 'Neighbour', seed: 29, due: day(6) },
      { id: 'imran', name: 'Imran', rel: 'Colleague', seed: 47, due: today() },
      { id: 'hira', name: 'Hira', rel: 'Cousin', seed: 63 },
      { id: 'bilal', name: 'Bilal Bhai', rel: 'Friend', seed: 85, due: day(20) },
      { id: 'zoya', name: 'Zoya', rel: 'Friend', seed: 101 }
    ];
    const entry = (id, pid, k, a, offset, ac, n = '') => ({ id, pid, k, a: a * 100, d: day(offset), ac, n });
    const spending = (id, c, a, offset, ac, n) => ({ id, c, a: a * 100, d: day(offset), ac, n });
    return {
      people,
      accts: [{ id: 'cash', name: 'Cash', type: 'cash', open: 3000000 }, { id: 'bank', name: 'HBL', type: 'bank', open: 12000000 }, { id: 'wallet', name: 'Easypaisa', type: 'wallet', open: 1500000 }],
      tx: [entry('t1', 'ali', 'lent', 5000, -12, 'cash', 'Phone repair'), entry('t2', 'sara', 'borrowed', 3000, -6, 'bank', 'Groceries'), entry('t3', 'imran', 'lent', 12500, -20, 'wallet', 'Bike repair'), entry('t4', 'imran', 'received', 4000, -8, 'cash', 'Part payment'), entry('t5', 'hira', 'lent', 1500, -3, 'bank'), entry('t6', 'bilal', 'borrowed', 8200, -15, 'wallet', 'Tyres'), entry('t7', 'zoya', 'lent', 2000, -30, 'cash'), entry('t8', 'zoya', 'received', 2000, -4, 'bank')],
      xf: [{ id: 'x1', f: 'bank', t: 'cash', a: 2000000, d: day(-10), n: 'Cash withdrawal' }],
      sp: [spending('s1', 'food', 1800, -1, 'cash', 'Dinner'), spending('s2', 'shopping', 6500, -3, 'bank', 'Shoes'), spending('s3', 'home', 4200, -5, 'cash', 'Gas cylinder'), spending('s4', 'health', 2300, -6, 'wallet', 'Medicine'), spending('s5', 'transport', 1500, -2, 'cash', 'Fuel'), spending('s6', 'bills', 9800, -8, 'bank', 'Electricity'), spending('s7', 'food', 2600, -35, 'cash', 'Groceries'), spending('s8', 'bills', 9100, -38, 'bank', 'Electricity'), spending('s9', 'shopping', 4800, -66, 'bank', 'Clothes'), spending('s10', 'food', 3100, -72, 'cash', 'Dinner'), spending('s11', 'home', 7400, -98, 'cash', 'Repairs')]
    };
  };
  let state = makeSample(), savedSample = null, filter = 'all', query = '', month = today().slice(0, 7), undoState = null;
  let connection = 'device', editing = null, dirty = false, invoker = null, toastTimer, pendingRoute = null;
  let currentRoute = location.hash || '#/home';
  const dialog = $('#record-dialog');
  const person = id => state.people.find(p => p.id === id);
  const account = id => state.accts.find(a => a.id === id);
  const personBalance = id => state.tx.filter(t => t.pid === id).reduce((sum, t) => sum + kinds[t.k].sign * t.a, 0);
  const accountBalance = id => (account(id)?.open || 0) - state.tx.filter(t => t.ac === id).reduce((sum, t) => sum + kinds[t.k].sign * t.a, 0) + state.xf.reduce((sum, t) => sum + (t.t === id ? t.a : 0) - (t.f === id ? t.a : 0), 0) - state.sp.filter(s => s.ac === id).reduce((sum, s) => sum + s.a, 0);
  const totals = () => state.people.reduce((sum, p) => { const balance = personBalance(p.id); sum[balance >= 0 ? 'get' : 'owe'] += Math.abs(balance); return sum; }, { get: 0, owe: 0 });
  const spent = period => state.sp.filter(s => s.d.slice(0, 7) === period);
  const spentTotal = period => spent(period).reduce((sum, s) => sum + s.a, 0);
  const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const amount = value => /^\d{1,9}(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : 0;
  const icon = (name, size = 20) => ic(name, size);

  function applyTokens() {
    const vars=window.HisaabDesign.cssVariables;
    $('#review-tokens').textContent = `:root{${vars('light')}}:root[data-theme="dark"]{${vars('dark')};color-scheme:dark}`;
    const dark = document.documentElement.dataset.theme === 'dark';
    $('[data-action="theme"]').innerHTML = icon(dark ? 'sun' : 'moon', 18);
    $('[data-action="theme"]').setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  }
  function nav(active) {
    $('#desktop-nav').innerHTML = navigation.map(([id, label, symbol]) => `<a class="review-nav-link" href="#/${id}" ${active === id ? 'aria-current="page"' : ''}>${icon(symbol)}${label}</a>`).join('');
    $('#mobile-nav').innerHTML = navigation.map(([id, label, symbol]) => `<a href="#/${id}" ${active === id ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span></a>`).join('');
    $('#settings-link').innerHTML = icon('gear') + 'Settings';
    $('#system-link').innerHTML = icon('other') + 'Design system';
    for (const id of ['settings', 'system']) { const link = $(`#${id}-link`); if (active === id) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); }
    $('.review-device-note').innerHTML = icon('shield', 15) + 'On this device';
    $('.review-add').innerHTML = icon('plus', 21) + 'Add';
  }
  function header(title, subtitle = '', action = '') {
    return `<div class="review-mobile-brand"><a class="review-wordmark" href="#/home">Hisaab<span class="review-brand-dot" aria-hidden="true"></span></a><a class="review-icon-button" href="#/settings" aria-label="Settings">${icon('gear')}</a></div><header class="review-header"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div><div class="review-header-tools">${action || '<button class="review-btn secondary" data-action="add">' + icon('plus', 18) + 'Add</button>'}</div></header>`;
  }
  function banner() {
    if (connection === 'device') return '';
    const copy = { offline: 'You’re offline. You can keep recording on this device.', syncing: 'Your device copy is saved. Syncing with your cloud copy…', error: 'Your last change wasn’t saved. Your draft is still here.', conflict: 'Your cloud copy has changed. Review both copies before syncing.' };
    return `<div class="review-state-banner ${connection === 'error' ? 'error' : ''}" role="status">${icon(connection === 'error' ? 'bell' : 'cloud')}<span>${copy[connection]}</span>${connection === 'conflict' ? '<button data-action="conflict">Review copies</button>' : ''}</div>`;
  }
  function seesaw() {
    return `<div class="review-seesaw" aria-hidden="true"><div class="beam"><span class="beam-left">${av(63, 46)}${av(11, 54)}${av(47, 44)}</span><span class="beam-right">${av(29, 48)}${av(85, 49)}</span></div><i class="pivot"></i></div>`;
  }
  function balanceCard() {
    const t=totals(),late=state.people.filter(p=>p.due&&p.due<today()&&personBalance(p.id)).length;
    const figure=(value,label)=>`<div><span>${label}</span><strong>${money(value)}</strong></div>`;
    return `<section class="review-balance">${seesaw()}<div class="review-balance-figures">${figure(t.get,'Owed to you')}${figure(t.owe,'You owe')}</div><div class="review-balance-foot"><span>Net ${signedMoney(t.get-t.owe)}</span>${late?`<button class="review-late" data-action="late">${late} overdue ${icon('chevron',13)}</button>`:''}</div></section>`;
  }
  function dueText(p) {
    if (!p.due || !personBalance(p.id)) return '';
    const days = Math.round((new Date(p.due + 'T00:00') - new Date(today() + 'T00:00')) / 86400000);
    return days < 0 ? `${-days} days overdue` : days === 0 ? 'Due today' : `Due ${dateLabel(p.due)}`;
  }
  function personRow(p,withDue=false) {
    const b=personBalance(p.id),due=dueText(p);
    return `<a class="review-row" href="#/people/${p.id}">${av(p.seed,52,b?'ok':'happy')}<span class="review-row-main"><b>${esc(p.name)}</b><small>${esc([p.rel,due].filter(Boolean).join(' · '))}</small></span><span class="review-money ${b>0?'review-get':b<0?'review-owe':''}">${b?money(b):'Settled'}<small>${b>0?'owes you':b<0?'you owe':''}</small></span></a>`;
  }
  function empty(title, text, action, label) {
    return `<div class="review-empty">${av(63, 78)}<h2>${title}</h2><p>${text}</p>${action ? `<button class="review-btn" data-action="${action}">${icon('plus', 18)}${label}</button>` : ''}</div>`;
  }
  function categoryRows(period, limit = 99) {
    const rows = Object.entries(categories).map(([id, item]) => [id, item, spent(period).filter(s => s.c === id).reduce((sum, s) => sum + s.a, 0)]).filter(row => row[2]).sort((a, b) => b[2] - a[2]);
    const total = spentTotal(period);
    return rows.slice(0, limit).map(([, [label, color], value]) => `<div class="review-category" style="--category-color:var(--${color})"><span class="review-category-label"><i class="review-dot" aria-hidden="true"></i>${label}</span><b>${money(value)}</b><div class="bar" aria-hidden="true"><i style="width:${value / total * 100}%"></i></div></div>`).join('');
  }
  function activityRows(items) {
    return items.map(item => {
      const label = item.pid ? person(item.pid)?.name || 'Person' : item.c ? item.n || categories[item.c][0] : account(item.f)?.name + ' → ' + account(item.t)?.name;
      const meta = item.pid ? kinds[item.k].label : item.c ? categories[item.c][0] : 'Transfer';
      return `<button class="review-row" data-action="edit" data-id="${item.id}" data-type="${item.pid ? 'entry' : item.c ? 'spending' : 'transfer'}"><span class="review-icon-tile" style="background:var(--${item.c ? 'accentSoft' : 'mintSoft'})">${icon(item.pid ? kinds[item.k].icon : item.c ? 'chart' : 'swap', 18)}</span><span class="review-row-main"><b>${esc(label)}</b><small>${meta} · ${dateLabel(item.d)}${item.ac ? ' · ' + esc(account(item.ac)?.name) : ''}</small></span><span class="review-money">${money(item.a)}</span></button>`;
    }).join('');
  }
  function home() {
    const available=state.accts.reduce((sum,a)=>sum+accountBalance(a.id),0);
    return banner()+`<div class="review-simple-home"><section class="review-home-overview">${balanceCard()}<div class="review-shortcuts"><a href="#/accounts"><span>${icon('wallet',18)}Accounts</span><b>${signedMoney(available)}</b></a><a href="#/spending"><span>${icon('chart',18)}Spending</span><b>${money(spentTotal(today().slice(0,7)))}</b></a></div></section><section class="review-home-people"><div class="review-section-header"><h1>People</h1><button class="review-icon-button" data-action="entry" aria-label="Add entry">${icon('plus')}</button></div><label class="review-search">${icon('search',18)}<span class="sr-only">Search people</span><input id="people-search" type="search" placeholder="Search people" value="${esc(query)}" autocomplete="off"></label><div class="review-filters">${[['all','All'],['get','Owe me'],['owe','I owe']].map(([id,label])=>`<button class="review-filter" data-action="filter" data-id="${id}" aria-pressed="${filter===id}">${label}</button>`).join('')}</div><div class="review-home-list" id="people-list">${filteredPeople().map(p=>personRow(p)).join('')||empty('All clear',query?'Try another name.':'Add your first person.','entry','Add person')}</div></section></div>`;
  }
  function filteredPeople() {
    return state.people.filter(p => p.name.toLowerCase().includes(query.toLowerCase())).filter(p => { const b = personBalance(p.id); return filter === 'all' || filter === 'get' && b > 0 || filter === 'owe' && b < 0 || filter === 'settled' && !b || filter==='late'&&p.due&&p.due<today()&&b!==0; });
  }
  function people() {
    const t = totals();
    return header('People', `${state.people.length} people`, '<button class="review-btn" data-action="entry">' + icon('plus', 18) + 'Add entry</button>') + banner() + `<div class="review-people-layout"><section><label class="review-search">${icon('search', 18)}<span class="sr-only">Search people</span><input id="people-search" type="search" placeholder="Find a person" value="${esc(query)}" autocomplete="off"></label><div class="review-filters" aria-label="Filter people">${[['all', 'All'], ['get', 'Owe me'], ['owe', 'I owe'], ['settled', 'Settled']].map(([id, label]) => `<button class="review-filter" data-action="filter" data-id="${id}" aria-pressed="${filter === id}">${label}</button>`).join('')}</div><div class="review-panel" id="people-list">${filteredPeople().map(p => personRow(p)).join('') || empty(query ? 'No match just yet' : 'Room for your first person', query ? 'Try another name or clear your search.' : 'Keep a simple record of what you lend or borrow.', query ? '' : 'entry', 'Add an entry')}</div></section><aside><div class="review-person-card"><span class="review-icon-tile">${icon('people', 24)}</span><small>People balance</small><div class="review-total review-get">${money(t.get)}</div><small>owed to you</small><div class="review-total review-owe" style="margin-top:18px">${money(t.owe)}</div><small>you owe</small><p class="review-soft-note" style="margin-top:16px">Private records. No invitations.</p></div></aside></div>`;
  }
  function personPage(id) {
    const p = person(id); if (!p) return header('Person not found') + empty('This person isn’t here', 'Choose someone from your people.', '', '');
    const b = personBalance(id), history = state.tx.filter(t => t.pid === id).sort((a, z) => z.d.localeCompare(a.d));
    return header(esc(p.name), '', '<button class="review-btn quiet" data-action="person-edit" data-id="' + id + '">' + icon('edit', 17) + 'Edit person</button>') + banner() + `<a class="review-back" href="#/people">${icon('back', 16)}All people</a><div class="review-person-layout"><section class="review-person-card">${av(p.seed, 116)}<small>${esc(p.rel || 'Personal record')}</small><div class="balance ${b > 0 ? 'review-get' : b < 0 ? 'review-owe' : ''}">${b ? money(b) : 'All settled'}</div><small>${b > 0 ? 'owes you' : b < 0 ? 'you owe' : 'No balance'}</small>${dueText(p) ? `<span class="review-due">${esc(dueText(p))}</span>` : ''}<div class="review-person-actions">${b ? `<button class="review-btn mint" data-action="repay" data-id="${id}">${icon('check', 18)}${b > 0 ? 'Got paid' : 'I paid back'}</button>` : ''}<button class="review-btn secondary" data-action="entry" data-id="${id}">${icon('plus', 17)}Add entry</button>${b > 0 ? `<button class="review-btn quiet" data-action="reminder" data-id="${id}">${icon('bell', 17)}Remind</button>` : ''}</div></section><section class="review-section"><div class="review-section-header"><h2>History</h2><small>${history.length} ${history.length === 1 ? 'record' : 'records'}</small></div><div class="review-panel">${history.length ? activityRows(history) : empty('A clean slate', 'Your entries with this person will appear here.', 'entry', 'Add an entry')}</div></section></div>`;
  }
  function accountsPage(id) {
    if (id && account(id)) {
      const a = account(id), records = [...state.tx.filter(t => t.ac === id), ...state.sp.filter(s => s.ac === id), ...state.xf.filter(x => x.f === id || x.t === id)].sort((a, b) => b.d.localeCompare(a.d));
      return header(esc(a.name), '', '<button class="review-btn secondary" data-action="transfer">' + icon('swap', 18) + 'Move money</button>') + banner() + `<a class="review-back" href="#/accounts">${icon('back', 16)}All accounts</a><span class="review-total-label">Current balance</span><div class="review-total">${signedMoney(accountBalance(id))}</div><div class="review-section-header" style="margin-top:32px"><h2>Account activity</h2><small>Opening balance ${money(a.open)}</small></div><div class="review-panel">${activityRows(records) || empty('Ready when you are', 'Records linked to this account will appear here.', 'spending', 'Add spending')}</div>`;
    }
    return header('Accounts', '', '<button class="review-btn secondary" data-action="transfer">' + icon('swap', 18) + 'Move money</button>') + banner() + `<span class="review-total-label">In accounts</span><div class="review-total">${signedMoney(state.accts.reduce((sum, a) => sum + accountBalance(a.id), 0))}</div><div class="review-account-grid">${state.accts.map(a => `<a class="review-account-card" href="#/accounts/${a.id}"><header><span class="review-icon-tile">${icon(a.type)}</span><b>${esc(a.name)}</b>${icon('chevron', 17)}</header><div class="review-total">${signedMoney(accountBalance(a.id))}</div><small>${{ cash: 'Cash account', bank: 'Bank account', wallet: 'Digital wallet', other: 'Other account' }[a.type]} · View activity</small></a>`).join('')}<button class="review-account-card" data-action="account"><header><span class="review-icon-tile">${icon('plus')}</span><b>Add account</b></header></button></div><p class="review-soft-note">Transfers are records only. No bank payment is made.</p>`;
  }
  function monthlyChart() {
    const points=Array.from({length:6},(_,i)=>{const d=new Date(month+'-01T00:00');d.setMonth(d.getMonth()+i-5);const period=iso(d).slice(0,7);return{label:d.toLocaleDateString('en-GB',{month:'short'}),value:spentTotal(period),selected:period===month}});
    return window.HisaabCharts.monthly(points);
  }
  function spendingPage() {
    const rows = spent(month).sort((a, b) => b.d.localeCompare(a.d));
    return header('Spending', '', '<button class="review-btn" data-action="spending">' + icon('plus', 18) + 'Add spending</button>') + banner() + `<div class="review-month-switch"><button data-action="month" data-offset="-1" aria-label="Previous month">${icon('back', 16)}</button><b>${new Date(month + '-01T00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><button data-action="month" data-offset="1" aria-label="Next month" ${month >= today().slice(0, 7) ? 'disabled' : ''}>${icon('chevron', 16)}</button></div><div class="review-spending-layout"><section class="review-person-card" style="text-align:left;justify-items:stretch"><span class="review-total-label">This month</span><div class="review-total">${money(spentTotal(month))}</div><small>${rows.length} spending records</small>${monthlyChart()}<div>${categoryRows(month) || '<p class="review-soft-note">Categories appear as you add spending.</p>'}</div></section><section><div class="review-section-header"><h2>Records</h2><button class="review-text-link" data-action="spending">${icon('plus', 15)}Add spending</button></div><div class="review-panel">${activityRows(rows) || empty('Nothing recorded this month', 'Add what you spent, whenever it suits you.', 'spending', 'Add spending')}</div></section></div>`;
  }
  function settingRow(symbol, title, subtitle, action) {
    return `<button class="review-setting-row" data-action="${action}"><span class="review-icon-tile">${icon(symbol, 18)}</span><span><b>${title}</b><small>${subtitle}</small></span>${icon('chevron', 16)}</button>`;
  }
  function settingsPage() {
    return header('Settings', '', '<a class="review-btn quiet" href="../">Open original app</a>') + `<div class="review-settings"><section class="review-setting-group"><h2>Preferences</h2><div class="review-panel">${settingRow('sun', 'Appearance', document.documentElement.dataset.theme === 'dark' ? 'Dark theme' : 'Light theme', 'theme')}${settingRow('shield', 'Privacy PIN', 'A screen lock for this device', 'pin')}</div></section><section class="review-setting-group"><h2>Cloud</h2><div class="review-panel">${settingRow('cloud', 'Cloud sync', 'Optional backup & sync', 'cloud')}${settingRow('wallet', 'Install Hisaab', 'Add to home screen', 'install')}</div></section><section class="review-setting-group"><h2>Records</h2><div class="review-panel">${settingRow('download', 'Download a backup', 'JSON file', 'backup')}${settingRow('swap', 'Restore a backup', 'Review & restore', 'restore')}</div></section><aside class="review-soft-note">Preview only. Cloud, PIN, install, and backup actions are illustrated.</aside></div>`;
  }
  function gallery() {
    return header('Design system', '', '<a class="review-btn quiet" href="#/welcome">Welcome screen</a>') + `<div class="review-gallery"><section><h2>Colour</h2><div class="review-swatches">${[['hero', 'Brand'], ['orchid', 'Focus'], ['get', 'Owed to you'], ['owe', 'You owe'], ['mango', 'Create'], ['danger', 'Error']].map(([key, label]) => `<div class="review-swatch" style="--swatch:var(--${key})"><i></i><small>${label}</small></div>`).join('')}</div><p>Money direction always has a text label. A debt and an error have separate roles.</p></section><section><h2>Typography</h2><div class="review-total">Rs 1,25,000</div><p style="font-size:18px;color:var(--ink)">Bricolage Grotesque</p><p>Tabular numerals · 16px body</p></section><section><h2>Actions and states</h2><div class="review-gallery-buttons"><button class="review-btn" data-action="entry">Add entry</button><button class="review-btn secondary" data-action="repay" data-id="ali">Got paid</button><button class="review-btn quiet" disabled>Saving…</button></div><p>Primary · Secondary · Pending</p><div class="review-form-error" role="note">This change wasn’t saved. Your draft is still here.</div></section><section><h2>Avatars</h2><div style="display:flex;gap:10px;align-items:center">${[11, 29, 47, 63].map(seed => av(seed, 58)).join('')}</div><p>Same seed, same face.</p><div class="review-settled">All settled</div></section><section><h2>Motion</h2><div class="review-balance" style="min-height:0;padding:14px">${seesaw()}</div><button class="review-text-link" data-action="motion">Replay balance response</button><p>150ms press · 220ms state · 280ms sheet. Reduced motion goes straight to the result.</p></section><section><h2>Try the edge cases</h2><ul class="review-checklist"><li>Switch the preview between light and dark.</li><li>Use Empty state and try adding your first record.</li><li>Select Save error, fill a form, and save. Keep the draft.</li><li>Use Tab, Escape, and browser Back.</li><li>Check long names, decimals, and partial repayments.</li></ul></section></div>`;
  }
  function welcome() {
    return header('Welcome', '', '<a class="review-btn quiet" href="#/system">Design system</a>') + `<div class="review-welcome"><div class="review-balance">${seesaw()}<div class="review-balance-figures"><div><span>Owed to you</span><strong>Rs 5,000</strong></div><div><span>You owe</span><strong>Rs 3,000</strong></div></div></div><div class="review-welcome-actions"><button class="review-btn" data-action="start">Start</button><a class="review-btn secondary" href="#/home">Try sample</a><small>No sign-up needed</small></div></div>`;
  }
  function render(focus = false) {
    const [screen, id] = route();
    nav(screen==='people'?'home':screen);
    $('#main').innerHTML = screen === 'people' ? id ? personPage(id) : people() : screen === 'accounts' ? accountsPage(id) : screen === 'spending' ? spendingPage() : screen === 'settings' ? settingsPage() : screen === 'system' ? gallery() : screen === 'welcome' ? welcome() : home();
    if (focus) $('#main').focus({ preventScroll: true });
  }
  function notify(message, undo = false, celebrate = false) {
    clearTimeout(toastTimer);
    const toast = $('#review-toast');
    toast.innerHTML = `<span>${esc(message)}</span>${undo ? '<button data-action="undo">Undo</button>' : ''}`;
    toast.hidden = false;
    toast.classList.toggle('review-celebrate', celebrate && !reducedMotion());
    toastTimer = setTimeout(() => { toast.hidden = true; }, undo ? 10000 : 5000);
  }
  function modal(title, body, long = false) {
    invoker = document.activeElement; dirty = false;
    dialog.classList.toggle('long-form', long);
    dialog.innerHTML = `<div class="review-dialog-header"><h2 id="dialog-title">${title}</h2><button class="review-icon-button" data-action="close" aria-label="Close dialog">${icon('close', 19)}</button></div><div class="review-dialog-body">${body}</div><div class="review-discard" hidden><p>Leave this draft? Your changes haven’t been saved.</p><div class="review-gallery-buttons"><button class="review-btn secondary" data-action="keep-editing">Keep editing</button><button class="review-btn quiet" data-action="discard">Discard draft</button></div></div>`;
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector('[autofocus]') || dialog.querySelector('button')).focus();
  }
  function closeModal(force = false) {
    if (dirty && !force) { const confirm = dialog.querySelector('.review-discard'); confirm.hidden = false; confirm.querySelector('button').focus(); return; }
    dialog.close(); editing = null; dirty = false;
    if (pendingRoute) { const next=pendingRoute; pendingRoute=null; location.hash=next; }
    if (invoker?.isConnected) invoker.focus(); else $('#main').focus({ preventScroll: true });
  }
  const field = (label, control, hint = '') => `<label class="review-field">${label}${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
  const options = (rows, selected) => rows.map(([id, label]) => `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
  const accountSelect = (name = 'ac', selected = state.accts[0]?.id) => `<select name="${name}" required>${options(state.accts.map(a => [a.id, a.name]), selected)}</select>`;
  function recordForm(type, id, existing = null) {
    if (type === 'repay' && (!person(id) || !personBalance(id))) return notify('Choose someone with an outstanding balance.');
    if (['entry', 'repay', 'spending', 'transfer'].includes(type) && !state.accts.length) return modal('Add an account', '<p class="review-soft-note">Add an account so your records have somewhere to go. Start with Cash if that’s easiest.</p><button class="review-btn" style="margin-top:18px" data-action="account">Add an account</button>');
    if (type === 'transfer' && state.accts.length < 2) return modal('Add another account', '<p class="review-soft-note">You need two accounts to record a transfer between them.</p><button class="review-btn" style="margin-top:18px" data-action="account">Add an account</button>');
    const p = person(existing?.pid || id), repayment = type === 'repay', b = p ? personBalance(p.id) : 0;
    const title = existing ? `Edit ${type === 'entry' ? 'entry' : type}` : { entry: 'Add entry', repay: b > 0 ? 'Got paid' : 'Paid back', spending: 'Add spending', transfer: 'Move money', account: 'Add an account', person: 'Edit person' }[type];
    const number = existing ? existing.a / 100 : repayment ? Math.abs(b) / 100 : '';
    let fields = '';
    if (type === 'person') fields = field('Name', `<input name="name" value="${esc(p.name)}" maxlength="40" required autofocus>`) + field('Relationship (optional)', `<input name="rel" value="${esc(p.rel)}" maxlength="30">`);
    else if (type === 'account') fields = field('Account name', '<input name="name" placeholder="e.g. Cash" maxlength="30" required autofocus>') + field('Account type', `<select name="type">${options([['cash', 'Cash'], ['bank', 'Bank'], ['wallet', 'Wallet'], ['other', 'Other']], 'cash')}</select>`) + field('Balance right now', '<input name="opening" inputmode="decimal" value="0" required>', 'This becomes your opening balance.');
    else {
      if (type === 'entry') fields += `${existing && ['received','paid'].includes(existing.k) ? '<input type="hidden" name="kind" value="'+existing.k+'"><p>'+kinds[existing.k].label+'</p>' : `<fieldset class="review-fieldset"><legend>What happened?</legend><div class="review-choices">${[['lent', 'I lent'], ['borrowed', 'I borrowed']].map(([value, label]) => `<label class="review-choice"><input type="radio" name="kind" value="${value}" ${(existing?.k || 'lent') === value ? 'checked' : ''}><span>${icon(kinds[value].icon, 17)}${label}</span></label>`).join('')}</div></fieldset>`}` + field('Person', `<select name="pid">${options(state.people.map(p => [p.id, p.name]).concat([['new', '+ Someone new']]), p?.id || (state.people[0]?.id || 'new'))}</select>`) + `<div id="new-person-field" ${state.people.length ? 'hidden' : ''}>${field('Their name', '<input name="newPerson" maxlength="40" placeholder="Full name" autocomplete="off">')}</div>`;
      fields += field('Amount', `<span class="review-amount"><span aria-hidden="true">Rs</span><input name="amount" aria-label="Amount in rupees" inputmode="decimal" value="${number}" placeholder="0" required autofocus autocomplete="off"></span>`);
      if (type === 'spending') fields += field('Category', `<select name="category">${options(Object.entries(categories).map(([id, [label]]) => [id, label]), existing?.c || 'food')}</select>`);
      if (type === 'transfer') fields += `<div class="review-form-columns">${field('From', accountSelect('from', existing?.f || state.accts[0]?.id))}${field('To', accountSelect('to', existing?.t || state.accts[1]?.id))}</div>`;
      else fields += field(repayment && b > 0 ? 'Money goes into' : repayment || type === 'spending' ? 'Paid from' : 'Account', accountSelect('ac', existing?.ac));
      fields += `<div class="review-form-columns">${field('Date', `<input type="date" name="date" value="${existing?.d || today()}" max="${today()}" required>`)}${type === 'entry' ? field('Due date (optional)', `<input type="date" name="due" value="${existing?.due || ''}">`) : ''}</div>` + field('Note (optional)', `<input name="note" maxlength="100" value="${esc(existing?.n || '')}" placeholder="What was it for?">`) + '<p class="review-form-effect" id="form-effect" aria-live="polite">Your account and balance will update together.</p>';
    }
    const submitLabel = existing || type === 'person' ? 'Save changes' : { entry: 'Save entry', repay: b > 0 ? 'Save payment' : 'Save repayment', spending: 'Save', transfer: 'Save transfer', account: 'Add account' }[type];
    modal(title, `<form id="record-form" novalidate>${repayment ? '<div class="review-payee">'+av(p.seed,44)+'<b>'+esc(p.name)+'</b></div>' : ''}${fields}<p class="review-form-error" id="form-error" role="alert" hidden></p><div class="review-dialog-footer"><button type="button" class="review-btn quiet" data-action="close">Cancel</button><button type="submit" class="review-btn ts-button">${submitLabel}</button></div>${existing ? '<button type="button" class="review-text-link" style="color:var(--danger)" data-action="delete-record">Delete this record</button>' : ''}</form>`, type === 'entry');
    editing = { type, pid: p?.id, existing }; updateEffect();
  }
  function updateEffect() {
    const form=$('#record-form'),effect=$('#form-effect');if(!form||!effect||!editing)return;
    const f=new FormData(form),a=amount(String(f.get('amount'))),p=person(f.get('pid')||editing.pid),ac=String(f.get('ac')||'');
    const creating=f.get('pid')==='new',newField=$('#new-person-field');if(newField)newField.hidden=!creating;
    if(!a){effect.innerHTML='';return;}
    const chip=(label,value)=>`<span class="review-effect-number"><small>${esc(label)}</small><b>${esc(value)}</b></span>`;
    if(editing.type==='transfer'){effect.innerHTML=chip(account(f.get('from'))?.name,'−'+money(a))+chip(account(f.get('to'))?.name,'+'+money(a));return;}
    const old=editing.existing,oldEffect=old&&old.ac===ac?(old.k?kinds[old.k].sign*old.a:old.a):0;
    const sign=editing.type==='spending'?1:editing.type==='repay'?(personBalance(editing.pid)>0?-1:1):kinds[f.get('kind')]?.sign||1;
    const change=-sign*a+oldEffect;
    effect.innerHTML=chip(account(ac)?.name||'Account',(change<0?'−':'+')+money(change));
    if(editing.type==='entry'||editing.type==='repay'){
      const before=p?personBalance(p.id):0,result=before+sign*a-(old&&old.pid===p?.id?kinds[old.k].sign*old.a:0);
      const name=creating?String(f.get('newPerson')||'Person'):p?.name||'Person';
      effect.innerHTML+=chip(result>0?name+' owes you':result<0?'You owe '+name:'Settled',money(result));
    }
  }
  function formError(message, name) {
    const error = $('#form-error'); error.textContent = message; error.hidden = false;
    const input = name && dialog.querySelector(`[name="${name}"]`); if (input) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', 'form-error'); input.focus(); }
  }
  function submitRecord(event) {
    event.preventDefault(); const f = new FormData(event.target), e = editing; if (!e) return;
    const a = amount(String(f.get('amount'))), type = e.type;
    if (!['account', 'person'].includes(type) && !a) return formError('Enter an amount greater than zero, with at most two decimal places.', 'amount');
    if (type === 'account' && (!String(f.get('name')).trim() || !/^\d{1,9}(\.\d{1,2})?$/.test(String(f.get('opening'))))) return formError('Enter an account name and a valid opening balance.', 'name');
    if (['account', 'person'].includes(type) && !String(f.get('name')).trim()) return formError('Enter a name.', 'name');
    if (type === 'account' && state.accts.some(row => row.name.toLowerCase() === String(f.get('name')).trim().toLowerCase())) return formError('That account name is already in use.', 'name');
    if (!['account', 'person'].includes(type)) {
      const d = String(f.get('date'));
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) return formError('Choose today or a past date.', 'date');
      if (f.get('due') && f.get('due') < d) return formError('The due date must be on or after the entry date.', 'due');
    }
    if (type === 'entry' && f.get('pid') === 'new' && !String(f.get('newPerson')).trim()) return formError('Enter their name.', 'newPerson');
    if (type === 'repay' && a > Math.abs(personBalance(e.pid))) return formError('That is more than the outstanding balance. Enter a partial or full repayment.', 'amount');
    if (type === 'transfer' && f.get('from') === f.get('to')) return formError('Choose two different accounts.', 'to');
    if (connection === 'error') { formError('Not saved. Your draft is still here.', 'amount'); $('#form-error').insertAdjacentHTML('beforeend',' <button type="button" class="review-text-link" data-action="retry-preview">Preview: allow saving</button>'); return; }
    undoState = structuredClone(state);
    const id = e.existing?.id || crypto.randomUUID(), d = String(f.get('date')), n = String(f.get('note') || '').trim(), ac = String(f.get('ac') || '');
    let collection, record;
    if (type === 'account') state.accts.push({ id, name: String(f.get('name')).trim(), type: String(f.get('type')), open: Math.round(Number(f.get('opening')) * 100) });
    else if (type === 'person') Object.assign(person(e.pid), { name: String(f.get('name')).trim(), rel: String(f.get('rel')).trim() });
    else if (type === 'entry' || type === 'repay') {
      let pid = type === 'repay' ? e.pid : String(f.get('pid'));
      if (f.get('pid') === 'new') { pid = crypto.randomUUID(); state.people.push({ id: pid, name: String(f.get('newPerson')).trim(), seed: 63 }); }
      const k = type === 'repay' ? personBalance(pid) > 0 ? 'received' : 'paid' : String(f.get('kind'));
      collection = state.tx; record = { id, pid, k, a, d, n, ac, due: String(f.get('due') || '') };
      if (f.get('due')) person(pid).due = String(f.get('due'));
    } else if (type === 'spending') { collection = state.sp; record = { id, c: String(f.get('category')), a, d, n, ac }; }
    else { collection = state.xf; record = { id, f: String(f.get('from')), t: String(f.get('to')), a, d, n }; }
    if (collection) { const index = collection.findIndex(row => row.id === id); if (index >= 0) collection[index] = record; else collection.push(record); }
    const settled = type === 'repay' && !personBalance(e.pid);
    closeModal(true); render(true); notify(settled ? 'All settled.' : 'Sample record saved.', true, settled);
  }
  function info(title, message) { modal(title, `<p class="review-soft-note">${message}</p><button class="review-btn secondary" style="margin-top:20px" data-action="close">Got it</button>`); }
  function addChooser() { modal('Add a record', `<div class="review-add-choices">${[['entry', 'people', 'Add entry', 'Lent or borrowed'], ['spending', 'chart', 'Spending', 'An expense'], ['transfer', 'swap', 'Transfer', 'Between accounts']].map(([action, symbol, title, note]) => `<button class="review-add-choice" data-action="${action}"><span class="review-icon-tile">${icon(symbol)}</span><span><b>${title}</b><small>${note}</small></span>${icon('chevron', 17)}</button>`).join('')}</div>`); }
  function action(button) {
    const name = button.dataset.action, id = button.dataset.id;
    if (name === 'retry-preview') { connection='device'; $('#preview-state').value='device'; $('#form-error').hidden=true; return; }
    if (name === 'add') return addChooser();
    if (['entry', 'repay', 'spending', 'transfer', 'account'].includes(name)) return recordForm(name, id);
    if (name === 'person-edit') return recordForm('person', id);
    if (name === 'close') return closeModal();
    if (name === 'discard') return closeModal(true);
    if (name === 'keep-editing') { pendingRoute=null; dialog.querySelector('.review-discard').hidden = true; return dialog.querySelector('input,select,textarea')?.focus(); }
    if (name === 'late') {filter='late';location.hash='/home';return render();}
    if (name === 'filter') { filter = id; return render(); }
    if (name === 'theme') { document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; applyTokens(); return render(); }
    if (name === 'empty' || name === 'start') {
      if (!savedSample) { savedSample = structuredClone(state); state = { people: [], tx: [], accts: [], xf: [], sp: [] }; }
      else if (name !== 'start') { state = savedSample; savedSample = null; }
      $('[data-action="empty"]').setAttribute('aria-pressed', String(!!savedSample));
      if (name === 'start') location.hash = '/home';
      return render();
    }
    if (name === 'undo' && undoState) { state = undoState; undoState = null; render(true); return notify('Sample change undone.'); }
    if (name === 'month') { const d = new Date(month + '-01T00:00'); d.setMonth(d.getMonth() + Number(button.dataset.offset)); month = iso(d).slice(0, 7); return render(); }
    if (name === 'edit') { const type = button.dataset.type, collection = type === 'entry' ? state.tx : type === 'spending' ? state.sp : state.xf; return recordForm(type, null, collection.find(row => row.id === id)); }
    if (name === 'delete-record' && editing?.existing) {
      undoState = structuredClone(state); const collection = editing.type === 'entry' ? 'tx' : editing.type === 'spending' ? 'sp' : 'xf';
      state[collection] = state[collection].filter(row => row.id !== editing.existing.id); closeModal(true); render(); return notify('Sample record removed.', true);
    }
    if (name === 'reminder') {
      modal(`Reminder`, `<label class="review-field">Message<textarea id="reminder-text" rows="4">Hi ${esc(person(id).name.split(' ')[0])}, a friendly reminder about ${money(personBalance(id))}. Thank you!</textarea></label><p class="review-soft-note" style="margin-top:16px">Preview only. Nothing is sent.</p><button class="review-btn secondary" data-action="close" style="margin-top:18px">Done</button>`); return;
    }
    if (name === 'motion') { const beam = button.closest('section').querySelector('.beam'); if (reducedMotion()) return notify('Reduced motion is on. The final balance is shown.'); beam.style.transform = 'rotate(4deg)'; setTimeout(() => { beam.style.transform = 'rotate(-5deg)'; }, 500); return; }
    if (name === 'cloud') return info('Cloud sync', 'Preview only. Sign-in and sync are not connected. Your real records are unchanged.');
    if (name === 'conflict') return modal('Choose your Hisaab copy', '<p class="review-soft-note">Illustrative conflict state. Both copies are preserved before replacement. No real records are involved.</p><div class="review-panel" style="margin-top:18px"><div class="review-row"><span class="review-row-main"><b>This device</b><small>Latest local records</small></span><b>6 people</b></div><div class="review-row"><span class="review-row-main"><b>Cloud copy</b><small>Changed on another device</small></span><b>7 people</b></div></div><div class="review-dialog-footer" style="margin-top:18px"><button class="review-btn quiet" data-action="close">Keep reviewing</button><button class="review-btn secondary" data-action="illustrated-recovery">Preserve both copies</button></div>');
    if (name === 'restore') return info('Restore', 'Preview only. Restore will validate the file, preserve your previous copy, and pause sync. No real files are read here.');
    if (name === 'backup') return info('Backup', 'Preview only. Use the original app to export your real records.');
    if (name === 'pin') return info('Privacy PIN', 'A screen lock, not encryption. This preview creates no PIN and never erases records.');
    if (name === 'install') return info('Install', 'Preview only. PWA installation and offline relaunch still need implementation and device tests.');
    if (name === 'illustrated-recovery') { closeModal(true); return notify('Illustration only. No copies were changed.'); }
  }
  document.addEventListener('click', event => { const button = event.target.closest('[data-action]'); if (button && !button.disabled) action(button); });
  document.addEventListener('input', event => {
    if (event.target.id === 'people-search') { query = event.target.value; $('#people-list').innerHTML = filteredPeople().map(p => personRow(p)).join('') || empty('No match just yet', 'Try another name or clear your search.', '', ''); }
    if (event.target.closest('#record-form')) { dirty = true; event.target.removeAttribute('aria-invalid'); updateEffect(); }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'preview-state') { connection = event.target.value; render(); }
    if (event.target.closest('#record-form')) { dirty = true; updateEffect(); }
  });
  document.addEventListener('submit', event => { if (event.target.id === 'record-form') submitRecord(event); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeModal(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) closeModal(); });
  window.addEventListener('hashchange', () => { if(dialog.open&&dirty){pendingRoute=location.hash;history.replaceState(null,'',currentRoute);closeModal();return;} if(dialog.open)closeModal(true);currentRoute=location.hash;window.scrollTo(0,0);render(true); });
  applyTokens(); render();
})();
