/* The screens. Everything is drawn from Core.view(), and every tap goes through ACT. */
(function () {
  const VERSION = '1.6.1', $ = (s, r) => (r || document).querySelector(s), C = Calc;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let lang = get('lang', /^tr/i.test(navigator.language) ? 'tr' : 'en'), T = TEXT[lang];
  const S = { tab: 'today', food: null, gym: { week: null, session: null, open: null, drafts: {}, allW: false }, prog: { seg: 'recent', week: null, month: null, full: false, days: false, res: false, lifts: false }, weigh: '', scroll: {} };
  let sheet = null, M = null, held = false;

  /* ---------- Small helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loc = () => (lang === 'tr' ? 'tr-TR' : 'en-GB');
  const made = {}, keepF = (K, o) => { const k = lang + JSON.stringify(o); return made[k] || (made[k] = new K(loc(), o)); }; // number and date writers, made once
  const n = (v, d) => (v == null || isNaN(v) ? '–' : keepF(Intl.NumberFormat, { minimumFractionDigits: 0, maximumFractionDigits: d || 0 }).format(Math.abs(v) < 0.5 / Math.pow(10, d || 0) ? 0 : v).replace('-', '−'));
  const n2 = (v, d) => keepF(Intl.NumberFormat, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v).replace('-', '−');
  const sign = (v, d) => (v > 0 ? '+' : '') + n(v, d);
  const date = (s, o) => keepF(Intl.DateTimeFormat, Object.assign({ timeZone: 'UTC' }, o)).format(C.utc(s));
  const long = (s) => date(s, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), short = (s) => date(s, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), dm = (s) => date(s, { day: 'numeric', month: 'short' });
  const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? date(a, { day: 'numeric' }) : dm(a)) + ' – ' + dm(b);
  const stamp = (ms) => { const d = new Date(ms), t = keepF(Intl.DateTimeFormat, { hour: '2-digit', minute: '2-digit' }).format(d); return d.toDateString() === new Date().toDateString() ? t : keepF(Intl.DateTimeFormat, { day: 'numeric', month: 'short' }).format(d) + ' ' + t; };
  const errText = (e) => (/^Too many/.test(e) ? T.tooMany : T.err[e] || e);
  const btn = (a, label, cls, data) => `<button type="button" class="${cls || ''}" data-a="${a}"${data || ''}>${label}</button>`;
  const at = (o) => Object.keys(o).map((k) => ` data-${k}="${esc(o[k])}"`).join('');

  const AY = '<path d="M12.5 -21.6A25 25 0 1 0 12.5 21.6A20 20 0 1 1 12.5 -21.6Z"/><path d="M15 0L23.29 -2.7 23.29 -11.41 28.42 -4.36 36.71 -7.06 31.58 0 36.71 7.06 28.42 4.36 23.29 11.41 23.29 2.7Z"/>';
  const SEAL = `<svg class="seal" viewBox="-75 -75 150 150" aria-hidden="true"><g class="ln"><path d="M-50 -50H50V50H-50ZM-43 -43H43V43H-43Z"/><path transform="rotate(45)" d="M-50 -50H50V50H-50ZM-43 -43H43V43H-43Z"/><circle r="37.5"/></g><g class="ay" transform="translate(-6 0) scale(.8)">${AY}</g></svg>`;
  const MARK = `<svg class="mk" viewBox="-27 -27 68 54" aria-hidden="true"><g class="ay">${AY}</g></svg>`;
  const ICON = { today: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', food: '<path d="M5 3v8a3 3 0 0 0 6 0V3M8 3v18M17 21V3c-2 1-3 4-3 8h3"/>', gym: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>', progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>', plus: '<path d="M12 5v14M5 12h14"/>' };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const top = (t, right) => `<header class="hd">${MARK}<h1>${t}</h1>${right || ''}</header>`;
  const seg = (a, opts, cur) => `<div class="seg" role="tablist">${opts.map(([v, l, cls]) => `<button type="button" role="tab" aria-selected="${v === cur}" class="${cls || ''}" data-a="${a}" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
  const cell = (l, v, s, o) => { o = o || {}; const tag = o.a ? 'button type="button" data-a="' + o.a + '"' + (o.d || '') : 'div'; return `<${tag} class="c ${o.c || ''}"><i>${l}</i><strong>${v}</strong><em>${s || '&nbsp;'}</em>${o.bar == null ? '' : `<span class="tr"><u class="${o.bar >= 1 ? 'ok' : ''}" style="width:${Math.min(100, Math.max(0, o.bar * 100))}%"></u></span>`}</${o.a ? 'button' : 'div'}>`; };

  /* ---------- Numbers for the screens ---------- */
  function model() {
    const v = Core.view(), G = C.targets(v.targets), t = C.today(), ds = C.days(v, G);
    return { v, G, t, ds, day: (d) => ds.find((x) => x.date === d), past: ds.filter((d) => d.date <= t), week: C.thisWeek(ds, t) };
  }
  const isOver = (d) => d.earned != null && d.calories > d.earned + 100;

  /* ---------- Charts ---------- */
  function chart(title, sub, rows, o) {
    if (!rows.length) return '';
    const W = 382, H = 128, N = rows.length, st = W / N, bw = Math.min(30, st * .66), vals = rows.map((r) => r[o.k] || 0);
    const hi = Math.max(1, ...vals, ...(o.line ? rows.map((r) => r[o.line] || 0) : []), o.ref || 0) * 1.13, lo = Math.min(0, ...vals) * 1.2, y = (v) => H - (v - lo) / (hi - lo) * H, every = Math.ceil(N / 7);
    const s = rows.map((r, i) => {
      const v = r[o.k] || 0, x = i * st + (st - bw) / 2, a = Math.min(y(v), y(0)), h = Math.abs(y(v) - y(0)), ly = o.line ? y(r[o.line] || 0) : null;
      const ty = ly != null && a - 22 < ly && ly < a + 4 ? ly - 7 : a - 6;
      return `<g data-a="bar" data-t="${esc(short(r.date) + ': ' + o.tip(r))}"><rect class="hit" x="${(i * st).toFixed(1)}" y="-18" width="${st.toFixed(1)}" height="${H + 40}"/><rect class="b ${o.bad && o.bad(r) ? 'w' : o.good && o.good(r) ? 'g' : ''}" x="${x.toFixed(1)}" y="${a.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, v ? 1.5 : 0).toFixed(1)}" rx="3"/>${ly == null ? '' : `<path class="t" d="M${(x - 2.5).toFixed(1)} ${ly.toFixed(1)}h${(bw + 5).toFixed(1)}"/>`}${N <= 7 && v ? `<text class="vl" x="${(x + bw / 2).toFixed(1)}" y="${ty.toFixed(1)}">${n(v)}</text>` : ''}${N <= 7 || (N - 1 - i) % every === 0 ? `<text class="ax" x="${(x + bw / 2).toFixed(1)}" y="${H + 17}">${N <= 7 ? date(r.date, { weekday: 'short' }) : +r.date.slice(8)}</text>` : ''}</g>`;
    }).join('');
    return `<section class="cb"><h3>${title}</h3><em data-sub="${esc(sub)}">${sub}</em><svg viewBox="0 -18 ${W} ${H + 40}" role="img" aria-label="${esc(title)}">${s}${o.ref ? `<path class="r" d="M0 ${y(o.ref).toFixed(1)}H${W}"/>` : ''}</svg></section>`;
  }
  /* ---------- My week: day types and sessions, planned and done ---------- */
  const MAIN = ['A', 'B', 'C', 'D']; // the normal week, in this order
  // A gym day that has not happened yet gets the next session that is still open. "Plan: Paintball" (or "Plan: C") in the day's Notes overrides that.
  function weekPlan(mon) {
    const sun = C.addDays(mon, 6), t = M.t, X = Gym(M.v.plan, mon, words()), names = {}, done = {}, has = new Set();
    M.v.plan.forEach((r) => { const m = /^(\w+) · (.+)$/.exec(nice(r['Session'] || '')); if (m) names[m[1]] = m[2]; });
    const add = (d, l) => { if (d >= mon && d <= sun && !has.has(l)) { has.add(l); (done[d] = done[d] || []).push(l); } };
    M.v.workouts.forEach((w) => { const m = /^Gym · (\w+)\b/.exec(String(w['Type'] || '')); if (m) add(C.iso(w['Date']), m[1]); });
    [...new Set(X.rows.map((r) => r['Session']))].forEach((q) => { if (q && X.sessDone(X.rows, q)) add(X.rows.filter((r) => r['Session'] === q && X.isDone(r)).map((r) => serialIso(r['Date'])).sort().pop(), String(q).split(' · ')[0]); });
    const note = (d) => { const r = M.v.daily.find((x) => C.iso(x['Date']) === d), m = /\bPlan:\s*([^;\n]+)/i.exec((r && r['Notes']) || ''); return m ? m[1].trim() : ''; };
    const days = M.ds.filter((d) => d.date >= mon && d.date <= sun).map((d) => { const label = note(d.date), l = done[d.date] || null; return { d, done: l, label: label && !names[label] ? label : '', letter: !l && names[label] && d.date >= t && !has.has(label) ? label : '' }; });
    const left = MAIN.filter((l) => !has.has(l) && !days.some((x) => x.letter === l));
    days.forEach((x) => { if (x.d.type === 'Gym' && x.d.date >= t && !x.done && !x.letter && !x.label) x.letter = left.shift() || ''; });
    return { mon, sun, days, names, done: has.size, planned: has.size + days.filter((x) => x.letter).length };
  }
  const tag = (x) => (x.done ? '✓ ' + x.done.join(' ') : x.letter || (x.label ? x.label : x.d.type === 'Normal' ? T.rest : T.kind[x.d.type]));
  function weekStrip(w) {
    const hi = Math.max(1, ...w.days.map((x) => Math.max(x.d.calories, x.d.earned || 0))) * 1.04, pc = (v) => (v / hi * 100).toFixed(1);
    return w.days.map((x) => `<span class="${x.d.date === M.t ? 'td' : x.d.date > M.t ? 'ft' : ''}"><span><u class="${isOver(x.d) ? 'w' : ''}" style="height:${pc(x.d.calories)}%"></u><s style="bottom:${pc(x.d.earned || 0)}%"></s></span><small>${date(x.d.date, { weekday: 'short' })}</small><b class="${x.done ? 'g' : x.letter || x.label || x.d.type === 'Free' ? '' : 'q'}">${esc(tag(x))}</b></span>`).join('');
  }
  const calC = (r) => chart(T.calories, T.lineTarget, r, { k: 'calories', line: 'earned', bad: isOver, tip: (d) => n(d.calories) + ' / ' + n(d.earned) + ' kcal' });
  const defC = (r) => chart(T.deficit, T.lineTarget, r, { k: 'deficit', line: 'targetDeficit', bad: (d) => d.deficit < 0, tip: (d) => n(d.deficit) + ' / ' + n(d.targetDeficit) + ' kcal' });
  const proC = (r) => chart(T.protein, T.dash(M.G.protein + ' g'), r, { k: 'protein', ref: M.G.protein, good: (d) => Math.round(d.protein) >= M.G.protein, tip: (d) => n(d.protein) + ' g' });
  const stepC = (r) => chart(T.steps, T.dash(n(8000)), r, { k: 'steps', ref: 8000, good: (d) => d.steps >= 8000, tip: (d) => n(d.steps || 0) });
  function weightC(pts, goal, title, sub) {
    if (!pts.length) return `<section class="cb"><h3>${title}</h3><em>${T.noWeigh}</em></section>`;
    const W = 382, H = goal ? 150 : 110, ks = pts.map((p) => p.weight).concat(goal || []), hi = Math.max(...ks) + 1, lo = Math.min(...ks) - 1, t0 = C.utc(pts[0].date), t1 = C.utc(pts[pts.length - 1].date);
    const x = (p) => (t1 > t0 ? 26 + (C.utc(p.date) - t0) / (t1 - t0) * (W - 56) : W / 2), y = (k) => H - (k - lo) / (hi - lo) * H, every = Math.ceil(pts.length / 6);
    return `<section class="cb"><h3>${title}</h3><em>${sub}</em><svg viewBox="0 -22 ${W} ${H + 44}" role="img" aria-label="${esc(title)}">${goal ? `<path class="r" d="M0 ${y(goal).toFixed(1)}H${W}"/>` : ''}<path class="wl" d="M${pts.map((p) => x(p).toFixed(1) + ' ' + y(p.weight).toFixed(1)).join('L')}"/>${pts.map((p, i) => `<circle class="wd" cx="${x(p).toFixed(1)}" cy="${y(p.weight).toFixed(1)}" r="${pts.length > 14 ? 3 : 5}"/>${(pts.length - 1 - i) % every === 0 ? `<text class="vl" x="${x(p).toFixed(1)}" y="${(y(p.weight) - 12).toFixed(1)}">${n(p.weight, 1)}</text><text class="ax" x="${x(p).toFixed(1)}" y="${H + 17}">${dm(p.date)}</text>` : ''}`).join('')}</svg></section>`;
  }

  /* ---------- Today ---------- */
  function today() {
    const { G, t, week: w } = M, d = M.day(t);
    if (!d) return `<header class="hd td"><h1>${long(t)}</h1>${btn('settings', svg('gear'), 'ib', ` aria-label="${T.settings}"`)}</header><p class="empty">${T.noDay}</p>`;
    const wp = weekPlan(C.monday(t)), left = d.earned - d.calories, over = left < 0, pGo = Math.max(0, G.protein - Math.round(d.protein)), sGo = 8000 - (d.steps || 0);
    const wo = M.v.workouts.filter((x) => C.iso(x['Date']) === t).map((x) => String(x['Type'] || '').replace(/^Gym · /, ''));
    const line = [wo.join(', '), d.weights ? '+' + n(d.weights) + ' kcal ' + T.weights : '', d.cardio ? '+' + n(d.cardio) + ' kcal ' + T.cardio : ''].filter(Boolean).join(' · ');
    const wd = C.utc(t).getUTCDay(), mon = M.day(C.addDays(t, -1)), late = wd === 2 && !(mon && mon.weight != null), box = wd === 1 || late, has = d.weight != null;
    return `<header class="hd td"><h1>${long(t)}${line ? `<small>${esc(line)}</small>` : ''}</h1>${btn('type', T.type[d.type], 'pill')}${btn('settings', svg('gear'), 'ib', ` aria-label="${T.settings}"`)}</header>
    <div class="top">${btn('go', `<i>${over ? T.over : T.left}</i><span class="n${over && left < -100 ? ' w' : ''}${n(Math.abs(left)).length > 5 ? ' s' : ''}">${n(Math.abs(left))}</span><em>${T.eaten} ${n(d.calories)} · ${T.target} ${n(d.earned)}</em>`, 'hero', ' data-v="food"')}${SEAL}</div>
    <div class="tr big"><u class="${over && left < -100 ? 'w' : ''}" style="width:${Math.min(100, d.calories / d.earned * 100)}%"></u></div>
    ${btn('hadith', `${T.hadith} <small>${T.hadithSrc}</small>`, 'had')}
    ${!box ? '' : has && !S.reweigh ? `<div class="weigh set"><span><b>${T.weightToday}</b></span><strong>${n2(d.weight, 1)} kg</strong>${btn('reweigh', T.changeIt, 'pill')}</div>` : `<form class="weigh" data-f="weigh"><label for="wg"><b>${late ? T.weighLate : T.weighIn}</b><em>${T.weighHint}</em></label><input id="wg" name="kg" inputmode="decimal" autocomplete="off" placeholder="${T.kg}" value="${esc(S.weigh || (has ? n(d.weight, 1) : ''))}"><button class="go">${T.save}</button></form>`}
    <div class="gr">${cell(T.protein, n(d.protein) + ' g', pGo ? T.toGo(n(pGo)) : T.goalHit, { a: 'go', d: ' data-v="food"', bar: d.protein / G.protein })}${cell(T.steps, d.steps == null ? '–' : n(d.steps), d.steps == null ? T.noSteps : sGo > 0 ? T.stepsToGo(n(sGo)) : T.goalHit, { a: 'add', d: ' data-focus="1"', bar: (d.steps || 0) / 8000 })}
    ${cell(T.deficit, d.logged ? n(d.deficit) : '–', T.target + ' ' + n(d.targetDeficit), { a: 'prog', d: ' data-v="week"' })}${cell(T.bank, w.days ? sign(w.bank) : '–', !w.days ? '' : w.bank > 0 ? T.ahead : w.bank < 0 ? T.behind : T.onTarget, { a: 'prog', d: ' data-v="week"', c: !w.days ? '' : w.bank >= 0 ? 'pos' : 'neg' })}
    ${btn('prog', `<span><i>${T.thisWeek}</i><em>${T.target} ${n(w.target)}${w.days ? ' · ' + T.fat(n2(w.fatKg, 2)) : ''}</em></span><strong>${w.days ? n(w.deficit) : '–'}</strong>`, 'c wide', ' data-v="week"')}
    ${btn('week', `<span class="wh"><b>${T.myWeek}</b><em>${T.ofSess(wp.done, wp.planned)}</em></span><span class="wk my">${weekStrip(wp)}</span>`, 'c wide mini')}</div>`;
  }

  /* ---------- Food ---------- */
  function food() {
    const { t } = M, d = S.food && S.food <= t ? S.food : t, day = M.day(d), first = M.ds.length ? M.ds[0].date : t;
    const rows = M.v.food.filter((f) => C.iso(f['Date']) === d), meals = []; rows.forEach((f) => { const m = f['Meal'] || ''; let g = meals.find((x) => x.m === m); if (!g) meals.push((g = { m, r: [] })); g.r.push(f); });
    M.rows = rows; const left = day ? day.earned - day.calories : 0;
    return top(T.food, day ? `<span class="pill still">${T.type[day.type]}</span>` : '') + `<div class="nav">${btn('fday', '‹', '', ` data-v="-1" aria-label="${T.yesterday}"${d <= first ? ' disabled' : ''}`)}<b>${d === t ? T.today : d === C.addDays(t, -1) ? T.yesterday : short(d)}</b>${btn('fday', '›', '', ` data-v="1"${d >= t ? ' disabled' : ''} aria-label="${T.today}"`)}</div>`
      + (day ? `<div class="sumr"><div><strong>${n(day.calories)}</strong><em>${T.kcalEaten}</em></div><div><strong>${n(day.protein)} g</strong><em>${T.protein}</em></div><div class="${left < -100 ? 'neg' : ''}"><strong>${n(Math.abs(left))}</strong><em>${left < 0 ? T.kcalOver : T.kcalLeft}</em></div></div>` : '')
      + (rows.length ? meals.map((g) => `<h2 class="q">${esc(T.meal[g.m] || g.m)}</h2>` + g.r.map((f) => btn('item', `<span>${esc(f['Item'])}<em>${T.gProtein(n(C.num(f['Protein (g)']) || 0, 1))}</em></span><b>${n(C.num(f['Calories']))}</b>`, 'rw', ` data-i="${rows.indexOf(f)}"`)).join('')).join('') : `<p class="empty">${d === t ? T.nothingToday + '<br>' + T.tapPlus : T.nothingDay}</p>`)
      + (day ? `<p class="note">${T.how(n(day.target), day.stepBonus ? n(day.stepBonus) : 0, day.cardio ? n(day.cardio) : 0)}</p>` : '');
  }

  /* ---------- Gym ---------- */
  const words = () => ({ stepUp: T.up, stepDown: T.down, lessAssist: T.less, moreAssist: T.more });
  const wOut = (w) => { w = String(w == null ? '' : w).trim(); const p = w.split('/').map((x) => x.trim()); return !w ? '' : p.every((x) => x !== '' && !isNaN(x)) ? (p.every((x) => x === p[0]) ? n(+p[0], 1) : p.map((x) => n(+x, 1)).join('/')) + ' kg' : w; };
  const pair = (w, r) => [wOut(w), r].filter(Boolean).map(esc).join(' · ');
  const nice = (s) => String(s).replace(/\s*\(extra\)/i, '');
  function gymState() {
    const weeks = [...new Set(M.v.plan.map((r) => r['Week']))].filter((w) => w && w <= M.t).sort(), g = S.gym;
    const week = weeks.includes(g.week) ? g.week : weeks[weeks.length - 1]; if (!week) return null;
    const X = Gym(M.v.plan, week, words()), ss = [...new Set(X.rows.map((r) => r['Session']))].filter(Boolean);
    const key = 'gym-' + week; let s = g.session && ss.includes(g.session) ? g.session : get(key, '');
    if (!ss.includes(s) || (!g.session && X.sessDone(X.rows, s))) s = ss.find((k) => !X.sessDone(X.rows, k)) || ss[0];
    if (!g.session && week === C.monday(M.t) && !X.rows.some((r) => X.isDone(r) && r['Session'] === s && serialIso(r['Date']) === M.t)) { const p = weekPlan(week).days.find((x) => x.d.date === M.t), q = p && p.letter && ss.find((k) => k.split(' · ')[0] === p.letter); if (q) s = q; }
    const rows = X.rows.filter((r) => r['Session'] === s);
    let open = g.open; if (open == null || !rows.some((r) => r.Row === open)) { const nx = rows.find((r) => !X.isDone(r) && !/optional/i.test(r['Exercise'])) || rows.find((r) => !X.isDone(r)); open = open === 0 ? 0 : nx ? nx.Row : 0; }
    return { X, weeks, week, ss, s, rows, open, done: ss.filter((k) => X.sessDone(X.rows, k)).length };
  }
  const serialIso = (v) => (v == null || v === '' ? '' : /^\d{4,6}(\.\d+)?$/.test(String(v)) ? new Date((Math.floor(+v) - 25569) * 864e5).toISOString().slice(0, 10) : C.iso(v));
  // Sets that are filled in but not saved yet stay on the phone, so closing the app mid-exercise loses nothing. Kept for 12 hours.
  const touched = () => Object.fromEntries(Object.entries(S.gym.drafts).filter(([, d]) => d.at));
  function keepDraft(d) { if (d) d.at = Date.now(); const t = touched(); put('gym-draft', Object.keys(t).length ? JSON.stringify(t) : ''); }
  function loadDrafts() { try { const t = JSON.parse(get('gym-draft', '') || '{}'); Object.keys(t).forEach((k) => { const r = M.v.plan.find((x) => x.Row === +k); if (Date.now() - t[k].at < 432e5 && r && r['Exercise'] === t[k].ex) S.gym.drafts[k] = t[k]; }); } catch (e) {} }
  const sigOf = (r) => ['Exercise', 'Used swap', 'Weight', 'Reps', 'Done', 'Aim weight', 'Aim reps', 'Swap aim weight', 'Swap aim reps'].map((k) => r[k]).join('|');
  function draft(X, r) {
    const D = S.gym.drafts; if (!S.gym.loaded) { S.gym.loaded = true; loadDrafts(); }
    const have = D[r.Row]; if (have && (have.sig === sigOf(r) || (have.at && !X.isDone(r)))) return have; // follows the sheet when the row changes there, but never over numbers he has typed
    return (D[r.Row] = fill(X, r, String(r['Used swap'] || '').trim()));
  }
  function fill(X, r, used) {
    const done = X.isDone(r) && used === String(r['Used swap'] || '').trim(), name = used || r['Exercise'], kind = X.kindOf(r, used), A = X.aimsFor(r, used), last = X.lastTime(r, name);
    const src = done ? { w: String(r['Weight'] || ''), r: String(r['Reps'] || '') } : A.w || A.r ? { w: A.w, r: A.r } : last ? { w: last.w, r: last.rp } : { w: '', r: '' };
    const m = (re, s, d) => (re.exec(s) || [])[1] || d, d = { used, kind, name, ex: r['Exercise'], sig: sigOf(r) };
    if (kind === 'bike') { d.row = /rowing/i.test(name); d.a = m(/(?:lever|damper)\s*(\d+)/i, src.w, d.row ? '4' : '3'); const p = m(/(\d+)(?:\s*[–-]\s*\d+)?\s*rpm/i, src.w, ''); d.b = p ? String(Math.min(110, Math.max(50, Math.floor(p / 10) * 10))) : ''; }
    if (kind === 'walk') { d.a = String(+m(/([\d.]+)\s*km/i, src.w, '5')); d.b = m(/(\d+)\s*%/, src.w, '10'); }
    if (kind === 'circuit') d.a = m(/(\d+)/, src.w, '3');
    if (/bike|walk|circuit|stretch/.test(kind)) { d.min = m(/(\d+)/, src.r, kind === 'stretch' ? '10' : '20'); if (!done && X.rowedMin(r)) d.min = String(Math.max(5, d.min - X.rowedMin(r))); return d; }
    const w = X.nums(src.w), reps = X.nums(src.r), sets = reps.length || +m(/(\d+)\s*×/, String(r['Target'] || ''), 3);
    d.r = Array.from({ length: sets }, (_, i) => reps[i] || reps[reps.length - 1] || (kind === 'hold' ? '30' : '10'));
    d.per = w.length > 1 && w.some((x) => x !== w[0]); d.w = Array.from({ length: sets }, (_, i) => w[i] || w[w.length - 1] || (kind === 'hold' ? 'BW' : ''));
    d.opts = kind === 'hold' ? ['BW'].concat(X.weightOpts(w.concat(X.nums(A.w)), name).filter((x) => x !== 'BW')) : X.weightOpts(w.concat(X.nums(A.w), last ? X.nums(last.w) : []), name);
    return d;
  }
  function values(d) {
    if (d.kind === 'bike') return { w: (d.row ? 'Damper ' : 'Lever ') + d.a + (d.row ? '/10' : '/6') + (d.b && !d.row ? ' · ' + (d.b === '110' ? '110+' : d.b + '–' + (+d.b + 10)) + ' rpm' : ''), r: d.min + ' min' };
    if (d.kind === 'walk') return { w: d.a + ' km/h · ' + d.b + '%', r: d.min + ' min' };
    if (d.kind === 'circuit') return { w: d.a + ' rounds', r: d.min + ' min' };
    if (d.kind === 'stretch') return { w: '', r: d.min + ' min' };
    const w = d.per ? d.w : d.r.map(() => d.w[0]); return { w: w.every((x) => !x) ? '' : w.every((x) => x === 'BW') ? 'BW' : w.join('/'), r: d.r.join('/') };
  }
  const pick = (k, vals, cur, f, label, i) => { const o = vals.map(String); if (cur !== '' && cur != null && !o.includes(String(cur))) o.push(String(cur)); return `<label class="pk"><em>${label}</em><select data-k="${k}"${i == null ? '' : ` data-i="${i}"`}>${o.map((v) => `<option value="${esc(v)}"${String(cur) === v ? ' selected' : ''}>${esc(f ? f(v) : v)}</option>`).join('')}</select></label>`; };
  const pm = (k, i, inner) => `<div class="pm">${inner}<div>${btn('step', '−', '', ` data-k="${k}" data-i="${i}" data-v="-1" aria-label="−"`)}${btn('step', '+', '', ` data-k="${k}" data-i="${i}" data-v="1" aria-label="+"`)}</div></div>`;
  const kgPick = (d, i, label) => (d.other === i ? `<label class="pk"><em>${label}</em><input data-k="w" data-i="${i}" inputmode="decimal" placeholder="kg" value="${esc(d.w[i])}"></label>` : pick('w', (d.w[i] ? [] : ['']).concat(d.opts, '__'), d.w[i], (v) => (v === '__' ? T.otherW : v === '' ? '–' : v === 'BW' ? 'BW' : n(+v, 1) + ' kg'), label, i));
  // How the numbers in the boxes compare with the aim, by the same rule as the tick afterwards: 'hit', 'beat', or '' when under it or without an aim.
  function versus(X, r, d) {
    const A = X.aimsFor(r, d.used), v = values(d), num = d.r ? d.r.length : 1;
    if (X.aimStatus(Object.assign({}, r, { 'Done': 'Yes', 'Used swap': d.used, 'Weight': v.w, 'Reps': v.r }), d.kind) !== 'hit') return '';
    if (!d.r) return d.kind !== 'circuit' && parseInt(v.r, 10) > parseInt(A.r, 10) || d.kind === 'circuit' && parseInt(v.w, 10) > parseInt(A.w, 10) ? 'beat' : 'hit';
    const full = (x) => { const q = String(x).split('/').map((y) => y.trim().replace(/s$/, '')); return (q.length === 1 ? Array(num).fill(q[0]) : q).join('/'); };
    return (!A.w || full(A.w) === full(v.w)) && (!A.r || full(A.r) === full(v.r)) ? 'hit' : 'beat';
  }
  // One button: green at or above the aim, plain below it. Never red: lifting less is not a mistake.
  function mainBtn(X, r, d) { const k = versus(X, r, d), done = X.isDone(r); return btn('save', done ? T.update : k === 'hit' ? T.hitAim : k === 'beat' ? T.beatAim : T.save, k ? 'gn' : 'go pl'); }
  function exercise(g, r, i) {
    const X = g.X, used = String(r['Used swap'] || '').trim(), done = X.isDone(r), st = done ? X.aimStatus(r, X.kindOf(r, used)) : null, A0 = X.aimsFor(r, used);
    if (g.open !== r.Row) return btn('open', `<span>${done ? `<s class="${st === 'miss' ? 'm' : ''}">✓</s>` : ''}${esc(used || r['Exercise'])}</span><em>${done ? pair(r['Weight'], r['Reps']) : pair(A0.w, A0.r)}</em>`, 'ex sm' + (done ? ' dn' : ''), ` data-v="${r.Row}"`);
    const d = draft(X, r), A = X.aimsFor(r, d.used), last = X.lastTime(r, d.name), swap = String(r['Swap'] || '').trim(), can = swap && !/^skip/i.test(swap), lift = d.kind === 'lift' || d.kind === 'hold';
    // How to do it: the sheet's note, or our own line for the swap. A plain "3 × 8–12" is not repeated, a special target is.
    const same = d.used && g.X.rows.find((x) => x['Exercise'] === d.used && x['Notes']), tip = How.text(d.name, d.used ? (same ? same['Notes'] : null) : String(r['Notes'] || ''), lang);
    const tg = String(r['Target'] || '').split(';')[0].trim(), extra = d.used || d.kind === 'bike' || d.kind === 'walk' || /^\d+ × \d+[–-]\d+( s)?$/.test(tg) ? '' : tg, film = lift || d.row;
    let f;
    const cell2 = (k, vals, cur, fm, label) => pm(k, 0, pick(k, vals, cur, fm, label));
    if (d.kind === 'bike') f = cell2('a', X.range(1, d.row ? 10 : 6, 1), d.a, (v) => v + (d.row ? '/10' : '/6'), d.row ? T.damper : T.lever) + (d.row ? '' : cell2('b', [''].concat(X.range(50, 110, 10)), d.b, (v) => (v === '' ? '–' : v === '110' ? '110+' : v + '–' + (+v + 10)), T.rpm)) + cell2('min', X.range(1, 60, 1), d.min, null, T.min);
    else if (d.kind === 'walk') f = cell2('a', X.range(3, 7, .5), d.a, (v) => n(+v, 1), T.speed) + cell2('b', X.range(0, 15, 1), d.b, null, T.incl) + cell2('min', X.range(1, 60, 1), d.min, null, T.min);
    else if (d.kind === 'circuit') f = cell2('a', X.range(1, 6, 1), d.a, null, T.rounds) + cell2('min', X.range(5, 60, 1), d.min, null, T.totalMin);
    else if (d.kind === 'stretch') f = cell2('min', X.range(5, 30, 1), d.min, null, T.min);
    else { const reps = d.kind === 'hold' ? X.range(5, 120, 5) : X.range(0, 25, 1), rp = (j, l) => pm('r', j, pick('r', reps, d.r[j], d.kind === 'hold' ? (v) => v + ' s' : null, l, j)), bw = (j) => d.w[j] === 'BW';
      f = d.per ? d.r.map((_, j) => `<div class="col">${bw(j) ? kgPick(d, j, T.set + ' ' + (j + 1)) : pm('w', j, kgPick(d, j, T.set + ' ' + (j + 1)))}${rp(j, T.reps)}</div>`).join('') : `<div class="kg${bw(0) ? ' bw' : ''}">${bw(0) ? '' : btn('step', '−', 'st', ' data-k="w" data-i="0" data-v="-1" aria-label="−"')}${kgPick(d, 0, T.weight)}${bw(0) ? '' : btn('step', '+', 'st', ' data-k="w" data-i="0" data-v="1" aria-label="+"')}</div>` + d.r.map((_, j) => rp(j, T.set + ' ' + (j + 1))).join(''); }
    return `<article class="ex" id="open"><div class="exh"><h3>${esc(d.name)}</h3><em>${T.of(i + 1, g.rows.length)}</em></div>
      <p class="ho">${esc(tip)}${tip && !/[.!?]$/.test(tip) ? '.' : ''}${extra ? ' ' + esc(extra) + '.' : ''}${film ? ` <a href="${esc(How.video(d.name))}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M9.8 7.600l7 4.400-7 4.400z"/></svg>${T.watch}</a>` : ''}</p>
      ${can ? `<div class="seg sws" role="tablist">${[['', r['Exercise']], ['1', d.used || swap]].map(([v, l]) => `<button type="button" role="tab" data-a="swap" data-v="${v}" aria-selected="${!!v === !!d.used}">${esc(String(l).replace(/\s*\((optional|DB or cable|dumbbells|finisher|cable, rope)\)/i, ''))}</button>`).join('')}</div>` : ''}
      <div class="two"><div><em>${T.aim}</em>${pair(A.w, A.r) || '–'}</div><div><em>${done ? T.youDid : T.lastTime}</em>${done ? pair(r['Weight'], r['Reps']) : last ? pair(last.w, last.rp) : T.first}</div></div>
      <div class="sets${d.per ? ' per' : ''}${lift ? '' : ' cardio'}" data-row="${r.Row}">${f}</div>
      ${lift ? `<div class="lk">${btn('sets', T.addSet, '', ' data-v="1"')}${d.r.length > 1 ? btn('sets', T.rmSet, '', ' data-v="-1"') : ''}${d.kind === 'lift' ? btn('per', d.per ? T.oneWeight : T.perSet) : ''}</div>` : ''}
      <div class="btns">${mainBtn(X, r, d)}</div>
      ${done ? `<div class="lk">${btn('clear', T.undoEx)}</div>` : ''}</article>`;
  }
  function gym() {
    const g = gymState(); M.g = g;
    const wo = M.v.workouts.filter((w) => w['Date']).slice().sort((a, b) => (C.iso(a['Date']) < C.iso(b['Date']) ? 1 : -1)), list = S.gym.allW ? wo : wo.slice(0, 4);
    const recent = `<h2>${T.recentW}</h2>` + (list.length ? list.map((w) => `<div class="rw"><span>${esc(String(w['Type'] || '').replace(/^Gym · /, ''))}<em>${short(C.iso(w['Date']))} · ${esc(w['What I did'] || '')}</em></span></div>`).join('') + (wo.length > 4 && !S.gym.allW ? btn('allw', T.showAll, 'more') : '') : `<p class="note">${T.noWorkouts}</p>`);
    if (!g) return top(T.gym) + `<p class="empty">${T.noPlan}</p>` + recent;
    const X = g.X, dn = g.rows.filter(X.isDone), st = (r) => X.aimStatus(r, X.kindOf(r, String(r['Used swap'] || '').trim())), aimed = dn.filter((r) => st(r)), miss = aimed.filter((r) => st(r) === 'miss');
    return top(T.gym, `<label class="pill sel"><select data-k="week" aria-label="${T.week}">${g.weeks.slice().reverse().map((w) => `<option value="${w}"${w === g.week ? ' selected' : ''}>${span(w, C.addDays(w, 6))}</option>`).join('')}</select></label>`)
      + seg('sess', g.ss.map((s) => [s, esc(s.split(' · ')[0]) + (X.sessDone(X.rows, s) ? '<s>✓</s>' : '')]), g.s)
      + `<div class="sh"><h2>${esc(nice(g.s))}</h2><em>${T.doneAim(g.done)}</em></div>` + g.rows.map((r, i) => exercise(g, r, i)).join('')
      + (dn.length ? `<section class="cb"><h3>${T.summary}</h3><em>${T.exDone(dn.length, g.rows.length)}${aimed.length ? ' · ' + T.aimsHit(aimed.length - miss.length, aimed.length) : ''}</em>${miss.length ? `<p class="note"><b>${T.nextAim}</b></p>` + miss.map((r) => `<div class="rw"><span>${esc(r['Used swap'] || r['Exercise'])}<em>${T.youDid}: ${pair(r['Weight'], r['Reps'])}</em></span><b>${esc(X.nextAim(r, X.kindOf(r, String(r['Used swap'] || '').trim())))}</b></div>`).join('') : aimed.length ? `<p class="note">${T.allHit}</p>` : ''}</section>` : '') + recent;
  }

  /* ---------- Progress ---------- */
  function progress() {
    const p = S.prog; return top(T.progress) + seg('pseg', [['recent', T.recent], ['week', T.week], ['month', T.month], ['all', T.all]], p.seg) + ({ recent, week: () => period('week'), month: () => period('month'), all: allTime }[p.seg])();
  }
  const ok = (b) => ({ c: b ? 'pos' : '' });
  function recent() {
    const l = C.last7(M.ds, M.v.workouts, M.t), log = M.past.slice(-14), kg = M.past.filter((d) => d.weight != null), k = kg[kg.length - 1], P = M.G.protein;
    if (!M.past.some((d) => d.logged)) return `<p class="empty">${T.noData}</p>`;
    const rows = log.filter((d) => d.logged).reverse(), show = S.prog.days ? rows : rows.slice(0, 7), td = (v, s, c) => `<td class="${c || ''}">${v}${s ? `<small>${s}</small>` : ''}</td>`;
    return `<h2>${T.last7}</h2><div class="gr">${cell(T.deficit, n(l.deficit), T.fat(n2(l.fatKg, 2)))}${cell(T.workouts, l.workouts, T.aim4, ok(l.workouts >= 4))}${cell(T.calDay, n(l.calories), T.logged(l.days))}${cell(T.proDay, n(l.protein) + ' g', T.goal + ' ' + P + ' g', ok(l.protein >= P))}${cell(T.stepDay, n(l.steps), T.goal + ' ' + n(8000), ok(l.steps >= 8000))}${cell(T.weight === 'Ağırlık' ? T.weightLine : T.weight, k ? n2(k.weight, 1) + ' kg' : '–', k ? T.lastWeigh + ', ' + dm(k.date) : T.noWeigh)}</div>
      <h2>${T.last14}</h2>${calC(log)}${proC(log)}${stepC(log)}${weightC(kg, null, T.weightLine, T.mondays)}
      <section class="cb"><h3>${T.dayByDay}</h3><em>${T.dayKey}</em><table><thead><tr><th>${T.day}</th><th>kcal</th><th>${T.protein}</th><th>${T.steps}</th><th>${T.deficit}</th></tr></thead><tbody>${show.map((d) => { const now = d.date === M.t, g = (b) => (now ? '' : b ? 'g' : 'w'); return `<tr>${td(date(d.date, { weekday: 'short' }) + ' ' + +d.date.slice(8), T.type[d.type].replace(/ (day|günü|gün)$/, '') + (now ? ' · ' + T.soFar : ''))}${td(n(d.calories), '/ ' + n(d.earned), g(!isOver(d)))}${td(n(d.protein), '', g(Math.round(d.protein) >= P))}${td(d.steps ? n(d.steps) : '–', '', g(d.steps >= 8000))}${td(n(d.deficit), '', g(d.deficit > 0))}</tr>`; }).join('')}</tbody></table>${rows.length > 7 && !S.prog.days ? btn('more', T.showAll, 'more', ' data-v="days"') : ''}</section>`;
  }
  function period(type) {
    const all = C.periods(M.ds.filter((d) => d.date <= M.t), M.v.plan), list = all.filter((x) => x.type === type), p = S.prog; if (!list.length) return `<p class="empty">${T.noData}</p>`;
    let i = list.findIndex((x) => x.key === p[type]); if (i < 0) i = list.length - 1; const c = list[i], P = M.G.protein;
    // Each report has a Turkish row beside the English one ("Week TR", "Month TR"). Anything missing there falls back to English.
    const row = (k) => M.v.reports.find((r) => String(r['Type']).trim().toLowerCase() === k && String(r['Period']).trim().slice(0, type === 'week' ? 10 : 7) === c.key), en = row(type), tr = lang === 'tr' ? row(type + ' tr') : null;
    const rep = tr ? Object.assign({}, en, Object.fromEntries(Object.entries(tr).filter(([, v]) => v != null && v !== ''))) : en, verdict = rep ? String(rep['Verdict'] || '') : '';
    const cut = verdict.length > 150 ? (verdict.slice(0, 220).match(/^.{40,}?[.!?](?=\s)/) || [verdict.slice(0, 140) + '…'])[0] : verdict, rows = M.ds.filter((d) => d.logged && d.date >= c.start && d.date <= c.end && d.date <= M.t);
    const report = !rep ? `<p class="note">${T.noReport}</p>` : `<p class="vd">${esc(p.full ? verdict : cut)}</p>` + (p.full ? [['well', 'Went well'], ['fix', 'To fix'], ['focus', 'Focus']].filter((x) => rep[x[1]]).map((x) => `<h2 class="q">${T[x[0]]}</h2><p class="vt">${esc(rep[x[1]])}</p>`).join('') : '') + btn('more', p.full ? T.less2 : T.report, 'more', ' data-v="full"');
    const wUp = type === 'week' ? C.weighDay(M.ds, C.addDays(c.key, 7)) : c.end >= M.t ? C.addDays(C.monday(c.end), 7) : C.addDays(c.end, 7), kg = M.ds.filter((d) => d.weight != null && d.date <= wUp && d.date <= M.t);
    const tiles = `<div class="gr">${cell(T.weightLine, c.change == null ? '–' : sign(c.change, 1) + ' kg', c.startKg == null ? T.noWeigh : c.endKg == null ? T.fromNext(n(c.startKg, 1)) : T.from(n(c.startKg, 1), n(c.endKg, 1)), ok(c.change < 0))}${cell(T.bank === 'Weekly bank' && type === 'month' ? 'Bank' : type === 'month' ? 'Aylık fark' : T.bank, sign(c.bank), T.deficitOf(n(c.deficit), n(c.target)), { c: c.bank >= 0 ? 'pos' : 'neg' })}${cell(T.calDay, n(c.calories), T.target + ' ' + n(c.earned), ok(c.calories <= c.earned))}${cell(T.proDay, n(c.protein) + ' g', T.daysAt(c.proteinDays, c.days, P + '+'), ok(c.protein >= P))}${cell(T.stepDay, n(c.steps), T.daysAt(c.stepDays, c.days, lang === 'tr' ? '8 bin+' : '8k+'), ok(c.steps >= 8000))}${cell(T.gym, T.sessions(c.gym), type === 'week' ? T.aim4 : '', ok(type === 'week' && c.gym >= 4))}${`<div class="c wide"><span><i>${T.fatLost}</i><em>${T.fromDeficit}</em></span><strong>${n2(c.fatKg, 2)} kg</strong></div>`}</div>`;
    let end;
    if (type === 'week') {
      const X = Gym(M.v.plan, c.key, words()), res = X.rows.filter(X.isDone), show = p.res ? res : res.slice(0, 8);
      end = `<section class="cb"><h3>${T.gymResults}</h3><em>${res.length ? T.sessions(c.gym) : T.noGym}</em>${res.length ? `<table class="gt"><tbody>${show.map((r) => `<tr><td>${esc(r['Session'].split(' · ')[0])}</td><td>${esc(r['Used swap'] || r['Exercise'])}</td><td>${esc(wOut(r['Weight']))}</td><td>${esc(r['Reps'] || '')}</td></tr>`).join('')}</tbody></table>${res.length > show.length ? btn('more', T.showAll, 'more', ' data-v="res"') : ''}` : ''}</section>`;
    } else {
      const R = C.realNumbers(M.ds, M.G, M.t);
      end = `<section class="cb"><h3>${T.weekByWeek}</h3><table><thead><tr><th>${T.week}</th><th>kcal</th><th>${T.protein}</th><th>${T.bank.split(' ').pop().replace(/^./, (x) => x.toUpperCase())}</th><th>kg</th></tr></thead><tbody>${all.filter((x) => x.type === 'week' && x.end >= c.start && x.start <= c.end).map((x) => `<tr><td>${span(x.start, x.end)}<small>${T.sessions(x.gym)}</small></td><td>${n(x.calories)}</td><td>${n(x.protein)}</td><td class="${x.bank >= 0 ? 'g' : 'w'}">${sign(x.bank)}</td><td>${x.change == null ? '–' : sign(x.change, 1)}</td></tr>`).join('')}</tbody></table></section>
      <section class="cb"><h3>${T.real}</h3><div class="gr nob">${cell(T.realBurn, R.ready ? n(R.real) : '–', R.ready ? T.realSub(n(R.model), sign(R.diff)) : T.realWait(R.used))}${M.G.goalKg ? cell(T.goalDate(n(M.G.goalKg)), R.ready && R.eta ? date(R.eta, { day: 'numeric', month: 'short', year: 'numeric' }) : '–', R.ready && R.eta ? T.goalSub(n2(R.rate, 2), R.weeks) : T.goalWait) : ''}</div></section>`;
    }
    const name = type === 'week' ? span(c.start, c.end) : date(c.start, { month: 'long', year: 'numeric' });
    return `<div class="nav">${btn('per2', '‹', '', at({ v: i > 0 ? list[i - 1].key : '', t: type }) + (i > 0 ? '' : ' disabled'))}<b>${name}</b>${btn('per2', '›', '', at({ v: i < list.length - 1 ? list[i + 1].key : '', t: type }) + (i < list.length - 1 ? '' : ' disabled'))}</div>${report}${tiles}${calC(rows)}${defC(rows)}${proC(rows)}${stepC(rows)}${weightC(kg, null, T.weightLine, T.mondays)}${end}`;
  }
  function allTime() {
    const kg = M.past.filter((d) => d.weight != null), goal = M.G.goalKg, a = kg[0], b = kg[kg.length - 1], log = M.past.filter((d) => d.logged), def = C.sum(log, 'deficit'), X = Gym(M.v.plan, '', {});
    const lifts = {}; M.v.plan.filter(X.isDone).forEach((r) => { const name = String(r['Used swap'] || r['Exercise']), w = X.nums(r['Weight']).map(Number).filter((x) => x > 0); if (X.kindOf(r, name) !== 'lift' || !w.length) return; const as = /assist/i.test(name), k = X.exKey(name); (lifts[k] = lifts[k] || { name: name.replace(/\s*\(.*?\)/g, ''), as, p: [] }).p.push({ at: X.doneAt(r), w: as ? Math.min(...w) : Math.max(...w) }); });
    const L = Object.values(lifts).filter((l) => l.p.length > 1); L.forEach((l) => l.p.sort((x, y) => x.at - y.at)); const show = S.prog.lifts ? L : L.slice(0, 8), sess = new Set(M.v.plan.filter(X.isDone).map((r) => r['Week'] + r['Session'])).size;
    const spark = (p) => { const hi = Math.max(...p.map((x) => x.w)), lo = Math.min(...p.map((x) => x.w)), y = (w) => (hi === lo ? 11 : 20 - (w - lo) / (hi - lo) * 18); return `<svg class="sp" viewBox="-3 -1 66 24" aria-hidden="true"><path d="M${p.map((x, i) => (i / (p.length - 1) * 58).toFixed(1) + ' ' + y(x.w).toFixed(1)).join('L')}"/><circle cx="58" cy="${y(p[p.length - 1].w).toFixed(1)}" r="3"/></svg>`; };
    return weightC(kg, goal, T.weightLine, a && b && goal ? T.toGoal(n(a.weight - b.weight, 1), n(Math.max(0, b.weight - goal), 1)) + '. ' + T.goalLine(goal) : T.mondays)
      + `<section class="cb"><h3>${T.totals}</h3><div class="gr nob">${cell(T.totalDef, n(def), 'kcal')}${cell(T.totalFat, n2(def / 7700, 1) + ' kg', T.fromDeficit)}${cell(T.totalDays, log.length)}${cell(T.totalSess, sess)}</div></section><section class="cb"><h3>${T.dayTypes}</h3><em>${T.dayTypesSub}</em><div class="gr nob">${C.DAY_TYPES.map((k) => { const a = log.filter((d) => d.type === k), f = a.filter((d) => d.date < M.t); return cell(T.type[k], a.length, f.length ? T.avgK(n(C.mean(f, 'calories'))) : ''); }).join('')}</div></section>`
      + `<section class="cb"><h3>${T.lifts}</h3><em>${T.liftsSub}</em>${show.map((l) => { const f = l.p[0].w, e = l.p[l.p.length - 1].w, up = l.as ? e < f : e > f; return `<div class="rw lf"><span>${esc(l.name)}<em>${T.times(l.p.length)}${l.as ? ' · ' + T.assist : ''}</em></span>${spark(l.p)}<b class="${up ? 'g' : ''}">${n(f, 1)} → ${n(e, 1)} kg</b></div>`; }).join('') || `<p class="note">${T.noData}</p>`}${L.length > show.length ? btn('more', T.showAll, 'more', ' data-v="lifts"') : ''}</section>`;
  }

  /* ---------- Settings ---------- */
  function settings() {
    const w = Core.waiting(), f = Core.failed();
    const one = (o, bad) => `<div class="rw"><span>${esc(o.label || o.action)}<em>${bad ? esc(errText(o.failed)) : o.date ? short(o.date) : ''}</em></span>${bad ? btn('retry', T.retry, 'more', at({ v: o.id })) + btn('discard', T.discard, 'more', at({ v: o.id })) : ''}</div>`;
    return top(T.settings, btn('go', T.close, 'pill', ' data-v="today"')) + `<h2 class="q">${T.language}</h2>${seg('lang', [['en', 'English'], ['tr', 'Türkçe']], lang)}<h2 class="q">${T.look}</h2>${seg('look', [['auto', T.auto], ['dark', T.dark], ['light', T.light]], get('look', 'auto'))}<p class="note">${T.autoHint}</p>
      <h2 class="q">${T.sheet}</h2><div class="rw"><span>${Core.state() === 'off' ? T.offline(Core.at() ? stamp(Core.at()) : '–') : T.connected}<em>${Core.at() ? T.lastUpd(stamp(Core.at())) : T.never}</em></span>${btn('refresh', Core.state() === 'busy' ? T.updating : T.refresh, 'more')}</div>
      ${f.length ? `<h2 class="q">${T.failed}</h2>` + f.map((o) => one(o, true)).join('') : ''}<h2 class="q">${T.waiting}</h2>${w.length ? w.map((o) => one(o)).join('') + `<p class="note">${T.waitHint}</p>` : `<p class="note">${T.allSent}</p>`}
      ${btn('relink', `<span>${T.relink}</span><b>›</b>`, 'rw')}<p class="note">${T.version} ${VERSION}</p>`;
  }

  /* ---------- Drawing ---------- */
  function render() {
    if (!Core.ready()) return;
    const a = document.activeElement, v = $('#view');
    if (a && v.contains(a) && /^(SELECT|INPUT)$/.test(a.tagName)) { held = true; return; } // do not pull a field away while it is in use
    held = false; M = model(); v.innerHTML = ({ today, food, gym, progress, settings })[S.tab]();
    v.className = 'v-' + S.tab; chrome(); awake();
  }
  let waitFrom = 0;
  function chrome() {
    $('#tabs').innerHTML = ['today', 'food'].map(tab).join('') + `<button type="button" class="plus${sheet && sheet.kind === 'add' ? ' x' : ''}" data-a="add" aria-label="${T.add}">${svg('plus')}</button>` + ['gym', 'progress'].map(tab).join('');
    const w = Core.waiting().length, f = Core.failed().length, off = Core.state() === 'off' || !navigator.onLine, el = $('#net');
    if (!w) waitFrom = 0; else if (!waitFrom) { waitFrom = Date.now(); setTimeout(chrome, 4100); } // a weak signal: say so after 4 seconds
    const slow = waitFrom && Date.now() - waitFrom >= 4000;
    el.hidden = !(f || off || slow) || S.tab === 'settings'; el.className = f ? 'bad' : ''; el.textContent = f ? T.failN(f) : w ? T.waitN(w) : off && Core.at() ? T.offline(stamp(Core.at())) : T.net;
  }
  let lock = null;
  async function awake() { // the screen stays on while Gym is open
    const want = S.tab === 'gym' && !document.hidden && 'wakeLock' in navigator;
    try { if (want && !lock) { lock = 'asking'; lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (S.tab !== 'gym') awake(); } else if (!want && lock && lock.release) { const l = lock; lock = null; await l.release(); } } catch (e) { lock = null; }
  }
  document.addEventListener('visibilitychange', () => awake());
  const tab = (k) => `<button type="button" data-a="go" data-v="${k}"${S.tab === k ? ' aria-current="page"' : ''}>${svg(k)}${T[k]}</button>`;
  function go(t) { const v = $('#view'); S.scroll[S.tab] = v.scrollTop; const back = S.tab !== t; S.tab = t; S.reweigh = false; if (document.activeElement) document.activeElement.blur(); render(); v.scrollTop = back ? S.scroll[t] || 0 : 0; }

  /* ---------- Sheets that slide up ---------- */
  function openSheet(s) { sheet = s; drawSheet(); const e = $('#sheet'); e.hidden = false; requestAnimationFrame(() => e.classList.add('up')); chrome(); }
  function closeSheet() { const e = $('#sheet'); if (!sheet) return; sheet = null; if (document.activeElement) document.activeElement.blur(); e.classList.remove('up'); setTimeout(() => { if (!sheet) e.hidden = true; }, 240); chrome(); }
  const addDay = () => (sheet.day === 'y' ? C.addDays(C.today(), -1) : sheet.day === 'o' ? sheet.other : C.today());
  function groups() { const g = []; M.v.quick.forEach((q) => { const name = q['Group'] || ''; let x = g.find((y) => y.name === name); if (!x) g.push((x = { name, b: [] })); let b = x.b.find((y) => y.id === q['Button']); if (!b) x.b.push((b = { id: q['Button'], label: String((lang === 'tr' && q['Button TR']) || q['Button']).replace(/ (ml|g)$/, '\u00a0$1'), unit: q['Unit'], items: [], k: 0, p: 0 })); b.items.push(q); b.k += C.num(q['Calories']) || 0; b.p += C.num(q['Protein (g)']) || 0; }); return g; }
  // Pull the panel down to close it: from the handle at any time, or from anywhere once it is scrolled to the top.
  let pull = null;
  document.addEventListener('touchstart', (e) => {
    const box = $('#sheet .box'); pull = null;
    if (!sheet || e.touches.length !== 1 || !box.contains(e.target)) return;
    const grab = !!e.target.closest('.grab'); if (!grab && (box.scrollTop > 0 || e.target.closest('input,select'))) return;
    pull = { box, grab, on: false, x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0, v: 0, t: e.timeStamp };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    const p = pull; if (!p) return;
    const y = e.touches[0].clientY, dy = y - p.y;
    if (!p.on) {
      if (Math.abs(dy) < 6 && !p.grab) return;
      if (!p.grab && (dy < 0 || p.box.scrollTop > 0 || Math.abs(e.touches[0].clientX - p.x) > dy)) { pull = null; return; }
      if (p.grab && Math.abs(dy) < 4) return;
      p.on = true; p.box.style.transition = 'none'; if (document.activeElement) document.activeElement.blur();
    }
    if (e.cancelable) e.preventDefault();
    const d = Math.max(0, dy), dt = Math.max(1, e.timeStamp - p.t); p.v = (d - p.dy) / dt; p.dy = d; p.t = e.timeStamp;
    p.box.style.transform = `translateY(${d}px)`;
  }, { passive: false });
  const letGo = (e) => {
    const p = pull; pull = null; if (!p) return;
    if (p.on) {
      if (e.cancelable) e.preventDefault(); // a pull is not a tap
      void p.box.offsetWidth; p.box.style.transition = ''; p.box.style.transform = '';
      if (e.type === 'touchend' && (p.dy > 110 || (p.dy > 24 && p.v > .5 && e.timeStamp - p.t < 120))) { closeSheet(); return; }
    }
    if (p.redraw && sheet) drawSheet();
  };
  document.addEventListener('touchend', letGo, { passive: false }); document.addEventListener('touchcancel', letGo);
  function drawSheet() {
    if (pull) { pull.redraw = true; return; } // not under a moving finger
    const s = sheet; let h = ''; const keep = $('#sheet .box').scrollTop;
    if (s.kind === 'add') {
      const d = addDay(), day = M.day(d); s.g = groups();
      h = `<h2>${T.add}</h2>${seg('aday', [['t', T.today], ['y', T.yesterday], ['o', T.other]], s.day)}${s.day === 'o' ? `<label class="fld"><input type="date" data-k="other" value="${s.other}" min="${M.ds[0].date}" max="${C.today()}"></label>` : ''}
        <input id="fs" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" placeholder="${T.find}" aria-label="${T.find}" value="${esc(s.q || '')}">
        ${s.g.length ? s.g.map((g, i) => `<h2 class="q">${esc(T.g[g.name] || g.name)}</h2><div class="qg">${g.b.map((b, j) => (b.unit ? `<form class="qk un" data-f="unit" data-g="${i}" data-b="${j}"><span><b>${esc(b.label)}</b><em>${n(b.k)} kcal · ${n(b.p, 1)} g / ${esc(b.unit)}</em></span><input name="n" inputmode="numeric" autocomplete="off" placeholder="${esc(b.unit)}" aria-label="${T.howMany}"><button class="go">${T.add}</button></form>` : btn('quick', `<b>${esc(b.label)}</b><em>${n(b.k)} kcal · ${n(b.p)} g</em>`, 'qk', ` data-g="${i}" data-b="${j}"`))).join('')}</div>`).join('') : `<p class="note">${T.noQuick}</p>`}<h2 class="q" id="hb">${T.before}</h2><div id="again">${again(s.q)}</div><div class="hide"><h2 class="q">${T.stepsFor}</h2><form class="inp" data-f="steps"><input name="steps" inputmode="numeric" autocomplete="off" placeholder="${day && day.steps != null ? n(day.steps) : '8.000'.replace('.', lang === 'tr' ? '.' : ',')}" aria-label="${T.steps}"><button class="go">${T.save}</button></form></div><p class="note">${T.askClaude}</p>`;
    } else if (s.kind === 'week') {
      const w = weekPlan(s.mon), first = C.monday(M.ds[0].date), end = C.addDays(C.monday(M.t), 28), past = w.sun < M.t, now = s.mon === C.monday(M.t), log = w.days.filter((x) => x.d.logged), free = w.days.filter((x) => x.d.type === 'Free').length;
      h = `<h2>${T.myWeek}</h2><div class="nav">${btn('wmove', '‹', '', ` data-v="-7" aria-label="${T.weekOf}"${s.mon <= first ? ' disabled' : ''}`)}<b>${now ? T.thisWeek : span(w.mon, w.sun)}</b>${btn('wmove', '›', '', ` data-v="7" aria-label="${T.weekOf}"${s.mon >= end || !M.day(C.addDays(s.mon, 7)) ? ' disabled' : ''}`)}</div>`
        + `<div class="pf"><div><b>${past ? w.done : w.planned}</b><em>${T.sessMin}</em></div><div><b>${free}</b><em>${T.freeN(free)}</em></div><div><b>${n(past ? C.sum(log.map((x) => x.d), 'deficit') : C.sum(w.days.map((x) => x.d), 'targetDeficit'))}</b><em>${past ? T.defOf(n(C.sum(w.days.map((x) => x.d), 'targetDeficit'))) : T.weekTarget}</em></div></div>`
        + w.days.map((x) => { const d = x.d, l = x.done || (x.letter ? [x.letter] : null), k = T.kind[d.type], on = s.open === d.date;
          const name = l ? T.kind.Gym + ' · ' + l.map((q) => q + ' ' + (w.names[q] || '')).join(' + ') : x.label ? k + ' · ' + x.label : d.type === 'Normal' ? k + ' · ' + T.rest.toLocaleLowerCase(loc()) : k;
          const sub = [d.date === M.t ? T.today : '', x.done ? T.isDone : '', l && d.type !== 'Gym' ? k : '', d.type === 'Free' && d.date >= M.t ? T.noDef : ''].filter(Boolean).join(' · ');
          return btn('wopen', `<span class="dd"><b>${date(d.date, { weekday: 'short' })}</b><em>${dm(d.date)}</em></span><span class="nm"><b class="${x.done ? 'g' : ''}">${esc(name)}</b>${sub ? `<em>${sub}</em>` : ''}</span><span class="kc">${d.logged ? `<b class="${isOver(d) ? 'w' : ''}">${n(d.calories)}</b><em>/ ${n(d.earned)} kcal</em>` : `<em>${n(d.earned)} kcal</em>`}</span>`, 'pw' + (on ? ' on' : ''), ` data-v="${d.date}" aria-expanded="${on}"`) + (on ? `<div class="po">${seg('dtype', C.DAY_TYPES.map((q) => [q, T.kind[q]]), d.type)}</div>` : ''); }).join('');
    } else if (s.kind === 'hadith') h = `<p class="hf">${T.hadithFull}</p><p class="note">${T.hadithSrc}<br>${T.hadithBy}</p>`;
    else if (s.kind === 'item') {
      const f = s.f, m = C.num(f['Calories']) || 0, p = C.num(f['Protein (g)']) || 0;
      h = `<h2>${esc(f['Item'])}</h2><p class="note">${[T.meal[f['Meal']] || f['Meal'], T.src[f['Source']] || f['Source']].filter(Boolean).map(esc).join(' · ')}${f['Notes'] ? '<br>' + esc(f['Notes']) : ''}</p><h2 class="q">${T.amount}</h2>${seg('mult', [['0.5', T.half], ['1', T.same], ['2', T.double]], s.x)}
        <form data-f="item"><div class="duo"><label class="fld"><em>${T.calories}</em><input name="k" inputmode="decimal" autocomplete="off" value="${Math.round(m * s.x)}"></label><label class="fld"><em>${T.protein} (g)</em><input name="p" inputmode="decimal" autocomplete="off" value="${Math.round(p * s.x * 10) / 10}"></label></div><button class="go full">${T.save}</button></form>${btn('del', T.remove, 'more del')}`;
    }
    $('#sheet .box').classList.toggle('fs', s.kind === 'add' && !!flat(s.q)); $('#sheet .box').innerHTML = `<button type="button" class="grab" data-a="close" aria-label="${T.close}"></button>` + h; $('#sheet .box').scrollTop = keep;
  }

  /* ---------- Message with Undo ---------- */
  let toastT = null, undoFn = null;
  let tapped = {};   // the last quick button and when, so a double tap adds once
  function toast(text, undo) { const e = $('#toast'); undoFn = undo || null; e.innerHTML = `<span>${esc(text)}</span>${undo ? btn('undo', T.undo) : ''}`; e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; undoFn = null; }, undo ? 7000 : 2500); }

  /* ---------- Saving ---------- */
  const oldOf = (f) => ({ date: C.iso(f['Date']), item: String(f['Item']), kcal: C.num(f['Calories']) || 0, protein: C.num(f['Protein (g)']) || 0, row: f.Row || 1e6 });
  // A main meal gets its name from the clock when it is logged today; drinks and snacks keep theirs.
  function mealNow(m, d) { m = m || 'Snack'; if (d !== C.today() || !/^(breakfast|lunch|dinner|late dinner)$/i.test(m)) return m; const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 4 ? 'Dinner' : h < 11.5 ? 'Breakfast' : h < 16.5 ? 'Lunch' : 'Dinner'; }
  const flat = (s) => String(s || '').toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Everything eaten before, once each, with the numbers of the last time. Most often first, then most recent.
  function eaten() {
    const by = {}, onButton = new Set(M.v.quick.map((q) => flat(q['Item'])));
    M.v.food.forEach((f, i) => { const k = flat(f['Item']); if (!k || C.num(f['Calories']) == null) return; const x = by[k] || (by[k] = { k, c: 0 }); x.c += 1; x.i = i; x.f = f; });
    return Object.values(by).filter((x) => !onButton.has(x.k) && !/ciger yok/.test(x.k)).sort((a, b) => b.c - a.c || b.i - a.i);
  }
  function hits(q) { const w = flat(q).split(' ').filter(Boolean), a = eaten(); return w.length ? a.filter((x) => w.every((y) => x.k.includes(y))).slice(0, 12) : a.filter((x) => !M.v.quick.some((b) => C.num(b['Calories']) === C.num(x.f['Calories']) && Math.round(C.num(b['Protein (g)'])) === Math.round(C.num(x.f['Protein (g)'])))).slice(0, 4); }
  const again = (q) => { const h = (sheet.found = hits(q)); return h.length ? h.map((x, i) => btn('again', `<span>${esc(x.f['Item'])}<em>${n(C.num(x.f['Calories']))} kcal · ${n(C.num(x.f['Protein (g)']) || 0, 1)} g</em></span><b class="pl">+</b>`, 'rw', ` data-i="${i}"`)).join('') : `<p class="note">${T.notFound}</p>`; };
  function addFoods(d, items, name, count) {
    if (!M.day(d)) { toast(T.err['That date is not in the Daily tab']); return; }
    const c = count || 1, put1 = (s) => String(s || '').replace(/\{n\}/g, c);
    const done = items.map((q) => { const o = { action: 'food', date: d, meal: mealNow(q['Meal'], d), item: put1(q['Item']), kcal: Math.round((C.num(q['Calories']) || 0) * c), protein: Math.round((C.num(q['Protein (g)']) || 0) * c * 10) / 10, source: q['Source'] || '', notes: put1(q['Notes']) || 'Logged from the app' }; return { o, id: Core.save(o, o.item) }; });
    toast(T.added(name) + (d === C.today() ? '' : ' · ' + short(d)), () => { done.forEach((x) => { if (!Core.cancel(x.id)) Core.save({ action: 'foodDelete', old: { date: x.o.date, item: x.o.item, kcal: x.o.kcal, protein: x.o.protein, row: 1e6 } }, T.op.foodDelete + ': ' + x.o.item); }); });
  }
  function setDay(action, key, d, val, before, msg) { const id = Core.save({ action, date: d, [key]: val }, T.op[action]); toast(msg, () => { if (!Core.cancel(id)) Core.save({ action, date: d, [key]: before }, T.op[action]); }); }
  const numIn = (s) => { s = String(s).trim().replace(/\s/g, ''); if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); s = s.replace(',', '.'); return s === '' || isNaN(s) ? null : +s; };
  function savePlan(r, w, reps, done, used, msg) {
    const was = M.g.X.isDone(r), op = (o) => Object.assign({ action: 'plan', row: r.Row, week: r['Week'], session: r['Session'], exercise: r['Exercise'] }, o);
    const id = Core.save(op({ usedSwap: used, weight: w, reps, done, date: done ? (was ? serialIso(r['Date']) || C.today() : C.today()) : '' }), used || r['Exercise']);
    delete S.gym.drafts[r.Row]; keepDraft();
    toast(msg, () => { delete S.gym.drafts[r.Row]; if (!Core.cancel(id)) Core.save(op({ usedSwap: String(r['Used swap'] || ''), weight: String(r['Weight'] || ''), reps: String(r['Reps'] || ''), done: was, date: was ? serialIso(r['Date']) : '' }), r['Exercise']); S.gym.open = r.Row; render(); });
  }
  const openRow = () => { const g = M.g, r = g.rows.find((x) => x.Row === g.open); return { g, r, d: draft(g.X, r) }; };
  function next(g, r) { const i = g.rows.indexOf(r), nx = g.rows.slice(i + 1).concat(g.rows.slice(0, i)).find((x) => !g.X.isDone(x) && x !== r); S.gym.open = nx ? nx.Row : 0; S.gym.session = g.s; put('gym-' + g.week, g.s); render(); const e = $('#open'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

  /* ---------- Every button ---------- */
  const ACT = {
    go: (d) => { closeSheet(); go(d.v); }, settings: () => go('settings'), prog: (d) => { S.prog.seg = d.v; if (d.v === 'week') S.prog.week = null; S.scroll.progress = 0; go('progress'); },
    add: (d) => { if (sheet && sheet.kind === 'add') { closeSheet(); return; } if (!Core.ready()) return; const t = C.today(), on = S.tab === 'food' && S.food && S.food < t ? S.food : t, y = C.addDays(t, -1); openSheet({ kind: 'add', day: on === t ? 't' : on === y ? 'y' : 'o', other: on < y ? on : C.addDays(t, -2) }); if (d.focus) { const i = $('#sheet [name=steps]'); if (i) { i.focus({ preventScroll: true }); $('#sheet .box').scrollTop = 1e5; } } },
    close: closeSheet, undo: () => { const f = undoFn; undoFn = null; $('#toast').hidden = true; if (f) { f(); toast(T.undone); } },
    reweigh: () => { S.reweigh = true; render(); const i = $('#wg'); if (i) { i.focus(); i.select(); } },
    type: () => openSheet({ kind: 'week', mon: C.monday(M.t), open: M.t }), week: () => openSheet({ kind: 'week', mon: C.monday(M.t), open: null }),
    wmove: (d) => { sheet.mon = C.addDays(sheet.mon, +d.v); sheet.open = null; drawSheet(); }, wopen: (d) => { sheet.open = sheet.open === d.v ? null : d.v; drawSheet(); },
    dtype: (d) => { const day = M.day(sheet.open); if (!day || day.type === d.v) return; setDay('dayType', 'dayType', day.date, d.v, day.type, short(day.date) + ': ' + T.kind[d.v]); },
    hadith: () => openSheet({ kind: 'hadith' }),
    fday: (d) => { S.food = C.addDays(S.food && S.food <= M.t ? S.food : M.t, +d.v); if (S.food >= M.t) S.food = null; render(); },
    item: (d) => openSheet({ kind: 'item', f: M.rows[+d.i], x: '1' }), mult: (d) => { sheet.x = d.v; drawSheet(); },
    del: () => { const f = sheet.f, o = oldOf(f); closeSheet(); const id = Core.save({ action: 'foodDelete', old: o }, T.op.foodDelete + ': ' + o.item); toast(T.removed(o.item), () => { if (!Core.cancel(id)) Core.save({ action: 'food', date: o.date, meal: f['Meal'] || '', item: o.item, kcal: o.kcal, protein: o.protein, source: f['Source'] || '', notes: f['Notes'] || '' }, o.item); }); },
    again: (d) => { const x = sheet.found[+d.i], t = performance.now(); if (tapped.id === x.k && t - tapped.t < 700) return; tapped = { id: x.k, t }; addFoods(addDay(), [Object.assign({}, x.f, { Notes: '' })], x.f['Item']); },
    aday: (d) => { sheet.day = d.v; drawSheet(); }, quick: (d) => { const b = sheet.g[+d.g].b[+d.b], t = performance.now(); if (tapped.id === b.id && t - tapped.t < 700) return; tapped = { id: b.id, t }; addFoods(addDay(), b.items, b.label); },
    sess: (d) => { S.gym.session = d.v; S.gym.open = null; put('gym-' + M.g.week, d.v); render(); }, open: (d) => { S.gym.open = +d.v; S.gym.session = M.g.s; render(); },
    allw: () => { S.gym.allW = true; render(); },
    step: (e) => {
      const { g, d } = openRow(), i = +e.i, dir = +e.v, k = e.k;
      if (k === 'w') { const w = g.X.stepWeight(d.name, d.w[i], dir); if (w && !d.opts.includes(w)) d.opts.push(w); if (d.per) d.w[i] = w; else d.w = d.w.map(() => w); d.other = null; }
      else { const el = $(`.sets select[data-k="${k}"]${k === 'r' ? `[data-i="${i}"]` : ''}`), o = [...el.options].map((x) => x.value).sort((a, b) => a - b), at = o.indexOf(el.value), v = o[Math.min(o.length - 1, Math.max(0, at + dir))]; if (k === 'r') d.r[i] = v; else d[k] = v; }
      keepDraft(d); render();
    },
    sets: (d) => { const x = openRow().d; if (d.v > 0) { x.r.push(x.r[x.r.length - 1]); x.w.push(x.w[x.w.length - 1]); } else if (x.r.length > 1) { x.r.pop(); x.w.pop(); } keepDraft(x); render(); },
    per: () => { const x = openRow().d; x.per = !x.per; x.other = null; x.w = x.r.map((_, i) => (x.per ? x.w[i] || x.w[0] : x.w[0])); keepDraft(x); render(); },
    swap: (v) => { const { g, r, d } = openRow(); if (!!v.v === !!d.used) return; keepDraft(S.gym.drafts[r.Row] = fill(g.X, r, d.used ? '' : String(r['Swap']).trim())); render(); },
    save: () => { const { g, r, d } = openRow(), v = values(d); if (!v.w && !v.r) return; const k = versus(g.X, r, d); savePlan(r, v.w, v.r, true, d.used, (k === 'hit' ? T.aimHit : k ? T.aimBeat : T.saved) + ': ' + d.name); next(g, r); },
    clear: () => { const { g, r } = openRow(); savePlan(r, '', '', false, '', T.removed(r['Exercise'])); S.gym.open = r.Row; S.gym.session = g.s; render(); },
    pseg: (d) => { S.prog.seg = d.v; S.prog.full = false; render(); $('#view').scrollTop = 0; }, per2: (d) => { S.prog[d.t] = d.v; S.prog.full = S.prog.res = false; render(); }, more: (d) => { S.prog[d.v] = !S.prog[d.v]; render(); },
    bar: (d, el) => { const s = el.closest('.cb'), e = $('em', s), on = el.classList.contains('on'); s.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); if (!on) el.classList.add('on'); e.textContent = on ? e.dataset.sub : d.t; e.classList.toggle('hot', !on); },
    lang: (d) => { lang = d.v; T = TEXT[lang]; put('lang', lang); document.documentElement.lang = lang; if ($('#setup').hidden) render(); else setup(); }, look: (d) => { put('look', d.v); applyTheme(); render(); },
    refresh: () => Core.refresh(), retry: (d) => Core.retry(d.v), discard: (d) => Core.discard(d.v), relink: () => setup(), cancel: () => { $('#setup').hidden = true; $('#app').hidden = false; }
  };
  // Swipe left or right on Food (days), Gym (sessions) and Progress (weeks, months): the same as tapping the arrows.
  let sw = null;
  const beside = (dir) => { // the button a swipe stands for; dir 1 = next, -1 = back
    if (S.tab === 'gym') { const b = [...document.querySelectorAll('[data-a=sess]')], i = b.findIndex((x) => x.getAttribute('aria-selected') === 'true'); return i < 0 ? null : b[i + dir]; }
    if (S.tab === 'food' || S.tab === 'progress') { const b = document.querySelectorAll('#view .nav button'); return b.length ? b[dir > 0 ? b.length - 1 : 0] : null; }
    return null;
  };
  const view = $('#view');
  view.addEventListener('touchstart', (e) => { const t = e.touches[0]; sw = e.touches.length > 1 || sheet || e.target.closest('input') ? null : { x: t.clientX, y: t.clientY }; }, { passive: true });
  view.addEventListener('touchcancel', () => { sw = null; });
  view.addEventListener('touchend', (e) => {
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const dir = dx < 0 ? 1 : -1, b = beside(dir); if (!b || b.disabled) return;
    if (e.cancelable) e.preventDefault(); // a swipe is not a tap
    b.click(); view.scrollTop = 0; view.classList.remove('sl', 'sr'); void view.offsetWidth; view.classList.add(dir > 0 ? 'sl' : 'sr');
  }, { passive: false });
  view.addEventListener('animationend', () => view.classList.remove('sl', 'sr'));
  document.addEventListener('click', (e) => { if (e.target.id === 'net') { closeSheet(); go('settings'); return; } if (e.target.id === 'sheet') { closeSheet(); return; } const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b.dataset, b); });
  document.addEventListener('change', (e) => {
    const el = e.target, k = el.dataset.k; if (!k) return; const v = el.value;
    if (k === 'week') { S.gym.week = v; S.gym.session = null; S.gym.open = null; el.blur(); render(); return; }
    if (k === 'other') { if (v) sheet.other = v; el.blur(); drawSheet(); return; }
    const { d } = openRow(), i = +el.dataset.i;
    if (k === 'w') { if (v === '__') { d.other = i; d.w[i] = ''; el.blur(); render(); const x = $('.sets input'); if (x) x.focus(); return; } const y = el.tagName === 'INPUT' ? numIn(v) : v; d.w[i] = y == null ? '' : String(y); if (el.tagName === 'INPUT' && y != null) { if (!d.opts.includes(String(y))) d.opts.push(String(y)); d.other = null; el.blur(); render(); } }
    else if (k === 'r') d.r[i] = v; else d[k] = v;
    keepDraft(d); const o = openRow(), b = $('#open .btns'); if (b) b.innerHTML = mainBtn(o.g.X, o.r, o.d);
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'wg') S.weigh = e.target.value; if (e.target.id === 'fs') { sheet.q = e.target.value; $('#sheet .box').classList.toggle('fs', !!flat(sheet.q)); $('#again').innerHTML = again(sheet.q); } });
  document.addEventListener('focusout', () => setTimeout(() => { if (held) render(); }, 60));
  document.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target, k = f.dataset.f, x = f.elements;
    if (k === 'steps') { const v = numIn(x.steps.value), d = addDay(), day = M.day(d); if (v == null || v < 0 || v > 150000) { x.steps.focus(); return; } if (!day) { toast(T.err['That date is not in the Daily tab']); return; } closeSheet(); setDay('steps', 'steps', d, Math.round(v), day.steps, T.stepsSaved + ': ' + n(v) + (d === C.today() ? '' : ' · ' + short(d))); }
    if (k === 'weigh') { const v = numIn(x.kg.value); if (v == null || v < 30 || v > 300) { x.kg.focus(); return; } const day = M.day(M.t), last = M.past.filter((q) => q.weight != null && q.date < M.t).pop(), kg = Math.round(v * 10) / 10; S.weigh = ''; S.reweigh = false; x.kg.blur(); if (kg === day.weight) { render(); return; } setDay('weight', 'weight', M.t, kg, day.weight, T.weightSaved + ': ' + n(kg, 1) + ' kg' + (last ? ' (' + (kg === last.weight ? '±0' : sign(kg - last.weight, 1)) + ')' : '')); }
    if (k === 'unit') { const v = Math.round(numIn(x.n.value) || 0); if (!(v >= 1 && v <= 200)) { x.n.focus(); return; } const b = sheet.g[+f.dataset.g].b[+f.dataset.b]; x.n.value = ''; x.n.blur(); addFoods(addDay(), b.items, v + ' ' + b.unit + ' ' + b.label, v); }
    if (k === 'item') { const a = numIn(x.k.value), p = numIn(x.p.value) || 0; if (a == null || a < 0 || a > 10000 || p < 0 || p > 1000) { x.k.focus(); return; } const o = oldOf(sheet.f); closeSheet(); if (a === o.kcal && p === o.protein) return; const id = Core.save({ action: 'foodEdit', old: o, kcal: a, protein: p }, T.op.foodEdit + ': ' + o.item); toast(T.changed + ': ' + o.item, () => { if (!Core.cancel(id)) Core.save({ action: 'foodEdit', old: Object.assign({}, o, { kcal: a, protein: p }), kcal: o.kcal, protein: o.protein }, T.op.foodEdit + ': ' + o.item); }); }
    if (k === 'connect') {
      const err = $('#cerr'), b = $('.go', f), url = x.url.value.trim(), code = x.code.value.trim(); err.textContent = '';
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { err.textContent = T.badLink; return; } if (!code) { err.textContent = T.noPass; return; }
      b.disabled = true; b.textContent = T.connecting;
      try { await Core.connect(url, code); $('#setup').hidden = true; $('#app').hidden = false; S.tab = 'today'; render(); }
      catch (z) { err.textContent = z.net ? T.net : z.message === 'old' ? T.oldScript : errText(z.message); b.disabled = false; b.textContent = T.connect; }
    }
  });

  /* ---------- First time ---------- */
  function setup(msg) {
    const home = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, phone = /iPhone|iPad/.test(navigator.userAgent), l = Core.link(), s = $('#setup'), old = $('[name=url]', s), url = old ? old.value : l ? l.url : '', code = old ? $('[name=code]', s).value : '';
    s.innerHTML = `<div class="in">${SEAL}<h1>Fitness</h1>${seg('lang', [['en', 'English'], ['tr', 'Türkçe']], lang)}${phone && !home ? `<div class="tip"><b>${T.a2hs}</b><em>${T.a2hsSub}</em></div>` : ''}<h2>${T.hello}</h2><p class="note">${T.helloSub}</p><form data-f="connect" novalidate><label class="fld"><em>${T.link}</em><input name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(url)}"></label><label class="fld"><em>${T.pass}</em><input name="code" type="password" autocomplete="current-password" value="${esc(code)}"></label><p id="cerr" role="alert">${msg ? errText(msg) : ''}</p><button class="go full">${T.connect}</button></form>${l && !msg ? btn('cancel', T.cancel, 'more') : ''}</div>`;
    s.hidden = false; $('#app').hidden = true;
  }
  Core.on((w) => {
    if (w === 'data') { render(); const f = document.activeElement; if (sheet && (sheet.kind === 'week' || (sheet.kind === 'add' && !(f && $('#sheet').contains(f))))) drawSheet(); }
    else if (w === 'wake') { if (M && M.t !== C.today()) { S.food = null; S.tab = 'today'; render(); } } // a new day opens on Today
    else if (w.startsWith && w.startsWith('pass:')) setup(w.slice(5));
    else if (Core.ready()) { chrome(); if (S.tab === 'settings') render(); }
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // ask the phone not to clear saves that wait
  document.documentElement.lang = lang;
  if (!Core.linked()) setup(); else { $('#app').hidden = false; if (Core.ready()) render(); else chrome(); Core.refresh(); }
  addEventListener('offline', () => { if (Core.linked()) chrome(); }); addEventListener('online', () => { if (Core.linked()) chrome(); });
  setInterval(() => { if (M && M.t !== C.today() && !document.hidden) render(); }, 30000);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded && !sheet && !Object.keys(touched()).length) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  }
})();
