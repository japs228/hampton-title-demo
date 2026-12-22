{
'use strict';
/* ---------- constants ---------- */
const COLS = ['files', 'contacts', 'accounts', 'txns', 'reps', 'docs', 'parties', 'reqs', 'log', 'lenders', 'conds', 'wires', 'cats', 'vendors', 'bills', 'recons', 'users', 'roles', 'audit', 'settings'];
const STAGES = ['Opened', 'Title search', 'Commitment', 'Clear to close', 'Closed and funded', 'Policy issued'];
const CLIENT_STAGE = ['Your file is open.', 'We are searching the property records.', 'The title commitment is out for review.', 'Your file is clear to close.', 'Your closing is complete.', 'Your title policy has been issued.'];
/* The client journey: one list drives the staff checklist and the client's page.
   [key, staff name, client name, client headline while it is the current step, what the client does, staff tasks] */
const JOURNEY = [
  ['contacted', 'Contacted', 'First contact', 'We have your request.', 'Tell us the best way to reach you.', { contacted: 'Client contacted' }],
  ['contract', 'Contract receipt', 'Contract received', 'We are waiting for your signed contract.', 'Send us the signed contract with every addendum.', { contract: 'Contract receipted' }],
  ['escrow', 'Escrow funded', 'Escrow funded', 'We are waiting for the earnest money.', 'Call us to verify the instructions before you send money.', { earnest: 'Earnest money deposited' }],
  ['docs', 'Required documents per contract', 'Required documents', 'We are collecting your required documents.', 'Send us anything we have asked you for.', { tax: 'Tax certificates received', hoa: 'HOA documents received', payoff: 'Payoffs received', lender: 'Lender instructions received' }],
  ['commitment', 'Title commitment', 'Title commitment', 'We are preparing your title commitment.', 'Nothing right now. Read the commitment when it arrives.', { search: 'Title search completed', commit: 'Commitment sent to all parties' }],
  ['survey', 'Survey', 'Survey', 'We are waiting for the property survey.', 'If you have an existing survey, send it to us.', { survey: 'Survey received' }],
  ['endorse', 'Endorsements', 'Endorsements', 'We are confirming any added title coverage.', 'Nothing right now.', { endorse: 'Endorsements confirmed' }],
  ['prep', 'Prepare closing documents', 'Documents prepared', 'We are preparing your closing documents.', 'Nothing right now.', { prep: 'Closing documents prepared' }],
  ['review', 'Send documents to client for review', 'Your review', 'Your documents are coming for review.', 'Read them and call us with any questions.', { review: 'Documents sent to client' }],
  ['final', 'Finalize documents', 'Documents finalized', 'We are finalizing your documents.', 'Call us to verify wire instructions before you send money.', { settle: 'Settlement statement approved', wire: 'Wire instructions verified by phone' }],
  ['schedule', 'Schedule closing', 'Closing scheduled', 'We are setting your closing time.', 'Tell us which times suit you.', { schedule: 'Closing time confirmed' }],
  ['close', 'Close', 'Closing', 'You are ready to close.', 'Bring a valid government photo ID.', { signed: 'Documents signed' }],
  ['fund', 'Fund', 'Funding', 'We are funding your transaction.', 'Nothing right now. We will tell you when it is done.', { funded: 'File funded' }],
  ['follow', 'Follow up', 'Follow-up', 'Your transaction has funded.', 'Tell us how we did.', { follow: 'Client follow-up call made' }],
  ['package', 'Send final closing package', 'Final closing package', 'We are putting together your final package.', 'Nothing right now. Keep the package with your important records.', { recorded: 'Deed recorded', policy: 'Policies issued', package: 'Final package sent' }]
];
const PHASES = [['Getting started', 0, 3], ['Title work', 3, 7], ['Documents', 7, 11], ['Closing', 11, 15]];
const TASKS = Object.assign({}, ...JOURNEY.map(j => j[5]));
const OPTIONAL = ['earnest', 'hoa', 'payoff', 'lender', 'survey', 'endorse', 'recorded']; // can be marked not needed ('na')
const stepOf = (f, j) => { const k = Object.keys(j[5]), v = k.map(x => f.tasks?.[x]), done = v.filter(Boolean).length; return { keys: k, done, all: done === k.length, na: v.every(x => x === 'na'), on: done === k.length ? v.filter(x => typeof x === 'string' && x !== 'na').sort().pop() || '' : '' }; };
const nowStep = f => JOURNEY.findIndex(j => !stepOf(f, j).all); // -1 when complete
const ROLES = ['Real estate agent', 'Lender', 'Builder or developer', 'Investor', 'Attorney', 'Buyer', 'Seller', 'Buyer and seller', 'Other'];
const PIPE = ['New lead', 'Contacted', 'Meeting set', 'Active client', 'Dormant'];
const ESC_CATS = ['Earnest money', 'Loan proceeds', 'Buyer funds', 'Payoff', 'Seller proceeds', 'Recording fees', 'Taxes', 'Agent commissions', 'Title premium and fees', 'Other escrow'];
const CATS0 = ['Title and escrow income|income|1', 'Other income|income', 'Payroll|expense', 'Commissions|expense|1', 'Payroll taxes and benefits|expense', 'Rent|expense', 'Software|expense', 'Marketing|expense', 'Insurance and bonds|expense', 'Underwriter remittance|expense', 'Title plant and search|expense', 'Professional fees|expense', 'Licenses and education|expense', 'Office and supplies|expense', 'Travel and vehicle|expense', 'Bank fees|expense', 'Interest|expense', 'Taxes and licenses|expense', 'Other expense|expense', 'Owner contribution|owner', 'Owner draw|owner', 'Loan or credit line|loan', 'Equipment and deposits|asset'].map((x, i) => { const [name, kind, sys] = x.split('|'); return { id: 'c' + (i + 1), name, kind, sys: !!sys, active: true }; });
const KINDS = { income: 'Income', expense: 'Expenses', owner: 'Owner money', loan: 'Loans and credit', asset: 'Equipment and deposits' };
const UNDER = ['Fidelity National Title', 'Chicago Title', 'Westcor Land Title', 'Alamo Title', 'Commonwealth Land Title', 'National Title of New York'];

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const plus = (n, work) => { const d = new Date(); d.setDate(d.getDate() + n); if (work) while (d.getDay() % 6 === 0 || ['12-25', '01-01'].includes(iso(d).slice(5))) d.setDate(d.getDate() + 1); return iso(d); };
const parse = s => new Date(s + 'T12:00:00');
const nice = s => s ? parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not set';
const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const usd = c => ((c || 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const usd0 = c => ((c || 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = s => { const t = String(s).replace(/[$,\s]/g, ''); return t === '' ? 0 : /^-?\d*\.?\d{0,2}$/.test(t) && /\d/.test(t) ? Math.round(parseFloat(t) * 100) : NaN; };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
let toastT; const toast = m => { $('toast').textContent = m; clearTimeout(toastT); toastT = setTimeout(() => $('toast').textContent = '', 5000); };

/* ---------- store ---------- */
const S = Object.fromEntries(COLS.map(c => [c, {}]));
const host = window.HAMPTON_LIVE || window.claude, LIVE = window.HAMPTON_LIVE || null; // LIVE: the signed-in office app
/* public demo: made-up records, kept only in the visitor's own browser */
const DEMO = !LIVE && !!window.HAMPTON_DEMO, DEMO_KEY = 'hampton-demo-1';
let demoTimer; const keepDemo = () => { if (!DEMO || mode !== 'local') return; clearTimeout(demoTimer); demoTimer = setTimeout(() => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(S)); } catch {} }, 150); };
const savedDemo = () => { try { const d = DEMO && JSON.parse(localStorage.getItem(DEMO_KEY)); return d && COLS.every(c => d[c] && typeof d[c] === 'object') ? d : null; } catch { return null; } };
let db = null, assets = null, downloads = null, mode = 'wait', got = new Set(), busy = false;
let scoping = false; // true only while a page is drawn: people limited to their own work then see only that
const all = c => { const L = Object.entries(S[c]).map(([id, d]) => ({ ...d, id })); return scoping ? L.filter(x => (!role().own || mine(c, x)) && (level('books') > 0 || !company(c, x))) : L; };
// company money, as opposed to escrow held for others
const company = (c, x) => c === 'accounts' ? x.kind !== 'Escrow' : ['txns', 'recons'].includes(c) ? S.accounts[x.account]?.kind !== 'Escrow' : ['cats', 'vendors', 'bills'].includes(c);

/* ---------- users, roles and permissions ----------
   This controls what the page shows and allows. A live version must enforce the same rules on the server. */
const AREAS = [['closings', 'Closings', 'Files, journey, title, dates and reminders'], ['clients', 'Clients', 'Leads and contacts'], ['lenders', 'Lenders', 'Lender profiles and instructions'], ['money', 'Escrow', 'Escrow balances, deposits, payments and reconciliation'], ['books', 'Company books', 'Operating accounts, bills, vendors, payroll and profit'], ['commissions', 'Commissions', 'Plans and payments'], ['reports', 'Reports and revenue', 'All reports and company revenue']];
const CANS = [['fund', 'Approve funding', 'Record lender authorization and mark a file funded'], ['wires', 'Approve wires', 'Approve an outgoing escrow wire that someone else requested'], ['export', 'Export data', 'Download reports and registers'], ['remove', 'Delete records', 'Permanently delete files, contacts or entries'], ['settings', 'Change office settings', 'Goals, premium share and reminder timing']];
const lv = (closings, clients, lenders, money, commissions, reports, books = 0) => ({ closings, clients, lenders, money, books, commissions, reports });
const RDEF = {
  owner: { name: 'Owner', about: 'Full access, including users and roles', areas: lv(2, 2, 2, 2, 2, 2, 2), can: { fund: true, wires: true, export: true, remove: true, settings: true }, own: false },
  manager: { name: 'Manager', about: 'Runs the office day to day', areas: lv(2, 2, 2, 1, 1, 1, 1), can: { fund: true, wires: true, export: true, remove: true }, own: false },
  officer: { name: 'Escrow officer', about: 'Works files and approves funding', areas: lv(2, 1, 2, 1, 0, 0), can: { fund: true, wires: true }, own: false },
  assistant: { name: 'Assistant', about: 'Works files, with no money access', areas: lv(2, 1, 1, 0, 0, 0), can: {}, own: false },
  accounting: { name: 'Accounting', about: 'Handles the money, but cannot approve funding', areas: lv(1, 0, 1, 2, 2, 1, 2), can: { export: true }, own: false },
  bd: { name: 'Business development', about: 'Sees only their own files, clients and commissions', areas: lv(1, 2, 0, 0, 1, 0), can: {}, own: true },
  viewer: { name: 'View only', about: 'Can look, but not change anything', areas: lv(1, 1, 1, 0, 0, 0), can: {}, own: false }
};
const roleDef = id => id === 'owner' ? RDEF.owner : S.roles[id] ? { ...S.roles[id] } : RDEF[id] || { name: 'No role', areas: {}, can: {}, own: false };
const roleIds = () => [...new Set([...Object.keys(RDEF), ...Object.keys(S.roles)])];
const me = () => { const id = ui.as || LIVE?.staffId; return S.users[id] ? { ...S.users[id], id } : LIVE ? { name: LIVE.name, role: 'none', id: '' } : { name: 'Office owner', role: 'owner', super: true, id: '' }; };
const role = () => roleDef(me().role), isOwner = () => me().role === 'owner', isSuper = () => isOwner() && !!me().super, level = a => role().areas[a] || 0, can = k => !!role().can[k];
const mine = (c, x) => { const u = me().rep; return c === 'files' || c === 'contacts' ? !!u && x.rep === u : c === 'reps' ? x.id === u : ['parties', 'reqs', 'log', 'conds', 'docs', 'txns', 'wires'].includes(c) ? !!u && S.files[x.file]?.rep === u : true; };
const acctLevel = id => level(S.accounts[id]?.kind === 'Operating' ? 'books' : 'money'), topMoney = () => Math.max(level('money'), level('books'));
const REPORT_AREA = { profit: 'books', balance: 'books', ledger: 'books', payables: 'books', v1099: 'books', escrow: 'money', reconcile: 'money', commission: 'commissions' };
function canRoute(to) {
  const [p, id, sub] = String(to).split('-');
  if (p === 'policies') return !DEMO;
  if (['home', 'more', 'attention'].includes(p)) return true;
  if (['users', 'roles', 'role'].includes(p)) return isOwner();
  if (p === 'settings') return can('settings');
  const need = { closings: 'closings', file: 'closings', portal: 'closings', reminders: 'closings', sync: 'closings', clients: 'clients', contact: 'clients', lenders: 'lenders', lender: 'lenders', books: 'books', bills: 'books', vendors: 'books', vendor: 'books', cats: 'books', wires: 'money', wire: 'money', commissions: 'commissions', person: 'commissions', reports: 'reports', report: 'reports' }[p];
  if (p === 'accounting') return level('money') > 0 || level('books') > 0;
  if (['account', 'recon', 'bankin'].includes(p)) return acctLevel(id) > 0;
  if (p === 'report' && level(REPORT_AREA[id] || 'reports') < 1) return false;
  if (!need || level(need) < (['reminders', 'sync'].includes(p) ? 2 : 1) || (sub === 'money' && !level('money'))) return false;
  const col = { file: 'files', contact: 'contacts', person: 'reps' }[p];
  return !(role().own && col && S[col][id] && !mine(col, { ...S[col][id], id }));
}
const mayRequest = () => !role().own && (level('money') > 1 || (level('money') > 0 && level('closings') > 1)), mayApprove = () => can('wires') && level('money') > 0 && !role().own;
const COL_AREA = { files: 'closings', parties: 'closings', reqs: 'closings', log: 'closings', conds: 'closings', contacts: 'clients', lenders: 'lenders', cats: 'books', vendors: 'books', bills: 'books', reps: 'commissions' };
const FILE_ACTS = ['stage', 'task', 'req', 'cond', 'applylender', 'addconds', 'loan', 'dates', 'senddates', 'remind', 'touch', 'call', 'qualia', 'update', 'share', 'import', 'deal', 'pick'];
function allowed(act, d) {
  if (act === 'go') return canRoute(d.to);
  if ((act === 'new' || act === 'edit') && ['accounts', 'txns'].includes(d.col)) return !role().own && (d.id ? acctLevel(d.col === 'txns' ? S.txns[d.id]?.account : d.id) : d.account ? acctLevel(d.account) : topMoney()) > 1;
  if (act === 'new' || act === 'edit') return ['users', 'roles'].includes(d.col) ? isOwner() : level(COL_AREA[d.col]) > 1;
  if (act === 'del') return !cur?.del || (['users', 'roles'].includes(cur.del[0]) ? isOwner() : can('remove'));
  if (act === 'deldoc') return level('closings') > 1 && can('remove');
  if (act === 'auth') return level('closings') > 1 && can('fund');
  if (FILE_ACTS.includes(act)) return level('closings') > 1 && (can('fund') || !(d.k === 'funded' || (act === 'stage' && +d.n === 4)));
  if (['paybill', 'unpaybill', 'closebooks'].includes(act)) return level('books') > 1 && !role().own;
  if (act === 'transfer') return level('money') > 1 && level('books') > 1 && !role().own;
  if (['stmt', 'recall', 'recfinish', 'bankimport', 'banksave'].includes(act)) return acctLevel(d.id) > 1 && !role().own;
  if (['clear', 'rectick'].includes(act)) return acctLevel(S.txns[d.id]?.account) > 1 && !role().own;
  if (act === 'recundo') return acctLevel(S.recons[d.id]?.account) > 1 && can('remove');
  if (act === 'reopen') return isOwner();
  if (act === 'wipe' || act === 'golive') return isSuper() && !setting('realSince', '');
  if (act === 'restart') return DEMO;
  if (['wirenew', 'wireedit', 'wirecancel'].includes(act)) return mayRequest();
  if (['wireok', 'wireno'].includes(act)) return mayApprove() && S.wires[d.id]?.byId !== me().id;
  if (act === 'wiresent') return level('money') > 1 && !role().own;
  if (['pay', 'unpay'].includes(act)) return level('commissions') > 1 && level('books') > 1 && !role().own;
  if (['csv', 'csvfiles', 'report'].includes(act)) return can('export');
  if (['settings', 'sample', 'unsample'].includes(act)) return can('settings');
  if (['setarea', 'setcan', 'setown', 'viewas', 'resetrole'].includes(act)) return isOwner();
  return true;
}
/* after each draw, take away what this person may not use */
function trim(root) {
  for (const el of root.querySelectorAll('[data-act]')) if (!allowed(el.dataset.act, el.dataset)) {
    if (el.type === 'checkbox') el.disabled = true;
    else if (el.matches('tr') || (el.dataset.act !== 'go' && el.matches('.li,.grow,.person,.stat'))) { el.removeAttribute('data-act'); el.classList.remove('hit'); el.classList.add('ro'); if (el.matches('button')) el.tabIndex = -1; el.querySelector?.('.cellb')?.setAttribute('tabindex', '-1'); }
    else el.remove();
  }
  for (const el of root.querySelectorAll('.list')) if (!el.children.length) el.remove();
}
const record = text => put('audit', newId(), { at: stamp(), by: me().name, text });
const setting = (k, d) => S.settings.main?.[k] ?? d;
async function put(col, id, data) {
  if (mode === 'live') await db.doc(col + '/' + id).set(data);
  else { S[col][id] = data; draw(); }
}
async function patch(col, id, data) {
  if (mode === 'live') await db.doc(col + '/' + id).update(data);
  else { S[col][id] = { ...S[col][id], ...data }; draw(); }
}
async function drop(col, id) {
  if (mode === 'live') await db.doc(col + '/' + id).delete();
  else { delete S[col][id]; draw(); }
}
const attempt = async (f, ok) => { try { await f(); if (ok) toast(ok); return true; } catch (e) { console.error(e); toast('That did not save. ' + (e?.message || 'Please try again.')); return false; } };

/* ---------- figures ---------- */
const isDone = f => f.stage >= 4 && !f.cancelled;
const isOpen = f => f.stage < 4 && !f.cancelled;
const revenue = f => Math.round((f.premium || 0) * setting('share', 85) / 100) + (f.escrowFee || 0) + (f.otherFees || 0);
const keep = f => Math.round((f.premium || 0) * setting('share', 85) / 100);
const planOf = id => { const p = S.reps[id]; return p ? { base: p.base || 'share', prem: p.prem || 0, fee: p.fee || 0, flat: p.flat || 0 } : null; };
const planFor = f => f.plan || planOf(f.rep); // a closed file keeps the plan that applied on the day it closed
const commission = f => { if (f.commPaid) return f.commAmt; const p = planFor(f); return p ? Math.round((p.base === 'full' ? f.premium || 0 : keep(f)) * p.prem / 100) + Math.round(((f.escrowFee || 0) + (f.otherFees || 0)) * p.fee / 100) + p.flat : 0; };
const planText = p => p ? [p.prem ? `${p.prem}% of ${p.base === 'full' ? 'the full premium' : 'our share of premium'}` : '', p.fee ? `${p.fee}% of our fees` : '', p.flat ? `${usd(p.flat)} a file` : ''].filter(Boolean).join(' plus ') || 'No commission' : 'No plan';
const book = (a, to = '9999') => (a.opening || 0) + sum(all('txns').filter(t => t.account === a.id && t.date <= to), t => t.amt);
const held = fid => sum(all('txns').filter(t => t.file === fid && S.accounts[t.account]?.kind === 'Escrow'), t => t.amt);
const recon = a => {
  const to = a.stmtDate || today(), tx = all('txns').filter(t => t.account === a.id && t.date <= to);
  const out = sum(tx.filter(t => !t.cleared), t => t.amt), bk = book(a, to), led = sum(tx.filter(t => t.file), t => t.amt);
  const adj = a.stmtDate ? a.stmtBal + out : null;
  return { out, bk, led, adj, ok: adj !== null && adj === bk && (a.kind !== 'Escrow' || led === bk) };
};
const DATES = { option: 'Option period ends', commitDue: 'Commitment due', surveyDue: 'Survey due', objection: 'Title objections due', loanDue: 'Loan approval due', closeDate: 'Closing', rescission: 'Rescission ends' };
/* who is reminded about each date, who sees it in the portal, and what the message says */
const REMIND = {
  option: [['Buyer', "Buyer's agent"], 'both', 'The option period ends on this date. Please speak with your agent or attorney about your choices under the contract before then.'],
  commitDue: [['Escrow officer'], 'both', 'The title commitment is due to all parties on this date. Confirm the search is complete and the commitment is ready to send.'],
  surveyDue: [['Surveyor', "Buyer's agent"], 'both', 'The survey is due on this date. Please send it to us, or let us know today if it will be late.'],
  objection: [['Buyer', "Buyer's agent"], 'buyer', 'Any objections to title are due on this date. Please review the title commitment and speak with your agent or attorney about any concerns before then.'],
  loanDue: [['Buyer', 'Loan officer'], 'buyer', 'Loan approval is due on this date under the contract. Please confirm the status with us and tell us about anything still outstanding.'],
  rescission: [['Loan officer', 'Escrow officer'], 'buyer', "The borrower's right to cancel ends on this date. We cannot release loan funds until it has passed."],
  closeDate: [['Buyer', 'Seller', "Buyer's agent", "Seller's agent", 'Loan officer'], 'both', 'Your closing is on this date. If you are signing, please bring a valid government photo ID. If you are sending money, call us at (832) 957-1487 to verify the wire instructions first. We never change wire instructions by email.']
};
/* ---------- weekly touch points: every active file, every week, by Friday, whether or not it moved ---------- */
const monday = (s = today()) => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const friday = (m = monday()) => { const d = back(m, -4); return ['12-25', '01-01'].includes(d.slice(5)) ? back(d, 1) : d; }; // Thursday when Friday is Christmas or New Year's Day
const touchable = f => !f.cancelled && (isOpen(f) || (!!f.tasks?.funded && nowStep(f) >= 0 && days(f.closeDate, today()) <= 90)); // until the final package goes out
const lastTouch = f => f.touchOn || f.openDate || '';
const touchDue = f => touchable(f) && lastTouch(f) < monday();
const touchLate = f => touchDue(f) && (today() > friday() || lastTouch(f) < back(monday(), 7));
const touches = () => all('files').filter(touchDue).sort((a, b) => lastTouch(a).localeCompare(lastTouch(b)));
function weekly(f) {
  const since = lastTouch(f), J = JOURNEY[nowStep(f)], did = JOURNEY.filter(j => { const x = stepOf(f, j); return x.all && !x.na && x.on && x.on >= since; }).map(j => j[2]), nx = Object.keys(DATES).filter(k => f[k] && f[k] >= today() && REMIND[k][1] === 'both').sort((a, b) => f[a].localeCompare(f[b]))[0];
  const news = did.length ? `Completed since our last update: ${did.join(', ')}.` : 'No steps were completed since our last update. We are checking in so you know your file has our attention.';
  return { news, now: J ? J[3] : 'Every step is complete.', ask: J ? J[4] : '', next: nx ? `${DATES[nx]}: ${longDay(f[nx])}` : '' };
}

/* ---------- lender instructions ---------- */
const LPH = [['pre', 'Before closing'], ['at', 'At closing'], ['fund', 'Before funding'], ['post', 'After funding']];
const lenderOf = f => all('lenders').find(l => l.name.trim().toLowerCase() === (f.lender || '').trim().toLowerCase());
const hasLoan = f => !!f.loan && f.tasks?.lender !== 'na';
const conds = id => all('conds').filter(c => c.file === id);
const lines = t => String(t || '').split('\n').map(x => x.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, '').trim()).filter(Boolean);
// why the lender's rules stop task k on this file ('' = clear)
function lenderStop(id, k) {
  const f = S.files[id]; if (!hasLoan(f) || !['signed', 'funded', 'package'].includes(k)) return '';
  const C = conds(id), left = p => C.filter(c => p.includes(c.phase) && !c.done).length, say = (n, w) => `${n} lender ${n === 1 ? 'item' : 'items'} to finish ${w}.`;
  if (k === 'package') { const n = left(['post']); return n ? say(n, 'before the final package') : ''; }
  if (!C.length) return 'Add the lender instructions first.';
  if (f.instrExpire && f.instrExpire < today()) return 'The lender instructions have expired. Get new ones.';
  let n = left(['pre']); if (n) return say(n, 'before closing');
  if (k === 'signed') return '';
  n = left(['at', 'fund']); if (n) return say(n, 'before funding');
  if (f.rescission && f.rescission >= today()) return `The rescission period runs through ${short(f.rescission)}.`;
  return f.authNo ? '' : 'Record the lender funding authorization first.';
}
/* ---------- one client, many transactions ----------
   A person on a file is a client when linked to the client record, or when the email matches. */
const samePerson = (p, c) => p.contact ? p.contact === c.id : !!p.email && !!c.email && p.email.toLowerCase() === c.email.toLowerCase();
const deals = c => { const P = all('parties').filter(p => samePerson(p, c)); return all('files').map(f => { const roles = [...new Set(P.filter(p => p.file === f.id).map(p => p.role))]; return { f, roles, sent: f.source === c.id }; }).filter(x => x.roles.length || x.sent).sort((a, b) => (b.f.closeDate || '').localeCompare(a.f.closeDate || '')); };
const dealRole = x => [...x.roles, ...(x.sent ? ['Referred to us'] : [])].join(', ');
const dealCount = c => { const D_ = deals(c), n = r => D_.filter(x => x.roles.includes(r)).length, sent = D_.filter(x => x.sent).length; return [n('Buyer') && `${n('Buyer')} buying`, n('Seller') && `${n('Seller')} selling`, sent && `${sent} referred`].filter(Boolean).join(', ') || (D_.length ? `${D_.length} on file` : 'None yet'); };
// other files on which the client shown in the portal is also a buyer or seller
const portalDeals = (f, side) => { const want = side === 'buyer' ? 'Buyer' : 'Seller', p = all('parties').find(x => x.file === f.id && x.role === want); if (!p) return []; const same = q => (p.contact && q.contact) ? p.contact === q.contact : !!p.email && !!q.email && p.email.toLowerCase() === q.email.toLowerCase(); return all('parties').filter(q => ['Buyer', 'Seller'].includes(q.role) && same(q)).map(q => ({ f: all('files').find(x => x.id === q.file), side: q.role.toLowerCase() })).filter(x => x.f && !x.f.cancelled).sort(byDate2); };
const byDate2 = (a, b) => (b.f.closeDate || '').localeCompare(a.f.closeDate || '');
const TO_ROLE = { Buyer: 'Buyer', Seller: 'Seller', "Buyer's agent": 'Real estate agent', "Seller's agent": 'Real estate agent', 'Loan officer': 'Lender', 'Lender closer': 'Lender', Attorney: 'Attorney', Builder: 'Builder or developer' };

/* ---------- what a client sees of the escrow money ----------
   Standard rule by category; staff can change it on any entry. Everything not shown to this
   side is one net line, so the list always adds up without exposing the other party's figures. */
const SEE = { 'Earnest money': 'both', 'Loan proceeds': 'buyer', 'Buyer funds': 'buyer', Payoff: 'seller', 'Seller proceeds': 'seller' };
const SEE_NAME = { both: 'Buyer and seller', buyer: 'Buyer only', seller: 'Seller only', none: 'Not itemized' };
const CLIENT_CAT = { 'Loan proceeds': 'Loan funds', 'Buyer funds': 'Closing funds from buyer', Payoff: 'Loan payoff', 'Seller proceeds': 'Proceeds to seller', 'Title premium and fees': 'Title and escrow fees', 'Other escrow': 'Other item', Transfer: 'Transfer' };
const seenBy = t => t.see || (S.files[t.file] && refi(S.files[t.file]) ? 'both' : SEE[t.cat]) || 'none';
function clientEscrow(f, side) {
  const T = all('txns').filter(t => t.file === f.id && S.accounts[t.account]?.kind === 'Escrow').sort(byDate('date')), show = T.filter(t => ['both', side].includes(seenBy(t))), total = sum(T, t => t.amt);
  return { any: T.length > 0, total, pending: sum(T.filter(t => !t.cleared && t.amt > 0), t => t.amt), rows: show.map(t => ({ name: CLIENT_CAT[t.cat] || t.cat, date: t.date, amt: t.amt, wait: !t.cleared })), other: total - sum(show, t => t.amt), hidden: show.length < T.length };
}
const escrowCard = (f, side) => { if (!level('money')) return '<div class="esc"><h2>Money in escrow</h2><p class="mute">Your role does not include escrow amounts. The client will see them here.</p></div>'; const e = clientEscrow(f, side);
  return `<div class="esc"><div><h2>Money in escrow</h2><p class="big">${usd(e.total)}</p><p class="small mute">${e.any ? e.pending ? `Includes ${usd(e.pending)} not yet cleared by the bank` : e.total ? 'Held for this transaction' : 'All funds have been paid out' : 'Nothing received yet'}</p></div>${e.any ? `<div><dl>${e.rows.map(x => `<div><dt>${esc(x.name)}<br><span class="small">${x.amt < 0 ? 'Paid out' : 'Received'} ${esc(short(x.date))}${x.wait ? ', pending' : ''}</span></dt><dd class="num">${usd(x.amt)}</dd></div>`).join('')}${e.hidden ? `<div><dt>Other closing items, net<br><span class="small">Itemized on the settlement statement for each party</span></dt><dd class="num">${usd(e.other)}</dd></div>` : ''}<div class="tot"><dt>Balance</dt><dd class="num">${usd(e.total)}</dd></div></dl><p class="small mute">This lists funds received and paid. It is not your final settlement statement.</p></div>` : ''}</div>`; };

/* ---------- keeping up with Qualia by hand ---------- */
const refi = f => f.type === 'Refinance';
const QF = [['ext', 'Qualia file number'], ['type', 'Type', ['Residential purchase', 'Refinance', 'Commercial purchase', 'New construction', '1031 exchange']], ['closeDate', 'Closing date', 'date', 1], ['buyer', 'Buyer or borrower', 'text', 1], ['seller', 'Seller'], ['county', 'County'], ['price', 'Sales price', 'money'], ['loan', 'Loan amount', 'money'], ['lender', 'Lender'], ['loanNo', 'Loan number'], ['under', 'Underwriter', ['', ...UNDER]], ['premium', 'Title premium', 'money'], ['escrowFee', 'Escrow fee', 'money'], ['otherFees', 'Other fees we keep', 'money'], ['officer', 'Escrow officer'], ['cash', 'Cash purchase, no loan', 'check']];
const NEED = ['ext', 'type', 'closeDate', 'buyer', 'seller', 'county', 'price', 'loan', 'lender', 'under', 'premium', 'escrowFee', 'officer'];
const missing = f => NEED.filter(k => !f[k] && !(refi(f) && ['seller', 'price'].includes(k)) && !(f.cash && ['loan', 'lender'].includes(k)));
const heldOn = (id, d) => sum(all('txns').filter(t => t.file === id && t.date <= d && S.accounts[t.account]?.kind === 'Escrow'), t => t.amt);
const balGap = f => f.qBalOn ? heldOn(f.id, f.qBalOn) - f.qBal : null; // null = never compared
const stale = f => !f.syncedOn || days(f.syncedOn, today()) >= setting('syncDays', 7);
const needsSync = f => isOpen(f) && (missing(f).length > 0 || !!balGap(f) || stale(f));
const longDay = s => parse(s).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const leads = () => [...new Set([setting('lead1', 3), setting('lead2', 1)])].filter(n => n >= 0).sort((a, b) => b - a);
const back = (s, n) => { const d = parse(s); d.setDate(d.getDate() - n); return iso(d); };
const people4 = (f, k) => { const P = all('parties').filter(p => p.file === f.id); return REMIND[k][0].flatMap(role => role === 'Escrow officer' ? [{ role, name: f.officer || 'Escrow officer', email: '' }] : P.filter(p => p.role === role)); };
/* one line per file, date and lead time; only the closest lead that has arrived counts as due */
function reminders() {
  const t = today(), due = [], next = [];
  for (const f of all('files').filter(isOpen)) for (const k of Object.keys(DATES)) {
    if (!f[k] || f[k] < t || (k === 'commitDue' && f.tasks?.commit) || (k === 'surveyDue' && f.tasks?.survey)) continue;
    const L = leads(), at = L.filter(n => back(f[k], n) <= t).pop(), key = n => `${k}_${f[k]}_${n}`;
    if (at !== undefined && !f.sent?.[key(at)]) due.push({ f, k, key: key(at), on: f[k] });
    const n = L.find(x => back(f[k], x) > t); if (n !== undefined) next.push({ f, k, on: f[k], send: back(f[k], n) });
  }
  return { due: due.sort((a, b) => a.on.localeCompare(b.on)), next: next.sort((a, b) => a.send.localeCompare(b.send)) };
}
const openReqs = fid => all('reqs').filter(q => q.file === fid && !q.done);
const stamp = () => { const d = new Date(); return `${today()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const note = (file, text) => put('log', newId(), { file, text, at: stamp(), auto: true, by: me().name });
// what must be finished before a file can move to stage n
const blocked = (id, n) => { const f = S.files[id], q = openReqs(id).length; return n >= 3 && f.stage < n && q ? `Clear ${q} open title ${q === 1 ? 'item' : 'items'} first.` : n === 4 && f.stage < 4 && !f.tasks?.wire ? 'Verify wire instructions by phone first.' : n === 4 && f.stage < 4 && !(f.tasks?.signed && f.tasks?.funded) ? lenderStop(id, f.tasks?.signed ? 'funded' : 'signed') || 'Complete the Close and Fund steps first.' : n === 4 && f.stage < 4 && held(id) < 0 ? 'This file is overdrawn in escrow.' : ''; };
const catList = () => { const L = raw('cats'); return L.length ? L : CATS0; };
const catKind = n => catList().find(c => c.name === n)?.kind || '';
const catNames = (kinds = Object.keys(KINDS), off = false) => kinds.flatMap(k => catList().filter(c => c.kind === k && (off || c.active)).map(c => c.name).sort());
const isPL = n => ['income', 'expense'].includes(catKind(n));
const raw = c => Object.entries(S[c]).map(([id, d]) => ({ ...d, id }));
const byDate = k => (a, b) => (a[k] || '9999').localeCompare(b[k] || '9999');
const nameOf = (c, id) => S[c][id]?.name || '';

function alerts() {
  const o = [], t = today(), ad = f => f.address.split(',')[0], rm = wide.matches ? reminders().due.length : 0;
  if (rm) o.push([`${rm} ${rm === 1 ? 'reminder' : 'reminders'} to send`, 'Critical dates are close', 'reminders']);
  for (const f of all('files').filter(isOpen)) { const n = f.closeDate ? days(t, f.closeDate) : 99; if (n < 0) o.push([ad(f), 'Past its closing date', 'file-' + f.id]); else if (n <= 5 && !f.tasks?.wire) o.push([ad(f), 'Verify wire instructions before closing', `file-${f.id}-checklist`]); }
  for (const f of all('files').filter(isOpen)) {
    const late = openReqs(f.id).filter(q => q.due && q.due < t).length; if (late) o.push([ad(f), `${late} overdue title ${late === 1 ? 'item' : 'items'}`, `file-${f.id}-title`]);
  }
  for (const f of all('files')) if (held(f.id) < 0) o.push([ad(f), `Overdrawn in escrow by ${usd(-held(f.id))}`, `file-${f.id}-money`]);
  for (const a of all('accounts')) { const r = recon(a); if (!r.ok) o.push([a.name, a.stmtDate ? 'Does not reconcile' : 'Not reconciled yet', 'recon-' + a.id]); }
  for (const c of all('contacts')) if (c.next && c.next <= t && c.stage !== 'Dormant') o.push([c.name, c.step || 'Follow-up due', 'contact-' + c.id]);
  const ns = wide.matches ? all('files').filter(needsSync).length : 0; if (ns) o.splice(rm ? 1 : 0, 0, [`${ns} ${ns === 1 ? 'file needs' : 'files need'} an update from Qualia`, 'Missing details, balances or old information', 'sync']);
  const wf = wiresFor(), wa = wf.filter(w => w.status === 'waiting').length, wr = wf.length - wa; if (wr) o.unshift([`${wr} approved ${wr === 1 ? 'wire' : 'wires'} to send`, 'Record each once the bank confirms', 'wires']); if (wa) o.unshift([`${wa} ${wa === 1 ? 'wire needs' : 'wires need'} your approval`, 'A second person must check every wire', 'wires']);
  const tp = wide.matches ? touches().length : 0; if (tp) o.unshift([`${tp} weekly touch ${tp === 1 ? 'point' : 'points'} due`, `By ${longDay(friday()).split(',')[0]} at noon`, 'reminders']);
  return o.filter(x => canRoute(x[2])).map(([a, b, h]) => [a, h, b]);
}

/* ---------- view pieces ---------- */
const ui = { q: '', fstage: 'open', cq: '', cl: 'leads', portal: '', side: 'buyer', range: 'year', more: false, step: '', pq: '', bills: 'open', rec: null, bank: null, as: '', deal: 'all' };
const opts = (o, v) => o.map(x => { const [k, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const btn = (act, label, cls = 'pill', extra = '') => `<button type="button" class="${cls}" data-act="${act}" ${extra}>${esc(label)}</button>`;
const page = (title, { sub = '', back = '', act = '' } = {}) => (back ? `<button type="button" class="back" data-act="go" data-to="${esc(back[0])}">&lsaquo; ${esc(back[1])}</button>` : '') + `<div class="head"><div><h1>${esc(title)}</h1>${sub ? `<p class="mute">${esc(sub)}</p>` : ''}</div>${act}</div>`;
const li = (to, title, sub = '', right = '', rsub = '', cls = '') => `<button type="button" class="li" data-act="go" data-to="${esc(to)}"><span><b>${esc(title)}</b>${sub ? `<span class="small mute">${esc(sub)}</span>` : ''}</span>${right !== '' || rsub ? `<span class="r"><span class="num ${cls}">${esc(right)}</span>${rsub ? `<br><span class="small mute">${esc(rsub)}</span>` : ''}</span>` : ''}<i aria-hidden="true">&rsaquo;</i></button>`;
const flat = (title, sub, right, cls = '') => `<div class="li"><span><b>${esc(title)}</b>${sub ? `<span class="small mute">${esc(sub)}</span>` : ''}</span><span class="r num ${cls}">${esc(right)}</span></div>`;
const list = (rows, none) => rows.length ? `<div class="list">${rows.join('')}</div>` : `<div class="card mute">${esc(none)}</div>`;
const label = (t, extra = '') => `<div class="label"><h2>${esc(t)}</h2>${extra}</div>`;
const seg = (k, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button type="button" id="seg-${k}-${v}" data-act="seg" data-k="${k}" data-v="${v}" aria-pressed="${ui[k] === v}">${esc(l)}</button>`).join('')}</div>`;
const short = s => s ? parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date';
const inDays = s => { const n = days(today(), s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`; };
const prog = f => `<div class="prog" role="img" aria-label="Step ${f.stage + 1} of 6">${STAGES.map((_, i) => `<i class="${i <= f.stage ? 'on' : ''}"></i>`).join('')}</div>`;
const doneCount = f => Object.keys(TASKS).filter(k => f.tasks?.[k]).length;
const nextTask = f => TASKS[Object.keys(TASKS).find(k => !f.tasks?.[k])];
const fileLi = f => li('file-' + f.id, f.address.split(',')[0], f.cancelled ? 'Cancelled' : STAGES[f.stage], short(f.closeDate));
const gone = (to, t) => page('Not found', { back: [to, t] });
const V = {};

V.home = () => {
  if (!all('files').length && !all('accounts').length && !all('contacts').length) return page('Welcome') + `<div class="card"><p style="margin-bottom:20px">${LIVE ? 'Add your first bank account and open your first file.' : 'Add your first bank account and file, or look around with sample data that you can remove in one step.'}</p><div class="acts">${btn('new', 'Add a bank account', 'pill go', 'data-col="accounts"')}${btn('new', 'Open a file', 'pill', 'data-col="files"')}${LIVE ? '' : btn('sample', 'Load sample data')}</div></div>`;
  const m = today().slice(0, 7), F = all('files'), done = F.filter(isDone), open = F.filter(isOpen), goal = setting('goal', 0), n = alerts().length;
  const months = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); const k = iso(d).slice(0, 7); return [d.toLocaleDateString('en-US', { month: 'short' }), sum(done.filter(f => f.closeDate?.startsWith(k)), revenue)]; });
  const max = Math.max(...months.map(x => x[1]), 1), rev = months[5][1];
  return page('Home') + (level('reports') ? '' : '<!--') + `<div class="card"><p class="mute">Revenue this month</p><p class="big">${usd0(rev)}</p>${goal ? `<p class="mute">${Math.round(rev / goal * 100)}% of your ${usd0(goal)} goal</p>` : ''}<div class="bars">${months.map(([l, v], i) => `<div class="${i === 5 ? 'now' : ''}" title="${usd0(v)}"><i style="height:${Math.round(v / max * 96)}px"></i>${esc(l)}</div>`).join('')}</div></div>${level('reports') ? '' : '-->'}
  <div class="two"><div class="card"><b>${open.length}</b><span class="mute">Open files</span></div><div class="card"><b>${done.filter(f => f.closeDate?.startsWith(m)).length}</b><span class="mute">Closed this month</span></div></div>
  ${n ? `<div class="list">${li('attention', 'Needs attention', '', n)}</div>` : ''}
  ${label('Next closings')}${list(open.filter(f => f.closeDate).sort(byDate('closeDate')).slice(0, 3).map(fileLi), 'No closing dates are set.')}`;
};
V.attention = () => page('Needs attention', { back: ['home', 'Home'] }) + list(alerts().map(([t, h, s]) => li(h, t, s)), 'Nothing is waiting on you.');

/* ---------- bring files in from title software ---------- */
const IMP = [['ext', 'File number', /^(order|file|escrow)?\s*(number|no\.?|#|id)$|file.*(num|no|#)|order.*(num|no|#)/i], ['address', 'Property address', /address|property/i], ['type', 'Type', /type/i], ['status', 'Status', /status|stage/i], ['county', 'County', /county/i], ['buyer', 'Buyer or borrower', /buyer|borrower/i], ['seller', 'Seller', /seller/i], ['openDate', 'Opened', /open|created|received/i], ['closeDate', 'Closing date', /clos|settle/i], ['price', 'Sales price', /price|consideration/i], ['loan', 'Loan amount', /loan.*(am|\$)|^loan$/i], ['lender', 'Lender', /lender/i], ['under', 'Underwriter', /underwriter/i], ['premium', 'Title premium', /premium/i], ['escrowFee', 'Escrow fee', /(escrow|settlement|closing).*fee/i], ['officer', 'Escrow officer', /officer|closer/i], ['loanNo', 'Loan number', /loan.*(num|no|#)/i], ['qBal', 'Escrow balance', /balance|escrow.*held/i]];
function csvRows(t) { const R = [[]]; let c = '', q = false; t = t.replace(/^\uFEFF/, ''); for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { R.at(-1).push(c); c = ''; } else if (x === '\n') { R.at(-1).push(c.replace(/\r$/, '')); c = ''; R.push([]); } else c += x; } R.at(-1).push(c); return R.filter(r => r.some(v => v.trim())); }
const anyDate = v => { let m = v.match(/^(\d{4})-(\d\d?)-(\d\d?)/); if (m) m = [0, m[1], m[2], m[3]]; else { m = v.match(/^(\d\d?)\/(\d\d?)\/(\d{4}|\d\d)\b/); if (m) m = [0, m[3].length === 2 ? '20' + m[3] : m[3], m[1], m[2]]; } if (!m) return ''; const s = `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`; return iso(parse(s)) === s ? s : ''; };
const stageOf = v => /polic/i.test(v) ? 5 : /not closed|pre.?clos/i.test(v) ? 0 : /closed|funded|disburs|complete/i.test(v) ? 4 : /clear/i.test(v) ? 3 : /commit/i.test(v) ? 2 : /search|exam/i.test(v) ? 1 : 0;
function mapForm(rows) {
  const H = rows[0].map(h => h.trim()), body = rows.slice(1), o = [['', 'Skip'], ...H.map((h, i) => [i, h || 'Column ' + (i + 1)])], used = new Set(), v = {};
  for (const [k, , re] of IMP) { const i = H.findIndex((h, j) => !used.has(j) && re.test(h) && !(k === 'type' && /loan|policy/i.test(h)) && !(k === 'address' && /mail|e-?mail/i.test(h)) && !(k === 'closeDate' && /fee|officer|status/i.test(h))); if (i >= 0) { used.add(i); v[k] = i; } }
  show(`Match your columns, ${body.length} ${body.length === 1 ? 'row' : 'rows'}`, IMP.map(([k, l]) => [k, l, o]), v, async m => {
    if (m.ext === '' || m.address === '') throw Error('Match the file number and property address columns.');
    let made = 0, upd = 0; const bad = [], seen = new Set(); let next = +nextNum().slice(-3); const pre = nextNum().slice(0, -3);
    for (const [n, r] of body.entries()) {
      const d = {}, g = k => m[k] === '' ? '' : (r[+m[k]] || '').trim(), errs = [];
      for (const [k] of IMP) { const x = g(k); if (!x || k === 'status') continue; if (['price', 'loan', 'premium', 'escrowFee', 'qBal'].includes(k)) { const c = cents(x); Number.isNaN(c) ? errs.push(k) : d[k] = c; } else if (k.endsWith('Date')) { const t = anyDate(x); t ? d[k] = t : errs.push(k); } else d[k] = x; }
      const old = all('files').find(f => f.ext && f.ext === d.ext);
      if (!d.ext || (!old && !d.address) || errs.length || seen.has(d.ext)) { bad.push(n + 2); continue; }
      seen.add(d.ext); d.syncedOn = today(); if (d.qBal !== undefined) d.qBalOn = today(); const st = g('status');
      if (st) { if (/cancel|withdrawn/i.test(st)) d.cancelled = true; else if (!old || stageOf(st) > old.stage) d.stage = stageOf(st); }
      const f = old ? { ...old, ...d } : { type: '', openDate: today(), closeDate: '', stage: 0, tasks: {}, buyer: '', seller: '', source: '', rep: '', notes: '', cancelled: false, num: pre + pad(next).padStart(3, '0'), ...d };
      if (!old) next++; if (isDone(f) && !f.plan) f.plan = planOf(f.rep); if (isDone(f) && !f.closeDate) { bad.push(n + 2); continue; }
      if (!old && f.stage >= 3) f.imported = true;
      const id = old?.id || newId(); delete f.id; try { await steady(() => put('files', id, f)); old ? upd++ : made++; } catch { bad.push(n + 2); if (!old) next--; }
    }
    lastImport = `${made} added, ${upd} updated.` + (bad.length ? ` Skipped ${bad.length === 1 ? 'row' : 'rows'} ${bad.slice(0, 12).join(', ')}${bad.length > 12 ? ' and more' : ''}: a missing or repeated file number, a missing address or closing date, a date or amount that could not be read, or a stage the file is not ready for.` : ''); ui.fstage = 'all'; ['#closings', '#sync'].includes(location.hash) ? draw() : location.hash = 'closings';
  });
}
let lastImport = '';

V.closings = () => {
  const q = ui.q.toLowerCase(), L = all('files').filter(f => (q || (ui.fstage === 'open' ? isOpen(f) : ui.fstage === 'closed' ? isDone(f) : true)) && (!q || [f.num, f.ext, f.address, f.buyer, f.seller, f.lender, f.officer].join(' ').toLowerCase().includes(q))).sort(byDate('closeDate'));
  if (ui.fstage === 'closed') L.reverse();
  return page('Closings', { act: btn('new', 'New file', 'pill go', 'data-col="files"') }) + (lastImport ? `<p class="note small" role="status">Import finished. ${esc(lastImport)}</p>` : '') + `<input id="q" data-ui="q" type="search" placeholder="Search" aria-label="Search files" value="${esc(ui.q)}">${q ? '' : seg('fstage', [['open', 'Open'], ['closed', 'Closed'], ['all', 'All']])}${list(L.map(fileLi), 'No files here.')}`;
};
V.file = (id, sub) => {
  const f = S.files[id]; if (!f) return gone('closings', 'Closings'); f.id = id;
  const b = { back: ['file-' + id, f.address.split(',')[0]] }, D = all('docs').filter(d => d.file === id), at = `data-id="${esc(id)}"`;
  if (sub === 'checklist') return page('Checklist', { ...b, sub: `${doneCount(f)} of ${Object.keys(TASKS).length} done` }) + `<div class="list">${Object.entries(TASKS).map(([k, l]) => `<label class="li"><input type="checkbox" id="t-${k}" data-act="task" ${at} data-k="${k}"${f.tasks?.[k] ? ' checked' : ''}><span class="${f.tasks?.[k] ? 'mute' : ''}">${esc(l)}</span></label>`).join('')}</div>`;
  if (sub === 'money') return page('Escrow', { ...b, act: btn('new', 'Add', 'pill go', `data-col="txns" data-file="${esc(id)}"`) }) + `<div class="card"><p class="mute">Held for this file</p><p class="big ${held(id) < 0 ? 'bad' : ''}">${usd0(held(id))}</p></div>` + list(all('txns').filter(t => t.file === id && S.accounts[t.account]?.kind === 'Escrow').sort((x, y) => y.date.localeCompare(x.date)).map(t => flat(t.payee, `${t.cat}, ${short(t.date)}`, usd(t.amt))), 'No escrow activity yet.');
  if (sub === 'documents') return page('Documents', b) + docList(D, true) + (assets ? btn('pick', 'Upload documents', 'pill go', at) : '<p class="note small mute">Uploads turn on when the app goes live.</p>');
  if (sub === 'details') { const row = (l, v) => v ? `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>` : ''; const box = r => r ? `<div class="card"><dl>${r}</dl></div>` : '';
    return page('Details', { ...b, act: btn('edit', 'Edit', 'pill go', `data-col="files" ${at}`) }) + box(row('File', f.num) + row('Title software no.', f.ext) + row('Type', f.type) + row('County', f.county) + row('Opened', nice(f.openDate)) + row('Closing', nice(f.closeDate))) + box(row('Buyer', f.buyer) + row('Seller', f.seller) + row('Lender', f.lender) + row('Underwriter', f.under) + row('Escrow officer', f.officer)) + box(row('Sales price', f.price ? usd0(f.price) : '') + row('Loan', f.loan ? usd0(f.loan) : '') + row('Our revenue', level('reports') ? usd(revenue(f)) : '') + row('Sent by', nameOf('contacts', f.source)) + row('Business development', nameOf('reps', f.rep))) + box(row('Notes', f.notes)) + (f.stage && !f.cancelled ? btn('stage', 'Move back to ' + STAGES[f.stage - 1].toLowerCase(), 'pill wide', `${at} data-n="${f.stage - 1}"`) : ''); }
  return page(f.address.split(',')[0], { back: ['closings', 'Closings'], sub: f.address.split(',').slice(1).join(',').trim() }) +
    `<div class="card"><p class="mute">${f.cancelled ? 'Status' : `${isDone(f) ? 'Closed' : 'Closes'} ${esc(short(f.closeDate))}${isOpen(f) && f.closeDate ? ', ' + inDays(f.closeDate) : ''}`}</p><p style="font-size:26px;font-weight:600;letter-spacing:-.02em">${esc(f.cancelled ? 'Cancelled' : STAGES[f.stage])}</p>${f.cancelled ? '' : prog(f)}${f.stage < 5 && !f.cancelled ? btn('stage', 'Move to ' + STAGES[f.stage + 1].toLowerCase(), 'pill go wide', `${at} data-n="${f.stage + 1}" style="margin-top:14px"`) : ''}</div>
    <div class="list">${li(`file-${id}-checklist`, 'Checklist', nextTask(f) ? 'Next: ' + nextTask(f) : 'All done', `${doneCount(f)} of ${Object.keys(TASKS).length}`)}${li(`file-${id}-money`, 'Escrow', '', usd0(held(id)))}${li(`file-${id}-documents`, 'Documents', '', D.length)}${li(`file-${id}-details`, 'Details')}</div>`;
};
const docLink = d => LIVE ? btn('opendoc', d.name, 'link', `data-id="${esc(d.id)}"`) : `<a class="link" href="/_blob/${encodeURIComponent(d.blob)}" target="_blank" rel="noopener">${esc(d.name)}</a>`;
const docList = (D, staff) => D.length ? `<div class="list">${D.map(d => `<div class="li"><span>${docLink(d)}<br><span class="small mute">${esc(short(d.date))}</span></span>${staff ? `<label class="small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="s-${esc(d.id)}" data-act="share" data-id="${esc(d.id)}"${d.shared ? ' checked' : ''}>In portal</label>${btn('deldoc', 'Delete', 'link bad', `data-id="${esc(d.id)}"`)}` : ''}</div>`).join('')}</div>` : '<div class="card mute">No documents yet.</div>';

V.accounting = () => { const A = all('accounts').sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)), g = k => A.filter(a => a.kind === k).map(a => li('account-' + a.id, a.name, [a.bank, a.last4 && 'ending ' + a.last4].filter(Boolean).join(', '), usd0(book(a))));
  return page('Accounts', { act: btn('new', 'Add account', 'pill go', 'data-col="accounts"') }) + `<div class="list">${li('books', 'Overview')}${li('bills', 'Bills')}${li('vendors', 'Vendors')}</div>` + label('Escrow') + list(g('Escrow'), 'No escrow account yet.') + (level('books') ? label('Operating') + list(g('Operating'), 'No operating account yet.') : '') + (A.length > 1 ? btn('transfer', 'Transfer money', 'pill wide') : ''); };
V.account = (id, sub) => {
  const a = S.accounts[id]; if (!a) return gone('accounting', 'Accounts'); a.id = id; const r = recon(a), at = `data-id="${esc(id)}"`;
  if (sub === 'reconcile') return page('Reconcile', { back: ['account-' + id, a.name], sub: a.stmtDate ? 'Statement of ' + nice(a.stmtDate) : '' }) + `<div class="card"><p class="mute">${r.adj === null ? 'No statement entered' : r.ok ? 'Everything agrees' : 'Off by'}</p><p class="big ${r.adj === null ? '' : r.ok ? 'good' : 'bad'}">${r.adj === null ? 'Start here' : r.ok ? 'Balanced' : usd(Math.abs(r.adj - r.bk) || Math.abs(r.led - r.bk))}</p></div><div class="list">${flat('Bank balance', r.adj === null ? '' : 'Statement plus uncleared entries', r.adj === null ? 'Not entered' : usd(r.adj))}${flat('Book balance', '', usd(r.bk))}${a.kind === 'Escrow' ? flat('File balances', 'Total held for every file', usd(r.led)) : ''}</div>${btn('go', 'Open reconciliation', 'pill go wide', `data-to="recon-${esc(id)}"`)}`;
  const T = all('txns').filter(t => t.account === id).sort((x, y) => y.date.localeCompare(x.date)), n = ui.more ? T.length : 12;
  return page(a.name, { back: ['accounting', 'Accounts'], act: btn('new', 'Add', 'pill go', `data-col="txns" data-account="${esc(id)}"`) }) + `<div class="card"><p class="mute">Balance</p><p class="big">${usd0(book(a))}</p></div><div class="list">${li(`account-${id}-reconcile`, 'Reconcile', '', r.adj === null ? 'Not started' : r.ok ? 'Balanced' : 'Does not agree', '', r.adj === null ? 'mute' : r.ok ? 'good' : 'bad')}</div>` +
    label('Activity', downloads ? btn('csv', 'Export', 'link', at) : '') + list(T.slice(0, n).map(t => `<button type="button" class="li" data-act="edit" data-col="txns" data-id="${esc(t.id)}"><span><b>${esc(t.payee)}</b><span class="small mute">${esc([t.cat, short(t.date)].join(', '))}${t.cleared ? '' : ', not cleared'}</span></span><span class="r num">${usd(t.amt)}</span></button>`), 'No activity yet.') + (T.length > n ? btn('seg', `Show all ${T.length}`, 'pill wide', 'data-k="more" data-v="1"') : '') + btn('edit', 'Edit account', 'pill wide', `data-col="accounts" ${at}`);
};

V.clients = () => { const q = ui.cq.toLowerCase(), lead = c => ['New lead', 'Contacted', 'Meeting set'].includes(c.stage), L = all('contacts').filter(c => q ? [c.name, c.company, c.role, c.email, c.phone].join(' ').toLowerCase().includes(q) : ui.cl === 'leads' ? lead(c) : ui.cl === 'active' ? c.stage === 'Active client' : true).sort(byDate('next'));
  return page('Clients', { act: btn('new', 'Add', 'pill go', 'data-col="contacts"') }) + `<input id="cq" data-ui="cq" type="search" placeholder="Search" aria-label="Search clients" value="${esc(ui.cq)}">${q ? '' : seg('cl', [['leads', 'Leads'], ['active', 'Active'], ['all', 'All']])}` + list(L.map(c => li('contact-' + c.id, c.name, c.company || c.role, c.stage === 'Active client' ? '' : c.stage)), 'No one here yet.'); };
V.contact = id => { const c = S.contacts[id]; if (!c) return gone('clients', 'Clients'); c.id = id; const X = deals(c), late = c.next && c.next <= today();
  return page(c.name, { back: ['clients', 'Clients'], sub: [c.role, c.company].filter(Boolean).join(', '), act: btn('edit', 'Edit', 'pill go', `data-col="contacts" data-id="${esc(id)}"`) }) + `<div class="card"><p class="mute">Next step</p><p style="font-size:22px;font-weight:600;letter-spacing:-.02em">${esc(c.step || 'None set')}</p>${c.next ? `<p class="${late ? 'bad' : 'mute'}">${late ? 'Due ' : ''}${esc(short(c.next))}</p>` : ''}</div><div class="card"><dl>${[['Stage', c.stage], ['Phone', c.phone], ['Email', c.email], ['Owned by', nameOf('reps', c.rep)], ['Notes', c.notes]].filter(x => x[1]).map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>${label('Transactions')}${list(X.map(x => li('file-' + x.f.id, addr(x.f), dealRole(x), short(x.f.closeDate))), 'None yet.')}`; };

V.commissions = () => { const F = all('files').filter(isDone), owe = f => f.commPaid ? 0 : commission(f); return page('Commissions', { back: ['more', 'More'], act: btn('new', 'Add', 'pill go', 'data-col="reps"') }) + `<div class="card"><p class="mute">Owed now</p><p class="big">${usd0(sum(F, owe))}</p></div>` + list(all('reps').map(r => li('person-' + r.id, r.name, r.w2 ? '' : 'Not marked as an employee', usd(sum(F.filter(f => f.rep === r.id), owe)))), 'Add the people who bring in business.'); };
V.person = id => { const r = S.reps[id]; if (!r) return gone('commissions', 'Commissions'); const F = all('files').filter(f => f.rep === id && isDone(f)).sort((a, b) => b.closeDate.localeCompare(a.closeDate));
  return page(r.name, { back: ['commissions', 'Commissions'], act: btn('edit', 'Edit plan', 'pill go', `data-col="reps" data-id="${esc(id)}"`) }) + (r.w2 ? '' : '<p class="note bad small">Not marked as an employee. Have a title attorney clear this plan before you pay it.</p>') + `<div class="card"><p class="mute">Owed now</p><p class="big">${usd0(sum(F, f => f.commPaid ? 0 : commission(f)))}</p><p class="mute small" style="margin-top:8px">${esc(planText(planOf(id)))}</p></div>${label('Closed files')}` + list(F.map(f => `<div class="li"><span><b>${esc(f.address.split(',')[0])}</b><span class="small mute">${esc(short(f.closeDate))}</span></span><span class="r num">${usd(commission(f))}<br>${f.commPaid ? btn('unpay', 'Paid, undo', 'link small', `data-id="${esc(f.id)}"`) : btn('pay', 'Record payment', 'link small', `data-id="${esc(f.id)}"`)}</span></div>`), 'No closed files yet.') + '<p class="note small mute">Each file keeps the plan in force on the day it closed.</p>'; };

/* ---------- reports ---------- */
const RANGE = [['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year'], ['last', 'Last year'], ['all', 'All']];
const from = () => { const t = today(), y = t.slice(0, 4), m = +t.slice(5, 7); return ui.range === 'month' ? t.slice(0, 8) + '01' : ui.range === 'quarter' ? `${y}-${pad(m - (m - 1) % 3)}-01` : ui.range === 'year' ? y + '-01-01' : ui.range === 'last' ? (y - 1) + '-01-01' : ''; };
const within = d => d && d >= from() && d <= (ui.range === 'last' ? (today().slice(0, 4) - 1) + '-12-31' : today());
const dol = c => (c / 100).toFixed(2), closedIn = () => all('files').filter(f => isDone(f) && within(f.closeDate)).sort((a, b) => b.closeDate.localeCompare(a.closeDate)), addr = f => f.address.split(',')[0];
/* row: [title, note, shown value, csv cells] */
const opTx = () => all('txns').filter(t => S.accounts[t.account]?.kind === 'Operating');
const paidTo = v => opTx().filter(t => t.amt < 0 && (t.vendor === v.id || t.payee.trim().toLowerCase() === v.name.trim().toLowerCase()));
/* cash = opening + income + expenses + owner + loans + equipment, so both sides always agree */
const sheet = () => { const T = opTx(), of = (...k) => sum(T.filter(t => k.includes(catKind(t.cat))), t => t.amt), A = all('accounts'), cash = sum(A.filter(a => a.kind === 'Operating'), a => book(a)), equip = -of('asset'), adv = -sum(T.filter(t => t.cat === 'Transfer'), t => t.amt); return { cash, equip, adv, assets: cash + equip + adv, loans: of('loan'), open: sum(A.filter(a => a.kind === 'Operating'), a => a.opening || 0), owner: of('owner'), net: of('income', 'expense'), escrow: sum(A.filter(a => a.kind === 'Escrow'), a => book(a)) }; };
const REPORTS = {
  revenue: ['Revenue', 'What you earned on closed files', 1, () => { const F = closedIn(); return { top: ['Earned', usd0(sum(F, revenue))], cols: ['File', 'Property', 'Closed', 'Our premium', 'Fees', 'Revenue'], rows: F.map(f => [addr(f), short(f.closeDate), usd(revenue(f)), [f.num, f.address, f.closeDate, dol(keep(f)), dol(revenue(f) - keep(f)), dol(revenue(f))]]) }; }],
  profit: ['Profit and loss', 'Operating income and expenses', 1, () => { const c = {}; let t = 0; for (const x of all('txns')) if (S.accounts[x.account]?.kind === 'Operating' && within(x.date) && isPL(x.cat)) { c[x.cat] = (c[x.cat] || 0) + x.amt; t += x.amt; } const inc = k => catKind(k) === 'income'; return { top: ['Net, cash basis', usd0(t)], cols: ['Kind', 'Category', 'Amount'], rows: Object.entries(c).sort((a, b) => inc(b[0]) - inc(a[0]) || a[1] - b[1]).map(([k, v]) => [k, inc(k) ? 'Income' : 'Expense', usd(v), [inc(k) ? 'Income' : 'Expense', k, dol(v)]]) }; }],
  pipeline: ['Pipeline', 'Open files and expected revenue', 0, () => { const F = all('files').filter(isOpen).sort(byDate('closeDate')); return { top: ['Expected', usd0(sum(F, revenue))], cols: ['File', 'Property', 'Stage', 'Closing', 'Expected revenue'], rows: F.map(f => [addr(f), `${STAGES[f.stage]}, ${short(f.closeDate)}`, usd(revenue(f)), [f.num, f.address, STAGES[f.stage], f.closeDate, dol(revenue(f))]]) }; }],
  balance: ['Balance sheet', 'What the company has and owes, cash basis', 0, () => { const b = sheet(), R = (a, n, c, bold) => [n, a, usd(c), [a, n, dol(c)]]; return { top: ['Total assets', usd0(b.assets)], cols: ['Section', 'Line', 'Amount'], rows: [R('Assets', 'Operating cash', b.cash), ...(b.equip ? [R('Assets', 'Equipment and deposits', b.equip)] : []), ...(b.adv ? [R('Assets', 'Advanced to escrow', b.adv)] : []), R('Assets', 'Total assets', b.assets), ...(b.loans ? [R('Owed', 'Loans and credit', b.loans)] : []), R('Owner equity', 'Opening balances', b.open), R('Owner equity', 'Owner money in, less draws', b.owner), R('Owner equity', 'Net income to date', b.net), R('Owed and equity', 'Total owed and equity', b.loans + b.open + b.owner + b.net), R('Not company money', 'Escrow held for others', b.escrow)] }; }],
  payables: ['Unpaid bills', 'What you owe vendors', 0, () => { const B = all('bills').filter(b => !b.txn).sort(byDate('due')); return { top: ['Owed', usd0(sum(B, b => b.amt))], cols: ['Vendor', 'Invoice', 'Due', 'Category', 'Amount', 'Status'], rows: B.map(b => { const st = b.due < today() ? 'Overdue' : 'Not due yet'; return [nameOf('vendors', b.vendor), `Due ${short(b.due)}`, usd(b.amt), [nameOf('vendors', b.vendor), b.ref, b.due, b.cat, dol(b.amt), st]]; }) }; }],
  ledger: ['General ledger', 'Every company entry by category', 1, () => { const T = all('txns').filter(t => S.accounts[t.account]?.kind === 'Operating' && within(t.date)).sort((a, b) => a.cat.localeCompare(b.cat) || a.date.localeCompare(b.date)); return { top: ['Entries', T.length], cols: ['Category', 'Date', 'Account', 'Payee', 'How', 'Reference', 'Amount'], rows: T.map(t => [t.payee, `${t.cat}, ${short(t.date)}`, usd(t.amt), [t.cat, t.date, nameOf('accounts', t.account), t.payee, t.how, t.ref, dol(t.amt)]]) }; }],
  v1099: ['1099 vendors', 'Paid by check or bank transfer. Confirm with your CPA.', 1, () => { const min = +(ui.range === 'last' ? today().slice(0, 4) - 1 : today().slice(0, 4)) >= 2026 ? 200000 : 60000, V_ = all('vendors').filter(v => v.is1099).map(v => { const P = paidTo(v).filter(t => within(t.date)); return { v, bank: -sum(P.filter(t => t.how !== 'Card'), t => t.amt), card: -sum(P.filter(t => t.how === 'Card'), t => t.amt) }; }).filter(x => x.bank || x.card).sort((a, b) => b.bank - a.bank); return { top: [`At ${usd0(min)} or more`, V_.filter(x => x.bank >= min).length], cols: ['Vendor', 'W-9 on file', 'Check or bank transfer', 'By card', 'Likely needs a 1099'], rows: V_.map(x => [x.v.name, x.v.w9 ? 'W-9 on file' : 'W-9 missing', usd(x.bank), [x.v.name, x.v.w9 ? 'Yes' : 'No', dol(x.bank), dol(x.card), x.bank >= min ? 'Yes' : 'No']]) }; }],
  escrow: ['Escrow balances', 'Money held for each file', 0, () => { const F = all('files').map(f => [f, held(f.id)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); return { top: ['Held today', usd0(sum(F, x => x[1]))], cols: ['File', 'Property', 'Balance'], rows: F.map(([f, v]) => [addr(f), f.num, usd(v), [f.num, f.address, dol(v)]]) }; }],
  reconcile: ['Reconciliation', 'Whether each account agrees', 0, () => { const A = all('accounts').map(a => [a, recon(a)]); return { top: ['Accounts balanced', `${A.filter(x => x[1].ok).length} of ${A.length}`], cols: ['Account', 'Statement date', 'Bank balance', 'Book balance', 'File balances', 'Status'], rows: A.map(([a, r]) => { const s = r.adj === null ? 'Not started' : r.ok ? 'Balanced' : 'Does not agree'; return [a.name, a.stmtDate ? short(a.stmtDate) : '', s, [a.name, a.stmtDate, r.adj === null ? '' : dol(r.adj), dol(r.bk), a.kind === 'Escrow' ? dol(r.led) : '', s]]; }) }; }],
  commission: ['Commissions', 'Earned by person on closed files', 1, () => { const F = closedIn().filter(f => f.rep); return { top: ['Earned', usd0(sum(F, commission))], cols: ['Person', 'File', 'Property', 'Closed', 'Commission', 'Paid on'], rows: F.map(f => [nameOf('reps', f.rep), `${addr(f)}, ${f.commPaid ? 'paid' : 'owed'}`, usd(commission(f)), [nameOf('reps', f.rep), f.num, f.address, f.closeDate, dol(commission(f)), f.commPaid]]) }; }],
  referrals: ['Referral sources', 'Who sends you closed files', 1, () => { const s = {}; for (const f of closedIn()) if (f.source) { s[f.source] ??= [0, 0]; s[f.source][0]++; s[f.source][1] += revenue(f); } const R = Object.entries(s).sort((a, b) => b[1][1] - a[1][1]); return { top: ['Sources', R.length], cols: ['Source', 'Company', 'Closed files', 'Revenue'], rows: R.map(([id, [n, v]]) => [nameOf('contacts', id) || 'Removed contact', `${n} ${n === 1 ? 'file' : 'files'}`, usd(v), [nameOf('contacts', id), S.contacts[id]?.company, n, dol(v)]]) }; }],
  speed: ['Days to close', 'From open to closing', 1, () => { const F = closedIn().filter(f => f.openDate), d = f => days(f.openDate, f.closeDate); return { top: ['Average', F.length ? Math.round(sum(F, d) / F.length) + ' days' : 'None yet'], cols: ['File', 'Property', 'Opened', 'Closed', 'Days'], rows: F.map(f => [addr(f), `${short(f.openDate)} to ${short(f.closeDate)}`, d(f) + ' days', [f.num, f.address, f.openDate, f.closeDate, d(f)]]) }; }]
};
V.reports = () => page('Reports', { back: ['more', 'More'] }) + [['Performance', ['revenue', 'pipeline', 'speed', 'referrals']], ['Accounting', ['profit', 'balance', 'ledger', 'payables', 'escrow', 'reconcile', 'commission', 'v1099']]].map(([g, k]) => label(g) + list(k.filter(x => canRoute('report-' + x)).map(x => li('report-' + x, REPORTS[x][0], REPORTS[x][1])))).join('');
V.report = k => { const R = REPORTS[k]; if (!R) return gone('reports', 'Reports'); const r = R[3]();
  return page(R[0], { back: ['reports', 'Reports'], sub: R[2] ? '' : 'As of ' + nice(today()), act: downloads && r.rows.length ? btn('report', 'Export', 'pill go', `data-id="${k}"`) : '' }) + (R[2] ? seg('range', RANGE) : '') + `<div class="card"><p class="mute">${esc(r.top[0])}</p><p class="big">${esc(r.top[1])}</p></div>` + list(r.rows.map(x => flat(x[0], x[1], x[2])), 'Nothing to report for this period.'); };

V.portal = () => { const F = all('files').filter(f => !f.cancelled).sort(byDate('closeDate')), f = F.find(x => x.id === ui.portal) || F.find(isOpen) || F[0], h = page('Client portal', { back: ['more', 'More'], sub: 'A preview of what clients will see' });
  if (!f) return h + '<div class="card mute">Open a file to preview its page.</div>';
  return h + `<select id="portal" data-ui="portal" aria-label="File" style="margin-bottom:12px">${opts(F.map(x => [x.id, addr(x)]), f.id)}</select>${seg('side', [['buyer', 'Buyer'], ['seller', 'Seller']])}
  <div class="card" style="background:#111114;color:#fff"><img src="logo.png" alt="Hampton Title" style="width:130px;display:block;margin-bottom:34px"><p style="color:#b9b9c0">${esc(f[ui.side] || 'Hello')}</p><p style="font-size:28px;font-weight:600;letter-spacing:-.02em;line-height:1.15">${esc(CLIENT_STAGE[f.stage])}</p><div style="--fill:#ffffff2e;--gold:#5b8cff">${prog(f)}</div><p style="color:#b9b9c0">${isDone(f) ? 'Closed' : 'Closing'} ${esc(nice(f.closeDate))}</p></div>
  ${f.update ? `<div class="card"><h2>Latest update</h2><p>${esc(f.update)}</p></div>` : ''}${label('Documents')}${docList(all('docs').filter(d => d.file === f.id && d.shared), false)}
  <div class="card"><h2>Wiring money?</h2><p>Call (832) 957-1487 first to verify the instructions. Never rely on a number from an email.</p></div>${btn('update', 'Write an update for this file', 'pill wide', `data-id="${esc(f.id)}"`)}<p class="note small mute" style="margin-top:16px">Client logins are not available yet.</p>`; };
V.more = () => page('More') + `<div class="list">${li('wires', 'Wires')}${li('reports', 'Reports')}${li('commissions', 'Commissions')}${li('portal', 'Client portal')}${li('policies', 'Policies')}${li('settings', 'Settings')}</div>`;
V.settings = () => page('Settings', wide.matches ? {} : { back: ['more', 'More'] }) + label('Business') + `<div class="list"><button type="button" class="li" data-act="settings"><span><b>Office settings</b><span class="small mute">Revenue goal, premium share and reminder timing</span></span><i aria-hidden="true">&rsaquo;</i></button></div>` + (isOwner() ? label('Team') + `<div class="list">${li('users', 'Users', 'Add people and set their role', raw('users').filter(u => u.active).length)}${li('roles', 'Roles and permissions', 'Choose what each role can see and do')}</div>` : '') + label('Your data') + `<div class="list"><button type="button" class="li" data-act="import"><span><b>Import from Qualia</b><span class="small mute">Bring in files from a CSV report</span></span><i aria-hidden="true">&rsaquo;</i></button>${downloads ? '<button type="button" class="li" data-act="csvfiles"><span><b>Export all files</b><span class="small mute">Download as CSV</span></span><i aria-hidden="true">&rsaquo;</i></button>' : ''}${mode === 'live' && COLS.some(c => all(c).some(x => x.sample)) ? '<button type="button" class="li" data-act="unsample"><span><b>Remove sample data</b></span></button>' : ''}</div>` + superCard();
const superCard = () => { if (!isSuper()) return ''; const row = (a, t, x, k = '') => `<button type="button" class="li" data-act="${a}"><span><b class="${k}">${t}</b><span class="small mute">${x}</span></span><i aria-hidden="true">&rsaquo;</i></button>`;
  return label('Super admin') + (setting('realSince', '') ? `<div class="card mute">Using real data since ${esc(nice(setting('realSince')))}. Deleting everything is turned off.</div>` : `<div class="list">${DEMO ? row('restart', 'Start over', 'Bring back the sample records') : ''}${DEMO ? '' : row('golive', 'Start using real data', 'Turns off the delete below for good')}${row('wipe', 'Delete all data', 'Empty the office after testing', 'bad')}</div>`); };

/* ---------- desktop pages (1000px and wider); any page not here uses the phone layout ---------- */
const wide = matchMedia('(min-width:1000px)');
wide.addEventListener('change', () => draw());
const D = {}, sorts = { closings: [4, 1], clients: [4, 1], sync: [3, 1] };
const cell = (t, v = t, k = '') => ({ h: esc(t), v, k }), two = (a, b, v = a) => ({ h: `<b>${esc(a)}</b><span class="small mute">${esc(b)}</span>`, v }), money = c => cell(usd(c), c, 'num'), day = s => cell(s ? short(s) : 'Not set', s || '9999', 'num');
const chip = (t, k = '') => ({ h: `<span class="chip ${k}">${esc(t)}</span>`, v: t });
/* rows: { attrs, c: cells }. The first cell holds a real button, so the row also works from the keyboard. */
function table(name, cols, rows, none) {
  if (!rows.length) return `<div class="card mute">${esc(none)}</div>`;
  const s = sorts[name]; if (s) rows.sort((a, b) => { const x = a.c[s[0]].v, y = b.c[s[0]].v; return s[1] * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))); });
  const right = cols.map((_, i) => (rows[0].c[i].k || '').startsWith('num'));
  return `<div class="card tw"><table><thead><tr>${cols.map((c, i) => `<th class="${right[i] ? 'num' : ''}"${s && s[0] === i ? ` aria-sort="${s[1] > 0 ? 'ascending' : 'descending'}"` : ''}>${s ? `<button type="button" id="so-${name}-${i}" data-act="sort" data-t="${name}" data-i="${i}">${esc(c)}${s[0] === i ? (s[1] > 0 ? ' &uarr;' : ' &darr;') : ''}</button>` : esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr${r.a ? ` class="hit" ${r.a}` : ''}>${r.c.map((x, i) => `<td class="${x.k || ''}">${i === 0 && r.a ? `<button type="button" class="cellb">${x.h}</button>` : x.h}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const goTo = h => `data-act="go" data-to="${esc(h)}"`;
const bar = (search, right) => `<div class="bar">${search}${right}</div>`;
const facts = rows => `<dl>${rows.filter(x => x[1]).map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

const seeRev = () => level('reports') > 0, seeMoney = () => level('money') > 0;
D.home = () => {
  if (!all('files').length && !all('accounts').length && !all('contacts').length) return V.home();
  const m = today().slice(0, 7), F = all('files'), done = F.filter(isDone), open = F.filter(isOpen), goal = setting('goal', 0), al = alerts();
  const months = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); const k = iso(d).slice(0, 7); return [d.toLocaleDateString('en-US', { month: 'short' }), sum(done.filter(f => f.closeDate?.startsWith(k)), revenue)]; });
  const max = Math.max(...months.map(x => x[1]), 1), rev = months[5][1], st = (v, l, to) => `<button type="button" class="card stat" ${goTo(to)}><span class="mute">${esc(l)}</span><b>${esc(v)}</b></button>`;
  return page('Home', { sub: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), act: btn('new', 'New file', 'pill go', 'data-col="files"') }) +
    `<div class="g-home${seeRev() ? '' : ' solo'}">${seeRev() ? '' : '<!--'}<div class="card"><p class="mute">Revenue this month</p><p class="big">${usd0(rev)}</p>${goal ? `<p class="mute">${Math.round(rev / goal * 100)}% of your ${usd0(goal)} goal</p>` : ''}<div class="bars">${months.map(([l, v], i) => `<div class="${i === 5 ? 'now' : ''}">${v ? usd0(v) : ''}<i style="height:${Math.round(v / max * 130)}px"></i>${esc(l)}</div>`).join('')}</div></div>${seeRev() ? '' : '-->'}
    <div class="stats">${st(open.length, 'Open files', 'closings')}${st(done.filter(f => f.closeDate?.startsWith(m)).length, 'Closed this month', seeRev() ? 'report-revenue' : 'closings')}${st(usd0(sum(all('accounts').filter(a => a.kind === 'Escrow'), a => book(a))), 'Held in escrow', seeRev() && seeMoney() ? 'report-escrow' : 'accounting')}</div></div>
    <div class="g-2"><div>${label('Next closings', btn('go', 'See all', 'link', 'data-to="closings"'))}${list(open.filter(f => f.closeDate).sort(byDate('closeDate')).slice(0, 4).map(fileLi), 'No closing dates are set.')}</div><div>${label('Needs attention', al.length > 4 ? btn('go', `See all ${al.length}`, 'link', 'data-to="attention"') : '')}${list(al.slice(0, 4).map(([t, h, s]) => li(h, t, s)), 'Nothing is waiting on you.')}</div></div>`;
};

D.closings = () => {
  const q = ui.q.toLowerCase(), L = all('files').filter(f => (q || (ui.fstage === 'open' ? isOpen(f) : ui.fstage === 'closed' ? isDone(f) : true)) && (!q || [f.num, f.ext, f.address, f.buyer, f.seller, f.lender, f.officer].join(' ').toLowerCase().includes(q)));
  return page('Closings', { act: btn('new', 'New file', 'pill go', 'data-col="files"') }) + (lastImport ? `<p class="note small" role="status">Import finished. ${esc(lastImport)}</p>` : '') +
    bar(`<input id="q" data-ui="q" type="search" placeholder="Search address, name or file number" aria-label="Search files" value="${esc(ui.q)}">`, seg('fstage', [['open', 'Open'], ['closed', 'Closed'], ['all', 'All']])) +
    table('closings', ['Property', 'Buyer', 'Stage', 'Officer', 'Closing', ...(seeRev() ? ['Revenue'] : [])], L.map(f => ({ a: goTo('file-' + f.id), c: [two(f.address.split(',')[0], f.num), cell(f.buyer), { ...chip(f.cancelled ? 'Cancelled' : STAGES[f.stage], f.stage === 3 && !f.cancelled ? 'on' : ''), v: f.cancelled ? 9 : f.stage }, cell(f.officer || ''), day(f.closeDate), ...(seeRev() ? [money(revenue(f))] : [])] })), 'No files here.');
};

const FTABS = [['checklist', 'Journey'], ['title', 'Title'], ['lender', 'Lender'], ['people', 'People'], ['dates', 'Dates'], ['money', 'Escrow'], ['documents', 'Documents'], ['activity', 'Activity'], ['details', 'Details']];
D.file = (id, sub) => {
  const f = S.files[id]; if (!f) return gone('closings', 'Closings'); f.id = id; sub = FTABS.some(x => x[0] === sub) ? sub : 'checklist';
  const at = `data-id="${esc(id)}"`, docs = all('docs').filter(d => d.file === id), mine = c => all(c).filter(x => x.file === id), Q = mine('reqs').sort((a, b) => a.done - b.done || byDate('due')(a, b)), oq = Q.filter(q => !q.done).length, why = f.cancelled || f.stage > 4 ? '' : blocked(id, f.stage + 1); let body = '';
  const top = (t, b) => `<div class="bar"><p class="mute">${esc(t)}</p>${b}</div>`, add = (col, l) => btn('new', l, 'pill go', `data-col="${col}" data-file="${esc(id)}"`);
  if (sub === 'title') body = top(Q.length ? (oq ? `${oq} to resolve before clear to close` : 'Everything is resolved') : 'Requirements and exceptions from the title commitment', add('reqs', 'Add item')) + (Q.length ? `<div class="list">${Q.map(q => `<div class="li"><input type="checkbox" id="q-${esc(q.id)}" aria-label="Resolved: ${esc(q.text)}" data-act="req" data-id="${esc(q.id)}"${q.done ? ' checked' : ''}><button type="button" class="grow" data-act="edit" data-col="reqs" data-id="${esc(q.id)}"><b class="${q.done ? 'mute' : ''}">${esc(q.text)}</b><span class="small mute">${esc([q.kind, q.who].filter(Boolean).join(', '))}</span></button><span class="r small num ${!q.done && q.due && q.due < today() ? 'bad' : 'mute'}">${q.done ? 'Resolved ' + esc(short(q.doneOn)) : q.due ? 'Due ' + esc(short(q.due)) : ''}</span></div>`).join('')}</div>` : '<div class="card mute">No title items yet. Add them when the commitment arrives.</div>');
  if (sub === 'lender') { const C = conds(id).sort((a, b) => (a.n || 0) - (b.n || 0)), l = lenderOf(f), stop = f.tasks?.funded ? '' : lenderStop(id, 'funded');
    body = top(C.length ? `${C.filter(c => c.done).length} of ${C.length} instructions complete` : 'This lender’s closing and funding instructions', `<div class="acts2">${btn('loan', 'Loan details', 'pill', at)}${C.length ? btn('addconds', 'Add items', 'pill go', at) : ''}</div>`) +
      `<div class="card strip">${[['Lender', f.lender || 'Not set'], ['Loan number', f.loanNo], ['Good through', f.instrExpire ? short(f.instrExpire) : ''], ['Funding cutoff', l?.cutoff], ['Return package', l?.ret]].filter(x => x[1]).map(([a, b]) => `<div><span class="small mute">${a}</span><p>${esc(b)}</p></div>`).join('')}</div>` +
      (f.instrNote ? `<div class="card"><h2>Special instructions</h2><p>${esc(f.instrNote)}</p></div>` : '') +
      (!C.length ? `<div class="card"><p style="margin-bottom:16px">${l ? `${esc(l.name)} has ${LPH.reduce((n, [p]) => n + lines(l[p]).length, 0)} standard instructions on file. Add them, then add anything special to this loan.` : f.lender ? `There is no profile for ${esc(f.lender)} yet. Create one and every future file can use it.` : 'Add the lender under Loan details first.'}</p><div class="acts2">${l ? btn('applylender', 'Use standard instructions', 'pill go', at) : f.lender ? btn('new', 'Create lender profile', 'pill go', `data-col="lenders" data-name="${esc(f.lender)}"`) : ''}${btn('addconds', 'Add items by hand', 'pill', at)}</div></div>` :
      `<div class="card authc"><div><span class="small mute">Funding authorization</span><p class="mid" style="font-size:21px">${f.authNo ? esc(f.authNo) : 'Not received'}</p><span class="small ${f.authNo ? 'mute' : ''}">${f.authNo ? esc(`${f.authBy}, ${short(f.authDate)} at ${f.authTime}`) : esc(stop || l?.how || '')}</span></div>${f.tasks?.funded ? '<span class="chip on">Funded</span>' : btn('auth', f.authNo ? 'Edit' : 'Record authorization', f.authNo ? 'pill' : 'pill go', at + (stop && !/authorization/.test(stop) ? ' disabled' : ''))}</div>` +
      LPH.map(([p, t]) => { const L = C.filter(c => c.phase === p); return L.length ? label(t, `<span class="small mute">${L.filter(c => c.done).length} of ${L.length}</span>`) + `<div class="list">${L.map(c => `<div class="li"><input type="checkbox" id="n-${esc(c.id)}" aria-label="Done: ${esc(c.text)}" data-act="cond" data-id="${esc(c.id)}"${c.done ? ' checked' : ''}><button type="button" class="grow ${c.done ? 'mute' : ''}" data-act="edit" data-col="conds" data-id="${esc(c.id)}">${esc(c.text)}</button><span class="r small mute num">${c.done ? esc(short(c.doneOn)) : c.std ? '' : 'This loan'}</span></div>`).join('')}</div>` : ''; }).join('')); }
  if (sub === 'dates') { const L = Object.keys(DATES).filter(k => f[k]).sort((a, b) => f[a].localeCompare(f[b])); body = top('Reminders are ready to send ' + leads().map(n => n === 1 ? '1 day' : n + ' days').join(' and ') + ' before', `<div class="acts2">${btn('dates', 'Edit dates', 'pill', at)}${L.length ? btn('senddates', 'Send dates to client', 'pill go', at) : ''}</div>`) + `<div class="list">${L.map(k => `<div class="li"><span><b>${esc(DATES[k])}</b><span class="small mute">${esc(people4(f, k).map(p => p.name).join(', ') || 'No one to remind yet')}</span></span><span class="r"><span class="num">${esc(short(f[k]))}</span><br><span class="small mute">${f[k] < today() ? 'Passed' : esc(inDays(f[k]).replace(/^./, c => c.toUpperCase()))}</span></span>${f[k] >= today() && isOpen(f) ? btn('remind', 'Remind', 'pill', `${at} data-k="${k}" aria-label="Remind: ${esc(DATES[k])}"`) : '<span class="nor"></span>'}</div>`).join('')}</div>`; }
  if (sub === 'people') { const P = mine('parties'); body = top(P.length ? `${P.length} on this file` : 'Everyone involved in this closing', add('parties', 'Add person')) + (P.length ? `<div class="g-2">${P.map(p => `<button type="button" class="card person" data-act="edit" data-col="parties" data-id="${esc(p.id)}"><span class="small mute">${esc(p.role)}</span><b>${esc(p.name)}</b>${p.company ? `<span>${esc(p.company)}</span>` : ''}<span class="mute small">${[p.phone, p.email].filter(Boolean).map(esc).join('<br>')}</span>${(n => n > 1 ? `<span class="chip" style="margin-top:8px">${n} transactions</span>` : '')((c => c ? deals(c).length : 0)(all('contacts').find(c => samePerson(p, c))))}</button>`).join('')}</div>` : '<div class="card mute">No one added yet.</div>'); }
  if (sub === 'activity') { const L = mine('log').sort((a, b) => b.at.localeCompare(a.at)); body = top('Calls, decisions and stage changes', add('log', 'Add note')) + (L.length ? `<div class="list">${L.map(x => `<div class="li"><span>${x.auto ? `<span class="mute">${esc(x.text)}</span>` : `<button type="button" class="grow" data-act="edit" data-col="log" data-id="${esc(x.id)}">${esc(x.text)}</button>`}</span><span class="r small mute num">${x.by ? esc(x.by) + ', ' : ''}${esc(short(x.at.slice(0, 10)))}</span></div>`).join('')}</div>` : '<div class="card mute">Nothing logged yet.</div>'); }
  if (sub === 'checklist') {
    const cur = nowStep(f), open = ui.step === '-' ? '' : ui.step || JOURNEY[cur]?.[0], box = k => { const v = f.tasks?.[k]; return `<label class="sub"><input type="checkbox" id="t-${k}" data-act="task" ${at} data-k="${k}"${v ? ' checked' : ''}><span class="${v ? 'mute' : ''}">${esc(TASKS[k])}</span></label>${v === 'na' ? '<span class="small mute">Not needed</span>' : v ? `<span class="small mute num">${typeof v === 'string' ? esc(short(v)) : ''}</span>` : OPTIONAL.includes(k) ? btn('task', 'Not needed', 'link small', `${at} data-k="${k}" data-na="1" aria-label="Not needed: ${esc(TASKS[k])}"`) : ''}`; };
    body = top(cur < 0 ? 'Every step is complete' : `Step ${cur + 1} of ${JOURNEY.length}`, btn('client', 'See client view', 'pill', at)) + (touchable(f) ? `<div class="card authc"><div><span class="small mute">Weekly touch point</span><p class="mid ${touchLate(f) ? 'bad' : ''}" style="font-size:21px">${touchLate(f) ? 'Overdue' : touchDue(f) ? `Due ${esc(longDay(friday()).split(',')[0])} at noon` : 'Done this week'}</p><span class="small mute">Last contact ${esc(short(lastTouch(f)))}</span></div><div class="acts2">${btn('call', 'Log call', 'pill', at)}${btn('touch', 'Write update', touchDue(f) ? 'pill go' : 'pill', at)}</div></div>` : '') + `<ol class="card steps">${JOURNEY.map((x, i) => { const st = stepOf(f, x), o = open === x[0]; return `<li class="${st.all ? 'done' : i === cur ? 'now' : ''}"><button type="button" id="st-${x[0]}" class="sth" data-act="step" data-k="${x[0]}" aria-expanded="${o}"><span class="dot">${st.all ? '&#10003;' : i + 1}</span><b>${esc(x[1])}</b><span class="small mute num">${st.na ? 'Not needed' : st.all ? esc(st.on ? short(st.on) : 'Done') : st.keys.length > 1 ? `${st.done} of ${st.keys.length}` : ''}</span></button>${o ? `<div class="subs">${st.keys.map(k => `<div>${box(k)}</div>`).join('')}${(p => p ? `<div>${btn('go', 'Policy: ' + p[1], 'link small', `data-to="policies-${p[0]}"`)}</div>` : '')(POL.find(p => p[0] === STEP_POLICY[x[0]]))}</div>` : ''}</li>`; }).join('')}</ol>`;
  }
  if (sub === 'money') body = `<div class="bar"><p><span class="mute">Held for this file</span> <b class="${held(id) < 0 ? 'bad' : ''}" style="font-size:22px;margin-inline-start:8px">${usd(held(id))}</b></p><div class="acts2">${btn('wirenew', 'Request a wire', 'pill', `data-file="${esc(id)}"`)}${btn('new', 'Add transaction', 'pill go', `data-col="txns" data-file="${esc(id)}"`)}</div></div>` + table('', ['Payee', 'Category', 'Client sees', 'Date', 'Amount'], all('txns').filter(t => t.file === id && S.accounts[t.account]?.kind === 'Escrow').sort((x, y) => y.date.localeCompare(x.date)).map(t => ({ a: `data-act="edit" data-col="txns" data-id="${esc(t.id)}"`, c: [cell(t.payee), cell(t.cat), cell(SEE_NAME[seenBy(t)], '', seenBy(t) === 'none' ? 'mute' : ''), day(t.date), money(t.amt)] })), 'No escrow activity yet.');
  if (sub === 'documents') body = docList(docs, true) + (assets ? btn('pick', 'Upload documents', 'pill go', at) : '<p class="note small mute">Uploads turn on when the app goes live.</p>');
  if (sub === 'details') body = `<div class="g-2"><div class="card"><h2>Property</h2>${facts([['Type', f.type], ['County', f.county], ['Sales price', f.price ? usd0(f.price) : ''], ['Loan', f.loan ? usd0(f.loan) : ''], ['Opened', nice(f.openDate)], ['Title software no.', f.ext]])}</div><div class="card"><h2>People</h2>${facts([['Buyer', f.buyer], ['Seller', f.seller], ['Lender', f.lender], ['Loan number', f.loanNo], ['Underwriter', f.under], ['Sent by', nameOf('contacts', f.source)], ['Business development', nameOf('reps', f.rep)]])}</div></div>${f.notes ? `<div class="card"><h2>Notes</h2><p>${esc(f.notes)}</p></div>` : ''}`;
  return page(f.address.split(',')[0], { back: ['closings', 'Closings'], sub: [f.address.split(',').slice(1).join(',').trim(), f.num].filter(Boolean).join(', '), act: btn('edit', 'Edit file', 'pill', `data-col="files" ${at}`) }) +
    `<div class="g-side"><aside><div class="card"><p class="mute">Stage</p><p class="mid">${esc(f.cancelled ? 'Cancelled' : STAGES[f.stage])}</p>${f.cancelled ? '' : prog(f)}${f.stage < 5 && !f.cancelled ? btn('stage', 'Move to ' + STAGES[f.stage + 1].toLowerCase(), 'pill go wide', `${at} data-n="${f.stage + 1}" style="margin-top:14px"${why ? ' disabled' : ''}`) : ''}${why ? `<p class="small" style="margin-top:10px">${esc(why)}</p>` : ''}${f.stage && !f.cancelled ? btn('stage', 'Back a step', 'link small', `${at} data-n="${f.stage - 1}" style="margin-top:6px"`) : ''}</div>
    <div class="card">${facts([[isDone(f) ? 'Closed' : 'Closing', short(f.closeDate) + (isOpen(f) && f.closeDate ? ', ' + inDays(f.closeDate) : '')], ['Next date', (k => k ? `${DATES[k]}, ${short(f[k])}` : '')(isOpen(f) && Object.keys(DATES).filter(k => k !== 'closeDate' && f[k] >= today()).sort((a, b) => f[a].localeCompare(f[b]))[0])], ['Officer', f.officer], ['Escrow held', seeMoney() ? usd0(held(id)) : ''], ['Our revenue', seeRev() ? usd0(revenue(f)) : ''], ['Qualia', f.syncedOn ? 'Updated ' + short(f.syncedOn) : 'Not updated yet']])}${isOpen(f) ? btn('qualia', 'Update from Qualia', 'link small', at) : ''}</div></aside>
    <div><div class="tabs">${FTABS.filter(x => x[0] !== 'lender' || f.loan || f.lender).map(([k, l]) => `<button type="button" id="tab-${k}" ${goTo(`file-${id}-${k}`)} data-keep="1"${k === sub ? ' aria-current="true"' : ''}>${l}${k === 'checklist' ? ` <span class="mute">${JOURNEY.filter(x => stepOf(f, x).all).length}/${JOURNEY.length}</span>` : k === 'lender' && hasLoan(f) && conds(id).some(c => !c.done) ? ` <span class="mute">${conds(id).filter(c => !c.done).length}</span>` : k === 'title' && oq ? ` <span class="mute">${oq}</span>` : k === 'documents' && docs.length ? ` <span class="mute">${docs.length}</span>` : ''}</button>`).join('')}</div>${body}</div></div>`;
};

V.sync = () => { const F = all('files').filter(isOpen), n = F.filter(needsSync).length, lab = k => k === 'ext' ? 'Qualia file number' : QF.find(x => x[0] === k)[1].toLowerCase(), cap = t => t.replace(/^./, c => c.toUpperCase());
  return page('Qualia updates', { sub: n ? `${n} of ${F.length} open files need attention` : 'Every open file is up to date', act: btn('import', 'Import a Qualia report', 'pill go') }) + (lastImport ? `<p class="note small" role="status">Import finished. ${esc(lastImport)}</p>` : '') + table('sync', ['Property', 'To add from Qualia', 'Escrow check', 'Last updated'], F.map(f => { const m = missing(f), g = balGap(f); return { a: `data-act="qualia" data-id="${esc(f.id)}"`, c: [two(addr(f), f.ext ? 'Qualia ' + f.ext : 'No Qualia number yet'), m.length ? cell(cap(m.slice(0, 2).map(lab).join(', ')) + (m.length > 2 ? ` and ${m.length - 2} more` : ''), -m.length) : cell('Nothing', 0, 'mute'), g === null ? cell('Not compared yet', 1, 'mute') : g ? { ...cell(level('money') ? `Off by ${usd(Math.abs(g))}` : 'Does not match', 0, 'bad') } : cell('Matches', 2, 'good'), { ...day(f.syncedOn), h: f.syncedOn ? esc(short(f.syncedOn)) : 'Never', v: f.syncedOn || '0', k: 'num' + (stale(f) ? ' bad' : '') }] }; }), 'No open files.') + '<p class="note small mute">Enter title and escrow details in Qualia first, then update them here. Clients, commissions, reminders and the client journey live only in this app.</p>'; };
/* ---------- two-person wires ----------
   One person requests a wire after a call-back, a different person approves it, then it can be recorded as sent. */
const W_NAME = { waiting: 'Waiting for approval', approved: 'Approved, ready to send', sent: 'Sent', refused: 'Refused', cancelled: 'Cancelled' };
const SOURCES = ['Company website', 'Signed contract or file', 'In person', 'Earlier verified closing'];
const wireRoom = (file, not) => held(file) - sum(raw('wires').filter(w => w.file === file && w.id !== not && ['waiting', 'approved'].includes(w.status)), w => w.amt);
const wiresFor = () => all('wires').filter(w => (w.status === 'waiting' && mayApprove() && w.byId !== me().id) || (w.status === 'approved' && level('money') > 1));
const wireOps = {
  save: async (id, d) => { const o = S.wires[id]; await put('wires', id, { ...d, status: 'waiting', byId: me().id, by: me().name, at: stamp() }); await note(d.file, `${o ? 'Wire corrected, needs approval again' : 'Wire requested'}: ${usd(d.amt)} to ${d.payee}`); },
  decide: async (id, ok, last4, why) => { const w = S.wires[id]; if (w.byId === me().id) throw Error('Someone else must approve a wire you requested.'); if (ok && last4 !== w.last4) throw Error('Those digits do not match the request. Stop and check the instructions.'); if (ok && w.amt > wireRoom(w.file, id)) throw Error('The file does not have enough money for this wire, counting other open wires.'); await patch('wires', id, { status: ok ? 'approved' : 'refused', okId: me().id, okBy: me().name, okAt: stamp(), why }); await note(w.file, `Wire ${ok ? 'approved' : 'refused'}: ${usd(w.amt)} to ${w.payee}`); },
  sent: async (id, v, t) => { const w = S.wires[id]; if (held(w.file) < w.amt) throw Error('This would overdraw the file in escrow.'); await put('txns', t, { account: w.account, file: w.file, date: v.date, amt: -w.amt, payee: w.payee, cat: w.cat, how: 'Wire', ref: v.ref, wire: id, cleared: false }); await patch('wires', id, { status: 'sent', ref: v.ref, sentOn: v.date, sentBy: me().name, sentAt: stamp(), txn: t }); await note(w.file, `Wire sent: ${usd(w.amt)} to ${w.payee}`); },
  cancel: async id => { const w = S.wires[id]; await patch('wires', id, { status: 'cancelled', endBy: me().name, endAt: stamp() }); await note(w.file, `Wire cancelled: ${usd(w.amt)} to ${w.payee}`); }
};
const wops = () => LIVE ? LIVE.ops.wire : wireOps;
function wireForm(id, file) {
  const o = id ? S.wires[id] : null, E = raw('accounts').filter(a => a.kind === 'Escrow'); if (!E.length) return toast('Add an escrow account first.');
  show(o ? 'Correct this wire' : 'Request a wire', [['file', 'File', fileOpts()], ['account', 'Pay from', E.map(a => [a.id, a.name])], ['amt', 'Amount', 'money', 1], ['cat', 'Category', ['Payoff', 'Seller proceeds', 'Agent commissions', 'Taxes', 'Recording fees', 'Earnest money', 'Buyer funds', 'Loan proceeds', 'Title premium and fees', 'Other escrow']], ['payee', 'Who receives it', 'text', 1], ['bank', 'Receiving bank', 'text', 1], ['last4', 'Last four digits of their account', 'last4', 1], ['numberSource', 'Where the phone number came from', SOURCES], ['calledWho', 'Who you spoke with', 'text', 1], ['calledNumber', 'Number you called', 'tel', 1], ['note', 'Note, never full account numbers', 'text', 0, 1], ['called', 'I called that number and they read back these details', 'check']], { file, ...o, called: false }, async v => {
    if (!v.file) throw Error('Choose the file this wire belongs to.'); if (!(v.amt > 0)) throw Error('Enter an amount above zero.'); if (!/^\d{4}$/.test(v.last4)) throw Error('Enter only the last four digits of the account.');
    if (!v.called) throw Error('Call to confirm these details before requesting the wire.'); if (o && o.file !== v.file) throw Error('A wire cannot move to another file.');
    if ([v.payee, v.bank, v.calledWho, v.note].some(x => /\d{8,}/.test(x.replace(/[\s-]/g, '')))) throw Error('Do not enter full account or routing numbers here.');
    if (v.amt > wireRoom(v.file, id)) throw Error(`This file has ${usd(Math.max(0, wireRoom(v.file, id)))} available, counting other open wires.`);
    const w = id || newId(); await wops().save(w, v); location.hash = 'wire-' + w; draw();
  });
}
const wireLi = w => li('wire-' + w.id, `${usd(w.amt)} to ${w.payee}`, [S.files[w.file] && addr(S.files[w.file]), w.status === 'waiting' ? 'requested by ' + w.by : w.status === 'approved' ? 'approved by ' + w.okBy : ''].filter(Boolean).join(', '), ['sent', 'refused', 'cancelled'].includes(w.status) ? W_NAME[w.status] : '', short((w.sentAt || w.endAt || w.okAt || w.at).slice(0, 10)));
V.wires = () => { const W = all('wires').sort((a, b) => b.at.localeCompare(a.at)), g = x => W.filter(w => x.includes(w.status)); return page('Wires', { back: ['more', 'More'], sub: 'One person requests, another approves', act: btn('wirenew', 'Request a wire', 'pill go') }) + label('Waiting for approval') + list(g(['waiting']).map(wireLi), 'Nothing is waiting.') + label('Approved, ready to send') + list(g(['approved']).map(wireLi), 'Nothing is ready to send.') + label('Finished') + list(g(['sent', 'refused', 'cancelled']).slice(0, 25).map(wireLi), 'No finished wires yet.'); };
V.wire = id => { const w = S.wires[id]; if (!w) return gone('wires', 'Wires'); const f = S.files[w.file], at = `data-id="${esc(id)}"`, open = ['waiting', 'approved', 'refused'].includes(w.status), mine_ = w.byId === me().id;
  const act = w.status === 'waiting' ? (mine_ ? '<p class="small" style="margin-top:12px">Someone else must approve a wire you requested.</p>' : !mayApprove() ? '<p class="small" style="margin-top:12px">Waiting for someone who can approve wires.</p>' : `<div style="display:grid;gap:10px;margin-top:16px">${btn('wireok', 'Approve', 'pill go wide', at)}${btn('wireno', 'Refuse', 'pill wide', at)}</div>`) : w.status === 'approved' ? `<div style="margin-top:16px">${btn('wiresent', 'Record as sent', 'pill go wide', at)}</div>` : w.status === 'refused' ? `<p style="margin-top:12px">${esc(w.why)}</p>` : '';
  const step = (t, who, when) => when ? flat(t, who, `${short(when.slice(0, 10))}, ${when.slice(11)}`) : '';
  return page(`Wire to ${w.payee}`, { back: ['wires', 'Wires'], sub: f ? `${addr(f)}, ${f.num}` : '', act: open ? `<div class="acts2">${btn('wirecancel', 'Cancel wire', 'pill', at)}${btn('wireedit', 'Correct it', 'pill', at)}</div>` : '' }) + `<div class="g-side"><aside><div class="card"><p class="mute">${esc(W_NAME[w.status])}</p><p class="mid">${usd(w.amt)}</p>${act}</div>${f ? `<div class="card">${facts([['Held for file', usd(held(w.file))], ['Left after this', w.status === 'sent' ? '' : usd(held(w.file) - w.amt)]])}${btn('go', 'Open file', 'link small', `data-to="file-${esc(w.file)}"`)}</div>` : ''}</aside><div><div class="card"><h2>Where it goes</h2>${facts([['Receives it', w.payee], ['Bank', w.bank], ['Account ending', w.last4], ['Category', w.cat], ['Paid from', nameOf('accounts', w.account)], ['Bank confirmation', w.ref], ['Note', w.note]])}</div><div class="card"><h2>Phone verification</h2>${facts([['Spoke with', w.calledWho], ['Number called', w.calledNumber], ['Number came from', w.numberSource]])}</div>${label('Record')}<div class="list">${step('Requested and verified', w.by, w.at)}${step(w.status === 'refused' ? 'Refused' : 'Approved', w.okBy, w.okAt)}${step('Sent', w.sentBy, w.sentAt)}${step('Cancelled', w.endBy, w.endAt)}</div></div></div>`; };
D.wires = V.wires; D.wire = V.wire;

/* ---------- bookkeeping ---------- */
const BTABS = [['books', 'Overview'], ['accounting', 'Bank accounts'], ['bills', 'Bills'], ['vendors', 'Vendors'], ['cats', 'Categories']];
const btabs = c => !level('books') ? '' : `<div class="tabs">${BTABS.map(([k, l]) => `<button type="button" id="bt-${k}" ${goTo(k)}${k === c ? ' aria-current="true"' : ''}>${l}</button>`).join('')}</div>`;
const closedOn = () => setting('closedThrough', '');
const lastRecon = id => raw('recons').filter(r => r.account === id).sort((a, b) => b.date.localeCompare(a.date))[0];
const monthEnd = () => { const d = parse(today()); d.setDate(0); return iso(d); };
const nextDue = b => { const n = { month: 1, quarter: 3, year: 12 }[b.repeat], d = b.dueDay || +b.due.slice(8), x = parse(b.due.slice(0, 8) + '01'); x.setMonth(x.getMonth() + n + 1, 0); x.setDate(Math.min(d, x.getDate())); return iso(x); };
V.books = () => {
  const T = opTx().filter(t => t.cat !== 'Transfer'), m = today().slice(0, 7), io = k => { const X = T.filter(t => t.date.startsWith(k)); return [sum(X.filter(t => t.amt > 0), t => t.amt), -sum(X.filter(t => t.amt < 0), t => t.amt)]; };
  const M = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return [d.toLocaleDateString('en-US', { month: 'short' }), ...io(iso(d).slice(0, 7))]; }), max = Math.max(...M.flatMap(x => [x[1], x[2]]), 1), [inn, out] = io(m);
  const B = all('bills').filter(b => !b.txn).sort(byDate('due')), late = B.filter(b => b.due < today()), todo = [];
  if (late.length) todo.push(li('bills', `${late.length} overdue ${late.length === 1 ? 'bill' : 'bills'}`, usd(sum(late, b => b.amt))));
  for (const a of all('accounts')) { const r = lastRecon(a.id); if ((!r || r.date < monthEnd()) && (a.opening || raw('txns').some(t => t.account === a.id && t.date <= monthEnd()))) todo.push(li('recon-' + a.id, `Reconcile ${a.name}`, r ? 'Last done through ' + short(r.date) : 'Never reconciled')); }
  const st = (l, v, s, to) => `<button type="button" class="card stat" ${to}><span class="mute">${esc(l)}</span><b>${esc(v)}</b><span class="small mute">${esc(s)}</span></button>`;
  return page('Accounting', { act: `<div class="acts2">${btn('new', 'New bill', 'pill', 'data-col="bills"')}${btn('new', 'Add transaction', 'pill go', 'data-col="txns"')}</div>` }) + btabs('books') +
    `<div class="g-home"><div class="card"><p class="mute">Net this month</p><p class="big">${usd0(inn - out)}</p><p class="mute">${usd0(inn)} in, ${usd0(out)} out</p><div class="bars pair">${M.map(([l, a, b], i) => `<div class="${i === 5 ? 'now' : ''}" title="${esc(l)}: ${usd0(a)} in, ${usd0(b)} out"><span><i class="in" style="height:${Math.round(a / max * 130)}px"></i><i style="height:${Math.round(b / max * 130)}px"></i></span>${esc(l)}</div>`).join('')}</div><p class="small mute key"><i class="in"></i>In <i></i>Out</p></div>
    <div class="stats">${st('Operating cash', usd0(sum(all('accounts').filter(a => a.kind === 'Operating'), a => book(a))), 'Company money only', goTo('accounting'))}${st('Bills to pay', usd0(sum(B, b => b.amt)), B.length ? `${B.length} unpaid` : 'All paid', goTo('bills'))}${st('Books closed', closedOn() ? short(closedOn()) : 'Not yet', closedOn() ? 'Earlier entries are locked' : 'Close a month when it is reconciled', 'data-act="closebooks"')}</div></div>
    <div class="g-2 lined"><div>${label('To do', btn('go', 'Reports', 'link', 'data-to="reports"'))}${list(todo.slice(0, 5), 'Everything is up to date.')}</div><div>${label('Next bills', btn('go', 'See all', 'link', 'data-to="bills"'))}${list(B.slice(0, 5).map(b => li('bills', nameOf('vendors', b.vendor), b.cat, usd(b.amt), 'Due ' + short(b.due))), 'No unpaid bills.')}</div></div>`;
};
V.bills = () => { const L = all('bills').filter(b => ui.bills === 'all' || (ui.bills === 'paid') === !!b.txn).sort((a, b) => ui.bills === 'open' ? a.due.localeCompare(b.due) : b.due.localeCompare(a.due));
  return page('Bills', { sub: `${usd(sum(all('bills').filter(b => !b.txn), b => b.amt))} to pay`, act: btn('new', 'New bill', 'pill go', 'data-col="bills"') }) + btabs('bills') + bar('<span></span>', seg('bills', [['open', 'To pay'], ['paid', 'Paid'], ['all', 'All']])) + table('', ['Vendor', 'Category', 'Due', 'Amount', ''], L.map(b => ({ a: b.txn ? '' : `data-act="edit" data-col="bills" data-id="${esc(b.id)}"`, c: [two(nameOf('vendors', b.vendor), [b.ref && 'Invoice ' + b.ref, b.repeat && { month: 'Every month', quarter: 'Every quarter', year: 'Every year' }[b.repeat]].filter(Boolean).join(', ')), cell(b.cat), { ...day(b.due), k: 'num' + (!b.txn && b.due < today() ? ' bad' : '') }, money(b.amt), { h: b.txn ? `<span class="small mute">Paid ${esc(short(b.paidOn))}</span> ${btn('unpaybill', 'Undo', 'link small', `data-id="${esc(b.id)}"`)}` : btn('paybill', 'Pay', 'pill', `data-id="${esc(b.id)}" aria-label="Pay ${esc(nameOf('vendors', b.vendor))}"`), k: 'num' }] })), ui.bills === 'open' ? 'No bills to pay.' : 'No bills yet.'); };
V.vendors = () => { const y = today().slice(0, 4); return page('Vendors', { act: btn('new', 'New vendor', 'pill go', 'data-col="vendors"') }) + btabs('vendors') + table('', ['Vendor', 'Usual category', '1099', 'Paid this year'], all('vendors').sort((a, b) => a.name.localeCompare(b.name)).map(v => ({ a: goTo('vendor-' + v.id), c: [two(v.name, v.contact || ''), cell(v.cat || ''), v.is1099 ? (v.w9 ? cell('Yes, W-9 on file') : cell('Yes, W-9 missing', 0, 'bad')) : cell('No', 0, 'mute'), money(-sum(paidTo(v).filter(t => t.date.startsWith(y)), t => t.amt))] })), 'Add the companies and people you pay.'); };
V.vendor = id => { const v = S.vendors[id]; if (!v) return gone('vendors', 'Vendors'); v.id = id; const P = paidTo(v).sort((a, b) => b.date.localeCompare(a.date)), y = today().slice(0, 4), B = all('bills').filter(b => b.vendor === id && !b.txn).sort(byDate('due'));
  return page(v.name, { back: ['vendors', 'Vendors'], act: btn('edit', 'Edit', 'pill go', `data-col="vendors" data-id="${esc(id)}"`) }) + `<div class="g-side"><aside><div class="card"><p class="mute">Paid this year</p><p class="mid">${usd(-sum(P.filter(t => t.date.startsWith(y)), t => t.amt))}</p></div><div class="card">${facts([['Contact', v.contact], ['Phone', v.phone], ['Email', v.email], ['Usual category', v.cat], ['1099', v.is1099 ? 'Yes' : 'No'], ['W-9', v.is1099 ? (v.w9 ? 'On file' : 'Missing') : ''], ['Note', v.note]])}</div></aside><div>${B.length ? label('To pay') + list(B.map(b => li('bills', b.cat, 'Due ' + short(b.due), usd(b.amt))), '') : ''}${table('', ['Payments', 'Category', 'How', 'Amount'], P.map(t => ({ c: [cell(short(t.date)), cell(t.cat), cell(t.how || ''), money(-t.amt)] })), 'No payments yet.')}</div></div>`; };
V.cats = () => page('Categories', { act: btn('new', 'New category', 'pill go', 'data-col="cats"') }) + btabs('cats') + '<p class="note mute">Used for operating accounts. Escrow has its own fixed categories.</p>' + `<div class="g-2 lined">${Object.entries(KINDS).map(([k, l]) => { const L = catList().filter(c => c.kind === k).sort((a, b) => b.active - a.active || a.name.localeCompare(b.name)); return L.length ? `<div>${label(l)}<div class="list">${L.map(c => `<${c.sys ? 'div' : 'button type="button"'} class="li"${c.sys ? '' : ` data-act="edit" data-col="cats" data-id="${esc(c.id)}"`}><span class="${c.active ? '' : 'mute'}">${esc(c.name)}</span><span class="r small mute">${c.sys ? 'Built in' : c.active ? '' : 'Off'}</span></${c.sys ? 'div' : 'button'}>`).join('')}</div></div>` : ''; }).join('')}</div>`;

/* reconcile: pick what is on the statement until the difference is zero */
const recState = id => ui.rec?.acct === id ? ui.rec : null, recStart = a => { const r = lastRecon(a.id); return r ? r.bal : a.opening || 0; };
V.recon = id => { const a = S.accounts[id]; if (!a) return gone('accounting', 'Bank accounts'); a.id = id; const w = recState(id), P = raw('recons').filter(r => r.account === id).sort((x, y) => y.date.localeCompare(x.date)), at = `data-id="${esc(id)}"`;
  const past = label('Finished') + (P.length ? `<div class="list">${P.map((r, i) => `<div class="li"><span><b>${esc(nice(r.date))}</b><span class="small mute">${r.count} entries, by ${esc(r.by)}</span></span><span class="r num">${usd(r.bal)}</span>${i ? '' : btn('recundo', 'Undo', 'link small', `data-id="${esc(r.id)}"`)}</div>`).join('')}</div>` : '<div class="card mute">None yet.</div>');
  if (!w) return page(`Reconcile ${a.name}`, { back: ['account-' + id, a.name] }) + `<div class="card"><p style="margin-bottom:16px">Have your bank statement ready. Enter its ending date and balance, then tick off what appears on it.</p><div class="acts2">${btn('stmt', 'Start', 'pill go', at)}${btn('bankimport', 'Match a bank file first', 'pill', at)}</div></div>` + past;
  const T = raw('txns').filter(t => t.account === id && !t.recon && t.date <= w.date).sort((x, y) => x.date.localeCompare(y.date)), on = T.filter(t => w.sel.has(t.id)), diff = recStart(a) + sum(on, t => t.amt) - w.bal, bk = book(a, w.date), files = sum(raw('txns').filter(t => t.account === id && t.file && t.date <= w.date), t => t.amt);
  return page(`Reconcile ${a.name}`, { back: ['account-' + id, a.name], sub: 'Statement of ' + nice(w.date), act: btn('stmt', 'Change statement', 'pill', at) }) + `<div class="g-side"><aside><div class="card"><p class="mute">Difference</p><p class="mid ${diff ? 'bad' : 'good'}">${usd(diff)}</p>${facts([['Started at', usd(recStart(a))], ['Ticked in', usd(sum(on.filter(t => t.amt > 0), t => t.amt))], ['Ticked out', usd(sum(on.filter(t => t.amt < 0), t => t.amt))], ['Statement', usd(w.bal)]])}<button type="button" class="pill go wide" data-act="recfinish" ${at} style="margin-top:14px"${diff ? ' disabled' : ''}>Finish</button></div>${a.kind === 'Escrow' ? `<div class="card"><h2>Three-way check</h2>${facts([['Bank, adjusted', usd(w.bal + sum(T.filter(t => !w.sel.has(t.id)), t => t.amt))], ['Books', usd(bk)], ['All files', usd(files)]])}</div>` : ''}</aside><div>
  <div class="bar"><p class="mute">${on.length} of ${T.length} ticked</p>${T.length ? btn('recall', on.length === T.length ? 'Untick all' : 'Tick all', 'link', at) : ''}</div>${T.length ? `<div class="list">${T.map(t => `<label class="li"><input type="checkbox" id="rc-${esc(t.id)}" data-act="rectick" data-id="${esc(t.id)}"${w.sel.has(t.id) ? ' checked' : ''}><span><b>${esc(t.payee)}</b><span class="small mute">${esc([short(t.date), t.ref, S.files[t.file]?.num].filter(Boolean).join(', '))}</span></span><span class="r num">${usd(t.amt)}</span></label>`).join('')}</div>` : '<div class="card mute">No entries up to this date.</div>'}</div></div>`; };

/* bank file: match what is already in the books, suggest a category for the rest */
const words = s => String(s).toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter(x => x.length > 2 && !['pos', 'ach', 'debit', 'credit', 'card', 'purchase', 'payment', 'the', 'inc', 'llc', 'check', 'online', 'transfer', 'withdrawal', 'deposit'].includes(x));
function guess(desc, amt) {
  const W = words(desc); if (!W.length) return ['', desc];
  const v = raw('vendors').find(x => { const n = words(x.name); return n.length && n.every(y => W.includes(y)); }); if (v && amt < 0) return [v.cat || '', v.name];
  const past = raw('txns').filter(t => S.accounts[t.account]?.kind === 'Operating' && !t.pair && Math.sign(t.amt) === Math.sign(amt) && words(t.payee + ' ' + (t.imp || '').split('|')[2]).some(x => x === W[0])).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (past) return [past.cat, past.payee];
  return [amt < 0 && /service (fee|charge)|bank fee|monthly fee|wire fee|overdraft/i.test(desc) && catNames(['expense']).includes('Bank fees') ? 'Bank fees' : '', desc];
}
function readBank(acct, R, m) {
  const g = (r, k) => m[k] === '' ? '' : (r[+m[k]] || '').trim(), out = [], used = new Set(), seen = new Set(raw('txns').filter(t => t.account === acct && t.imp).map(t => t.imp)), n = {}; let bad = 0, dup = 0;
  for (const r of R) {
    const neg = s => /^\(.*\)$/.test(s) ? '-' + s.slice(1, -1) : s, date = anyDate(g(r, 'date')); let amt = g(r, 'amt') ? cents(neg(g(r, 'amt'))) : (Math.abs(cents(neg(g(r, 'credit')))) || 0) - (Math.abs(cents(neg(g(r, 'debit')))) || 0);
    if (!date || !amt) { bad++; continue; }
    const desc = g(r, 'desc') || 'Bank entry', base = `${date}|${amt}|${desc}`; n[base] = (n[base] || 0) + 1; const imp = base + (n[base] > 1 ? '|' + n[base] : ''); if (seen.has(imp)) { dup++; continue; }
    const hit = raw('txns').filter(t => t.account === acct && t.amt === amt && !t.imp && !t.recon && !used.has(t.id) && Math.abs(days(t.date, date)) <= 14).sort((a, b) => Math.abs(days(a.date, date)) - Math.abs(days(b.date, date)))[0];
    if (hit) used.add(hit.id); const [cat, payee] = hit ? ['', ''] : guess(desc, amt); out.push({ date, desc, amt, imp, match: hit?.id || '', cat, payee });
  }
  ui.bank = { acct, rows: out, bad, dup }; if (location.hash === '#bankin-' + acct) draw(); else location.hash = 'bankin-' + acct;
}
function mapBank(acct, R) {
  const H = R[0].map(h => h.trim()), o = [['', 'Not in this file'], ...H.map((h, i) => [i, h || 'Column ' + (i + 1)])], f = re => { const i = H.findIndex(h => re.test(h)); return i < 0 ? '' : i; };
  show('Match your bank columns', [['date', 'Date', o], ['desc', 'Description', o], ['amt', 'Amount, one column', o], ['debit', 'Money out, if separate', o], ['credit', 'Money in, if separate', o]], { date: f(/date/i), desc: f(/desc|payee|memo|name|detail/i), amt: f(/^amount|amount$/i), debit: f(/debit|withdraw|money out/i), credit: f(/credit|deposit|money in/i) }, async m => { if (m.date === '' || (m.amt === '' && m.debit === '' && m.credit === '')) throw Error('Choose the date and at least one amount column.'); setTimeout(() => readBank(acct, R.slice(1), m), 0); });
}
V.bankin = id => { const a = S.accounts[id], b = ui.bank; if (!a || b?.acct !== id) return page('Match a bank file', { back: ['recon-' + id, 'Reconcile'] }) + `<div class="card"><p style="margin-bottom:16px">Download recent activity from your bank as a CSV file, then choose it here.</p>${btn('bankimport', 'Choose file', 'pill go', `data-id="${esc(id)}"`)}</div>`;
  const E = a.kind === 'Escrow', ready = b.rows.filter(r => r.match || (!E && r.cat)).length, O = [['', 'Leave out for now'], ...catNames()];
  return page('Match a bank file', { back: ['recon-' + id, 'Reconcile'], sub: `${a.name}: ${b.rows.filter(r => r.match).length} matched, ${b.rows.filter(r => !r.match).length} not in your books`, act: `<button type="button" class="pill go" data-act="banksave" data-id="${esc(id)}"${ready ? '' : ' disabled'}>Save ${ready}</button>` }) + (b.dup || b.bad ? `<p class="note mute small">${[b.dup && `${b.dup} already brought in`, b.bad && `${b.bad} could not be read`].filter(Boolean).join(', ')}.</p>` : '') + (E ? '<p class="note mute">Escrow entries need a file, so anything not in your books must be looked into and entered on its file.</p>' : '') +
    table('', ['Date', 'Bank description', 'Amount', 'In your books'], b.rows.map((r, i) => ({ c: [cell(short(r.date), r.date, 'nw'), cell(r.desc), money(r.amt), { h: r.match ? `<span class="good">Matches ${esc(S.txns[r.match]?.payee || '')}, ${esc(short(S.txns[r.match]?.date))}</span>` : E ? '<span class="bad">Not found</span>' : `<select id="bk-${i}" data-bank="${i}" aria-label="Category for ${esc(r.desc)}">${opts(O, r.cat)}</select>` }] })), 'Nothing new in that file.'); };
for (const k of ['books', 'bills', 'vendors', 'vendor', 'cats', 'recon', 'bankin']) D[k] = V[k];

/* the same steps for the sample; the live app runs these in the database */
const localBooks = {
  pay: async (id, v, t, nx) => { const b = S.bills[id]; await put('txns', t, { account: v.account, date: v.date, amt: -b.amt, payee: nameOf('vendors', b.vendor), cat: b.cat, file: b.file || '', how: v.how, ref: v.ref, bill: id, vendor: b.vendor, cleared: false }); await patch('bills', id, { paidOn: v.date, txn: t }); if (b.repeat && !raw('bills').some(x => x.after === id)) { const { paidOn, txn, ...r } = b, due = nextDue(b); await put('bills', nx, { ...r, due, date: due, dueDay: b.dueDay || +b.due.slice(8), ref: '', after: id }); } },
  unpay: async id => { const b = S.bills[id]; if (S.txns[b.txn]?.cleared) throw Error('That payment has cleared the bank, so it cannot be undone.'); await drop('txns', b.txn); await patch('bills', id, { paidOn: '', txn: '' }); },
  finish: async (id, w) => { const a = { ...S.accounts[w.acct], id: w.acct }, start = recStart(a), T = raw('txns').filter(t => t.account === w.acct && !t.recon && t.date <= w.date), bk = book(a, w.date); if (lastRecon(w.acct)?.date >= w.date) throw Error('This account is already reconciled through that date.'); for (const t of T) await patch('txns', t.id, w.sel.has(t.id) ? { cleared: true, recon: id } : { cleared: false }); await patch('accounts', w.acct, { stmtDate: w.date, stmtBal: w.bal }); await put('recons', id, { account: w.acct, date: w.date, start, bal: w.bal, book: bk, open: bk - w.bal, count: w.sel.size, by: me().name, at: stamp() }); },
  undo: async id => { const r = S.recons[id]; if (closedOn() >= r.date) throw Error('Those books are closed. An owner must reopen them first.'); for (const t of raw('txns')) if (t.recon === id) await patch('txns', t.id, { recon: '' }); await drop('recons', id); const p = lastRecon(r.account); await patch('accounts', r.account, { stmtDate: p?.date || '', stmtBal: p?.bal || 0 }); },
  close: async d => { if (d >= today()) throw Error('Close through a date that has passed.'); const a = raw('accounts').find(x => (x.opening || raw('txns').some(t => t.account === x.id && t.date <= d)) && !(lastRecon(x.id)?.date >= d)); if (a) throw Error(`Reconcile ${a.name} through that date first.`); await put('settings', 'main', { ...S.settings.main, closedThrough: d }); },
  reopen: async d => put('settings', 'main', { ...S.settings.main, closedThrough: d })
};
async function wipeAll(phrase) {
  if (LIVE) return LIVE.ops.office.wipe(phrase);
  const keepRep = new Set(raw('users').map(u => u.rep).filter(Boolean));
  for (const c of COLS) if (!['users', 'roles', 'settings', 'cats', 'reps'].includes(c)) S[c] = {};
  for (const id of Object.keys(S.reps)) if (!keepRep.has(id)) delete S.reps[id];
  if (S.settings.main) delete S.settings.main.closedThrough;
  await record('Deleted all test data');
}
const bops = () => LIVE ? LIVE.ops.books : localBooks;
// '' when an entry may change; live, the database checks this too
const lockedWhy = (t, date) => t?.recon ? 'This entry is on a finished reconciliation, so it cannot change. Enter a correction instead.' : t?.bill ? 'This is a bill payment. Undo it on the bill.' : closedOn() && ((t && t.date <= closedOn()) || (date && date <= closedOn())) ? `The books are closed through ${nice(closedOn())}.` : '';

/* ---------- policies, from policies.js ---------- */
const POL = LIVE ? [] : window.POLICIES || [], polLink = t => esc(t).replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a class="link" href="$2" target="_blank" rel="noopener">$1</a>'), polItem = t => { const i = t.indexOf('|'); return i < 0 ? polLink(t) : `<strong>${polLink(t.slice(0, i))}</strong>${polLink(t.slice(i + 1))}`; };
const polBody = B => B.map(b => typeof b === 'string' ? `<p>${polLink(b)}</p>` : b.t ? `<div class="scroll"><table><thead><tr>${b.t[0].map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.t.slice(1).map(x => `<tr>${x.map(y => `<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<${b.n ? 'ol' : 'ul'}>${(b.n || b.l).map(x => `<li>${polItem(x)}</li>`).join('')}</${b.n ? 'ol' : 'ul'}>`).join('');
const polFind = () => { const q = ui.pq.trim().toLowerCase(); return q ? POL.filter(p => (p[1] + ' ' + JSON.stringify(p[2]).replace(/\(https:[^)]*\)/g, '')).toLowerCase().includes(q)) : POL; };
const polSearch = () => `<input id="pq" data-ui="pq" type="search" placeholder="Search policies" aria-label="Search policies" value="${esc(ui.pq)}">`;
const DRAFT = 'Draft for review, not yet adopted';
V.policies = id => { const p = POL.find(x => x[0] === id); return p ? page(p[1], { back: ['policies', 'Policies'], sub: DRAFT }) + `<div class="card pol">${polBody(p[2])}</div>` : page('Policies', { back: ['more', 'More'], sub: DRAFT }) + polSearch() + list(polFind().map(x => li('policies-' + x[0], x[1])), 'No policy mentions that.'); };
D.policies = id => { const F = polFind(), p = F.find(x => x[0] === id) || F[0]; return page('Policies', { sub: DRAFT }) + `<div class="g-side"><aside>${polSearch()}${F.length ? `<div class="card toc">${F.map(x => `<button type="button" id="pol-${x[0]}" ${goTo('policies-' + x[0])}${x === p ? ' aria-current="true"' : ''}>${esc(x[1])}</button>`).join('')}</div>` : ''}</aside><div>${p ? `<div class="card pol"><h2>${esc(p[1])}</h2>${polBody(p[2])}</div>` : '<div class="card mute">No policy mentions that.</div>'}</div></div>`; };
const STEP_POLICY = { contacted: 'updates', escrow: 'wire', commitment: 'updates', final: 'wire', schedule: 'updates', close: 'closing', fund: 'wire', follow: 'after', package: 'after' };

V.users = () => { const U = raw('users').sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
  return page('Users', { back: ['settings', 'Settings'], sub: `${U.filter(u => u.active).length} active`, act: `<div class="acts2">${btn('go', 'Roles', 'pill', 'data-to="roles"')}${btn('new', 'New user', 'pill go', 'data-col="users"')}</div>` }) + table('', ['Name', 'Role', 'Status', 'Preview'], U.map(u => ({ a: `data-act="edit" data-col="users" data-id="${esc(u.id)}"`, c: [two(u.name, u.email), cell(roleDef(u.role).name), chip(u.active ? 'Active' : 'Inactive', u.active ? 'on' : ''), { h: u.active ? btn('viewas', 'View as', 'link', `data-id="${esc(u.id)}" aria-label="View as ${esc(u.name)}"`) : '', v: '', k: 'num' }] })), 'No users yet.') + label('Recent changes') + list(raw('audit').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6).map(x => flat(x.text, x.by, short(x.at.slice(0, 10)), 'mute small')), 'Changes to users and roles are listed here.'); };
V.roles = () => page('Roles', { back: ['users', 'Users'], sub: 'What each kind of user can see and do', act: btn('new', 'New role', 'pill go', 'data-col="roles"') }) + list(roleIds().map(id => { const x = roleDef(id), n = raw('users').filter(u => u.role === id && u.active).length; return li('role-' + id, x.name, x.about || '', `${n} ${n === 1 ? 'person' : 'people'}`); }), '');
V.role = id => { if (!RDEF[id] && !S.roles[id]) return gone('roles', 'Roles'); const x = roleDef(id), lock = id === 'owner', dis = lock ? ' disabled' : '';
  return page(x.name, { back: ['roles', 'Roles'], sub: x.about || '', act: lock ? '' : RDEF[id] ? (S.roles[id] ? btn('resetrole', 'Reset to standard', 'pill', `data-id="${esc(id)}"`) : '') : btn('edit', 'Rename', 'pill', `data-col="roles" data-id="${esc(id)}"`) }) + (lock ? '<p class="note mute">The owner always has full access, so this role cannot be changed.</p>' : '') +
    label('Access') + `<div class="list">${AREAS.map(([k, l, t]) => `<div class="li perm"><span><b>${l}</b><span class="small mute">${t}</span></span><div class="seg" role="group" aria-label="${l}">${['None', 'View', 'Edit'].map((n, i) => `<button type="button" id="ar-${k}-${i}" data-act="setarea" data-id="${esc(id)}" data-k="${k}" data-v="${i}" aria-pressed="${(x.areas[k] || 0) === i}"${dis}>${n}</button>`).join('')}</div></div>`).join('')}</div>` +
    label('Approvals and data') + `<div class="list">${CANS.map(([k, l, t]) => `<label class="li"><span><b>${l}</b><span class="small mute">${t}</span></span><input type="checkbox" id="can-${k}" data-act="setcan" data-id="${esc(id)}" data-k="${k}"${x.can[k] ? ' checked' : ''}${dis}></label>`).join('')}<label class="li"><span><b>Own work only</b><span class="small mute">Sees only files, clients and commissions linked to them</span></span><input type="checkbox" id="can-own" data-act="setown" data-id="${esc(id)}"${x.own ? ' checked' : ''}${dis}></label></div>`; };
D.users = V.users;
D.sync = V.sync;
V.lenders = () => { const use = l => all('files').filter(f => isOpen(f) && lenderOf(f)?.id === l.id).length;
  return page('Lenders', { sub: 'Closing and funding instructions, kept once and used on every file', act: btn('new', 'New lender', 'pill go', 'data-col="lenders"') }) + table('', ['Lender', 'Funding cutoff', 'How funding is authorized', 'Instructions', 'Open files'], all('lenders').sort((a, b) => a.name.localeCompare(b.name)).map(l => ({ a: goTo('lender-' + l.id), c: [two(l.name, l.contact || ''), cell(l.cutoff || ''), cell(l.how || ''), cell(LPH.reduce((n, [p]) => n + lines(l[p]).length, 0), 0, 'num'), cell(use(l), 0, 'num')] })), 'Add a lender, with its standard instructions.'); };
V.lender = id => { const l = S.lenders[id]; if (!l) return gone('lenders', 'Lenders');
  return page(l.name, { back: ['lenders', 'Lenders'], act: btn('edit', 'Edit', 'pill go', `data-col="lenders" data-id="${esc(id)}"`) }) + `<div class="g-side"><aside><div class="card">${[['Funding cutoff', l.cutoff], ['How funding is authorized', l.how], ['Return package', l.ret]].filter(x => x[1]).map(([a, b]) => `<p class="small mute">${a}</p><p style="margin-bottom:16px;font-weight:500">${esc(b)}</p>`).join('')}</div><div class="card">${facts([['Contact', l.contact], ['Phone', l.phone], ['Email', l.email]])}</div></aside><div>${LPH.map(([p, t]) => { const L = lines(l[p]); return L.length ? `<div class="card"><h2>${t}</h2><ul class="plain">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; }).join('') || '<div class="card mute">No standard instructions yet. Press Edit to add them.</div>'}<p class="note small mute">Changes here apply to new files. Files that already have instructions keep theirs.</p></div></div>`; };
D.lenders = V.lenders; D.lender = V.lender;

V.reminders = () => { const T = touches(), { due, next } = reminders(), who = x => people4(x.f, x.k).map(p => p.name).join(', ') || 'Add people to this file first';
  return page('Reminders', { sub: 'Weekly touch points and critical dates' }) + label('Weekly touch points', `<span class="small mute">Due ${esc(short(friday()))} at noon</span>`) + (T.length ? `<div class="list">${T.map(f => `<div class="li"><span><b>${esc(addr(f))}</b><span class="small ${touchLate(f) ? 'bad' : 'mute'}">${touchLate(f) ? 'Overdue, last' : 'Last'} contact ${esc(short(lastTouch(f)))}</span></span>${btn('call', 'Log call', 'pill', `data-id="${esc(f.id)}" aria-label="Log call: ${esc(addr(f))}"`)}${btn('touch', 'Write update', 'pill go', `data-id="${esc(f.id)}" aria-label="Write update: ${esc(addr(f))}"`)}</div>`).join('')}</div>` : '<div class="card mute">Every active file has been contacted this week.</div>') + label('Critical dates to send') + (due.length ? `<div class="list">${due.map(x => `<div class="li"><span><b>${esc(DATES[x.k])}, ${esc(inDays(x.on))}</b><span class="small mute">${esc(addr(x.f))}, to ${esc(who(x))}</span></span>${btn('remind', 'Review', 'pill go', `data-id="${esc(x.f.id)}" data-k="${x.k}" data-key="${esc(x.key)}" aria-label="Review: ${esc(DATES[x.k])}, ${esc(addr(x.f))}"`)}</div>`).join('')}</div>` : '<div class="card mute">You are caught up.</div>') + label('Coming up') + list(next.slice(0, 8).map(x => li(`file-${x.f.id}-dates`, DATES[x.k] + ' ' + short(x.on), addr(x.f), 'Send ' + short(x.send))), 'Nothing scheduled.'); };

D.accounting = () => {
  const A = all('accounts').sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)), g = k => { const L = A.filter(a => a.kind === k); return L.length ? `<div class="g-3">${L.map(a => { const r = recon(a); return `<button type="button" class="card stat" ${goTo('account-' + a.id)}><span>${esc(a.name)}</span><span class="small mute">${esc([a.bank, a.last4 && 'ending ' + a.last4].filter(Boolean).join(', '))}</span><b>${usd0(book(a))}</b><span class="small ${r.adj === null ? 'mute' : r.ok ? 'good' : 'bad'}">${r.adj === null ? 'Not reconciled yet' : r.ok ? 'Balanced' : 'Does not agree'}</span></button>`; }).join('')}</div>` : `<div class="card mute">No ${k.toLowerCase()} account yet.</div>`; };
  return page(level('books') ? 'Bank accounts' : 'Escrow', { act: `<div class="acts2">${A.length > 1 ? btn('transfer', 'Transfer money') : ''}${btn('new', 'Add account', 'pill go', 'data-col="accounts"')}</div>` }) + btabs('accounting') + label('Escrow') + g('Escrow') + (level('books') ? label('Operating') + g('Operating') : '');
};
D.account = (id, sub) => {
  const a = S.accounts[id]; if (!a) return gone('accounting', 'Accounts'); a.id = id; const r = recon(a), at = `data-id="${esc(id)}"`, T = all('txns').filter(t => t.account === id).sort((x, y) => y.date.localeCompare(x.date)), n = ui.more ? T.length : 15;
  return page(a.name, { back: ['accounting', 'Accounts'], sub: [a.kind, a.bank, a.last4 && 'ending ' + a.last4].filter(Boolean).join(', '), act: `<div class="acts2">${downloads ? btn('csv', 'Export', 'pill', at) : ''}${btn('edit', 'Edit account', 'pill', `data-col="accounts" ${at}`)}${btn('new', 'Add transaction', 'pill go', `data-col="txns" data-account="${esc(id)}"`)}</div>` }) +
    `<div class="g-side"><aside><div class="card"><p class="mute">Balance</p><p class="mid">${usd(book(a))}</p></div><div class="card"><h2>Reconcile</h2><p class="${r.adj === null ? 'mute' : r.ok ? 'good' : 'bad'}">${r.adj === null ? 'No statement entered' : r.ok ? 'Balanced, statement of ' + esc(short(a.stmtDate)) : 'Does not agree'}</p>${facts([['Bank', r.adj === null ? 'Not entered' : usd(r.adj)], ['Books', usd(r.bk)], a.kind === 'Escrow' ? ['Files', usd(r.led)] : ['', '']])}${btn('go', 'Reconcile', 'pill wide', `data-to="recon-${esc(id)}" style="margin-top:12px"`)}</div></aside>
    <div>${table('', ['Payee', 'Category', 'File', 'Date', 'Amount', 'Cleared'], T.slice(0, n).map(t => ({ a: `data-act="edit" data-col="txns" data-id="${esc(t.id)}"`, c: [cell(t.payee), cell(t.cat), cell(S.files[t.file]?.num || '', '', 'nw'), day(t.date), money(t.amt), { h: `<input type="checkbox" id="c-${esc(t.id)}" data-act="clear" data-id="${esc(t.id)}" aria-label="Cleared: ${esc(t.payee)}"${t.cleared ? ' checked' : ''}>`, k: 'num' }] })), 'No activity yet.')}${T.length > n ? btn('seg', `Show all ${T.length}`, 'pill', 'data-k="more" data-v="1"') : ''}</div></div>`;
};

D.clients = () => {
  const q = ui.cq.toLowerCase(), lead = c => ['New lead', 'Contacted', 'Meeting set'].includes(c.stage), L = all('contacts').filter(c => q ? [c.name, c.company, c.role, c.email, c.phone].join(' ').toLowerCase().includes(q) : ui.cl === 'leads' ? lead(c) : ui.cl === 'active' ? c.stage === 'Active client' : true);
  return page('Clients', { act: btn('new', 'New contact', 'pill go', 'data-col="contacts"') }) + bar(`<input id="cq" data-ui="cq" type="search" placeholder="Search name, company or email" aria-label="Search clients" value="${esc(ui.cq)}">`, seg('cl', [['leads', 'Leads'], ['active', 'Active'], ['all', 'All']])) +
    table('clients', ['Name', 'Role', 'Stage', 'Next step', 'Follow up', 'Transactions'], L.map(c => { const n = deals(c).length, d = day(c.next); if (c.next && c.next <= today()) d.k = 'num bad'; return { a: goTo('contact-' + c.id), c: [two(c.name, c.company || ''), cell(c.role || ''), { ...chip(c.stage, c.stage === 'Active client' ? 'on' : ''), v: PIPE.indexOf(c.stage) }, cell(c.step || ''), d, { h: n ? esc(dealCount(c)) : '<span class="mute">None yet</span>', v: n }] }; }), 'No one here yet.');
};
D.contact = id => { const c = S.contacts[id]; if (!c) return gone('clients', 'Clients'); c.id = id; const X = deals(c), late = c.next && c.next <= today(), t = { all: () => true, buyer: x => x.roles.includes('Buyer'), seller: x => x.roles.includes('Seller') }, L = X.filter(t[ui.deal]), at = `data-id="${esc(id)}"`, both = X.some(t.buyer) && X.some(t.seller);
  return page(c.name, { back: ['clients', 'Clients'], sub: [c.role, c.company].filter(Boolean).join(', '), act: btn('edit', 'Edit', 'pill', `data-col="contacts" ${at}`) }) + `<div class="g-side"><aside><div class="card"><p class="mute">Next step</p><p class="mid" style="font-size:21px">${esc(c.step || 'None set')}</p>${c.next ? `<p class="${late ? 'bad' : 'mute'}" style="margin-top:6px">${late ? 'Due ' : ''}${esc(short(c.next))}</p>` : ''}</div><div class="card">${facts([['Stage', c.stage], ['Phone', c.phone], ['Email', c.email], ['Owned by', nameOf('reps', c.rep)]])}</div>${c.notes ? `<div class="card"><h2>Notes</h2><p>${esc(c.notes)}</p></div>` : ''}</aside><div>
  <div class="bar"><div><h2 style="font-size:22px">Transactions</h2><p class="mute">${esc(dealCount(c))}</p></div><div class="acts2">${btn('deal', 'New purchase', 'pill', at + ' data-k="buyer"')}${btn('deal', 'New sale', 'pill go', at + ' data-k="seller"')}</div></div>${both ? seg('deal', [['all', 'All'], ['buyer', 'Buying'], ['seller', 'Selling']]) : ''}
  ${table('', ['Property', 'Role', 'Stage', 'Closing', ...(seeRev() ? ['Revenue'] : [])], (both ? L : X).map(x => ({ a: goTo('file-' + x.f.id), c: [two(addr(x.f), x.f.num), cell(dealRole(x)), chip(x.f.cancelled ? 'Cancelled' : STAGES[x.f.stage], x.f.stage === 3 && !x.f.cancelled ? 'on' : ''), day(x.f.closeDate), ...(seeRev() ? [money(revenue(x.f))] : [])] })), 'No transactions yet.')}</div></div>`; };

D.commissions = () => { const F = all('files').filter(isDone), y = today().slice(0, 4), of = (r, t) => sum(F.filter(f => f.rep === r.id && t(f)), commission), R = all('reps');
  return page('Commissions', { act: btn('new', 'New team member', 'pill go', 'data-col="reps"') }) + `<div class="g-3"><div class="card stat"><span class="mute">Owed now</span><b>${usd0(sum(F.filter(f => !f.commPaid && f.rep), commission))}</b></div><div class="card stat"><span class="mute">Paid this year</span><b>${usd0(sum(F.filter(f => f.commPaid?.startsWith(y)), commission))}</b></div><div class="card stat"><span class="mute">In open files</span><b>${usd0(sum(all('files').filter(f => isOpen(f) && f.rep), commission))}</b></div></div>` +
    table('', ['Person', 'Plan', 'Paid this year', 'Owed now'], R.map(r => ({ a: goTo('person-' + r.id), c: [two(r.name, r.w2 ? 'Employee' : 'Not marked as an employee'), cell(planText(planOf(r.id))), money(of(r, f => f.commPaid?.startsWith(y))), money(of(r, f => !f.commPaid))] })), 'Add the people who bring in business.'); };
D.person = id => { const r = S.reps[id]; if (!r) return gone('commissions', 'Commissions'); const F = all('files').filter(f => f.rep === id && isDone(f)).sort((a, b) => b.closeDate.localeCompare(a.closeDate));
  return page(r.name, { back: ['commissions', 'Commissions'], act: btn('edit', 'Edit plan', 'pill go', `data-col="reps" data-id="${esc(id)}"`) }) + `<div class="g-side"><aside><div class="card"><p class="mute">Owed now</p><p class="mid">${usd(sum(F, f => f.commPaid ? 0 : commission(f)))}</p></div><div class="card"><h2>Plan</h2><p>${esc(planText(planOf(id)))}</p>${r.w2 ? '' : '<p class="bad small" style="margin-top:10px">Not marked as an employee. Have a title attorney clear this plan before you pay it.</p>'}<p class="small mute" style="margin-top:10px">Each file keeps the plan in force on the day it closed.</p></div></aside><div>${table('', ['Closed file', 'Closed', 'Commission', 'Payment'], F.map(f => ({ c: [two(addr(f), f.num), day(f.closeDate), money(commission(f)), { h: f.commPaid ? btn('unpay', 'Paid, undo', 'link', `data-id="${esc(f.id)}"`) : btn('pay', 'Record payment', 'link', `data-id="${esc(f.id)}"`), k: 'num' }] })), 'No closed files yet.')}</div></div>`; };

D.reports = () => page('Reports') + [['Performance', ['revenue', 'pipeline', 'speed', 'referrals']], ['Accounting', ['profit', 'balance', 'ledger', 'payables', 'escrow', 'reconcile', 'commission', 'v1099']]].map(([g, k]) => label(g) + `<div class="g-4">${k.filter(x => canRoute('report-' + x)).map(x => { const t = REPORTS[x][3]().top; return `<button type="button" class="card stat" ${goTo('report-' + x)}><span>${esc(REPORTS[x][0])}</span><b>${esc(t[1])}</b><span class="small mute">${esc(t[0])}${REPORTS[x][2] ? ', ' + { month: 'this month', quarter: 'this quarter', year: 'this year', last: 'last year', all: 'all time' }[ui.range] : ''}</span></button>`; }).join('')}</div>`).join('');
D.report = k => { const R = REPORTS[k]; if (!R) return gone('reports', 'Reports'); const r = R[3](), show1 = v => /^-?\d+\.\d\d$/.test(v) ? money(Math.round(v * 100)) : /^\d{4}-\d\d-\d\d$/.test(v) ? cell(nice(v), v) : typeof v === 'number' ? cell(v, v, 'num') : cell(v ?? '');
  return page(R[0], { back: ['reports', 'Reports'], sub: R[2] ? R[1] : 'As of ' + nice(today()), act: downloads && r.rows.length ? btn('report', 'Export CSV', 'pill go', `data-id="${k}"`) : '' }) + bar(`<p><span class="mute">${esc(r.top[0])}</span><br><span class="mid">${esc(r.top[1])}</span></p>`, R[2] ? seg('range', RANGE) : '') + table('', r.cols, r.rows.map(x => ({ c: x[3].map(show1) })), 'Nothing to report for this period.'); };

D.portal = () => { const F = all('files').filter(f => !f.cancelled).sort(byDate('closeDate')), f = F.find(x => x.id === ui.portal) || F.find(isOpen) || F[0]; if (!f) return V.portal();
  return page('Client portal', { sub: 'A preview of what clients will see. Client logins are not available yet.', act: btn('update', 'Write an update', 'pill go', `data-id="${esc(f.id)}"`) }) + bar(`<select id="portal" data-ui="portal" aria-label="File">${opts(F.map(x => [x.id, x.address]), f.id)}</select>`, seg('side', [['buyer', 'Buyer'], ['seller', 'Seller']])) +
    (() => { const cur = nowStep(f), J = JOURNEY[cur], shown = JOURNEY.filter(x => !stepOf(f, x).na), done = shown.filter(x => stepOf(f, x).all).length, docs = all('docs').filter(d => d.file === f.id && d.shared); return `<div class="site"><div class="hero"><img src="logo.png" alt="Hampton Title"><p>${esc(f[ui.side] || 'Hello')}</p><h2>${esc(J ? J[3] : 'Your transaction is complete.')}</h2><p>${esc(f.address)}<br>${isDone(f) ? 'Closed' : 'Closing'} ${esc(nice(f.closeDate))}</p><div class="track" role="img" aria-label="${done} of ${shown.length} steps complete"><i style="width:${Math.round(done / shown.length * 100)}%"></i></div><p>${done} of ${shown.length} steps complete</p></div>
    ${(M => M.length > 1 ? `<div class="mydeals"><h2>Your transactions</h2><div>${M.map(x => `<button type="button" id="md-${esc(x.f.id)}" data-act="mydeal" data-id="${esc(x.f.id)}" data-k="${x.side}" aria-pressed="${x.f.id === f.id && x.side === ui.side}"><b>${esc(addr(x.f))}</b><span class="small">${x.side === 'buyer' ? 'Buying' : 'Selling'}, ${isDone(x.f) ? 'closed' : 'closing'} ${esc(short(x.f.closeDate))}</span></button>`).join('')}</div></div>` : '')(portalDeals(f, ui.side))}
    <div class="todo"><div><span class="mute">What you need to do</span><p>${esc(J ? J[4] : 'Nothing more. Thank you for choosing Hampton Title.')}</p></div><div><span class="mute">Latest update${f.updateOn ? ', ' + esc(short(f.updateOn)) : ''}</span><p>${esc(f.update || 'No updates yet.')}</p>${touchable(f) ? `<span class="small mute">You hear from us every week. Next update by ${esc(longDay(touchDue(f) ? friday() : friday(back(monday(), -7))).replace(/, \d{4}$/, ''))}.</span>` : ''}</div></div>
    ${escrowCard(f, ui.side)}
    <div class="dates"><h2>Important dates</h2><div>${Object.keys(DATES).filter(k => f[k] && ['both', ui.side].includes(REMIND[k][1])).sort((a, b) => f[a].localeCompare(f[b])).map(k => `<p class="${f[k] < today() ? 'mute' : ''}"><b>${esc(short(f[k]))}</b>${esc(DATES[k])}</p>`).join('')}</div></div>
    <div class="phases"><h2>Your journey</h2><div class="g-4">${PHASES.map(([l, a, b]) => `<div><h3>${l}</h3><ol>${JOURNEY.slice(a, b).map((x, i) => { const st = stepOf(f, x); return st.na ? '' : `<li class="${st.all ? 'done' : a + i === cur ? 'now' : ''}"><span class="dot">${st.all ? '&#10003;' : ''}</span><span>${esc(x[2])}<br><span class="small mute">${st.all ? esc(st.on ? short(st.on) : 'Done') : a + i === cur ? 'In progress' : ''}</span></span></li>`; }).join('')}</ol></div>`).join('')}</div></div>
    <div class="g-3"><div><h2>Documents</h2>${docs.map(d => `<p>${docLink(d)}</p>`).join('') || '<p class="mute">No documents yet.</p>'}</div><div><h2>Your team</h2><p>${esc(f.officer || 'Hampton Title')}<br>(832) 957-1487<br>info@hamptontitlecompany.com</p></div><div><h2>Wiring money?</h2><p>Call (832) 957-1487 first to verify the instructions. Never rely on a number from an email.</p></div></div></div>`; })(); };

/* ---------- drawing ---------- */
const ICON = { books: 'M3 6h18v13H3zM3 10h18M7 15h4', wires: 'M4 8h14l-4-4M20 16H6l4 4', policies: 'M5 4h6a2 2 0 012 2v14a2 2 0 00-2-2H5zM19 4h-4a2 2 0 00-2 2v14a2 2 0 012-2h4z', sync: 'M4 12a8 8 0 0114-5l2 2M20 5v4h-4M20 12a8 8 0 01-14 5l-2-2M4 19v-4h4', lenders: 'M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16', reminders: 'M6 17V11a6 6 0 0112 0v6l1.500 2h-15zM10 21h4', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', closings: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', accounting: 'M3 6h18v13H3zM3 10h18M7 15h4', clients: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.500-6 8-6s8 2 8 6', more: 'M5 12h.01M12 12h.01M19 12h.01', reports: 'M5 20V11M12 20V4M19 20v-6', commissions: 'M12 3v18M16 7c-1-1.500-7-2-7 1.500S16 11 16 14.500 9 18 8 16', portal: 'M7 2h10v20H7zM11 18h2', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4' };
const TABS = [['home', 'Home'], ['closings', 'Closings'], ['reminders', 'Reminders', 'd'], ['sync', 'Qualia updates', 'd'], ['clients', 'Clients'], ['lenders', 'Lenders', 'd'], ['accounting', 'Accounts', 'm'], ['books', 'Accounting', 'd'], ['wires', 'Wires', 'd'], ['more', 'More', 'm'], ['reports', 'Reports', 'd'], ['commissions', 'Commissions', 'd'], ['portal', 'Client portal', 'd'], ['policies', 'Policies', 'd'], ['settings', 'Settings', 'd']];
const UNDER_TAB = { attention: 'home', file: 'closings', contact: 'clients', account: 'accounting', person: 'commissions', report: 'reports', lender: 'lenders', wire: 'wires', users: 'settings', roles: 'settings', role: 'settings' };
const route = () => { const p = location.hash.slice(1).split('-'); return V[p[0]] ? p : ['home']; };
function draw() {
  scoping = true; try { paint(); } finally { scoping = false; }
}
function paint() {
  const [v, id, sub] = route(), money_ = ['books', 'accounting', 'account', 'bills', 'vendors', 'vendor', 'cats', 'recon', 'bankin'].includes(v), tab = money_ ? (wide.matches && level('books') ? 'books' : 'accounting') : UNDER_TAB[v] || v;
  $('nav').innerHTML = TABS.map(x => x[0] === 'accounting' && !level('books') ? ['accounting', 'Escrow'] : x).filter(x => canRoute(x[0])).map(([k, l, c]) => `<a href="#${k}" class="${c || ''}"${k === tab || (k === 'more' && ['wires', 'reports', 'commissions', 'portal', 'policies', 'settings'].includes(tab)) ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${l}${k === 'reminders' && mode !== 'wait' && reminders().due.length + touches().length ? `<span class="count">${reminders().due.length + touches().length}</span>` : k === 'wires' && mode !== 'wait' && wiresFor().length ? `<span class="count">${wiresFor().length}</span>` : k === 'sync' && mode !== 'wait' && all('files').some(needsSync) ? `<span class="count">${all('files').filter(needsSync).length}</span>` : ''}</a>`).join('');
  if (mode === 'wait' || busy) return;
  if (LIVE) $('mode').innerHTML = `${esc(LIVE.name)}<button type="button" id="signout" class="link small">Sign out</button>`; else $('mode').textContent = DEMO ? 'Demo, made-up data' : mode === 'local' ? 'Sample, not saved' : '';
  const a = document.activeElement, fid = $('main').contains(a) ? a.id : '', pos = a?.type === 'search' ? a.selectionStart : null;
  const W = wide.matches;
  $('main').className = W && !D[v] ? 'slim' : '';
  const ok = canRoute(route().join('-'));
  $('main').innerHTML = (ui.as ? `<div class="viewas"><span>Viewing as <b>${esc(me().name)}</b>, ${esc(role().name)}</span>${btn('exitas', 'Exit', 'pill')}</div>` : '') + (ok ? (W && D[v] || V[v])(id, sub) : page('No access') + '<div class="card mute">Your role does not include this page. Ask the owner if you need it.</div>');
  trim($('main')); keepDemo();
  if (fid && $(fid)) { $(fid).focus({ preventScroll: true }); if (pos !== null) $(fid).setSelectionRange(pos, pos); }
}
let lastPage = ''; // switching tabs on one file keeps the scroll position
addEventListener('hashchange', () => { ui.more = false; ui.step = ''; const pg = route().slice(0, 2).join('-'), same = wide.matches && pg === lastPage; lastPage = pg; if (!['#closings', '#sync'].includes(location.hash)) lastImport = ''; draw(); if (!same) scrollTo(0, 0); });

/* ---------- messages: staff copy and send; the app never claims to have sent one ---------- */
let onSent = null;
function compose(title, to, subject, text, sent) {
  cur = null; onSent = sent; const mail = to.map(p => p.email).filter(Boolean);
  $('dlg').innerHTML = `<div class="sheet"><h2 id="dlgt">${esc(title)}</h2><dl style="margin:14px 0">${[['To', to.length ? to.map(p => `${p.name} (${p.role.toLowerCase()})`).join(', ') : 'No matching people on this file. Add them under People.'], [mail.length > 1 ? 'Email (use BCC)' : 'Email', mail.join(', ')], ['Subject', subject]].filter(x => x[1]).map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><label class="small mute" for="msg">Message</label><textarea id="msg" rows="12" style="margin-top:6px">${esc(text)}</textarea><div class="acts" style="margin:18px 0 0">${btn('close', 'Cancel')}${btn('copymsg', 'Copy message')}${btn('marksent', 'Mark as sent', 'pill go')}</div></div>`;
  $('dlg').showModal();
}

/* ---------- forms ---------- */
const people = c => [['', 'None'], ...all(c).sort((a, b) => a.name.localeCompare(b.name)).map(x => [x.id, x.name])];
const fileOpts = () => [['', 'None'], ...all('files').sort(byDate('closeDate')).map(f => [f.id, f.num + ', ' + f.address])];
const nextNum = () => { const y = today().slice(2, 4), n = Math.max(0, ...all('files').map(f => +(String(f.num).match(new RegExp('^HT-' + y + '-(\\d+)$'))?.[1] || 0))); return `HT-${y}-${String(n + 1).padStart(3, '0')}`; };
const FORMS = {
  files: { more: 8, t: ['New file', 'Edit file'], f: () => [['address', 'Property address', 'text', 1], ['type', 'Type', ['Residential purchase', 'Refinance', 'Commercial purchase', 'New construction', '1031 exchange']], ['buyer', 'Buyer or borrower', 'text', 1], ['seller', 'Seller'], ['closeDate', 'Closing date', 'date', 1], ['premium', 'Title premium', 'money'], ['escrowFee', 'Escrow fee', 'money'], ['rep', 'Business development', people('reps')], ['num', 'File number', 'text', 1], ['ext', 'Title software file number'], ['openDate', 'Opened', 'date', 1], ['county', 'County'], ['price', 'Sales price', 'money'], ['loan', 'Loan amount', 'money'], ['lender', 'Lender'], ['under', 'Underwriter', ['', ...UNDER]], ['otherFees', 'Other fees we keep', 'money'], ['officer', 'Escrow officer'], ['source', 'Sent by', people('contacts')], ['notes', 'Notes', 'area'], ['cancelled', 'This file is cancelled', 'check']], d: () => ({ num: nextNum(), openDate: today(), stage: 0, tasks: {} }) },
  dates: { t: ['Critical dates', 'Critical dates'], f: () => Object.entries(DATES).map(([k, l]) => [k, l, 'date', k === 'closeDate' ? 1 : 0]), d: () => ({}) },
  parties: { t: ['Add a person', 'Edit person'], f: () => [['contact', 'Existing client', [['', 'New person'], ...people('contacts').slice(1)]], ['name', 'Name', 'text', 1], ['role', 'Role', ['Buyer', 'Seller', "Buyer's agent", "Seller's agent", 'Loan officer', 'Lender closer', 'Attorney', 'Surveyor', 'Builder', 'HOA contact', 'Other']], ['company', 'Company'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ...(level('clients') > 1 ? [['keep', 'Save to Clients, so all their transactions stay together', 'check']] : [])], d: () => level('clients') > 1 ? { keep: true } : {} },
  reqs: { t: ['Add a title item', 'Edit title item'], f: () => [['text', 'What needs to be resolved', 'area', 1], ['kind', 'Kind', ['Schedule C requirement', 'Schedule B exception', 'Curative item']], ['who', 'Who is handling it'], ['due', 'Due', 'date'], ['done', 'Resolved', 'check']], d: () => ({ done: false }) },
  conds: { t: ['Lender item', 'Edit lender item'], f: () => [['text', 'Instruction', 'area', 1], ['phase', 'When', LPH]], d: () => ({ done: false }) },
  lenders: { more: 7, t: ['New lender', 'Edit lender'], f: () => [['name', 'Lender', 'text', 1], ['contact', 'Closing department contact'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['cutoff', 'Funding cutoff'], ['how', 'How funding is authorized'], ['ret', 'How to return the signed package'], ...LPH.map(([k, l]) => [k, l + ', one instruction per line', 'area'])], d: () => ({}) },
  users: { t: ['New user', 'Edit user'], f: () => [['name', 'Name', 'text', 1], ['email', 'Work email', 'email', 1], ['role', 'Role', roleIds().map(x => [x, roleDef(x).name])], ['rep', 'Commission record, for business development', people('reps')], ['active', 'Active', 'check'], ...(isSuper() ? [['super', 'Super admin, for owners only. Can delete all data while testing', 'check']] : [])], d: () => ({ role: 'assistant', active: true }) },
  roles: { t: ['New role', 'Rename role'], f: () => [['name', 'Role name', 'text', 1], ['about', 'What this role is for', 'text']], d: () => ({ areas: lv(1, 0, 0, 0, 0, 0), can: {}, own: false }) },
  log: { t: ['Add a note', 'Edit note'], f: () => [['text', 'What happened', 'area', 1]], d: () => ({ at: stamp(), by: me().name }) },
  contacts: { more: 6, t: ['New contact', 'Edit contact'], f: () => [['name', 'Name', 'text', 1], ['company', 'Company'], ['phone', 'Phone', 'tel'], ['stage', 'Stage', PIPE], ['step', 'Next step'], ['next', 'Follow up on', 'date'], ['email', 'Email', 'email'], ['role', 'Role', ROLES], ['rep', 'Owned by', people('reps')], ['notes', 'Conversation notes', 'area']], d: () => ({ stage: 'New lead', rep: me().rep || '' }) },
  accounts: { t: ['New bank account', 'Edit bank account'], f: () => [['name', 'Account name', 'text', 1], ['kind', 'Kind', ['Escrow', 'Operating'].filter(k => level(k === 'Escrow' ? 'money' : 'books') > 1)], ['bank', 'Bank'], ['last4', 'Last four digits only', 'last4'], ['opening', 'Opening balance', 'money']], d: () => ({ opening: 0 }) },
  reps: { t: ['New team member', 'Edit team member'], f: () => [['name', 'Name', 'text', 1, 1], ['prem', 'Percent of premium', 'pct', 1], ['base', 'Premium it applies to', [['share', 'Our share, after the underwriter'], ['full', 'Full premium']]], ['fee', 'Percent of escrow and other fees', 'pct', 1], ['flat', 'Flat amount per closed file', 'money'], ['w2', 'Employee, paid on W-2 and working mainly for us', 'check']], d: () => ({ prem: 0, fee: 0, flat: 0, base: 'share' }) },
  cats: { t: ['New category', 'Edit category'], f: () => [['name', 'Name', 'text', 1], ['kind', 'Kind', Object.entries(KINDS)], ['active', 'In use', 'check']], d: () => ({ kind: 'expense', active: true }) },
  vendors: { more: 5, t: ['New vendor', 'Edit vendor'], f: () => [['name', 'Name', 'text', 1], ['cat', 'Usual category', [['', 'None'], ...catNames(['expense', 'asset', 'loan', 'owner'])]], ['is1099', 'May need a 1099, such as a contractor, landlord or attorney', 'check'], ['w9', 'W-9 is on file', 'check'], ['phone', 'Phone', 'tel'], ['contact', 'Contact'], ['email', 'Email', 'email'], ['note', 'Note, never tax ID numbers', 'text', 0, 1]], d: () => ({}) },
  bills: { more: 7, t: ['New bill', 'Edit bill'], f: () => [['vendor', 'Vendor', [['', 'New vendor'], ...people('vendors').slice(1)]], ['newVendor', 'New vendor name'], ['amt', 'Amount', 'money', 1], ['due', 'Due', 'date', 1], ['cat', 'Category', catNames(['expense', 'asset', 'loan', 'owner']).filter(c => !catList().find(x => x.name === c)?.sys)], ['repeat', 'Repeats', [['', 'Does not repeat'], ['month', 'Every month'], ['quarter', 'Every quarter'], ['year', 'Every year']]], ['ref', 'Invoice number'], ['date', 'Bill date', 'date'], ['file', 'Closing file, if it is for one', fileOpts()], ['note', 'Note', 'text', 0, 1]], d: () => ({ date: today() }) },
  txns: { more: 8, t: ['New transaction', 'Edit transaction'], f: () => [['dir', 'Direction', [['in', 'Money in'], ['out', 'Money out']]], ['amt', 'Amount', 'money', 1], ['account', 'Account', all('accounts').map(a => [a.id, a.name])], ['date', 'Date', 'date', 1], ['payee', 'Payee or payer', 'text', 1], ['cat', 'Category', [...ESC_CATS.map(c => [c, c]), ...catNames()]], ['file', 'File, required for escrow', fileOpts()], ['how', 'How it was paid, for escrow money out', [['', 'Choose'], 'Check', 'ACH', 'Card', 'Other']], ['ref', 'Check or reference number'], ['see', 'Who can see this in the client portal', [['', 'Standard for this category'], ...Object.entries(SEE_NAME)]], ['cleared', 'Cleared the bank', 'check']], d: () => ({ date: today() }) }
};
let cur = null;
function field([k, l, t = 'text', req, wide], v) {
  const id = 'f-' + k, n = `id="${id}" name="${k}"${req ? ' required' : ''}`;
  if (t === 'check') return `<label class="check"><input type="checkbox" ${n}${v ? ' checked' : ''}>${esc(l)}</label>`;
  const x = Array.isArray(t) ? `<select ${n}>${opts(t, v)}</select>` : t === 'area' ? `<textarea ${n} rows="4">${esc(v)}</textarea>` : t === 'money' ? `<input ${n} inputmode="decimal" placeholder="0.00" value="${v || v === 0 && k === 'stmtBal' ? (v / 100).toFixed(2) : ''}">` : t === 'pct' ? `<input ${n} type="number" min="0" max="100" step="0.1" value="${esc(v)}">` : t === 'last4' ? `<input ${n} inputmode="numeric" maxlength="4" pattern="[0-9]{4}" value="${esc(v)}">` : `<input ${n} type="${t}" value="${esc(v)}">`;
  return `<label class="${t === 'area' || wide ? 'w' : ''}">${esc(l)}${x}</label>`;
}
function show(title, fields, vals, save, extra = {}) {
  cur = { fields, save, ...extra };
  $('dlg').innerHTML = `<form id="form" class="sheet"><h2 id="dlgt">${esc(title)}</h2>${extra.note ? `<p class="mute" style="margin-top:8px">${esc(extra.note)}</p>` : ''}<div class="fields">${fields.slice(0, extra.more || 99).map(f => field(f, vals[f[0]])).join('')}</div>${extra.more ? `<details><summary>More details</summary><div class="fields">${fields.slice(extra.more).map(f => field(f, vals[f[0]])).join('')}</div></details>` : ''}<p id="err" class="bad" role="alert"></p><div class="acts" style="margin:16px 0 0"><button type="button" class="pill" data-act="close">Cancel</button><button class="pill go">${esc(extra.go || 'Save')}</button></div>${extra.del && (['users', 'roles'].includes(extra.del[0]) ? isOwner() : can('remove')) ? '<button type="button" class="link bad" data-act="del" style="margin-top:14px">Delete</button>' : ''}${extra.more_ || ''}</form>`;
  syncCats(vals.cat); $('form').addEventListener('invalid', e => { const d = e.target.closest('details'); if (d) d.open = true; }, true);
  if (!$('dlg').open) $('dlg').showModal();
}
// only offer the categories that fit the chosen account
function syncCats(v) { const c = $('f-cat'), a = $('f-account'); if (!c || !a) return; const L = S.accounts[a.value]?.kind === 'Escrow' ? ESC_CATS : catNames(); c.innerHTML = opts(L, v ?? c.value); }
function openForm(col, id, preset = {}) {
  if (col === 'txns' && !all('accounts').length) return toast('Add a bank account first.');
  const F = FORMS[col], old = id ? S[col][id] : null;
  if (old?.wire) return location.hash = 'wire-' + old.wire;
  if (col === 'txns' && old && lockedWhy(old)) return show(`${old.payee}, ${usd(old.amt)}`, [['ref', 'Check or reference number'], ...(old.file && S.accounts[old.account]?.kind === 'Escrow' ? [['see', 'Who can see this in the client portal', [['', 'Standard for this category'], ...Object.entries(SEE_NAME)]]] : [])], old, v => patch('txns', id, v), { note: lockedWhy(old) });
  if (col === 'txns' && old?.pair) return show('Transfer', [], {}, async () => { }, { del: [col, id], key: null, info: 1 }), $('err').textContent = 'A transfer cannot be edited. Delete it, which removes both sides, and enter it again.', document.querySelector('#form .go').remove();
  let v = { ...F.d(), ...old, ...preset };
  if (col === 'txns') { v.dir = old ? (old.amt < 0 ? 'out' : 'in') : 'in'; if (old) v.amt = Math.abs(old.amt); if (preset.file) v.account = all('accounts').find(a => a.kind === 'Escrow')?.id; }
  show(F.t[id ? 1 : 0], F.f(), v, async val => {
    const d = { ...F.d(), ...old, ...(preset.file ? { file: preset.file } : {}), ...val };
    if (col === 'txns') {
      const k = S.accounts[d.account]?.kind;
      if (!d.amt || d.amt < 0) throw Error('Enter an amount above zero.');
      if (k === 'Escrow' && !d.file) throw Error('Choose the file this escrow money belongs to.');
      if (lockedWhy(old, d.date)) throw Error(lockedWhy(old, d.date));
      if (k === 'Escrow' !== ESC_CATS.includes(d.cat)) throw Error(k === 'Escrow' ? 'Choose an escrow category for an escrow account.' : 'Choose an income or expense category for an operating account.');
      if (d.dir === 'out') {
        d.amt = -d.amt;
        const was = old && old.file === d.file && S.accounts[old.account]?.kind === 'Escrow' ? old.amt : 0, left = held(d.file) - was + d.amt;
        if (k === 'Escrow' && left < 0) throw Error(`This would overdraw the file by ${usd(-left)}. Record the deposit first.`);
      }
      if (k === 'Escrow' && d.dir === 'out' && !d.how) throw Error('Choose how this was paid. For a wire, use Wires, so a second person can approve it.');
      delete d.dir;
    }
    if (col === 'accounts' && old && old.kind !== d.kind && all('txns').some(t => t.account === id)) throw Error('This account has transactions, so its kind cannot change.');
    if (col === 'files' && all('files').some(f => f.num === d.num && f.id !== id)) throw Error('Another file already uses that number.');
    if (col === 'users') {
      if (raw('users').some(u => u.id !== id && u.email.toLowerCase() === d.email.toLowerCase())) throw Error('Someone already uses that email.');
      if (old?.role === 'owner' && old.active && (d.role !== 'owner' || !d.active) && raw('users').filter(u => u.role === 'owner' && u.active).length < 2) throw Error('Keep at least one active owner.');
      if (roleDef(d.role).own && !d.rep) throw Error('Choose the commission record, so this person sees their own work.');
    }
    if (col === 'parties') {
      if (d.keep && !d.contact) { const hit = d.email && raw('contacts').find(c => (c.email || '').toLowerCase() === d.email.toLowerCase()); if (hit) d.contact = hit.id; else { d.contact = newId(); await put('contacts', d.contact, { name: d.name, company: d.company, phone: d.phone, email: d.email, role: TO_ROLE[d.role] || 'Other', stage: 'Active client', rep: '', next: '', step: '', notes: '' }); } }
      delete d.keep;
    }
    if (col === 'cats') { if (raw('cats').some(c => c.id !== id && c.name.toLowerCase() === d.name.toLowerCase()) || d.name.toLowerCase() === 'transfer') throw Error('Another category already uses that name.'); if (old && old.kind !== d.kind && raw('txns').some(t => t.cat === old.name)) throw Error('This category has entries, so its kind cannot change.'); if (old && !LIVE && old.name !== d.name) for (const c of ['txns', 'bills', 'vendors']) for (const x of raw(c)) if (x.cat === old.name && (c !== 'txns' || S.accounts[x.account]?.kind === 'Operating')) await patch(c, x.id, { cat: d.name }); }
    if (col === 'vendors') { if (raw('vendors').some(v => v.id !== id && v.name.toLowerCase() === d.name.toLowerCase())) throw Error('That vendor is already on your list.'); if (/\b\d{3}-\d{2}-\d{4}\b|\b\d{2}-\d{7}\b|\b\d{9}\b/.test([d.name, d.contact, d.note].join(' '))) throw Error('Do not enter tax ID numbers here. Keep the W-9 in your secure files.'); }
    if (col === 'bills') {
      if (!(d.amt > 0)) throw Error('Enter an amount above zero.'); const nv = (d.newVendor || '').trim(); delete d.newVendor;
      if (!d.vendor) { if (!nv) throw Error('Choose a vendor or type a new name.'); const hit = raw('vendors').find(v => v.name.toLowerCase() === nv.toLowerCase()); d.vendor = hit?.id || newId(); if (!hit) await put('vendors', d.vendor, { name: nv, cat: d.cat }); }
      if (d.ref && raw('bills').some(b => b.id !== id && b.vendor === d.vendor && (b.ref || '').toLowerCase() === d.ref.toLowerCase())) throw Error('You already entered that invoice from this vendor.');
      if (old && old.due !== d.due) d.dueDay = +d.due.slice(8);
    }
    if (col === 'reqs') d.doneOn = d.done ? old?.doneOn || today() : '';
    if (col === 'files') {
      if (old?.commPaid && old.rep !== d.rep) throw Error('The commission is already paid. Undo that payment before changing the team member.');
      if (isDone(d) && (!old?.plan || old.rep !== d.rep)) d.plan = planOf(d.rep);
    }
    if (col === 'users') await record(old ? `Changed ${d.name}: ${roleDef(d.role).name}, ${d.active ? 'active' : 'inactive'}` : `Added ${d.name} as ${roleDef(d.role).name}`);
    if (col === 'roles') await record(`${old ? 'Renamed' : 'Added'} role ${d.name}`);
    delete d.id; const nid = id || newId();
    await put(col, nid, d); if (col === 'files' && !id) await note(nid, 'File opened'); if (col === 'files' && !id && preset.party) { const c = S.contacts[preset.party.contact]; await put('parties', newId(), { file: nid, contact: preset.party.contact, role: preset.party.role, name: c.name, company: c.company || '', phone: c.phone || '', email: c.email || '' }); } if (col === 'roles' && !id) location.hash = 'role-' + nid; if (col === 'files' && !id) location.hash = 'file-' + nid;
  }, { del: id && [col, id], key: [col, id, preset], more: F.more });
}
$('dlg').addEventListener('submit', async e => {
  e.preventDefault(); const val = {}, b = e.target.querySelector('.go'); $('err').textContent = '';
  for (const [k, l, t] of cur.fields) { const x = $('f-' + k); val[k] = t === 'check' ? x.checked : t === 'money' ? cents(x.value) : t === 'pct' ? parseFloat(x.value) : x.value.trim(); if (Number.isNaN(val[k])) { $('err').textContent = `${l} needs to be a number, such as 1250.00.`; const o = x.closest('details'); if (o) o.open = true; x.focus(); return; } }
  b.disabled = true;
  try { const quiet = cur.quiet, done = cur.done || 'Saved.'; await cur.save(val); $('dlg').close(); if (!quiet) toast(done); } catch (x) { $('err').textContent = x?.message || 'That did not save. Please try again.'; } finally { b.disabled = false; }
});
$('dlg').addEventListener('close', () => { cur = null; $('dlg').innerHTML = ''; });

async function remove(col, id) {
  if (col === 'cats' && raw('txns').some(t => t.cat === S.cats[id].name)) throw Error('This category has entries. Turn it off instead.');
  if (col === 'vendors' && raw('bills').some(b => b.vendor === id)) throw Error('This vendor has bills, so it cannot be deleted.');
  if (col === 'txns' && lockedWhy(S.txns[id])) throw Error(lockedWhy(S.txns[id]));
  if (col === 'users') { const u = S.users[id]; if (u.role === 'owner' && raw('users').filter(x => x.role === 'owner' && x.active).length < 2) throw Error('Keep at least one active owner.'); await record(`Deleted user ${u.name}`); if (ui.as === id) ui.as = ''; }
  if (col === 'roles') { if (raw('users').some(u => u.role === id)) throw Error('People still have this role. Move them first.'); await record(`Deleted role ${S.roles[id].name}`); }
  if (col === 'files' && (all('txns').some(t => t.file === id) || all('docs').some(d => d.file === id))) throw Error('This file has transactions or documents. Mark it cancelled instead.');
  if (col === 'accounts' && all('txns').some(t => t.account === id)) throw Error('This account has transactions, so it cannot be deleted.');
  if (col === 'reps' && all('files').some(f => f.rep === id)) throw Error('This person is on one or more files. Change those files first.');
  if (col === 'txns') {
    if (S.txns[id].wire) throw Error('This entry came from an approved wire. If the wire is returned, record the money coming back.');
    if (all('files').some(f => f.commTxn === id)) throw Error('This is a commission payment. Undo it on the Commissions page.');
    const t = S.txns[id]; if (t.file && S.accounts[t.account]?.kind === 'Escrow' && t.amt > 0 && held(t.file) - t.amt < 0) throw Error('Deleting this deposit would overdraw the file.');
    if (t.pair && LIVE) return LIVE.ops.dropTransfer(id);
    if (t.pair && S.txns[t.pair]) await drop('txns', t.pair);
  }
  if (col === 'files' && !LIVE) for (const c of ['parties', 'reqs', 'log', 'conds']) for (const x of all(c)) if (x.file === id) await drop(c, x.id);
  await drop(col, id); const up = { files: 'closings', contacts: 'clients', accounts: 'accounting', reps: 'commissions', lenders: 'lenders', cats: 'cats', vendors: 'vendors', users: 'users', roles: 'roles' }[col]; if (up) location.hash = up;
}

/* ---------- actions ---------- */
const ACT = {
  deal: d => { const c = S.contacts[d.id]; openForm('files', null, { [d.k]: c.company || c.name, rep: c.rep || '', party: { contact: d.id, role: d.k === 'buyer' ? 'Buyer' : 'Seller' } }); },
  mydeal: d => { ui.portal = d.id; ui.side = d.k; draw(); scrollTo(0, 0); },
  wirenew: d => wireForm(null, d.file || ''), wireedit: d => wireForm(d.id),
  wireok: d => { const w = S.wires[d.id]; show(`Approve ${usd(w.amt)} to ${w.payee}`, [['last4', 'Last four digits, read from the verified instructions', 'last4', 1], ['sure', 'I checked the payee, amount and phone verification', 'check']], {}, async v => { if (!v.sure) throw Error('Check the details, then tick the box.'); await wops().decide(d.id, true, v.last4, ''); }); },
  wireno: d => show('Refuse this wire', [['why', 'What needs to be fixed', 'area', 1]], {}, v => wops().decide(d.id, false, '', v.why)),
  wiresent: d => show('Record as sent', [['ref', 'Bank confirmation number', 'text', 1], ['date', 'Date sent', 'date', 1]], { date: today() }, v => wops().sent(d.id, v, newId())),
  wirecancel: async (d, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Press again to cancel'; return; } attempt(() => wops().cancel(d.id), 'Wire cancelled.'); },
  pick: d => { const u = $('up'); u.dataset.id = d.id; u.value = ''; u.click(); }, // the file box lives outside the page area, so a refresh cannot lose a choice
  opendoc: d => attempt(() => assets.open(S.docs[d.id].blob, S.docs[d.id].name)),
  viewas: d => { ui.as = d.id; location.hash = 'home'; draw(); scrollTo(0, 0); },
  exitas: () => { ui.as = ''; location.hash = 'users'; draw(); },
  setarea: d => saveRole(d.id, r => { r.areas[d.k] = +d.v; }, `${AREAS.find(a => a[0] === d.k)[1]} set to ${['no access', 'view', 'edit'][+d.v]}`),
  setcan: (d, el) => saveRole(d.id, r => { r.can[d.k] = el.checked; }, `${CANS.find(a => a[0] === d.k)[1]} turned ${el.checked ? 'on' : 'off'}`),
  setown: (d, el) => saveRole(d.id, r => { r.own = el.checked; }, `Own work only turned ${el.checked ? 'on' : 'off'}`),
  resetrole: d => attempt(async () => { const n = roleDef(d.id).name; await put('roles', d.id, structuredClone(RDEF[d.id])); await record(`${n} reset to the standard permissions`); }, 'Reset.'),
  sort: d => { const i = +d.i, s = sorts[d.t]; sorts[d.t] = [i, s[0] === i ? -s[1] : 1]; draw(); },
  seg: d => { ui[d.k] = d.v; draw(); },
  report: async d => { const R = REPORTS[d.id], r = R[3](), c = v => { v = String(v ?? ''); if (/^[=+@\t\r]|^-(?![\d.]+$)/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }; try { await downloads.save({ filename: `Hampton Title ${R[0].toLowerCase()} ${today()}.csv`, data: [r.cols, ...r.rows.map(x => x[3])].map(x => x.map(c).join(',')).join('\r\n') }); } catch { toast('The file was not saved.'); } },
  go: d => { location.hash = d.to; }, close: () => $('dlg').close(),
  new: d => openForm(d.col, null, Object.fromEntries(['file', 'account', 'name'].filter(k => d[k]).map(k => [k, d[k]]))),
  edit: d => openForm(d.col, d.id),
  del: async (d, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Press again to delete for good'; return; } try { await remove(...cur.del); $('dlg').close(); toast('Deleted.'); } catch (e) { $('err').textContent = e.message; } },
  stage: d => { const n = +d.n, f = S.files[d.id]; if (n < 4 && f.commPaid) return toast('Undo the commission payment before reopening this file.'); const why = blocked(d.id, n); if (why) return toast(why); attempt(async () => { await patch('files', d.id, { stage: n, ...(n < 4 ? { plan: null } : f.plan ? {} : { plan: planOf(f.rep) }) }); await note(d.id, 'Moved to ' + STAGES[n].toLowerCase()); }, 'Moved to ' + STAGES[n].toLowerCase() + '.'); },
  task: (d, el) => {
    const f = S.files[d.id], on = el.type === 'checkbox' ? el.checked : false, j = JOURNEY.find(x => d.k in x[5]), was = stepOf(f, j).all;
    if (d.k === 'funded' && on && !f.tasks?.wire) { toast('Verify wire instructions by phone before funding.'); return draw(); }
    if (d.k === 'wire' && !on && f.tasks?.funded) { toast('This file has already funded.'); return draw(); }
    const stop = on ? lenderStop(d.id, d.k) : ''; if (stop) { toast(stop); return draw(); }
    if (d.k === 'signed' && !on && f.tasks?.funded) { toast('This file has already funded.'); return draw(); }
    const tasks = { ...f.tasks, [d.k]: d.na ? 'na' : on ? today() : false };
    return attempt(async () => { await patch('files', d.id, { tasks, ...(d.k === 'contacted' && on ? { touchOn: today() } : {}) }); if (!was && stepOf({ tasks }, j).all) await note(d.id, (d.na && stepOf({ tasks }, j).na ? 'Not needed: ' : 'Completed: ') + j[1]); }).then(ok => ok || draw());
  },
  touch: d => { const f = { ...S.files[d.id], id: d.id }, w = weekly(f), P = all('parties').filter(p => p.file === d.id && ['Buyer', 'Seller'].includes(p.role));
    compose('Weekly update', P, `Weekly update: ${f.address}`, `Hello,\n\nHere is your weekly update for ${f.address} (file ${f.num}).\n\nWhere things stand: ${w.now}\n${w.news}${w.ask ? `\n\nWhat we need from you: ${w.ask}` : ''}${w.next ? `\n\nNext important date\n${w.next}` : ''}\n\nQuestions? Reply here or call (832) 957-1487. We never change wire instructions by email.\n\n${f.officer || 'Hampton Title'}\nHampton Title`, async () => { await patch('files', d.id, { touchOn: today(), update: `${w.now} ${w.news}`, updateOn: today() }); await note(d.id, `Weekly update sent${P.length ? ' to ' + P.map(p => p.name).join(', ') : ''}`); }); },
  call: d => show('Log a weekly call', [['who', 'Who you spoke with', 'text', 1], ['text', 'What you discussed', 'area', 1]], { who: all('parties').find(p => p.file === d.id && p.role === 'Buyer')?.name || '' }, async v => { await patch('files', d.id, { touchOn: today() }); await put('log', newId(), { file: d.id, at: stamp(), auto: false, by: me().name, text: `Weekly call with ${v.who}: ${v.text}` }); }),
  remind: d => { const f = { ...S.files[d.id], id: d.id }, k = d.k, P = people4(f, k); compose(DATES[k], P, `${DATES[k]} ${short(f[k])}: ${f.address}`, `Hello,\n\nThis is a reminder about ${f.address} (file ${f.num}).\n\n${DATES[k]}: ${longDay(f[k])}\n\n${REMIND[k][2]}\n\n${f.officer || 'Hampton Title'}\nHampton Title\n(832) 957-1487`, async () => { if (d.key) await patch('files', d.id, { sent: { ...S.files[d.id].sent, [d.key]: today() } }); await note(d.id, `Reminder sent: ${DATES[k]}, ${short(f[k])}${P.length ? ' (' + P.map(p => p.name).join(', ') + ')' : ''}`); }); },
  senddates: d => { const f = { ...S.files[d.id], id: d.id }, P = all('parties').filter(p => p.file === d.id && ['Buyer', "Buyer's agent", 'Loan officer'].includes(p.role)), L = Object.keys(DATES).filter(k => f[k]).sort((a, b) => f[a].localeCompare(f[b])); compose('Critical dates', P, `Your critical dates: ${f.address}`, `Hello,\n\nHere are the critical dates we have for ${f.address} (file ${f.num}).\n\n${L.map(k => `${DATES[k]}: ${longDay(f[k])}`).join('\n')}\n\nPlease check these against your contract and tell us right away if anything is different. The contract controls if there is a conflict.\n\nBefore sending money, call us at (832) 957-1487 to verify the wire instructions. We never change them by email.\n\n${f.officer || 'Hampton Title'}\nHampton Title\n(832) 957-1487`, () => note(d.id, `Critical dates sent${P.length ? ' to ' + P.map(p => p.name).join(', ') : ''}`)); },
  copymsg: async (d, el) => { try { await navigator.clipboard.writeText($('msg').value); el.textContent = 'Copied'; } catch { $('msg').select(); toast('Select the message and copy it.'); } },
  marksent: async () => { const f = onSent; if (await attempt(f, 'Marked as sent.')) $('dlg').close(); },
  step: d => { ui.step = ui.step === d.k ? '-' : d.k; draw(); },
  client: d => { ui.portal = d.id; location.hash = 'portal'; },
  qualia: d => {
    const f = { ...S.files[d.id], id: d.id }, m = missing(f), first = m.length ? m : ['closeDate', 'premium'], F = [...QF.filter(x => first.includes(x[0])), ['qBal', 'Escrow balance in Qualia today', 'text'], ...QF.filter(x => !first.includes(x[0]))];
    show(`Update ${addr(f)} from Qualia`, F, { ...f, qBal: '' }, async v => {
      const ext = v.ext; if (ext && all('files').some(x => x.ext === ext && x.id !== d.id)) throw Error('Another file already uses that Qualia number.');
      const b = v.qBal === '' ? null : cents(v.qBal); if (Number.isNaN(b)) throw Error('The escrow balance needs to be a number, such as 1250.00.'); delete v.qBal;
      const same = k => (v[k] || '') === (S.files[d.id][k] || ''), ch = QF.filter(x => !same(x[0])).map(x => x[0] === 'ext' ? 'Qualia file number' : x[1].toLowerCase()), t = S.files[d.id].tasks;
      await patch('files', d.id, { ...v, syncedOn: today(), ...(b === null ? {} : { qBal: b, qBalOn: today() }), ...(v.cash && !t?.lender ? { tasks: { ...t, lender: 'na' } } : {}) });
      const g = b === null ? 0 : heldOn(d.id, today()) - b;
      await note(d.id, (ch.length ? 'Updated from Qualia: ' + ch.join(', ') : 'Checked against Qualia, no changes') + (b === null ? '' : g ? `. Escrow differs by ${usd(Math.abs(g))}` : '. Escrow balances match'));
    }, { more: first.length + 1 });
  },
  cond: (d, el) => { const f = S.files[S.conds[d.id].file]; if (!el.checked && f.tasks?.funded && S.conds[d.id].phase !== 'post') { toast('This file has already funded.'); return draw(); } return attempt(() => patch('conds', d.id, { done: el.checked, doneOn: el.checked ? today() : '' })).then(ok => ok || draw()); },
  applylender: async d => { const f = S.files[d.id], l = lenderOf(f); if (!l) return; busy = true; await attempt(async () => { let n = 0; for (const [p] of LPH) for (const text of lines(l[p])) await steady(() => put('conds', newId(), { file: d.id, phase: p, text, done: false, doneOn: '', n: n++, std: true })); await patch('files', d.id, { tasks: { ...f.tasks, lender: f.tasks?.lender || today() }, instrDate: f.instrDate || today() }); await note(d.id, `${l.name} standard instructions added`); }, 'Lender instructions added.'); busy = false; draw(); },
  addconds: d => show('Add lender items', [['phase', 'When', LPH], ['text', 'Paste or type the instructions, one per line', 'area', 1]], { phase: 'pre' }, async v => { const L = lines(v.text); if (!L.length) throw Error('Enter at least one item.'); let n = Date.now(); for (const text of L) await steady(() => put('conds', newId(), { file: d.id, phase: v.phase, text, done: false, doneOn: '', n: n++ })); await note(d.id, `${L.length} lender ${L.length === 1 ? 'item' : 'items'} added`); }),
  loan: d => { const f = S.files[d.id]; show('Loan and instructions', [['lender', 'Lender', 'text', 1], ['loanNo', 'Loan number'], ['loan', 'Loan amount', 'money', 1], ['instrDate', 'Instructions dated', 'date'], ['instrExpire', 'Good through', 'date'], ['rescission', 'Rescission ends, if it applies', 'date'], ['instrNote', 'Special instructions', 'area']], f, async v => { const rev = f.authNo && f.instrDate && v.instrDate !== f.instrDate && !f.tasks?.funded; await patch('files', d.id, { ...v, ...(rev ? { authNo: '', authBy: '', authDate: '', authTime: '' } : {}) }); if (rev) await note(d.id, 'Lender instructions revised. Funding authorization cleared.'); }); },
  auth: d => { const why = lenderStop(d.id, 'funded'); if (why && !/authorization/.test(why)) return toast(why); show('Funding authorization', [['authNo', 'Authorization or funding number', 'text', 1], ['authBy', 'Given by', 'text', 1], ['authDate', 'Date', 'date', 1], ['authTime', 'Time', 'time', 1]], { authDate: today(), authTime: stamp().slice(11), ...S.files[d.id].authNo ? S.files[d.id] : {} }, async v => { await patch('files', d.id, v); await note(d.id, `Funding authorized by ${v.authBy}, number ${v.authNo}`); }); },
  req: (d, el) => attempt(() => patch('reqs', d.id, { done: el.checked, doneOn: el.checked ? today() : '' })).then(ok => ok || draw()),
  dates: d => show('Critical dates', FORMS.dates.f(), S.files[d.id], v => patch('files', d.id, v)),
  clear: (d, el) => { if (S.txns[d.id].recon) { toast('This entry is on a finished reconciliation.'); return draw(); } return ACT.clear2(d, el); },
  clear2: (d, el) => attempt(() => patch('txns', d.id, { cleared: el.checked })).then(ok => ok || draw()),
  share: (d, el) => attempt(() => patch('docs', d.id, { shared: el.checked })).then(ok => ok || draw()),
  deldoc: async (d, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Press again'; return; } attempt(async () => { const b = S.docs[d.id].blob; if (LIVE) { await drop('docs', d.id); await assets.delete(b); } else { await assets?.delete(b); await drop('docs', d.id); } }, 'Document deleted.'); },
  settings: () => show('Office settings', [['goal', 'Monthly revenue goal', 'money'], ['share', 'Our share of title premium, percent', 'pct', 1], ['lead1', 'First reminder, days before', 'pct', 1], ['lead2', 'Second reminder, days before', 'pct', 1], ['syncDays', 'Update from Qualia every, days', 'pct', 1]], { goal: setting('goal', 0), share: setting('share', 85), lead1: setting('lead1', 3), lead2: setting('lead2', 1), syncDays: setting('syncDays', 7) }, v => put('settings', 'main', v)),
  stmt: d => { const w = recState(d.id), r = lastRecon(d.id); let g = monthEnd(); if (r && r.date >= g) g = today(); show('Bank statement', [['date', 'Statement ending date', 'date', 1], ['stmtBal', 'Ending balance', 'money', 1]], w ? { date: w.date, stmtBal: w.bal } : { date: g }, async v => { if (v.date > today()) throw Error('The statement date cannot be in the future.'); if (r && v.date <= r.date) throw Error(`This account is already reconciled through ${nice(r.date)}.`); ui.rec = { acct: d.id, date: v.date, bal: v.stmtBal, sel: new Set(raw('txns').filter(t => t.account === d.id && !t.recon && t.date <= v.date && (w ? w.sel.has(t.id) : t.cleared)).map(t => t.id)) }; location.hash = 'recon-' + d.id; draw(); }, { quiet: true }); },
  rectick: (d, el) => { el.checked ? ui.rec.sel.add(d.id) : ui.rec.sel.delete(d.id); draw(); },
  recall: d => { const T = raw('txns').filter(t => t.account === d.id && !t.recon && t.date <= ui.rec.date), full = T.every(t => ui.rec.sel.has(t.id)); ui.rec.sel = new Set(full ? [] : T.map(t => t.id)); draw(); },
  recfinish: d => attempt(async () => { await bops().finish(newId(), ui.rec); ui.rec = null; draw(); }, 'Reconciled.'),
  recundo: (d, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Press again'; return; } attempt(() => bops().undo(d.id), 'Undone. Its entries can change again.'); },
  bankimport: d => { cur = null; $('dlg').innerHTML = `<div class="sheet"><h2 id="dlgt">Choose a bank file</h2><p style="margin:14px 0">Use a CSV file of recent activity from your bank. Nothing changes until you review it and press Save.</p><label>CSV file<input type="file" id="bankcsv" data-id="${esc(d.id)}" accept=".csv,text/csv" style="margin-top:6px"></label><p id="err" class="bad" role="alert"></p><div class="acts" style="margin:16px 0 0">${mode === 'local' ? btn('trybank', 'Try a sample file', 'pill go', `data-id="${esc(d.id)}"`) : ''}${btn('close', 'Cancel')}</div></div>`; $('dlg').showModal(); },
  trybank: d => mapBank(d.id, csvRows(`Date,Description,Amount\n${[[-4, 'OFFICE LEASE ACH DEBIT', '-3100.00'], [-10, 'TITLE PLANT ACCESS 0091', '-640.00'], [-3, 'BANK SERVICE FEE', '-25.00'], [-2, 'TITLE PLANT ACCESS 0092', '-89.00'], [-1, 'STAPLES STORE 221', '-64.18']].map(x => [plus(x[0]), x[1], x[2]].join(',')).join('\n')}`)),
  banksave: d => attempt(async () => { const b = ui.bank, E = S.accounts[b.acct].kind === 'Escrow', left = []; let n = 0; for (const r of b.rows) { if (r.match) await patch('txns', r.match, { cleared: true, imp: r.imp }); else if (!E && r.cat) await put('txns', newId(), { account: b.acct, date: r.date, amt: r.amt, payee: r.payee || r.desc, cat: r.cat, file: '', how: '', ref: '', imp: r.imp, cleared: true }); else { left.push(r); continue; } n++; r.done = true; b.rows = b.rows.filter(x => !x.done); } toast(`${n} saved.`); draw(); }),
  paybill: d => { const b = S.bills[d.id], A = raw('accounts').filter(a => a.kind === 'Operating'); if (!A.length) return toast('Add an operating account first.'); show(`Pay ${usd(b.amt)} to ${nameOf('vendors', b.vendor)}`, [['account', 'Pay from', A.map(a => [a.id, a.name])], ['date', 'Date paid', 'date', 1], ['how', 'How', [['ACH', 'Bank transfer (ACH)'], 'Check', 'Card', 'Other']], ['ref', 'Check or confirmation number']], { date: today() }, v => { if (closedOn() && v.date <= closedOn()) throw Error(`The books are closed through ${nice(closedOn())}.`); return bops().pay(d.id, v, newId(), newId()); }); },
  unpaybill: d => attempt(() => bops().unpay(d.id), 'Payment undone.'),
  closebooks: () => show('Close the books', [['date', 'Close through', 'date', 1]], { date: closedOn() && closedOn() >= monthEnd() ? closedOn() : monthEnd() }, v => bops().close(v.date), { note: `Entries on or before this date will be locked. Every account must be reconciled through it first.${closedOn() ? ` Currently closed through ${nice(closedOn())}.` : ''}`, more_: closedOn() && isOwner() ? btn('reopen', 'Reopen the books', 'link bad') : '' }),
  reopen: () => show('Reopen the books', [['date', 'Keep closed through, or leave blank to reopen everything', 'date']], {}, async v => { if (v.date && v.date >= closedOn()) throw Error('Choose an earlier date.'); await bops().reopen(v.date); }),
  update: d => show('Update for the client', [['update', 'Message', 'area']], S.files[d.id], v => patch('files', d.id, { ...v, updateOn: today() })),
  transfer: () => {
    const A = all('accounts'); if (A.length < 2) return toast('Add a second bank account first.');
    const o = A.map(a => [a.id, a.name]), from = A.find(a => a.kind === 'Escrow') || A[0], to = A.find(a => a.id !== from.id && a.kind === 'Operating') || A.find(a => a.id !== from.id);
    show('Transfer between accounts', [['from', 'From', o], ['to', 'To', o], ['amt', 'Amount', 'money', 1], ['date', 'Date', 'date', 1], ['file', 'File, required for escrow', fileOpts()]], { from: from.id, to: to.id, date: today() }, async v => {
      const a = S.accounts[v.from], b = S.accounts[v.to], esc1 = a.kind === 'Escrow', esc2 = b.kind === 'Escrow';
      if (v.from === v.to) throw Error('Choose two different accounts.'); if (!(v.amt > 0)) throw Error('Enter an amount above zero.');
      if ((esc1 || esc2) && !v.file) throw Error('Choose the file this escrow money belongs to.');
      if (esc1 && held(v.file) < v.amt) throw Error(`That file only holds ${usd(held(v.file))}.`);
      const x = newId(), y = newId(); if (LIVE) return LIVE.ops.transfer(x, y, v);
      const base = { date: v.date, file: v.file, ref: '', cleared: false };
      await put('txns', x, { ...base, account: v.from, amt: -v.amt, payee: 'Transfer to ' + b.name, cat: esc1 && !esc2 ? 'Title premium and fees' : 'Transfer', pair: y });
      try { await put('txns', y, { ...base, account: v.to, amt: v.amt, payee: 'Transfer from ' + a.name, cat: esc1 && !esc2 ? 'Title and escrow income' : 'Transfer', pair: x }); } catch (e) { await drop('txns', x); throw e; }
    });
  },
  pay: d => {
    const f = S.files[d.id], A = all('accounts').filter(a => a.kind === 'Operating'), amt = commission(f); if (!A.length) return toast('Add an operating account first.'); if (!amt) return toast('There is no commission to pay on this file.');
    show(`Record ${usd(amt)} to ${nameOf('reps', f.rep)}`, [['account', 'Paid from', A.map(a => [a.id, a.name])], ['date', 'Date paid', 'date', 1]], { date: today() }, async v => { const t = newId(); if (LIVE) return LIVE.ops.pay(d.id, v, t); await put('txns', t, { account: v.account, date: v.date, amt: -amt, payee: nameOf('reps', f.rep), cat: 'Commissions', file: d.id, ref: '', cleared: false }); try { await patch('files', d.id, { commPaid: v.date, commAmt: amt, commTxn: t }); } catch (e) { await drop('txns', t); throw e; } });
  },
  unpay: d => attempt(async () => { if (LIVE) return LIVE.ops.unpay(d.id); const t = S.files[d.id].commTxn; await patch('files', d.id, { commPaid: '', commAmt: 0, commTxn: '' }); if (t && S.txns[t]) await drop('txns', t); }, 'Payment removed.'),
  import: () => { cur = null; $('dlg').innerHTML = `<div class="sheet"><h2 id="dlgt">Import from Qualia</h2><p style="margin:14px 0">Run an order report in Qualia, export it as CSV, and choose it here. You match the columns next. Files already here are updated by file number, not duplicated.</p><label>CSV file<input type="file" id="imp" accept=".csv,text/csv" style="margin-top:6px"></label><p id="err" class="bad" role="alert"></p><div class="acts" style="margin:16px 0 0">${mode === 'local' ? btn('trycsv', 'Try a sample report', 'pill go') : ''}${btn('close', 'Cancel')}</div></div>`; $('dlg').showModal(); },
  trycsv: () => mapForm(csvRows('Order Number,Property Address,Order Type,Status,County,Buyer,Seller,Opened Date,Closing Date,Sales Price,Title Premium,Escrow Fee,Escrow Officer\nQ-1041,"52 Harbor Mist Ln, Pearland",Residential purchase,Commitment sent,Brazoria,Amy Stone,Paul Reed,12/08/2026,01/14/2027,"$398,000",2420,650,Grace Lin\nQ-1042,"810 Fannin St, Houston",Commercial purchase,Open,Harris,Bright Path LLC,Fannin Holdings,12/15/2026,02/11/2027,"$2,100,000",10350,900,Grace Lin\nQ-1043,,Refinance,Open,Harris,Joe Lane,,12/16/2026,01/20/2027,,1500,650,Grace Lin')),
  csvfiles: async () => { const c = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, m = v => ((v || 0) / 100).toFixed(2); try { await downloads.save({ filename: 'Hampton Title files.csv', data: ['File Number,Title Software Number,Property Address,Type,Status,County,Buyer,Seller,Opened,Closing Date,Lender,Underwriter,Escrow Officer,Business Development,Sales Price,Loan Amount,Title Premium,Escrow Fee,Other Fees,Commission', ...all('files').map(f => [f.num, f.ext, f.address, f.type, f.cancelled ? 'Cancelled' : STAGES[f.stage], f.county, f.buyer, f.seller, f.openDate, f.closeDate, f.lender, f.under, f.officer, nameOf('reps', f.rep)].map(c).concat([f.price, f.loan, f.premium, f.escrowFee, f.otherFees, commission(f)].map(m)).join(','))].join('\r\n') }); } catch { toast('The file was not saved.'); } },
  csv: async d => { const a = S.accounts[d.id], c = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }; const rows = all('txns').filter(t => t.account === d.id).sort(byDate('date')).map(t => [c(t.date), c(t.payee), c(t.cat), c(S.files[t.file]?.num), c(t.ref), t.cleared ? 'Yes' : 'No', (t.amt / 100).toFixed(2)].join(',')); try { await downloads.save({ filename: a.name.replace(/[^\w -]/g, '') + ' register.csv', data: ['Date,Payee,Category,File,Reference,Cleared,Amount', ...rows].join('\r\n') }); } catch { toast('The file was not saved.'); } },
  wipe: () => show('Delete all data', [['phrase', 'Type DELETE ALL DATA to confirm', 'text', 1]], {}, async v => { if (v.phrase.trim().toUpperCase() !== 'DELETE ALL DATA') throw Error('Type DELETE ALL DATA to confirm.'); await wipeAll(v.phrase); ui.rec = ui.bank = null; location.hash = 'home'; draw(); }, { note: 'This removes every closing, client, lender, bank account, transaction, wire, bill, vendor, document and the change history, for everyone. It cannot be undone. Users, roles, settings, categories and policies stay.', go: 'Delete everything', done: 'All data deleted.' }),
  golive: () => show('Start using real data', [['phrase', 'Type REAL DATA to confirm', 'text', 1]], {}, async v => { if (v.phrase.trim().toUpperCase() !== 'REAL DATA') throw Error('Type REAL DATA to confirm.'); if (LIVE) await LIVE.ops.office.real(v.phrase); else await put('settings', 'main', { ...S.settings.main, realSince: today() }); }, { note: 'Do this once testing is over and the test data is gone. From then on, nobody can delete everything from this app, because title records must be kept for years. This cannot be undone here.', go: 'Start', done: 'You are now using real data.' }),
  restart: () => { for (const c of COLS) S[c] = {}; for (const [c, id, v] of sample()) S[c][id] = v; ui.rec = ui.bank = null; ui.as = ''; location.hash = 'home'; draw(); toast('Sample records are back.'); },
  sample: async () => { const L = sample(); busy = true; let n = 0; const ok = await attempt(async () => { for (const [c, id, v] of L) { toast(`Loading sample data, ${++n} of ${L.length}`); await steady(() => put(c, id, { ...v, sample: true })); } }, 'Sample data loaded.'); busy = false; draw(); return ok; },
  unsample: async () => { busy = true; await attempt(async () => { for (const c of COLS) for (const x of all(c)) if (x.sample) { toast('Removing sample data'); await steady(() => drop(c, x.id)); } }, 'Sample data removed.'); busy = false; draw(); }
};
const saveRole = (id, f, text) => attempt(async () => { const x = structuredClone(roleDef(id)); delete x.id; f(x); await put('roles', id, x); await record(`${x.name}: ${text}`); }, 'Saved.');
const steady = async f => { if (LIVE) return f(); try { await f(); } catch { await new Promise(r => setTimeout(r, 2500)); await f(); } };
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && el.type !== 'checkbox' && e.target.type !== 'checkbox') { if (!allowed(el.dataset.act, el.dataset)) return toast('Your role does not allow that.'); ACT[el.dataset.act](el.dataset, el); } });
document.addEventListener('change', async e => {
  const el = e.target; if (el.type === 'checkbox' && el.dataset.act && !allowed(el.dataset.act, el.dataset)) { toast('Your role does not allow that.'); return draw(); }
  if (el.type === 'checkbox' && el.dataset.act) return ACT[el.dataset.act](el.dataset, el);
  if (el.id === 'f-contact' && S.contacts[el.value]) { const c = S.contacts[el.value]; for (const k of ['name', 'company', 'phone', 'email']) $('f-' + k).value = c[k] || ''; }
  if (el.id === 'f-account') syncCats();
  if (el.dataset.ui && el.type !== 'search') { ui[el.dataset.ui] = el.value; draw(); }
  if (el.dataset.bank) { const x = ui.bank.rows[+el.dataset.bank]; x.cat = el.value; return draw(); }
  if (el.id === 'bankcsv' && el.files[0]) { try { const R = csvRows(await el.files[0].text()); if (R.length < 2) throw 0; mapBank(el.dataset.id, R); } catch { $('err').textContent = 'That file has no rows to read. Download the activity as CSV and try again.'; } return; }
  if (el.id === 'f-vendor' && S.vendors[el.value]?.cat && $('f-cat')) $('f-cat').value = S.vendors[el.value].cat;
  if (el.id === 'imp' && el.files[0]) { try { const R = csvRows(await el.files[0].text()); if (R.length < 2) throw 0; mapForm(R); } catch { $('err').textContent = 'That file has no rows to import. Export the report as CSV and try again.'; } return; }
  if (el.id === 'up') { const file = el.dataset.id, list = [...el.files]; for (const x of list) { toast('Uploading ' + x.name); await attempt(async () => { const r = await assets.upload(x, file); await put('docs', newId(), { file, name: x.name, blob: r.id, size: r.sizeBytes, date: today(), shared: false }); }, x.name + ' uploaded.'); } el.value = ''; }
});
document.addEventListener('input', e => { if (e.target.type === 'search') { ui[e.target.dataset.ui] = e.target.value; draw(); } });

/* ---------- sample data ---------- */
function sample() {
  const o = [], add = (c, id, v) => o.push([c, 'smp' + id, v]), s = x => 'smp' + x, k = n => n * 100, tk = n => Object.fromEntries(Object.keys(TASKS).slice(0, n).map(x => [x, true]));
  add('reps', 'r1', { name: 'Dana Whitfield', base: 'share', prem: 10, fee: 0, flat: 0, w2: true }); add('reps', 'r2', { name: 'Luis Ortega', base: 'share', prem: 15, fee: 5, flat: k(50), w2: true });
  add('accounts', 'esc', { name: 'Escrow trust', kind: 'Escrow', bank: 'Sample Bank', last4: '0142', opening: 0, stmtDate: plus(-3), stmtBal: k(22480) });
  add('accounts', 'op', { name: 'Operating', kind: 'Operating', bank: 'Sample Bank', last4: '0177', opening: k(42000) }); add('accounts', 'pay', { name: 'Payroll', kind: 'Operating', bank: 'Sample Bank', last4: '0193', opening: k(9000) });
  [['c1', 'Priya Nair', 'Bayou Realty Group', 'Real estate agent', 'Active client', -1, 'Thank her for the Maple Bend file'], ['c2', 'Marcus Bell', 'Lone Oak Lending', 'Lender', 'Active client', 6, 'Quarterly check-in'], ['c3', 'Teresa Vaughn', 'Vaughn Custom Homes', 'Builder or developer', 'Meeting set', 2, 'Bring builder rate sheet'], ['c4', 'Owen Park', 'Park Street Realty', 'Real estate agent', 'New lead', 0, 'First call'], ['c5', 'Aisha Rahman', 'Rahman Holdings', 'Investor', 'Contacted', 4, 'Send commercial services overview']].forEach(([id, name, company, role, stage, n, step], i) => add('contacts', id, { name, company, role, stage, phone: '(832) 555-01' + (20 + i), email: name.split(' ')[0].toLowerCase() + '@example.com', next: plus(n), step, rep: s(i % 2 ? 'r2' : 'r1'), notes: '' }));
  const F = [['f1', '1418 Maple Bend Dr, Sugar Land', 'Residential purchase', 'Fort Bend', 'Elena and Mark Cho', 'Ruth Delgado', 3, -28, 2, 485000, 388000, 2900, 'c1', 'r1', 14], ['f2', '905 Heights Oak Ln, Houston', 'Residential purchase', 'Harris', 'Jordan Fields', 'Carla Simms', 2, -16, 12, 362000, 343900, 2250, 'c1', 'r1', 9], ['f3', '2200 Westpark Unit B, Houston', 'Commercial purchase', 'Harris', 'Rahman Holdings', 'Westpark Partners', 1, -9, 30, 1850000, 1295000, 9400, 'c5', 'r2', 3], ['f4', '77 Cypress Hollow, Katy', 'Refinance', 'Harris', 'Nina Brooks', '', 0, -2, 21, 0, 275000, 1750, 'c2', 'r2', 1], ['f5', '3311 Pecan Grove, Richmond', 'Residential purchase', 'Fort Bend', 'Sam Osei', 'Gail Turner', 4, -40, -6, 410000, 328000, 2500, 'c2', 'r1', 18], ['f6', '640 Lakeview Ct, Missouri City', 'Residential purchase', 'Fort Bend', 'Hannah Reyes', 'Rahman Holdings', 5, -72, -38, 529000, 423200, 3150, 'c1', 'r1', 22], ['f7', '18 Bluebonnet Way, Pearland', 'New construction', 'Brazoria', 'Ian Walsh', 'Vaughn Custom Homes', 5, -104, -69, 447000, 357600, 2700, 'c3', 'r2', 22], ['f8', '26 Willow Crest Ln, Sugar Land', 'Residential purchase', 'Fort Bend', 'Drew Hale', 'Elena and Mark Cho', 2, -20, 9, 398000, 318400, 2430, 'c1', 'r1', 9]];
  add('contacts', 'c6', { name: 'Elena Cho', company: '', role: 'Buyer and seller', stage: 'Active client', phone: '(832) 555-0141', email: 'elena@example.com', next: plus(1), step: 'Coordinate her sale and purchase', rep: s('r1'), notes: 'Selling Willow Crest to buy Maple Bend. Keep both closings in step.' });
  F.forEach(([id, address, type, county, buyer, seller, stage, a, b, price, loan, prem, src, rep, t], i) => add('files', id, { num: 'SAMPLE-' + String(i + 1).padStart(3, '0'), address, type, county, buyer, seller, stage, openDate: plus(a), closeDate: plus(b, true), price: k(price), loan: k(loan), lender: 'Lone Oak Lending', under: UNDER[i % UNDER.length], premium: k(prem), escrowFee: k(650), otherFees: k(120), officer: 'Grace Lin', source: s(src), rep: s(rep), plan: stage < 4 ? null : rep === 'r1' ? { base: 'share', prem: 10, fee: 0, flat: 0 } : { base: 'share', prem: 15, fee: 5, flat: k(50) }, ext: '', tasks: tk(t), notes: '', update: i ? '' : 'Your lender has sent its instructions. We will share the final settlement statement for your review soon.', cancelled: false }));
  const K = Object.keys(TASKS); for (const x of o) if (x[0] === 'files') { const v = x[2], c = K.filter(t => v.tasks[t]).length, a = parse(v.openDate), end = v.stage > 3 ? parse(v.closeDate) : new Date(), step = Math.max(0, (end - a) / 864e5 / (c + 1)); v.tasks = Object.fromEntries(K.slice(0, c).map((t, i) => { const d = new Date(a); d.setDate(d.getDate() + Math.floor(step * (i + 1))); return [t, iso(d)]; })); }
  const F_ = id => o.find(x => x[1] === s(id))[2]; F_('f2').tasks.hoa = false; F_('f4').tasks.earnest = 'na'; F_('f6').tasks.endorse = 'na'; Object.assign(F_('f1').tasks, { schedule: plus(-1) });
  /* extra */ const F_x = id => o.find(x => x[1] === s(id))[2]; Object.assign(F_('f1'), { option: plus(-20, true), commitDue: plus(-12, true), objection: plus(-6, true), loanDue: plus(-4, true) }); Object.assign(F_('f2'), { surveyDue: plus(1, true), option: plus(-8, true), commitDue: plus(-1, true), objection: plus(2, true), loanDue: plus(6, true) }); Object.assign(F_('f3'), { commitDue: plus(8, true), surveyDue: plus(12, true), objection: plus(16, true) });
  let u = 0; const kid = (c, file, v) => add(c, c + ++u, { file: s(file), ...v });
  const who = (file, role, name, company, i) => kid('parties', file, { role, name, company, phone: '(832) 555-01' + (40 + i), email: name.split(' ')[0].toLowerCase() + '@example.com' });
  who('f1', 'Buyer', 'Elena Cho', '', 1); who('f1', 'Seller', 'Ruth Delgado', '', 2); who('f1', "Buyer's agent", 'Priya Nair', 'Bayou Realty Group', 3); who('f1', "Seller's agent", 'Glen Foster', 'Fort Bend Homes Realty', 4); who('f1', 'Loan officer', 'Marcus Bell', 'Lone Oak Lending', 5);
  who('f2', 'Buyer', 'Jordan Fields', '', 6); who('f2', 'Seller', 'Carla Simms', '', 7); who('f2', "Buyer's agent", 'Priya Nair', 'Bayou Realty Group', 3); who('f3', 'Buyer', 'Aisha Rahman', 'Rahman Holdings', 8); who('f3', 'Attorney', 'Neil Porter', 'Porter Sample Law', 9); who('f8', 'Buyer', 'Drew Hale', '', 10); who('f8', 'Seller', 'Elena Cho', '', 1); who('f8', "Seller's agent", 'Priya Nair', 'Bayou Realty Group', 3); who('f7', 'Seller', 'Teresa Vaughn', 'Vaughn Custom Homes', 11); who('f6', 'Seller', 'Aisha Rahman', 'Rahman Holdings', 8);
  const rq = (file, kind, text, w, due, done) => kid('reqs', file, { kind, text, who: w, due: plus(due, true), done: !!done, doneOn: done ? plus(done) : '' }), C = 'Schedule C requirement';
  rq('f1', C, 'Release of 2019 deed of trust', 'Grace Lin', -8, -9); rq('f1', C, 'Marital status affidavit from seller', 'Ruth Delgado', -7, -8); rq('f1', 'Curative item', 'Legal description corrected on survey', 'Surveyor', -10, -11);
  rq('f2', C, 'Payoff and release of home equity loan', 'Grace Lin', 3); rq('f2', C, 'HOA resale certificate and dues statement', 'HOA contact', 6); rq('f2', 'Schedule B exception', 'Buyer to review 10-foot utility easement', 'Jordan Fields', 2); rq('f2', C, 'Copy of trust agreement for seller', 'Carla Simms', -4, -5);
  rq('f3', C, 'Entity documents and signing authority for buyer', 'Neil Porter', 9); rq('f3', C, 'Tenant lease list and estoppels', 'Westpark Partners', 14);
  const lg = (file, d, text, auto) => kid('log', file, { text, at: plus(d) + ' 10:00', auto: !!auto });
  lg('f1', -28, 'File opened', 1); lg('f1', -18, 'Sent commitment with a summary of three items to clear.'); lg('f1', -8, 'All title requirements resolved.'); lg('f1', -3, 'Moved to clear to close', 1); lg('f1', -1, 'Called Elena to confirm signing time and ID. She will call us to verify wire instructions.'); lg('f2', -16, 'File opened', 1); lg('f2', -6, 'Moved to commitment', 1); lg('f2', -1, 'Left a message with the HOA about the resale certificate.'); lg('f3', -9, 'File opened', 1);
  const lone = { name: 'Lone Oak Lending', contact: 'Closing desk', phone: '(832) 555-0160', email: 'closing@example.com', cutoff: '3:00 PM, same day', how: 'Funding number by phone after document review', ret: 'Upload within 2 hours of signing', pre: 'Final settlement figures approved by lender\nInsured Closing Letter sent\nHazard insurance effective on or before closing', at: 'Borrower signs exactly as named on the note\nCopy of government photo ID in file\nNo changes to documents without lender approval', fund: 'Loan wire received and matched to loan amount\nSigned package uploaded for review\nAll title requirements satisfied', post: 'Original note sent overnight\nRecorded deed of trust sent\nLoan policy delivered' };
  const gulf = { name: 'Gulf Prairie Bank', contact: 'Commercial closing team', phone: '(832) 555-0170', email: 'commercial@example.com', cutoff: '1:00 PM, next-day funding after', how: 'Written release from bank counsel', ret: 'Originals by courier before funding', pre: 'Entity documents approved by bank counsel\nPro forma loan policy approved\nEstoppels and subordinations delivered\nSettlement statement approved by bank counsel', at: 'Guarantor signatures notarized\nOriginal signatures on every counterpart', fund: 'Originals delivered to bank counsel\nGap coverage confirmed', post: 'Recorded documents returned with recording numbers\nFinal loan policy with endorsements delivered' };
  add('lenders', 'l1', lone); add('lenders', 'l2', gulf); F_x('f3').lender = 'Gulf Prairie Bank';
  Object.assign(F_x('f1'), { loanNo: 'SAMPLE-88214', instrDate: plus(-5), instrExpire: plus(8), instrNote: 'Loan amount changed on Dec revision. Use the revised closing instructions only.'.replace(' on Dec revision', '') }); Object.assign(F_x('f4'), { rescission: plus(26, true) });
  F.forEach(([x], i) => { F_x(x).ext = 'QS-' + (2041 + i); F_x(x).syncedOn = plus(-1); }); Object.assign(F_x('f1'), { qBal: k(4850), qBalOn: plus(-1) }); Object.assign(F_x('f2'), { ext: '', county: '', syncedOn: plus(-9), qBal: k(3650), qBalOn: plus(-9) }); Object.assign(F_x('f3'), { syncedOn: plus(-2), qBal: k(15000), qBalOn: plus(-2) }); Object.assign(F_x('f4'), { ext: '', under: '', county: '', officer: '', syncedOn: '' });
  Object.entries({ f1: -1, f2: -6, f3: -13, f4: -2, f5: -4, f6: -30, f7: -60, f8: -1 }).forEach(([x, n]) => F_x(x).touchOn = plus(n)); F_x('f1').updateOn = plus(-1);
  [['u1', 'Office owner', 'owner', ''], ['u2', 'Maria Santos', 'manager', ''], ['u3', 'Grace Lin', 'officer', ''], ['u4', 'Ben Cole', 'assistant', ''], ['u5', 'Kim Tran', 'accounting', ''], ['u6', 'Dana Whitfield', 'bd', s('r1')], ['u7', 'Luis Ortega', 'bd', s('r2')], ['u8', 'Pat Rivers', 'viewer', '', false]].forEach(([id, name, r, rep, active = true]) => add('users', id, { name, email: name.split(' ')[0].toLowerCase() + '@example.com', role: r, rep, active }));
  add('audit', 'a1', { at: plus(-6) + ' 09:00', by: 'Office owner', text: 'Added Ben Cole as Assistant' }); add('audit', 'a2', { at: plus(-3) + ' 09:00', by: 'Office owner', text: 'Changed Pat Rivers: View only, inactive' });
  for (const x of o) if (x[0] === 'log' && !x[2].auto) x[2].by = 'Grace Lin';
  let ci = 0; const lc = (file, l, done, std = true) => LPH.forEach(([p]) => lines(l[p]).forEach(text => { const ok = done.includes(p); kid('conds', file, { phase: p, text, done: ok, doneOn: ok ? plus(-2) : '', n: ci++, std }); }));
  lc('f1', lone, ['pre']); kid('conds', 'f1', { phase: 'fund', text: 'Signed gift letter in the returned package', done: false, doneOn: '', n: ci++, std: false }); for (const x of ['f5', 'f6', 'f7']) { lc(x, lone, ['pre', 'at', 'fund', ...(x === 'f5' ? [] : ['post'])]); Object.assign(F_x(x), { authNo: 'SAMPLE-FN-' + x.slice(1), authBy: 'Closing desk', authDate: F_x(x).closeDate, authTime: '13:20' }); }
  let n = 0; const tx = (account, d, payee, amt, cat, file, cleared = true) => add('txns', 't' + ++n, { account: s(account), date: plus(d), payee, amt: Math.round(amt * 100), cat, file: file ? s(file) : '', ref: '', cleared });
  tx('esc', -26, 'Elena and Mark Cho', 4850, 'Earnest money', 'f1'); tx('esc', -14, 'Jordan Fields', 3650, 'Earnest money', 'f2'); tx('esc', -7, 'Rahman Holdings', 10000, 'Earnest money', 'f3'); tx('esc', -17, 'Drew Hale', 3980, 'Earnest money', 'f8');
  tx('esc', -38, 'Sam Osei', 4100, 'Earnest money', 'f5'); tx('esc', -6, 'Lone Oak Lending', 328000, 'Loan proceeds', 'f5'); tx('esc', -6, 'Sam Osei', 81170, 'Buyer funds', 'f5'); tx('esc', -6, 'First Sample Mortgage', -214600, 'Payoff', 'f5'); tx('esc', -6, 'Gail Turner', -195400, 'Seller proceeds', 'f5'); tx('esc', -5, 'Hampton Title', -3270, 'Title premium and fees', 'f5');
  tx('op', -5, 'Title fees, Pecan Grove', 3270, 'Title and escrow income', 'f5'); tx('op', -4, 'Office lease', -3100, 'Rent'); tx('op', -10, 'Title plant access', -640, 'Software'); tx('op', -12, 'Realtor lunch and learn', -285.5, 'Marketing'); tx('op', -2, 'E and O insurance', -910, 'Insurance and bonds', '', false); tx('pay', -7, 'Staff payroll', -5200, 'Payroll');
  add('settings', 'x', {}); o.pop();
  for (const x of o) if (x[0] === 'txns' && x[2].account === s('esc') && x[2].amt < 0) x[2].how = 'Other';
  const pay = o.find(x => x[0] === 'txns' && x[2].cat === 'Payoff'); Object.assign(pay[2], { how: 'Wire', wire: s('w3'), ref: 'SAMPLE-REF' });
  const wr = (id, file, v) => add('wires', id, { file: s(file), account: s('esc'), note: '', ...v });
  wr('w1', 'f3', { payee: 'Westpark Partners', bank: 'Sample State Bank', last4: '4417', amt: k(2500), cat: 'Earnest money', note: 'Agreed release to seller', calledWho: 'Janet at Westpark', calledNumber: '(832) 555-0181', numberSource: 'Signed contract or file', status: 'waiting', byId: s('u5'), by: 'Kim Tran', at: plus(0) + ' 09:10' });
  wr('w2', 'f2', { payee: 'Gulf Sample Survey', bank: 'Sample Bank', last4: '8820', amt: k(500), cat: 'Other escrow', calledWho: 'Accounts desk', calledNumber: '(832) 555-0182', numberSource: 'Company website', status: 'approved', byId: s('u5'), by: 'Kim Tran', at: plus(-1) + ' 14:05', okId: s('u2'), okBy: 'Maria Santos', okAt: plus(-1) + ' 15:20' });
  wr('w3', 'f5', { payee: 'First Sample Mortgage', bank: 'Sample National', last4: '3051', amt: k(214600), cat: 'Payoff', calledWho: 'Payoff department', calledNumber: '(832) 555-0183', numberSource: 'Company website', status: 'sent', byId: s('u5'), by: 'Kim Tran', at: plus(-6) + ' 10:02', okId: s('u3'), okBy: 'Grace Lin', okAt: plus(-6) + ' 10:40', ref: 'SAMPLE-REF', sentOn: plus(-6), sentBy: 'Kim Tran', sentAt: plus(-6) + ' 11:15', txn: pay[1] });
  CATS0.forEach(c => o.push(['cats', c.id, { name: c.name, kind: c.kind, sys: c.sys, active: true }]));
  add('vendors', 'v1', { name: 'Sugar Creek Leasing', cat: 'Rent', is1099: true, w9: true, contact: 'Leasing office', phone: '(832) 555-0191' }); add('vendors', 'v2', { name: 'Title Plant Access', cat: 'Title plant and search', is1099: false }); add('vendors', 'v3', { name: 'Reyes Bookkeeping', cat: 'Professional fees', is1099: true, w9: false, contact: 'Ana Reyes' });
  const bill = (id, v, amt, due, cat, x = {}) => add('bills', id, { vendor: s(v), amt: k(amt), date: plus(due - 20), due: plus(due), cat, ref: '', repeat: '', file: '', note: '', ...x });
  bill('b1', 'v1', 3100, 9, 'Rent', { repeat: 'month' }); bill('b2', 'v3', 450, -3, 'Professional fees', { ref: '1042' }); bill('b3', 'v2', 640, 14, 'Title plant and search', { repeat: 'month' });
  const mb = (d => { const x = parse(today()); return n => { const y = new Date(x.getFullYear(), x.getMonth() - n, d); return iso(y); }; }); let z = 0;
  const old = (m, d, payee, amt, cat, v, how = 'ACH') => add('txns', 'o' + ++z, { account: s('op'), date: mb(d)(m), payee, amt: Math.round(amt * 100), cat, file: '', how: amt < 0 ? how : '', ref: '', vendor: v ? s(v) : '', cleared: true, recon: s('rc1') });
  for (const [m, a] of [[4, 7200], [3, 8900], [2, 10450], [1, 11800]]) { old(m, 20, 'Title fees', a, 'Title and escrow income'); old(m, 1, 'Sugar Creek Leasing', -3100, 'Rent', 'v1'); old(m, 5, 'Title Plant Access', -640, 'Title plant and search', 'v2'); old(m, 25, 'Reyes Bookkeeping', -450, 'Professional fees', 'v3', 'Check'); old(m, 27, 'Office supplies', -118.4 - m, 'Office and supplies', '', 'Card'); }
  const opened = o.find(x => x[1] === s('op'))[2]; const hist = o.filter(x => x[0] === 'txns' && x[2].recon === s('rc1')).reduce((t, x) => t + x[2].amt, 0), me_ = monthEnd(); opened.opening -= hist; opened.stmtDate = me_; opened.stmtBal = opened.opening + hist;
  add('recons', 'rc1', { account: s('op'), date: me_, start: opened.opening, bal: opened.stmtBal, book: opened.stmtBal, open: 0, count: z, by: 'Kim Tran', at: plus(-15) + ' 10:00' });
  const eT = o.filter(x => x[0] === 'txns' && x[2].account === s('esc')); for (const x of eT) x[2].recon = s('rc2'); add('recons', 'rc2', { account: s('esc'), date: plus(-3), start: 0, bal: k(22480), book: k(22480), files: k(22480), open: 0, count: eT.length, by: 'Kim Tran', at: plus(-2) + ' 09:00' });
  return o;
}

/* ---------- start ---------- */
let kept = null;
const restore = () => { if (!kept || mode === 'wait') return; const k = kept; kept = null; if (!FORMS[k.key[0]] || (k.key[1] && !S[k.key[0]][k.key[1]])) return; openForm(...k.key); for (const [i, v] of k.vals) { const e = $(i); if (e) { e.type === 'checkbox' ? e.checked = v : e.value = v; if (i === 'f-account') syncCats(); } } };
const hot = window.claude?.hot;
hot?.snapshot?.(() => cur?.key ? { key: cur.key, vals: [...$('dlg').querySelectorAll('input,select,textarea')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]) } : {});
const wake = d => { if (d?.key) { kept = d; restore(); } };
hot?.ready ? hot.ready(wake) : wake(hot?.data);
async function start() {
  if (!LIVE) draw();
  const use = n => host?.use ? host.use(n).catch(() => null) : Promise.resolve(null);
  if (LIVE) { await LIVE.ready; POL.push(...(window.POLICIES || [])); }
  use('assets').then(x => { assets = x; draw(); }); use('downloads').then(x => { downloads = x; draw(); });
  const slow = setTimeout(() => { if (mode === 'wait') $('main').innerHTML = '<h1>Still loading</h1><p>Your records have not loaded yet. Check your connection, or close the app and open it again.</p>'; }, 10000);
  db = await use('db');
  if (!db) { clearTimeout(slow); mode = 'local'; const old = savedDemo(); if (old) for (const c of COLS) S[c] = old[c]; else for (const [c, id, v] of sample()) S[c][id] = v; draw(); restore(); return; }
  for (const c of COLS) db.collection(c).onSnapshot(s => {
    S[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
    if (!(s.metadata?.fromCache && !s.docs.length)) got.add(c);
    if (got.size === COLS.length) { clearTimeout(slow); mode = 'live'; draw(); restore(); }
  }, e => { console.error(e); clearTimeout(slow); if (mode === 'wait') $('main').innerHTML = LIVE ? '<h1>Your records did not load</h1><p>Check your connection, then reload the page.</p>' : '<h1>You do not have access</h1><p>These records are open only to editors of this app. Ask the owner to add you as an editor.</p>'; else toast('Lost the connection to your records.'); });
}
start();
}
