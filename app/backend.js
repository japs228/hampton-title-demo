/* Connects the app to Supabase: sign-in with two-step verification, records, live updates and private documents.
   Does nothing when config.js is empty, and the app then runs as a sample. The database enforces every rule. */
{
'use strict';
const cfg = window.HAMPTON_CONFIG || {};
if (cfg.url && cfg.key) {
  const linkType = new URLSearchParams(location.hash.slice(1)).get('type'); // invite or recovery, read before the library clears it
  const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const TABLE = { users: 'staff' }, table = c => TABLE[c] || c, MONEY = ['plan', 'commPaid', 'commAmt', 'commTxn'];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const live = window.HAMPTON_LIVE = { staffId: '', name: '' };

  /* ---------- plain-language errors ---------- */
  const say = e => {
    const m = e?.message || '';
    if (e?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'Your role does not allow that.';
    if (e?.code === '23505') return /cats_name/.test(m) ? 'Another category already uses that name.' : /vendors_name/.test(m) ? 'That vendor is already on your list.' : /bills_ref/.test(m) ? 'You already entered that invoice from this vendor.' : /ext/.test(m) ? 'Another file already uses that Qualia number.' : /num/.test(m) ? 'Another file already uses that number.' : /email/.test(m) ? 'Someone already uses that email.' : 'That record already exists.';
    if (e?.code === '23503') return 'Other records still use this, so it cannot be deleted.';
    if (/fetch|network|load failed/i.test(m)) return 'No connection. Nothing was saved. Try again.';
    return m || 'Something went wrong. Nothing was saved.';
  };
  const run = async p => { const { data, error } = await p; if (error) throw Object.assign(new Error(say(error)), { code: error.code }); return data; };

  /* ---------- records ---------- */
  const rows = {}, subs = {}, asked = {};
  const emit = c => { if (!subs[c]) return; clearTimeout(asked[c]); asked[c] = setTimeout(() => {
    let R = rows[c] || {};
    if (c === 'files') R = Object.fromEntries(Object.entries(R).map(([id, d]) => [id, { ...d, ...(rows.commissions?.[id] || {}) }]));
    if (c === 'reps') R = { ...names, ...R };
    subs[c]({ docs: Object.entries(R).map(([id, d]) => ({ id, data: () => d })), metadata: {} });
  }, 25); };
  let names = {};
  async function load(c) {
    const out = {}; let from = 0;
    for (;;) { const part = await run(sb.from(table(c)).select('id,data').order('id').range(from, from + 999)); for (const r of part) out[r.id] = r.data; if (part.length < 1000) break; from += 1000; }
    const quiet = rows[c] && same(rows[c], out); rows[c] = out;
    if (c === 'reps') names = Object.fromEntries((await run(sb.rpc('list_reps'))).map(r => [r.id, { name: r.name }]));
    if (c === 'files') { const was = JSON.stringify(rows.commissions); await load('commissions'); if (quiet && was === JSON.stringify(rows.commissions)) return; } else if (quiet) return; // nothing new, so leave the page alone
    emit(c);
  }
  const keep = (c, id, d) => { (rows[c] ??= {})[id] = d; emit(c === 'commissions' ? 'files' : c); };
  const lose = (c, id) => { if (rows[c]) delete rows[c][id]; emit(c === 'commissions' ? 'files' : c); };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  // send only what changed, so two people working on one file do not undo each other
  function changes(c, id, next) {
    const was = rows[c]?.[id] || {}, out = {};
    for (const [k, v] of Object.entries(next)) {
      if (c === 'files' && MONEY.includes(k)) continue;
      if ((k === 'tasks' || k === 'sent') && v && typeof v === 'object') { const d = Object.fromEntries(Object.entries(v).filter(([x, y]) => !same(y, was[k]?.[x]))); if (Object.keys(d).length) out[k] = d; }
      else if (v !== undefined && !same(v, was[k])) out[k] = v;
    }
    return out;
  }
  const patch = async (c, id, next) => { const d = changes(c, id, next); if (!Object.keys(d).length) return; keep(c, id, await run(sb.rpc('patch_doc', { coll: table(c), rid: id, patch: d }))); if (c === 'files' && ('stage' in d || 'rep' in d)) await load('commissions').then(() => emit('files')); if (c === 'cats' && 'name' in d) await again('txns', 'bills', 'vendors'); };
  const db = {
    collection: c => ({ onSnapshot(cb, fail) { subs[c] = cb; load(c).catch(e => fail?.(e)); } }),
    doc: path => { const [c, id] = path.split('/'); return {
      async set(d) {
        if (c === 'audit') return; // the database writes this list itself
        if (rows[c]?.[id]) return patch(c, id, d);
        const v = { ...d }; if (c === 'files') for (const k of MONEY) delete v[k];
        const [r] = await run(sb.from(table(c)).insert({ id, data: v }).select('id,data')); keep(c, id, r.data);
        if (c === 'files' && v.stage >= 4) await load('commissions').then(() => emit('files'));
      },
      update: d => patch(c, id, d),
      async delete() { const gone = await run(sb.from(table(c)).delete().eq('id', id).select('id')); if (!gone.length) throw Error('Your role does not allow that.'); lose(c, id); }
    }; }
  };
  const again = async (...cs) => { for (const c of cs) await load(c); };
  live.ops = {
    transfer: async (x, y, v) => { await run(sb.rpc('transfer_money', { p_out: x, p_in: y, p_from: v.from, p_to: v.to, p_amt: v.amt, p_date: v.date, p_file: v.file })); await again('txns'); },
    dropTransfer: async id => { await run(sb.rpc('delete_transfer', { rid: id })); await again('txns'); },
    pay: async (file, v, t) => { await run(sb.rpc('pay_commission', { p_file: file, p_account: v.account, p_date: v.date, p_txn: t })); await again('txns', 'files'); },
    wire: {
      save: async (id, v) => { await run(sb.rpc('wire_save', { p_id: id, p: v })); await again('wires', 'log'); },
      decide: async (id, ok, last4, why) => { await run(sb.rpc('wire_decide', { p_id: id, p_ok: ok, p_last4: last4, p_why: why })); await again('wires', 'log'); },
      sent: async (id, v, t) => { await run(sb.rpc('wire_sent', { p_id: id, p_ref: v.ref, p_date: v.date, p_txn: t })); await again('txns', 'wires', 'log'); },
      cancel: async id => { await run(sb.rpc('wire_cancel', { p_id: id })); await again('wires', 'log'); }
    },
    books: {
      pay: async (id, v, t, nx) => { await run(sb.rpc('pay_bill', { p_id: id, p_account: v.account, p_date: v.date, p_how: v.how, p_ref: v.ref, p_txn: t, p_next: nx })); await again('txns', 'bills'); },
      unpay: async id => { await run(sb.rpc('unpay_bill', { p_id: id })); await again('txns', 'bills'); },
      finish: async (id, w) => { await run(sb.rpc('recon_finish', { p_id: id, p_account: w.acct, p_date: w.date, p_bal: w.bal, p_txns: [...w.sel] })); await again('txns', 'accounts', 'recons'); },
      undo: async id => { await run(sb.rpc('recon_undo', { p_id: id })); await again('txns', 'accounts', 'recons'); },
      approve: async id => { await run(sb.rpc('recon_approve', { p_id: id })); await again('recons'); },
      close: async d => { await run(sb.rpc('close_books', { p_date: d })); await again('settings'); },
      reopen: async d => { await run(sb.rpc('reopen_books', { p_date: d })); await again('settings'); }
    },
    office: {
      exported: async what => { await run(sb.rpc('log_export', { p_what: what })); await again('audit'); },
      history: async (a, z) => { const out = []; for (let i = 0; ; i += 1000) { const L = await run(sb.from('history').select('*').gte('at', a).lt('at', z + 'T23:59:59').order('n').range(i, i + 999)); out.push(...L); if (L.length < 1000) return out; } },
      real: async p => { await run(sb.rpc('start_real_data', { p_phrase: p })); await again('settings'); },
      wipe: async p => { const L = await run(sb.rpc('wipe_office', { p_phrase: p })); let gone = 0;
        for (let i = 0; i < L.length; i += 100) gone += (await run(sb.storage.from('documents').remove(L.slice(i, i + 100)))).length;
        await again(...Object.keys(subs)); if (gone < L.length) throw Error(`The records are gone, but ${L.length - gone} documents could not be removed. Press Delete everything again.`); }
    },
    unpay: async file => { await run(sb.rpc('unpay_commission', { p_file: file })); await again('txns', 'files'); }
  };
  const assets = {
    async upload(file, fileId) { const ext = (file.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'bin').toLowerCase(), path = `${fileId}/${crypto.randomUUID()}.${ext}`; await run(sb.storage.from('documents').upload(path, file, { contentType: file.type || undefined, upsert: false })); return { id: path, sizeBytes: file.size }; },
    async delete(path) { const d = await run(sb.storage.from('documents').remove([path])); if (!d.length) throw Error('Your role does not allow that.'); },
    async open(path, name) { const tab = window.open('', '_blank'); try { const d = await run(sb.storage.from('documents').createSignedUrl(path, 60, { download: /\.(pdf|png|jpe?g|webp)$/i.test(path) ? false : name })); if (tab) { tab.opener = null; tab.location = d.signedUrl; } else location.href = d.signedUrl; } catch (e) { tab?.close(); throw e; } }
  };
  const downloads = { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };

  /* ---------- live updates ---------- */
  function listen() {
    let first = true; const all = Object.keys(subs);
    const back = Object.fromEntries(all.map(c => [table(c), c])); back.commissions = 'commissions';
    sb.channel('office').on('postgres_changes', { event: '*', schema: 'public' }, p => {
      const c = back[p.table]; if (!c) return;
      if (p.eventType === 'DELETE') lose(c, p.old.id); else if (p.new?.data) keep(c, p.new.id, p.new.data); else load(c === 'commissions' ? 'files' : c).catch(() => {});
    }).subscribe(s => { if (s === 'SUBSCRIBED') { if (!first) refresh(); first = false; } });
    let last = Date.now(); const refresh = () => { last = Date.now(); for (const c of Object.keys(subs)) load(c).catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60000) refresh(); });
    setInterval(() => { if (!document.hidden && Date.now() - last > (cfg.every ? 0 : 60000)) refresh(); }, cfg.every || 15000); // backup if the live feed drops
  }

  /* ---------- sign-in ---------- */
  const out = async why => { try { await sb.auth.signOut({ scope: 'local' }); } catch {} if (why) sessionStorage.setItem('why', why); location.replace(location.pathname); };
  live.signOut = () => out('');
  function form(title, note, fields, go, submit, extra = '') {
    document.body.classList.add('locked');
    document.getElementById('main').innerHTML = `<form id="auth" class="card auth"><h1>${title}</h1>${note ? `<p class="mute">${note}</p>` : ''}${fields}<p id="autherr" class="bad" role="alert"></p><button class="pill go wide">${go}</button>${extra}</form>`;
    const f = document.getElementById('auth'); f.querySelector('input')?.focus();
    return new Promise(done => { f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.go'), er = document.getElementById('autherr'); er.textContent = ''; b.disabled = true; try { done(await submit(f)); } catch (x) { er.textContent = x.message; } finally { b.disabled = false; } }; });
  }
  const box = (id, label, type, more = '') => `<label>${label}<input id="${id}" type="${type}" required ${more}></label>`;
  async function password() {
    return form('Choose a password', 'Use at least 14 characters. A few unrelated words work well.', box('p1', 'New password', 'password', 'minlength="14" autocomplete="new-password"') + box('p2', 'Type it again', 'password', 'minlength="14" autocomplete="new-password"'), 'Save password', async f => {
      if (f.p1.value !== f.p2.value) throw Error('Those two do not match.');
      const { error } = await sb.auth.updateUser({ password: f.p1.value }); if (error) throw Error(error.message);
    });
  }
  async function second() {
    const { data: a, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (error) throw error;
    if (a.currentLevel === 'aal2') return;
    const { data: L } = await sb.auth.mfa.listFactors(); let id = L?.totp?.[0]?.id, extra = '';
    if (!id) {
      for (const x of (L?.all || [])) if (x.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: x.id });
      const { data: n, error: e } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Phone', issuer: 'Hampton Title' }); if (e) throw Error(e.message);
      id = n.id; extra = `<img class="qr" alt="Code to scan with your authenticator app" src="${esc(n.totp.qr_code)}"><p class="small mute">Cannot scan? Type this key into the app:<br><b style="overflow-wrap:anywhere">${esc(n.totp.secret)}</b></p>`;
    }
    await form(extra ? 'Protect your sign-in' : 'Enter your code', extra ? 'Open an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator, and scan this.' : 'Open your authenticator app and enter the 6-digit code for Hampton Title.', extra + box('code', '6-digit code', 'text', 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}"'), 'Continue', async f => {
      const { error: e } = await sb.auth.mfa.challengeAndVerify({ factorId: id, code: f.code.value.replace(/\s/g, '') }); if (e) { f.code.value = ''; throw Error('That code did not work. Wait for the next one and try again.'); }
    }, '<button type="button" class="link" id="authout">Use a different account</button>');
  }
  document.addEventListener('click', async e => {
    if (e.target.id === 'authout' || e.target.id === 'signout') return out('');
    if (e.target.id === 'forgot') { const m = document.getElementById('email'), er = document.getElementById('autherr'); if (!m.reportValidity()) return; await sb.auth.resetPasswordForEmail(m.value.trim(), { redirectTo: location.origin + location.pathname }); er.className = 'mute'; er.textContent = 'If that email has an account, a reset link is on its way.'; }
  });
  async function signIn() {
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      const why = sessionStorage.getItem('why') || ''; sessionStorage.removeItem('why');
      await form('Sign in', esc(why), box('email', 'Work email', 'email', 'autocomplete="username"') + box('pw', 'Password', 'password', 'autocomplete="current-password"'), 'Sign in', async f => {
        const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value }); if (error) throw Error(/fetch/i.test(error.message) ? 'No connection. Check your internet and try again.' : 'That email and password do not match.');
      }, '<button type="button" class="link" id="forgot">Forgot password?</button>');
    }
    const fresh = data.session && (linkType === 'invite' || linkType === 'recovery');
    if (fresh && linkType === 'invite') await password();
    await second();                                   // a reset link alone is never enough: the phone code comes first
    if (fresh && linkType === 'recovery') await password();
    const me = await run(sb.rpc('whoami')); if (!me) { await out('This account is not set up as active staff. Ask an owner to add you.'); return new Promise(() => {}); }
    live.staffId = me.id; live.name = me.name;
    const pol = await run(sb.from('policies').select('id,data')).catch(() => []); window.POLICIES = pol.map(r => r.data).sort((a, b) => a.n - b.n).map(d => [d.id, d.title, d.blocks]);
    document.body.classList.remove('locked');
    // sign out after 30 minutes without use
    let seen = Date.now(); for (const x of ['pointerdown', 'keydown', 'scroll']) addEventListener(x, () => { seen = Date.now(); }, { passive: true, capture: true });
    const check = () => { if (Date.now() - seen > 30 * 60000) out('You were signed out after 30 minutes without activity.'); }; setInterval(check, 20000); document.addEventListener('visibilitychange', check);
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') location.replace(location.pathname); });
    setTimeout(listen, 0);
  }
  document.body.classList.add('locked');
  const ready = signIn().catch(e => { console.error(e); document.getElementById('main').innerHTML = `<div class="card auth"><h1>Cannot sign in</h1><p>${esc(say(e))}</p><button type="button" class="pill go wide" id="authout">Try again</button></div>`; return new Promise(() => {}); });
  live.ready = ready;
  live.use = async n => { await ready; return { db, assets, downloads }[n] || null; };
}
}
