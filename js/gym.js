(function () {
  const tr = document.documentElement.lang === 'tr';
  const L = tr ? { save: 'Kaydet', done: 'Yapıldı ✓', upd: 'Güncelle', undo: 'Geri al', hit: 'Hedefi tuttu ✓', rest: 'dinlenme', swap: 'alternatif', last: 'Geçen sefer', swapBtn: '⇄ Buna geç', orig: '↩ Orijinale dön', swapped: 'alternatif', loading: 'Yükleniyor…', none: 'Bu hafta için plan yok. Pazartesi Claude ile planla.', err: 'Plan yüklenemedi.', of: 'tamam', howto: 'ℹ️ Nasıl yapılır · alternatif', set: 'Set', kg: 'Ağırlık', perSet: 'her set ayrı', sameW: 'tek ağırlık', addSet: '+ set', rmSet: '− set', other: 'Diğer…', lever: 'Lever', rpm: 'Ort. rpm', min: 'Dakika', speed: 'Hız km/s', incl: 'Eğim %', aimOk: 'Hedef ✓', aimMiss: 'Hedefin altında', next: 'Sıradaki', allDone: 'Bu haftanın tüm seansları bitti 💪', week: 'Bu hafta', sess: 'seans', min3: 'minimum 3', aim4: 'hedef 4', str5: 'zorlu 5', sum: 'Seans özeti', exDone: 'egzersiz yapıldı', aimsHit: 'hedef tuttu', fix: 'Gelecek sefer hedefin', did: 'yaptığın', stepUp: 'bir kademe ağır', stepDown: 'bir kademe hafif', lessAssist: 'bir kademe az destek', moreAssist: 'bir kademe çok destek', allHit: 'Tüm hedefler tuttu, süper.' }
                 : { save: 'Save', done: 'Done ✓', upd: 'Update', undo: 'Undo', hit: 'Hit aim ✓', rest: 'rest', swap: 'swap', last: 'Last time', swapBtn: '⇄ Swap to this', orig: '↩ Back to original', swapped: 'swap', loading: 'Loading…', none: 'No plan for this week yet. Plan it with Claude on Monday.', err: 'Could not load the plan.', of: 'done', howto: 'ℹ️ How-to & swap', set: 'Set', kg: 'Weight', perSet: 'per set', sameW: 'one weight', addSet: '+ set', rmSet: '− set', other: 'Other…', lever: 'Lever', rpm: 'Avg rpm', min: 'Minutes', speed: 'Speed km/h', incl: 'Incline %', aimOk: 'Aim hit', aimMiss: 'Below aim', next: 'Next', allDone: 'All of this week\'s sessions done 💪', week: 'This week', sess: 'sessions', min3: 'minimum 3', aim4: 'aim 4', str5: 'stretch 5', sum: 'Session summary', exDone: 'exercises done', aimsHit: 'aims hit', fix: 'Next time, aim for', did: 'did', stepUp: 'one step heavier', stepDown: 'one step lighter', lessAssist: 'one step less assist', moreAssist: 'one step more assist', allHit: 'Every aim hit. Great session.' };
  const g = { el: null, sel: null, week: null };
  const isDone = (r) => /^(yes|true|✓|y)$/i.test(ft.text(r['Done']).trim());
  function allWeeks() { const d = dash.data('plan'); if (d.status !== 'ok' || !d.data) return []; return [...new Set(d.data.map((r) => ft.day(r['Week'])).filter(Boolean))].sort(); }
  function curWeek() {
    const ws = allWeeks(); if (!ws.length) return null;
    if (g.week && ws.indexOf(g.week) >= 0) return g.week;
    const t = ft.today(); const past = ws.filter((w) => w <= t); return past.length ? past[past.length - 1] : ws[0];
  }
  function rowsNow() {
    const d = dash.data('plan'); if (d.status !== 'ok' || !d.data) return null;
    const wk = curWeek(); if (!wk) return [];
    return d.data.filter((r) => ft.day(r['Week']) === wk);
  }
  // The most recent result for the same exercise in ANY session (earlier this week included), by the date it was done.
  const exKey = (n) => ft.text(n).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/s$/, '');
  const doneAt = (x) => { const v = ft.text(x['Date']).trim(); if (/^\d{4,6}(\.\d+)?$/.test(v)) return Number(v); const t = Date.parse(v); return isNaN(t) ? 0 : t / 864e5 + 25569; };
  // Aims for whichever version is in use: the swap has its own (Plan O/P).
  const aimsFor = (r, used) => used ? { w: ft.text(r['Swap aim weight']).trim(), r: ft.text(r['Swap aim reps']).trim() } : { w: ft.text(r['Aim weight']).trim(), r: ft.text(r['Aim reps']).trim() };
  function lastTime(r, name) {
    const d = dash.data('plan'); const key = exKey(name || ft.text(r['Used swap']).trim() || r['Exercise']); const me = doneAt(r) || 1e9;
    const prev = d.data.filter((x) => x !== r && x.Row !== r.Row && exKey(ft.text(x['Used swap']).trim() || x['Exercise']) === key && isDone(x) && (ft.text(x['Weight']) || ft.text(x['Reps'])) && doneAt(x) <= me);
    if (!prev.length) return null;
    prev.sort((a, b) => doneAt(a) - doneAt(b) || (a.Row || 0) - (b.Row || 0));
    const p = prev[prev.length - 1]; const w = ft.text(p['Weight']).trim(); const rp = ft.text(p['Reps']).trim();
    return { w, rp, label: (w ? (isNaN(Number(w)) ? w : w + ' kg') : '') + (w && rp ? ' · ' : '') + rp };
  }
  function sessions(rows) { const s = []; rows.forEach((r) => { const k = ft.text(r['Session']); if (k && s.indexOf(k) < 0) s.push(k); }); return s; }
  async function save(r, weight, reps, done, btn, used) {
    const fail = document.getElementById('ff-gym-failed'), was = btn.textContent; fail.hidden = true; btn.disabled = true; btn.textContent = '…';
    try {
      await api.save({ action: 'plan', row: r.Row, week: ft.day(r['Week']), session: r['Session'], exercise: r['Exercise'], usedSwap: used || '', weight, reps, done, date: done ? ft.today() : '' });
      dash.refresh();
    } catch (e) { fail.textContent = (tr ? 'Kaydedilemedi: ' : 'Not saved: ') + e.message; fail.hidden = false; fail.scrollIntoView({ block: 'center' }); btn.disabled = false; btn.textContent = was; }
  }
  // ---- helpers for the exercise cards ----
  const nums = (s) => ft.text(s).split('/').map((x) => x.trim()).filter((x) => x !== '');
  const fmtW = (w) => { w = ft.text(w).trim(); if (!w) return ''; const p = nums(w); return p.length && p.every((x) => !isNaN(Number(x))) ? (p.every((x) => x === p[0]) && p.length > 1 ? p[0] + ' kg × ' + p.length : w + ' kg') : w; };
  const kindOf = (r, used) => {
    const n = (used || ft.text(r['Exercise'])).toLowerCase();
    if (/stretch|foam/.test(n)) return 'stretch';
    if (/^circuit/.test(n)) return 'circuit';
    if (/bike|cycle|cross-trainer|rowing/.test(n)) return 'bike';
    if (/cardio/.test(n)) return 'bike';
    if (/treadmill|walk/.test(n) && !/lunge/.test(n)) return 'walk';
    if (/plank|carry/.test(n)) return 'hold';
    return 'lift';
  };
  const opt = (sel, v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t == null ? v : t; sel.append(o); return o; };
  const mkSel = (vals, cur, fmt) => { const s = document.createElement('select'); vals.forEach((v) => opt(s, String(v), fmt ? fmt(v) : String(v))); if (cur != null && cur !== '' && !vals.map(String).includes(String(cur))) opt(s, String(cur)); s.value = cur == null ? '' : String(cur); return s; };
  const range = (a, b, st) => { const o = []; for (let v = a; v <= b + 1e-9; v += st) o.push(Math.round(v * 10) / 10); return o; };
  // Weight steps printed on the two cable stacks.
  const CABLE = [1.1, 3.4, 5.7, 7.9, 10.2, 12.5, 14.7, 17, 19.3, 21.6, 23.8, 26.1, 28.4, 30.6, 32.9, 35.2, 37.4, 39.7, 42, 44.2];
  const CABLE2 = [4.5, 11, 18, 25, 32, 39, 45, 52, 59, 66, 73, 79, 86, 93, 100, 107, 113, 120, 127, 134];
  const isCable2 = (n) => /single-arm cable row/i.test(n);
  const isCable = (n) => /cable|face pull|pushdown|pallof|woodchop|rope/i.test(n) && !/seated cable row|seated row machine/i.test(n);
  function weightOpts(known, name) {
    if (name && isCable2(name)) { const ks = known.map(Number).filter((x) => !isNaN(x) && x > 0); return ['BW'].concat([...new Set(CABLE2.concat(ks))].sort((x, y) => x - y).map(String)); }
    if (name && isCable(name)) { const ks = known.map(Number).filter((x) => !isNaN(x) && x > 0); return ['BW'].concat([...new Set(CABLE.concat(ks))].sort((x, y) => x - y).map(String)); }
    const ks = known.map(Number).filter((x) => !isNaN(x) && x > 0);
    const base = ks.length ? ks[0] : 20;
    const lo = Math.max(1, Math.floor(base - (base < 15 ? 8 : 16))), hi = Math.ceil(base + (base < 15 ? 8 : 20));
    const set = new Set(range(lo, hi, 1).concat(ks));
    return ['BW'].concat([...set].sort((x, y) => x - y).map(String));
  }
  // Optional rowing minutes count towards the bike finisher in the same session.
  const rowedMin = (r) => /^bike \((finisher|optional)\)/i.test(ft.text(r['Exercise'])) ? (rowsNow() || []).filter((x) => ft.text(x['Session']) === ft.text(r['Session']) && /rowing machine \(optional/i.test(ft.text(x['Exercise'])) && isDone(x)).reduce((s, x) => s + (parseInt(ft.text(x['Reps']), 10) || 0), 0) : 0;
  // Aim check: every set at or above the aim's weight and reps.
  function aimStatus(r, kind) {
    if (!isDone(r)) return null;
    const A = aimsFor(r, ft.text(r['Used swap']).trim());
    const aw = nums(A.w), ar = nums(A.r); if (!ar.length && !aw.length) return null;
    // Circuit: enough rounds; at the same rounds, inside the aim time when there is one.
    if (kind === 'circuit') { const ra = parseInt(A.w, 10), rd = parseInt(ft.text(r['Weight']), 10), ta = parseInt(A.r, 10), td = parseInt(ft.text(r['Reps']), 10); if (isNaN(ra)) return null; return rd > ra || (rd === ra && (isNaN(ta) || td <= ta)) ? 'hit' : 'miss'; }
    if (kind === 'bike' || kind === 'walk' || kind === 'stretch') { const am = parseInt(A.r, 10), dm = parseInt(ft.text(r['Reps']), 10); if (isNaN(am)) return null; return dm + rowedMin(r) >= am ? 'hit' : 'miss'; }
    const dw = nums(r['Weight']), dr = nums(r['Reps']);
    // Assisted lifts: weight = ASSIST kg, so less assist = harder = better.
    const assisted = /assist/i.test(ft.text(r['Used swap']).trim() || ft.text(r['Exercise']));
    if (dr.length < ar.length) return 'miss';
    for (let i = 0; i < ar.length; i++) {
      const a = aw[i] != null ? aw[i] : aw[aw.length - 1], d = dw[i] != null ? dw[i] : dw[dw.length - 1];
      // Heavier than the aim for fewer reps still counts, if the set was at least as hard (estimated one-rep max) and had 6+ reps.
      const an = Number(a), dn = Number(d), rn = Number(dr[i]), arn = Number(ar[i]);
      if (!assisted && an > 0 && dn > an && rn >= 6 && dn * (1 + rn / 30) >= an * (1 + arn / 30)) continue;
      if (rn < arn) return 'miss';
      if (a != null && !isNaN(Number(a)) && (assisted ? Number(d) > Number(a) : Number(d) < Number(a))) return 'miss';
    }
    return 'hit';
  }
  // Next aim after a missed one: same weight, 1-2 more reps than he did, never above the top of the range.
  // Up a step only once every set is at the top; down a step if every set was 3+ reps short of the range.
  function nextAim(r, kind) {
    const used = ft.text(r['Used swap']).trim(), name = used || ft.text(r['Exercise']), A = aimsFor(r, used);
    if (kind === 'bike' || kind === 'walk' || kind === 'stretch' || kind === 'circuit') return [A.w, A.r].filter(Boolean).join(' · ');
    const dw = nums(r['Weight']), dr = nums(r['Reps']).map(Number), ar = nums(A.r).map(Number); if (!dr.length || dr.some(isNaN)) return '';
    const m = /×\s*(\d+)\s*[–-]\s*(\d+)/.exec(ft.text(r['Target']));
    const lo = m ? Number(m[1]) : Math.min(...(ar.length ? ar : dr)), hi = m ? Number(m[2]) : Math.max(...(ar.length ? ar : dr));
    const n = Math.max(dr.length, ar.length), low = Math.min(...dr), best = Math.max(...dr), full = dr.length >= ar.length;
    const w = fmtW(dw.length && dw.every((x) => x === dw[0]) ? dw[0] : dw.join('/')), at = (x, y) => [x, y].filter(Boolean).join(' × ');
    if (kind === 'hold') return at(w, Array.from({ length: n }, (_, i) => Math.max(dr[i] || low, Math.min(hi, (dr[i] || low) + 5))).join('/') + ' s');
    const assisted = /assist/i.test(name), fresh = Array(n).fill(lo).join('/');
    const loaded = dw.some((x) => Number(x) > 0);
    if (loaded && full && low >= hi) return at(assisted ? L.lessAssist : L.stepUp, fresh);
    if (loaded && best <= lo - 3) return at(assisted ? L.moreAssist : L.stepDown, fresh);
    return at(w, Array.from({ length: n }, (_, i) => { const d = dr[i] == null ? low : dr[i]; return dr[i] == null ? d : Math.max(d, Math.min(hi, d + (best - d >= 2 ? 2 : 1))); }).join('/'));
  }
  const sessDone = (rows, s) => { const rs = rows.filter((r) => ft.text(r['Session']) === s && !/optional/i.test(ft.text(r['Exercise']))); return rs.length > 0 && rs.filter(isDone).length >= Math.ceil(rs.length * 0.75); };

  function render() {
    const el = g.el; if (!el) return;
    el.replaceChildren();
    const pick = document.getElementById('ff-gym-pick'), prev = document.getElementById('ff-gym-prev'), next = document.getElementById('ff-gym-next'), prog = document.getElementById('ff-gym-prog');
    const msg = (t) => { const p = document.createElement('p'); p.className = 'ff-cap'; p.textContent = t; el.append(p); };
    const d = dash.data('plan');
    if (d.status === 'loading') { msg(L.loading); return; }
    if (d.status !== 'ok') { msg(L.err); return; }
    const rows = rowsNow() || [];
    const wsel = document.getElementById('ff-gym-week'); const wk = curWeek(); const ws = allWeeks().filter((w) => w <= ft.today() || w === wk);
    wsel.replaceChildren();
    ws.slice().reverse().forEach((w) => { const o = document.createElement('option'); o.value = w; o.textContent = (tr ? 'Hafta: ' : 'Week of ') + ft.fmtDay(w); wsel.append(o); });
    if (wk) wsel.value = wk; wsel.hidden = ws.length < 2;
    const ss = sessions(rows);
    pick.replaceChildren();
    if (!ss.length) { prog.textContent = ''; prev.disabled = next.disabled = true; msg(L.none); return; }
    // A new week starts fresh: forget the session remembered from an earlier week.
    if (g.shown !== wk) { if (g.shown) g.sel = null; g.shown = wk; }
    try { if (localStorage.getItem('ff-gym-w') !== wk) { localStorage.removeItem('ff-gym-s'); localStorage.setItem('ff-gym-w', wk); } } catch (e) {}
    if (!g.sel || ss.indexOf(g.sel) < 0) { try { g.sel = localStorage.getItem('ff-gym-s'); } catch (e) {} }
    const nextS = ss.find((s) => !sessDone(rows, s));
    if (!g.sel || ss.indexOf(g.sel) < 0) g.sel = nextS || ss[0];
    ss.forEach((s) => { const o = document.createElement('option'); o.value = s; const rs = rows.filter((r) => ft.text(r['Session']) === s); o.textContent = s + ' (' + rs.filter(isDone).length + '/' + rs.length + ')'; pick.append(o); });
    pick.value = g.sel;
    const i = ss.indexOf(g.sel); prev.disabled = i <= 0; next.disabled = i >= ss.length - 1;
    const list = rows.filter((r) => ft.text(r['Session']) === g.sel);
    prog.textContent = '· ' + list.filter(isDone).length + '/' + list.length + ' ' + L.of;

    // Week count + next session
    const head = document.createElement('div'); head.className = 'ff-ghead';
    const n = ss.filter((s) => sessDone(rows, s)).length;
    const wl = document.createElement('div'); wl.className = 'ff-gweek';
    wl.textContent = L.week + ': ' + n + ' / 3 · 4 · 5' + (n >= 5 ? ' 🔥' : n >= 4 ? ' ✓✓' : n >= 3 ? ' ✓' : '');
    head.append(wl);
    // Once the core sessions (A, B, C) are done, the extras are his pick: one button for each one still open.
    const isExtra = (s) => /\(extra\)/i.test(s);
    if (nextS && isExtra(nextS)) {
      const open = ss.filter((s) => isExtra(s) && s !== g.sel && !sessDone(rows, s));
      if (open.length) {
        const pk = document.createElement('div'); pk.className = 'ff-gweek'; pk.style.cssText = 'display:flex;align-items:center;gap:6px';
        const lb = document.createElement('span'); lb.textContent = isExtra(g.sel) && !sessDone(rows, g.sel) ? (tr ? 'Ya da:' : 'Or pick:') : (tr ? 'Seç:' : 'Pick:'); pk.append(lb);
        open.forEach((s) => { const nb = document.createElement('button'); nb.type = 'button'; nb.className = 'ff-gnext'; nb.textContent = s.split(' · ')[0]; nb.setAttribute('aria-label', s); nb.addEventListener('click', () => { g.sel = s; try { localStorage.setItem('ff-gym-s', s); } catch (e) {} render(); }); pk.append(nb); });
        head.append(pk);
      }
    }
    else if (nextS && nextS !== g.sel) { const nb = document.createElement('button'); nb.type = 'button'; nb.className = 'ff-gnext'; nb.textContent = L.next + ': ' + nextS.split(' · ')[0] + ' ➜'; nb.addEventListener('click', () => { g.sel = nextS; try { localStorage.setItem('ff-gym-s', nextS); } catch (e) {} render(); }); head.append(nb); }
    else if (!nextS) { const nd = document.createElement('div'); nd.className = 'ff-gweek'; nd.textContent = L.allDone; head.append(nd); }
    el.append(head);

    list.forEach((r) => el.append(card(r)));

    // Session summary
    const doneRows = list.filter(isDone);
    if (doneRows.length) {
      const sm = document.createElement('div'); sm.className = 'ff-gsum';
      const t = document.createElement('b'); t.textContent = L.sum; sm.append(t);
      const withAim = doneRows.filter((r) => aimStatus(r, kindOf(r, ft.text(r['Used swap']).trim())) != null);
      const hits = withAim.filter((r) => aimStatus(r, kindOf(r, ft.text(r['Used swap']).trim())) === 'hit');
      const l1 = document.createElement('div'); l1.textContent = doneRows.length + '/' + list.length + ' ' + L.exDone + (withAim.length ? ' · ' + hits.length + '/' + withAim.length + ' ' + L.aimsHit : ''); sm.append(l1);
      const miss = withAim.filter((r) => !hits.includes(r));
      const l2 = document.createElement('div');
      if (miss.length) {
        l2.textContent = L.fix + ':';
        miss.forEach((r) => {
          const u = ft.text(r['Used swap']).trim(), p = document.createElement('div');
          p.textContent = '→ ' + (u || ft.text(r['Exercise'])) + ': ' + nextAim(r, kindOf(r, u)) + ' (' + L.did + ' ' + ft.text(r['Reps']) + ')';
          l2.append(p);
        });
      }
      else if (withAim.length) l2.textContent = L.allHit;
      if (l2.textContent) sm.append(l2);
      el.append(sm);
    }
  }

  function card(r) {
    const done = isDone(r);
    let used = ft.text(r['Used swap']).trim();
    const c = document.createElement('div'); c.className = 'ff-ex';
    const top = document.createElement('div'); top.className = 'ff-ex-top';
    const nEl = document.createElement('span'); nEl.className = 'ff-ex-n'; nEl.textContent = ft.text(r['#']);
    const nm = document.createElement('span'); nm.className = 'ff-ex-name';
    top.append(nEl, nm);
    const kind0 = kindOf(r, used);
    const st = aimStatus(r, kind0);
    if (done) {
      c.classList.add(st === 'hit' ? 'ff-hit' : st === 'miss' ? 'ff-miss' : 'ff-done');
      const ch = document.createElement('span'); ch.className = 'ff-chip ' + (st === 'miss' ? 'miss' : 'ok'); ch.textContent = st === 'hit' ? L.aimOk + ' ✓' : st === 'miss' ? L.aimMiss : '✓'; top.append(ch);
    }
    c.append(top);
    let aimW = '', aimR = '', lt = null;
    const aEl = document.createElement('div'); aEl.className = 'ff-ex-aim'; c.append(aEl);
    const lEl = document.createElement('div'); lEl.className = 'ff-ex-last'; c.append(lEl);
    const setAim = () => {
      const A = aimsFor(r, used); aimW = A.w; aimR = A.r; lt = lastTime(r, used || ft.text(r['Exercise']));
      aEl.hidden = !(aimW || aimR); aEl.textContent = (tr ? 'Hedef: ' : 'Aim: ') + [fmtW(aimW), aimR].filter(Boolean).join(' · ');
      lEl.hidden = !lt; lEl.textContent = lt ? L.last + ': ' + [fmtW(lt.w), lt.rp].filter(Boolean).join(' · ') : '';
    };
    setAim();
    if (done) { const y = document.createElement('div'); y.className = 'ff-ex-sub'; y.textContent = (tr ? 'Yaptığın: ' : 'You did: ') + [fmtW(r['Weight']), ft.text(r['Reps'])].filter(Boolean).join(' · '); c.append(y); }

    // How-to + swap, folded away
    const det = document.createElement('details');
    const sumEl = document.createElement('summary'); sumEl.textContent = L.howto; det.append(sumEl);
    const how = document.createElement('div'); how.className = 'ff-ex-how'; how.textContent = ft.text(r['Notes']); det.append(how);
    const tg = document.createElement('div'); tg.textContent = ft.text(r['Target']); det.append(tg);
    const swapName = ft.text(r['Swap']).trim(); const canSwap = swapName && !/^skip/i.test(swapName);
    let sw = null;
    if (swapName) { const sn = document.createElement('div'); sn.textContent = L.swap + ': ' + swapName; det.append(sn); }
    if (canSwap) { sw = document.createElement('button'); sw.type = 'button'; sw.className = 'ff-btn ff-swap'; det.append(sw); }
    c.append(det);

    const box = document.createElement('div'); box.style.display = 'flex'; box.style.flexDirection = 'column'; box.style.gap = '6px'; c.append(box);
    const acts = document.createElement('div'); acts.className = 'ff-acts'; c.append(acts);
    let getVals = () => ({ w: '', r: '' });

    const build = () => {
      box.replaceChildren();
      const kind = kindOf(r, used);
      const src = done ? { w: ft.text(r['Weight']), r: ft.text(r['Reps']) } : (aimW || aimR) ? { w: aimW, r: aimR } : lt ? { w: lt.w, r: lt.rp } : { w: '', r: '' };
      if (kind === 'bike' || kind === 'walk') {
        const rower = /rowing/i.test(used || ft.text(r['Exercise']));
        const lev = (/(?:lever|damper)\s*(\d+)/i.exec(src.w) || [])[1] || (rower ? '4' : '3');
        const rpm0 = (/(\d+)(?:\s*[–-]\s*\d+)?\s*rpm/i.exec(src.w) || [])[1]; const rpm = rpm0 ? String(Math.min(110, Math.max(50, Math.floor(Number(rpm0) / 10) * 10))) : '';
        let mins = (/(\d+)\s*min/i.exec(src.r) || [])[1] || '25';
        if (!done && rowedMin(r)) mins = String(Math.max(5, Number(mins) - rowedMin(r)));
        const line = document.createElement('div'); line.className = 'ff-sets';
        const f = (lab, sel) => { const l = document.createElement('label'); l.className = 'ff-set'; l.textContent = lab; l.append(sel); line.append(l); return sel; };
        let a1, a2;
        if (kind === 'bike') {
          a1 = f(rower ? 'Damper' : L.lever, mkSel(range(1, rower ? 10 : 6, 1), lev, (v) => v + (rower ? '/10' : '/6')));
          if (rower) a2 = { value: '' };
          else { const rs = mkSel([''].concat(range(50, 110, 10)), rpm, (v) => v === '' ? '–' : v === 110 || v === '110' ? '110+' : v + '–' + (Number(v) + 10)); a2 = f(L.rpm, rs); }
        } else {
          const sp = (/([\d.]+)\s*km/i.exec(src.w) || [])[1] || '5', inc = (/(\d+)\s*%/.exec(src.w) || [])[1] || '10';
          a1 = f(L.speed, mkSel(range(3, 7, 0.5), sp)); a2 = f(L.incl, mkSel(range(0, 15, 1), inc));
        }
        const m = f(L.min, mkSel(range(5, 60, 1), mins));
        box.append(line);
        getVals = () => kind === 'bike'
          ? { w: (rower ? 'Damper ' : 'Lever ') + a1.value + (rower ? '/10' : '/6') + (a2.value ? ' · ' + (a2.value === '110' ? '110+' : a2.value + '–' + (Number(a2.value) + 10)) + ' rpm' : ''), r: m.value + ' min' }
          : { w: a1.value + ' km/h · ' + a2.value + '%', r: m.value + ' min' };
        return;
      }
      if (kind === 'circuit') {
        const line = document.createElement('div'); line.className = 'ff-sets';
        const f = (lab, sel) => { const l = document.createElement('label'); l.className = 'ff-set'; l.textContent = lab; l.append(sel); line.append(l); return sel; };
        const ro = f(tr ? 'Tur' : 'Rounds', mkSel(range(1, 6, 1), (/(\d+)/.exec(src.w) || [])[1] || '3'));
        const mi = f(tr ? 'Toplam dakika' : 'Total minutes', mkSel(range(5, 60, 1), (/(\d+)/.exec(src.r) || [])[1] || '20'));
        box.append(line);
        getVals = () => ({ w: ro.value + ' rounds', r: mi.value + ' min' });
        return;
      }
      if (kind === 'stretch') {
        const mins = (/(\d+)/.exec(src.r) || [])[1] || '10';
        const line = document.createElement('div'); line.className = 'ff-sets';
        const l = document.createElement('label'); l.className = 'ff-set'; l.textContent = L.min; const m = mkSel(range(5, 30, 1), mins); l.append(m); line.append(l); box.append(line);
        getVals = () => ({ w: '', r: m.value + ' min' });
        return;
      }
      // Lifts and holds: sets with dropdowns
      const rp = nums(src.r), wp = nums(src.w);
      const tm = /(\d+)\s*×/.exec(ft.text(r['Target']));
      let nSets = rp.length || (tm ? Number(tm[1]) : 3);
      const hold = kind === 'hold';
      const repVals = hold ? range(5, 120, 5) : range(0, 25, 1);
      const known = wp.concat(nums(aimW), lt ? nums(lt.w) : []);
      const wOpts = weightOpts(known, used || ft.text(r['Exercise']));
      let perSet = !hold && wp.length > 1 && wp.some((x) => x !== wp[0]);
      const wSel = (cur) => { const s = mkSel(wOpts.concat(['__other']), cur || (hold ? 'BW' : ''), (v) => v === '__other' ? L.other : v === 'BW' ? 'BW' : v + ' kg'); if (!cur && !hold) { opt(s, '', '–'); s.value = ''; } return s; };
      const wrapOther = (s) => { const box2 = document.createElement('div'); box2.style.display = 'flex'; box2.style.flexDirection = 'column'; box2.style.gap = '2px'; const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.1'; inp.inputMode = 'decimal'; inp.placeholder = 'kg'; inp.hidden = true; s.addEventListener('change', () => { inp.hidden = s.value !== '__other'; if (!inp.hidden) inp.focus(); }); box2.append(s, inp); box2.val = () => s.value === '__other' ? inp.value.trim() : s.value; return box2; };
      let wOne = null, wPer = [], rSel = [];
      const draw = () => {
        box.replaceChildren(); wPer = []; rSel = [];
        if (!perSet) {
          const wl = document.createElement('div'); wl.className = 'ff-wline';
          const lab = document.createElement('label'); lab.textContent = L.kg; wOne = wrapOther(wSel(wp[0] || '')); lab.append(wOne); wl.append(lab);
          if (!hold) { const t = document.createElement('button'); t.type = 'button'; t.className = 'ff-link'; t.textContent = L.perSet; t.addEventListener('click', () => { const v = wOne.val(); wp.length = 0; for (let k = 0; k < nSets; k++) wp.push(v); perSet = true; draw(); }); wl.append(t); }
          box.append(wl);
        }
        const grid = document.createElement('div'); grid.className = 'ff-sets';
        for (let k = 0; k < nSets; k++) {
          const l = document.createElement('label'); l.className = 'ff-set'; l.textContent = L.set + ' ' + (k + 1) + (hold ? ' (s)' : '');
          if (perSet) { const ws2 = wrapOther(wSel(wp[k] != null ? wp[k] : wp[wp.length - 1] || '')); wPer.push(ws2); l.append(ws2); }
          const rs = mkSel(repVals, rp[k] != null ? rp[k] : (rp[rp.length - 1] || (hold ? 30 : 10))); rSel.push(rs); l.append(rs);
          grid.append(l);
        }
        box.append(grid);
        const ctl = document.createElement('div'); ctl.className = 'ff-wline';
        const add = document.createElement('button'); add.type = 'button'; add.className = 'ff-link'; add.textContent = L.addSet;
        add.addEventListener('click', () => { snap(); nSets++; draw(); });
        const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'ff-link'; rm.textContent = L.rmSet; rm.disabled = nSets <= 1;
        rm.addEventListener('click', () => { snap(); if (nSets > 1) nSets--; draw(); });
        ctl.append(add, rm);
        if (perSet) { const one = document.createElement('button'); one.type = 'button'; one.className = 'ff-link'; one.textContent = L.sameW; one.addEventListener('click', () => { snap(); perSet = false; draw(); }); ctl.append(one); }
        box.append(ctl);
      };
      const snap = () => { rp.length = 0; rSel.forEach((s) => rp.push(s.value)); if (perSet) { wp.length = 0; wPer.forEach((b) => wp.push(b.val())); } else if (wOne) { wp.length = 0; wp.push(wOne.val()); } };
      draw();
      getVals = () => {
        const reps = rSel.map((s) => s.value);
        const ws3 = perSet ? wPer.map((b) => b.val() || '') : reps.map(() => (wOne ? wOne.val() : ''));
        const wStr = ws3.every((x) => x === '') ? '' : ws3.every((x) => x === 'BW') ? 'BW' : ws3.join('/');
        return { w: wStr, r: reps.join('/') };
      };
    };

    const paint = () => { nm.textContent = used ? used + ' (' + L.swapped + ')' : ft.text(r['Exercise']); how.hidden = !!used; if (sw) sw.textContent = used ? L.orig : L.swapBtn; };
    const updHit = () => { if (!c.ffHit) return; const k = kindOf(r, used); c.ffHit.hidden = !(aimW || aimR) || k === 'bike' || k === 'walk' || k === 'stretch' || k === 'circuit'; };
    if (sw) sw.addEventListener('click', () => { used = used ? '' : swapName; paint(); setAim(); build(); updHit(); });
    paint(); build();

    // Buttons
    if (!done) {
      const h = document.createElement('button'); h.type = 'button'; h.className = 'ff-btn ff-hitbtn'; h.textContent = L.hit;
      h.addEventListener('click', () => { if (aimW || aimR) save(r, aimW, aimR, true, h, used); });
      c.ffHit = h; updHit();
      acts.append(h);
    }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ff-btn' + (done ? '' : ' ff-primary'); b.textContent = done ? L.upd : L.save;
    b.addEventListener('click', () => {
      const v = getVals();
      const changed = v.w !== ft.text(r['Weight']).trim() || v.r !== ft.text(r['Reps']).trim() || used !== ft.text(r['Used swap']).trim();
      if (done && !changed) return;
      if (!v.w && !v.r) return;
      save(r, v.w, v.r, true, b, used);
    });
    acts.append(b);
    if (done) { const u = document.createElement('button'); u.type = 'button'; u.className = 'ff-link'; u.textContent = L.undo; u.addEventListener('click', () => save(r, '', '', false, u, used)); acts.append(u); }
    return c;
  }
  dash.draw('gym-rows', (el) => { g.el = el; render(); });
  const pick = document.getElementById('ff-gym-pick');
  const go = (s) => { g.sel = s; try { localStorage.setItem('ff-gym-s', s); } catch (e) {} render(); };
  pick.addEventListener('change', (e) => go(e.target.value));
  document.getElementById('ff-gym-week').addEventListener('change', (e) => { g.week = e.target.value; g.sel = null; render(); });
  document.getElementById('ff-gym-prev').addEventListener('click', () => { const ss = sessions(rowsNow() || []); const i = ss.indexOf(g.sel); if (i > 0) go(ss[i - 1]); });
  document.getElementById('ff-gym-next').addEventListener('click', () => { const ss = sessions(rowsNow() || []); const i = ss.indexOf(g.sel); if (i >= 0 && i < ss.length - 1) go(ss[i + 1]); });
  const sec = document.getElementById('ff-gym'); let sx = null, sy = null;
  sec.addEventListener('touchstart', (e) => { if (e.target.closest && e.target.closest('input, select, button, summary, details')) { sx = null; return; } const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
  sec.addEventListener('touchend', (e) => {
    if (sx == null) return; const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const btn = document.getElementById(dx > 0 ? 'ff-gym-prev' : 'ff-gym-next'); if (btn && !btn.disabled) btn.click();
  }, { passive: true });
})();
