/* The app's engine: talks to the script in the Google Sheet, holds the data, and redraws the page. */
(function () {
  const KEY = 'fitness-link', CACHE = 'fitness-data';
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const T = (en, tr) => (document.documentElement.lang === 'tr' ? tr : en);
  let link = load(KEY);

  /* ---------- Requests ---------- */
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function send(to, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(to.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ passcode: to.code }, body)), signal: stop.signal, credentials: 'omit' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  // A save keeps the same id when it is tried again, so the sheet never gets it twice.
  async function ask(body, to) {
    const req = body.action === 'read' ? body : Object.assign({ id: newId() }, body);
    let last;
    for (let i = 0; i < 3; i++) {
      let a = null;
      try { a = await send(to || link, req); } catch (e) { last = e; await wait(600 * (i + 1)); continue; }
      if (a && a.ok) return a;
      const err = new Error((a && a.error) || 'No answer'); err.fromSheet = true; throw err;
    }
    const err = new Error(T('No connection to the sheet. Check your internet and try again.', 'Tabloya bağlanılamadı. İnternetini kontrol edip tekrar dene.')); err.cause = last; throw err;
  }
  window.api = { save: (body) => ask(body) };

  /* ---------- Data ---------- */
  const COLS = {
    daily: ['Date', 'Day type', 'Calories', 'Protein (g)', 'Target kcal', 'Left (kcal)', 'Steps', 'Steps kcal', 'Net kcal', 'Weight (kg)', 'Notes', 'Workout (min)', 'Cardio kcal'],
    food: ['Date', 'Meal', 'Item', 'Calories', 'Protein (g)', 'Source', 'Notes'],
    workouts: ['Date', 'Type', 'Duration (min)', 'What I did', 'Notes', 'Weights kcal'],
    targets: ['Setting', 'Value', 'Notes'],
    plan: ['Week', 'Session', '#', 'Exercise', 'Target', 'Used swap', 'Swap', 'Weight', 'Reps', 'Done', 'Date', 'Notes', 'Aim weight', 'Aim reps', 'Swap aim weight', 'Swap aim reps'],
    reports: ['Period', 'Type', 'Start kg', 'End kg', 'Verdict', 'Went well', 'To fix', 'Focus']
  };
  const raw = {}, calcs = {}, draws = {};
  let status = 'loading', memo = {}, ready = false;
  window.CFG = { base: null, goalKg: null };

  function take(data) {
    const changed = new Set();
    Object.keys(COLS).forEach((k) => {
      const rows = (data[k] || []).map((r) => { const o = { Row: r[0] }; COLS[k].forEach((c, i) => { const v = r[i + 1]; o[c] = v === '' || v === undefined ? null : v; }); return o; })
        .filter((o) => k !== 'plan' || o['Exercise'] != null);
      const s = JSON.stringify(rows);
      if (!raw[k] || raw[k].s !== s) { raw[k] = { s, rows }; changed.add(k); }
    });
    const val = (re) => { const r = raw.targets.rows.find((x) => re.test(String(x['Setting'] || ''))); const n = r ? parseFloat(String(r['Value']).replace(/,/g, '')) : NaN; return isNaN(n) ? null : n; };
    // The Free day target is maintenance at 8,000 steps, so the desk-day burn is that minus 320 kcal of steps.
    const free = val(/^free day target/i);
    CFG.base = free == null ? null : free - 320;
    CFG.goalKg = val(/^goal weight/i);
    memo = {};
    return changed;
  }

  window.dash = {
    colors: ['var(--series)'],
    data(id) {
      if (memo[id]) return memo[id];
      let out;
      if (COLS[id]) out = raw[id] ? { status: 'ok', data: raw[id].rows } : { status, data: [] };
      else if (calcs[id]) {
        const ins = calcs[id].inputs.map((i) => dash.data(i)), bad = ins.find((i) => i.status !== 'ok');
        if (bad) out = { status: bad.status, data: null };
        else { try { out = { status: 'ok', data: calcs[id].fn(...ins.map((i) => i.data)) }; } catch (e) { console.error(id, e); out = { status: 'error', data: null }; } }
      } else out = { status: 'missing', data: null };
      return (memo[id] = out);
    },
    calc(id, def) { calcs[id] = def; },
    draw(name, fn) { if (fn) draws[name] = fn; if (ready) paint(name); },
    refresh() { clearTimeout(dash.t); dash.t = setTimeout(() => refresh(true), 50); }
  };
  function paint(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { draws[name](el); } catch (e) { console.error(name, e); } });
  }
  function paintAll(skipGym) { Object.keys(draws).forEach((n) => { if (!(skipGym && n === 'gym-rows')) paint(n); }); }

  /* ---------- Loading ---------- */
  let busy = null, again = false, shownDay = null;
  const day = () => new Date().toDateString();
  function note(text, bad) { const n = document.getElementById('app-sync'); if (n) { n.textContent = text; n.classList.toggle('bad', !!bad); } }
  const clock = (ms) => { const d = new Date(ms), two = (x) => String(x).padStart(2, '0'); return (d.toDateString() === day() ? '' : d.getDate() + '/' + (d.getMonth() + 1) + ' ') + two(d.getHours()) + ':' + two(d.getMinutes()); };
  function refresh(force) {
    if (!link) return;
    if (busy) { again = again || force; return busy; }
    note(T('Updating…', 'Güncelleniyor…'));
    busy = (async () => {
      try {
        const a = await ask({ action: 'read' });
        const changed = take(a.data), at = Date.now();
        status = 'ok'; store(CACHE, { at, data: a.data });
        const newDay = shownDay !== day(); shownDay = day();
        // Leave the gym cards alone when nothing in the plan changed, so half-typed sets are kept.
        if (changed.size || force || newDay) paintAll(!force && !newDay && !changed.has('plan'));
        note(T('Updated ', 'Güncellendi ') + clock(at));
      } catch (e) {
        if (e.fromSheet && /passcode/i.test(e.message)) { setup(e.message); return; }
        const c = load(CACHE);
        if (!raw.daily) { status = 'error'; memo = {}; paintAll(); }
        note(c ? T('Not updated. Showing ', 'Güncellenemedi. Gösterilen: ') + clock(c.at) : e.message, true);
      }
    })().finally(() => { busy = null; if (again) { again = false; refresh(true); } });
    return busy;
  }
  window.refreshApp = refresh;

  /* ---------- First-time setup ---------- */
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  function setup(message) {
    const s = document.getElementById('app-setup'), f = document.getElementById('app-form'), err = document.getElementById('app-err');
    s.hidden = false; document.getElementById('dash-root').hidden = true;
    document.getElementById('app-a2hs').hidden = standalone() || !/iPhone|iPad/.test(navigator.userAgent);
    document.getElementById('app-cancel').hidden = !link || !!message;
    if (link) f.elements.url.value = link.url;
    err.textContent = message ? T(message + '.', message + '.') : '';
  }
  function open() {
    document.getElementById('app-setup').hidden = true; document.getElementById('dash-root').hidden = false;
    paintAll();
  }
  window.addEventListener('DOMContentLoaded', () => {
    ready = true; shownDay = day();
    const f = document.getElementById('app-form'), err = document.getElementById('app-err'), go = document.getElementById('app-go');
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      const url = f.elements.url.value.trim(), code = f.elements.code.value.trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { err.textContent = T('That link does not look right. It starts with https://script.google.com and ends with /exec.', 'Link doğru görünmüyor. https://script.google.com ile başlayıp /exec ile bitmeli.'); return; }
      if (!code) { err.textContent = T('Type your passcode.', 'Şifreni yaz.'); return; }
      go.disabled = true; go.textContent = T('Connecting…', 'Bağlanıyor…');
      try {
        const to = { url, code }, a = await ask({ action: 'read' }, to);
        link = to; store(KEY, link); take(a.data); status = 'ok'; store(CACHE, { at: Date.now(), data: a.data });
        f.elements.code.value = ''; open(); note(T('Updated ', 'Güncellendi ') + clock(Date.now()));
      } catch (x) { err.textContent = x.message; }
      finally { go.disabled = false; go.textContent = T('Connect', 'Bağlan'); }
    });
    document.getElementById('app-gear').addEventListener('click', () => setup());
    document.getElementById('app-cancel').addEventListener('click', open);
    document.getElementById('app-sync').addEventListener('click', () => refresh());
    if (!link) { setup(); }
    else {
      const c = load(CACHE);
      if (c && c.data) { take(c.data); status = 'ok'; }
      open(); refresh();
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && link && document.getElementById('app-setup').hidden) refresh(); });
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; paintAll(true); } });
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
