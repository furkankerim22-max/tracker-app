/* Talks to the script in the Google Sheet. Saves wait here when there is no signal. */
(function () {
  const NEEDS = 3; // the oldest script version this app works with
  const COLS = {
    daily: ['Date', 'Day type', 'Calories', 'Protein (g)', 'Target kcal', 'Left (kcal)', 'Steps', 'Steps kcal', 'Net kcal', 'Weight (kg)', 'Notes', 'Workout (min)', 'Cardio kcal'],
    food: ['Date', 'Meal', 'Item', 'Calories', 'Protein (g)', 'Source', 'Notes'],
    workouts: ['Date', 'Type', 'Duration (min)', 'What I did', 'Notes', 'Weights kcal'],
    targets: ['Setting', 'Value', 'Notes'],
    plan: ['Week', 'Session', '#', 'Exercise', 'Target', 'Used swap', 'Swap', 'Weight', 'Reps', 'Done', 'Date', 'Notes', 'Aim weight', 'Aim reps', 'Swap aim weight', 'Swap aim reps'],
    reports: ['Period', 'Type', 'Start kg', 'End kg', 'Verdict', 'Went well', 'To fix', 'Focus'],
    quick: ['Group', 'Button', 'Button TR', 'Meal', 'Item', 'Calories', 'Protein (g)', 'Source', 'Notes', 'Unit']
  };
  const mem = {};
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return k in mem ? mem[k] : d; } };
  const store = (k, v) => { mem[k] = v; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const shape = (d) => { const o = {}; Object.keys(COLS).forEach((k) => { o[k] = (d[k] || []).map((r) => { const x = { Row: r[0] }; COLS[k].forEach((c, i) => { const v = r[i + 1]; x[c] = v === '' || v === undefined ? null : v; }); return x; }).filter((x) => k !== 'plan' || x['Exercise'] != null); }); return o; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

  let link = load('fitness-link', null), cache = load('fitness-data', null), queue = load('fitness-queue', []);
  let base = cache && cache.data ? shape(cache.data) : null, busy = false, again = false, net = 'idle', timer = null;
  const listeners = [];
  const tell = (what) => listeners.forEach((f) => f(what));
  const keep = () => store('fitness-queue', queue);

  async function post(to, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(to.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ passcode: to.code }, body)), signal: stop.signal, credentials: 'omit', redirect: 'follow' });
      return await r.json(); // an error page is not JSON, so it counts as "no connection"
    } finally { clearTimeout(t); }
  }

  // One worker: first send everything that waits, in order, then read the sheet again.
  async function work() {
    if (busy) { again = true; return; }
    if (!link) return;
    busy = true; net = 'busy'; tell('net');
    try {
      do {
        again = false;
        for (let op; (op = queue.find((o) => !o.sent && !o.failed));) {
          op.sending = true;
          const body = Object.assign({}, op); ['sending', 'sent', 'failed', 'label', 'tries'].forEach((k) => delete body[k]);
          let a; try { a = await post(link, body); } finally { op.sending = false; }
          if (a.ok) op.sent = true;
          else if (/passcode/i.test(a.error || '')) { const e = new Error(a.error); e.pass = true; throw e; }
          else { op.tries = (op.tries || 0) + 1; if (a.refused || op.tries >= 4) op.failed = a.error || '?'; else { keep(); throw new Error(a.error); } }
          keep(); tell('queue');
        }
        const sent = queue.filter((o) => o.sent).map((o) => o.id);
        const a = await post(link, { action: 'read' });
        if (!a.ok) { const e = new Error(a.error); e.pass = /passcode/i.test(a.error || ''); throw e; }
        const next = JSON.stringify(a.data), changed = !cache || JSON.stringify(cache.data) !== next;
        cache = { at: Date.now(), data: a.data }; store('fitness-data', cache); base = shape(a.data);
        queue = queue.filter((o) => !sent.includes(o.id)); keep();
        net = 'ok'; tell(changed || sent.length ? 'data' : 'net');
      } while (again);
    } catch (e) { net = 'off'; if (e.pass) { net = 'pass'; tell('pass:' + e.message); } else tell('net'); }
    busy = false;
    clearTimeout(timer); if (queue.some((o) => !o.sent && !o.failed) && net !== 'pass') timer = setTimeout(work, 20000);
  }

  window.Core = {
    on: (f) => listeners.push(f), refresh: work,
    linked: () => !!link, link: () => link, ready: () => !!base, at: () => (cache ? cache.at : null), state: () => net,
    view: () => Calc.overlay(base, queue.filter((o) => !o.failed)),
    waiting: () => queue.filter((o) => !o.sent && !o.failed), failed: () => queue.filter((o) => o.failed),
    save(op, label) { const o = Object.assign({ id: uid(), label }, op); queue.push(o); keep(); tell('data'); work(); return o.id; },
    // Takes back a save that has not left the phone yet. Returns false if it has.
    cancel(id) { const o = queue.find((x) => x.id === id); if (!o || o.sent || o.sending) return false; queue = queue.filter((x) => x !== o); keep(); tell('data'); return true; },
    retry(id) { const o = queue.find((x) => x.id === id); if (o) { delete o.failed; o.tries = 0; keep(); tell('data'); work(); } },
    discard(id) { queue = queue.filter((x) => x.id !== id); keep(); tell('data'); },
    async connect(url, code) {
      const to = { url, code }; let a;
      try { a = await post(to, { action: 'read' }); } catch (e) { const x = new Error('net'); x.net = true; throw x; }
      if (!a.ok) throw new Error(a.error);
      if (!(a.version >= NEEDS)) throw new Error('old');
      if (link && link.url !== url) queue = []; keep(); // never send one sheet's saves to another
      link = to; store('fitness-link', link); cache = { at: Date.now(), data: a.data }; store('fitness-data', cache); base = shape(a.data); net = 'ok'; tell('data');
    }
  };
  addEventListener('online', work);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tell('wake'); work(); } });
})();
