(function () {
  const val = (name, src, field, fmt) => dash.draw(name, (el) => {
    const d = dash.data(src);
    if (d.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const row = d.status === 'ok' && d.data && d.data[0];
    const v = row ? row[field] : null;
    el.textContent = v == null || v === '' ? '—' : fmt(v);
  });
  const n = (v) => ft.int(v);
  val('t-day', 'latest', 'date', (v) => ft.fmtDay(v));
  val('t-cal', 'latest', 'calories', n);
  val('t-target', 'latest', 'target', n);
  val('t-pro', 'latest', 'protein', n);
  val('t-pgoal', 'goals', 'protein', n);
  val('c-cal', 'latest', 'calories', n);
  dash.draw('c-target', (el) => {
    const d = dash.data('latest');
    if (d.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r || r.target == null) { el.textContent = '—'; return; }
    el.textContent = ft.int(r.target + (r.bonus || 0)) + (r.bonus ? ' (incl. +' + ft.int(r.bonus) + (r.sbonus && r.cbonus ? ' steps + cardio' : r.sbonus ? ' steps' : ' cardio') + ')' : '') + (r.weights > 0 ? ' (includes weights)' : '');
  });
  const leftOf = (r) => (r.target != null ? r.target + (r.bonus || 0) - (r.calories || 0) : r.left);
  ['c-left', 'c-kleft'].forEach((nm) => dash.draw(nm, (el) => {
    const d = dash.data('latest');
    if (d.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0];
    const v = r ? leftOf(r) : null;
    el.textContent = v == null ? '—' : ft.int(v);
  }));
  val('c-pro', 'latest', 'protein', n);
  val('c-pgoal', 'goals', 'protein', n);
  val('c-steps', 'latest', 'steps', n);
  val('c-skcal', 'latest', 'stepsKcal', n);
  val('c-wdef', 'thisweek', 'deficitSum', n);
  val('c-wfat', 'thisweek', 'fatKg', (v) => d3.format('.2f')(v));
  val('c-wtgt', 'thisweek', 'targetSum', (v) => '~' + ft.int(v));
  dash.draw('c-wbank', (el) => {
    const d = dash.data('thisweek');
    if (d.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r || !r.daysLogged) { el.textContent = '—'; el.style.color = ''; return; }
    el.textContent = (r.bank > 0 ? '+' : '') + ft.int(r.bank);
    el.style.color = r.bank >= 0 ? 'var(--color-ok)' : 'var(--color-bad)';
  });

  dash.draw('c-pleft', (el) => {
    const d = dash.data('latest'), g = dash.data('goals');
    if (d.status === 'loading' || g.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0], gr = g.status === 'ok' && g.data && g.data[0];
    el.textContent = r && gr && gr.protein != null ? ft.int(Math.max(0, gr.protein - (r.protein || 0))) : '—';
  });
  dash.draw('wo-today', (el) => {
    const d = dash.data('latest'), w = dash.data('workouts');
    const r = d.status === 'ok' && d.data && d.data[0];
    const sel = document.getElementById('ff-dt');
    if (sel && r && r.date === ft.today() && document.activeElement !== sel) sel.value = ['Gym', 'Normal', 'Light', 'Free'].indexOf(r.dayType) >= 0 ? r.dayType : 'Normal';
    const t = ft.today();
    const list = w.status === 'ok' && w.data ? w.data.filter((x) => ft.day(x['Date']) === t) : [];
    const cardio = r && r.date === t && r.cardio > 0 ? r.cardio : 0;
    const lift = r && r.date === t && r.weights > 0 ? r.weights : 0;
    if (!list.length && !cardio && !lift) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    const wo = list.map((x) => '🏋️ ' + ft.text(x['Type']) + ' · ' + ft.int(ft.num(x['Duration (min)']) || 0) + ' min').join('   ');
    el.textContent = (wo ? wo : '🏋️') + (cardio ? ' · +' + ft.int(cardio) + ' kcal cardio' : '') + (lift ? ' · +' + ft.int(lift) + ' kcal weights' : '');
  });
  val('c-def', 'latest', 'deficit', n);
  dash.draw('dt-pill', (el) => {
    const d = dash.data('latest');
    const r = d.status === 'ok' && d.data && d.data[0];
    if (!r || r.date !== ft.today() || document.activeElement === el) return;
    const v = ['Gym', 'Normal', 'Light', 'Free'].indexOf(r.dayType) >= 0 ? r.dayType : 'Normal';
    if (el.value !== v) el.value = v;
  });
  val('c-tdef', 'latest', 'tdef', (v) => '~' + ft.int(v));
  val('c-dtype', 'latest', 'dayType', (v) => String(v || 'Normal'));
  const calDraw = (name, fn) => dash.draw(name, (el) => {
    const d = dash.data('calib');
    if (d.status === 'loading') { el.textContent = '—'; return; }
    el.classList.remove('dash-skeleton');
    const r = d.status === 'ok' && d.data && d.data[0];
    el.textContent = r ? fn(r) : '—';
  });
  calDraw('cal-tdee', (r) => (r.ready ? ft.int(r.trueTdee) + ' kcal' : '—'));
  calDraw('cal-sub', (r) => (r.ready
    ? 'Model says ' + ft.int(r.modelTdee) + ' → your real burn is ' + (r.diff > 0 ? '+' : '') + ft.int(r.diff) + '/day (' + r.days + ' logged days, ' + r.used + ' weigh-ins)'
    : 'Needs 3 weigh-ins after the start (have ' + r.used + '). The first estimate appears after that.'));
  calDraw('cal-eta', (r) => (r.ready && r.eta ? d3.utcFormat('%-d %b %Y')(new Date(r.eta + 'T00:00:00Z')) : '—'));
  calDraw('cal-eta-sub', (r) => (r.ready
    ? 'Trend ' + d3.format('.2f')(r.rateWk) + ' kg/week · now ~' + d3.format('.1f')(r.trendKg) + ' kg' + (r.weeksToGoal != null ? ' · ~' + r.weeksToGoal + ' weeks to go' : '')
    : 'Appears with the first estimate'));
  dash.draw('eta-card', (el) => { el.hidden = !CFG.goalKg; });
  val('w-cal', 'week', 'avgCalories', n);
  val('w-days', 'week', 'daysLogged', n);
  val('w-pro', 'week', 'avgProtein', n);
  val('w-steps', 'week', 'avgSteps', n);
  val('w-wo', 'week', 'workouts', n);
  val('w-def', 'week', 'deficitSum', n);
  val('w-fat', 'week', 'fatKg', (v) => d3.format('.2f')(v));

  const bar = (name, getPair, overIsBad) => dash.draw(name, (el) => {
    el.replaceChildren();
    const pair = getPair(); if (!pair) return;
    const [v, goal] = pair; if (v == null || !goal) return;
    const f = document.createElement('div'); f.className = 'ff-fill';
    f.style.width = Math.min(100, (v / goal) * 100) + '%';
    f.style.background = overIsBad && v > goal + 100 ? 'var(--color-bad)' : (!overIsBad && v >= goal ? 'var(--color-ok)' : dash.colors[0]);
    el.append(f);
  });
  bar('bar-cal', () => { const d = dash.data('latest'); const r = d.status === 'ok' && d.data && d.data[0]; return r ? [r.calories, r.target + (r.bonus || 0)] : null; }, true);
  bar('bar-pro', () => { const d = dash.data('latest'); const g = dash.data('goals'); const r = d.status === 'ok' && d.data && d.data[0]; const gr = g.status === 'ok' && g.data && g.data[0]; return r && gr ? [r.protein, gr.protein] : null; }, false);

  function axisStyle(g) { g.selectAll('text').style('fill', 'var(--cds-text-secondary)').style('font-size', 'var(--cds-font-size-caption)'); }
  function msg(el, text) { const p = document.createElement('p'); p.className = 'ff-cap'; p.textContent = text; el.append(p); }

  function barChart(el, rows, key, opts) {
    el.replaceChildren();
    if (!rows.length) { msg(el, 'Nothing logged yet.'); return; }
    const W = Math.max(260, el.clientWidth), H = 200, m = { t: 12, r: 8, b: 26, l: 46 };
    const refMax = opts.refKey ? d3.max(rows, (r) => r[opts.refKey] || 0) : (opts.refConst || 0);
    const y = d3.scaleLinear().domain([0, Math.max(refMax, d3.max(rows, (r) => r[key] || 0)) * 1.1 || 1]).nice().range([H - m.b, m.t]);
    const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.25);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', opts.label);
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(d3.format(',.0f')))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); axisStyle(g); });
    const every = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor((W - m.l) / 52))));
    svg.append('g').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickSizeOuter(0).tickFormat((d, i) => (i % every ? '' : d3.utcFormat('%-d %b')(new Date(d + 'T00:00:00Z')))))
      .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').remove(); axisStyle(g); });
    const withV = rows.filter((r) => r[key] != null && r[key] > 0);
    svg.append('g').selectAll('rect').data(withV).join('rect')
      .attr('x', (r) => x(r.date)).attr('width', x.bandwidth()).attr('y', (r) => y(r[key])).attr('height', (r) => y(0) - y(r[key])).attr('rx', 2)
      .style('fill', (r) => (opts.refKey && r[opts.refKey] && r[key] > r[opts.refKey] + 100 ? 'var(--cds-chart-status-critical)' : (opts.okAt && r[key] >= opts.okAt ? 'var(--color-ok)' : dash.colors[0])));
    if (opts.refKey) {
      svg.append('g').selectAll('line').data(rows.filter((r) => r[opts.refKey])).join('line')
        .attr('x1', (r) => x(r.date) - 2).attr('x2', (r) => x(r.date) + x.bandwidth() + 2).attr('y1', (r) => y(r[opts.refKey])).attr('y2', (r) => y(r[opts.refKey]))
        .style('stroke', 'var(--cds-chart-reference)').style('stroke-width', 2);
    } else if (opts.refConst) {
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(opts.refConst)).attr('y2', y(opts.refConst))
        .style('stroke', 'var(--cds-chart-reference)').style('stroke-width', 1.5).style('stroke-dasharray', '4 3');
    }
    const tip = document.createElement('div'); tip.className = 'ff-tip'; tip.hidden = true; el.append(tip);
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (r) => x(r.date) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent')
      .on('pointerenter pointermove', function (ev, r) {
        const b = document.createElement('b'); b.textContent = ft.fmtDay(r.date);
        const s = document.createElement('span');
        const ref = opts.refKey ? r[opts.refKey] : opts.refConst;
        s.textContent = ' · ' + (r[key] != null ? ft.int(r[key]) : '—') + ' ' + opts.unit + (ref ? ' / ' + ft.int(ref) : '');
        tip.replaceChildren(b, s); tip.hidden = false;
        const cx = x(r.date) + x.bandwidth() / 2; const tw = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(W - tw, cx - tw / 2)) + 'px'; tip.style.top = '0px';
      })
      .on('pointerleave', () => { tip.hidden = true; });
  }

  function lastDays(n) {
    const d = dash.data('days'); if (d.status !== 'ok' || !d.data) return null;
    const t = ft.today(); return d.data.filter((r) => r.date <= t).slice(-n);
  }

  dash.draw('chart-cal', (el) => {
    const rows = lastDays(14); if (!rows) { el.replaceChildren(); if (dash.data('days').status === 'error') msg(el, 'Could not load the daily log.'); return; }
    barChart(el, rows, 'calories', { refKey: 'earned', unit: 'kcal', label: 'Calories eaten each day over the last 14 days, with each day\'s target' });
  });
  dash.draw('chart-pro', (el) => {
    const rows = lastDays(14); const g = dash.data('goals');
    if (!rows) { el.replaceChildren(); if (dash.data('days').status === 'error') msg(el, 'Could not load the daily log.'); return; }
    const goal = g.status === 'ok' && g.data && g.data[0] ? g.data[0].protein : null;
    barChart(el, rows, 'protein', { refConst: goal, unit: 'g', label: 'Protein eaten each day over the last 14 days, with the daily goal' });
  });
  dash.draw('chart-steps', (el) => {
    const rows = lastDays(14); if (!rows) { el.replaceChildren(); if (dash.data('days').status === 'error') msg(el, 'Could not load the daily log.'); return; }
    barChart(el, rows, 'steps', { refConst: 8000, okAt: 8000, unit: 'steps', label: 'Steps each day over the last 14 days, with the 8,000 daily minimum' });
  });
  bar('bar-steps', () => { const d = dash.data('days'); if (d.status !== 'ok' || !d.data) return null; const t = ft.today(); const r = d.data.find((x) => x.date === t); return r && r.steps ? [r.steps, 8000] : null; }, false);
  dash.draw('chart-weight', (el) => {
    el.replaceChildren();
    const d = dash.data('days'); if (d.status !== 'ok' || !d.data) { if (d.status === 'error') msg(el, 'Could not load the daily log.'); return; }
    const pts = d.data.filter((r) => r.weight != null);
    if (pts.length < 2) {
      msg(el, pts.length ? 'One weigh-in so far: ' + d3.format('.1f')(pts[0].weight) + ' kg on ' + ft.fmtDay(pts[0].date) + '. The trend line appears after your next weigh-in.' : 'No weigh-ins yet.');
      return;
    }
    const W = Math.max(260, el.clientWidth), H = 200, m = { t: 14, r: 12, b: 26, l: 46 };
    const x = d3.scaleUtc().domain(d3.extent(pts, (p) => new Date(p.date + 'T00:00:00Z'))).range([m.l + 26, W - m.r - 26]);
    const ext = d3.extent(pts, (p) => p.weight);
    const y = d3.scaleLinear().domain([ext[0] - 1, ext[1] + 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Weight in kilograms at each weigh-in');
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat(d3.format('.1f')))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); axisStyle(g); });
    svg.append('g').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l) / 70))).tickFormat(d3.utcFormat('%-d %b')).tickSizeOuter(0))
      .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').remove(); axisStyle(g); });
    svg.append('path').datum(pts).attr('d', d3.line().x((p) => x(new Date(p.date + 'T00:00:00Z'))).y((p) => y(p.weight)))
      .style('fill', 'none').style('stroke', dash.colors[0]).style('stroke-width', 2);
    const tip = document.createElement('div'); tip.className = 'ff-tip'; tip.hidden = true; el.append(tip);
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(new Date(p.date + 'T00:00:00Z'))).attr('cy', (p) => y(p.weight)).attr('r', 5)
      .style('fill', dash.colors[0])
      .on('pointerenter', function (ev, p) { const b = document.createElement('b'); b.textContent = ft.fmtDay(p.date); const s = document.createElement('span'); s.textContent = ' · ' + d3.format('.1f')(p.weight) + ' kg'; tip.replaceChildren(b, s); tip.hidden = false; const cx = x(new Date(p.date + 'T00:00:00Z')); const tw = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - tw, cx - tw / 2)) + 'px'; tip.style.top = '0px'; })
      .on('pointerleave', () => { tip.hidden = true; });
  });

  dash.draw('day-rows', (tb) => {
    tb.replaceChildren();
    const d = dash.data('days'), g = dash.data('goals');
    const cell = (main, sub, cls) => { const c = document.createElement('td'); const s = document.createElement('span'); s.textContent = main; if (cls) s.className = cls; c.append(s); if (sub) { const sm = document.createElement('small'); sm.textContent = sub; c.append(sm); } return c; };
    if (d.status !== 'ok' || !d.data) { const tr = document.createElement('tr'); const c = cell(d.status === 'error' ? 'Could not load the daily log.' : 'Loading…'); c.colSpan = 5; c.style.textAlign = 'left'; tr.append(c); tb.append(tr); return; }
    const pg = g.status === 'ok' && g.data && g.data[0] ? g.data[0].protein : null;
    const t = ft.today(), start = ft.addDays(t, -13);
    const rows = d.data.filter((r) => r.date >= start && r.date <= t && r.calories > 0).reverse();
    if (!rows.length) { const tr = document.createElement('tr'); const c = cell('Nothing logged yet.'); c.colSpan = 5; c.style.textAlign = 'left'; tr.append(c); tb.append(tr); return; }
    rows.forEach((r) => {
      const tr = document.createElement('tr');
      const isToday = r.date === t;
      tr.append(
        cell(ft.fmtDay(r.date), (r.dayType || 'Normal') + (isToday ? ' · so far' : '')),
        cell(ft.int(r.calories), r.earned ? '/ ' + ft.int(r.earned) : '', isToday ? '' : (r.earned && r.calories > r.earned + 100 ? 'bad' : 'ok')),
        cell(ft.int(r.protein || 0), pg ? '/ ' + ft.int(pg) : '', isToday ? '' : (pg && (r.protein || 0) >= pg ? 'ok' : 'bad')),
        cell(r.steps ? ft.int(r.steps) : '—', '/ 8,000', isToday ? '' : (r.steps >= 8000 ? 'ok' : 'bad')),
        cell(ft.int(r.deficit), '', isToday ? '' : (r.deficit > 0 ? 'ok' : 'bad'))
      );
      tb.append(tr);
    });
  });

  const fd = { sel: null, tb: null };
  function foodDates() {
    const d = dash.data('food'); if (d.status !== 'ok' || !d.data) return [];
    const t = ft.today(), start = ft.addDays(t, -13), s = new Set();
    d.data.forEach((r) => { const x = ft.day(r['Date']); if (x && x >= start && x <= t) s.add(x); });
    s.add(t);
    return [...s].sort();
  }
  function renderFood() {
    const tb = fd.tb; if (!tb) return;
    tb.replaceChildren();
    const d = dash.data('food');
    const pick = document.getElementById('ff-food-pick'), prev = document.getElementById('ff-food-prev'), next = document.getElementById('ff-food-next'), lbl = document.getElementById('ff-food-day');
    const td = (t, cls) => { const c = document.createElement('td'); c.textContent = t; if (cls) c.className = cls; return c; };
    const note = (t) => { const tr = document.createElement('tr'); const c = td(t); c.colSpan = 5; tr.append(c); tb.append(tr); };
    if (d.status !== 'ok' || !d.data) { note(d.status === 'error' ? 'Could not load the food log.' : 'Loading…'); return; }
    const dates = foodDates();
    pick.replaceChildren();
    if (!dates.length) { lbl.textContent = '—'; prev.disabled = next.disabled = true; note('Nothing logged in the last 14 days.'); return; }
    if (!fd.sel || dates.indexOf(fd.sel) < 0) fd.sel = dates[dates.length - 1];
    dates.slice().reverse().forEach((x) => { const o = document.createElement('option'); o.value = x; o.textContent = ft.fmtDay(x); pick.append(o); });
    pick.value = fd.sel;
    const i = dates.indexOf(fd.sel);
    prev.disabled = i <= 0; next.disabled = i >= dates.length - 1;
    lbl.textContent = ft.fmtDay(fd.sel);
    const rows = d.data.filter((r) => ft.day(r['Date']) === fd.sel);
    if (!rows.length) { note(fd.sel === ft.today() ? 'Nothing logged yet today.' : 'Nothing logged on this day.'); return; }
    let tk = 0, tp = 0;
    rows.forEach((r) => { const tr = document.createElement('tr'); const kc = ft.num(r['Calories']); const pr = ft.num(r['Protein (g)']); tk += kc || 0; tp += pr || 0;
      tr.append(td(ft.text(r['Meal'])), td(ft.text(r['Item'])), td(kc == null ? '' : ft.int(kc), 'ff-n'), td(pr == null ? '' : d3.format(',.1~f')(pr), 'ff-n'), td(ft.text(r['Source']))); tb.append(tr); });
    const tr = document.createElement('tr'); tr.className = 'ff-tot';
    tr.append(td(''), td('Total'), td(ft.int(tk), 'ff-n'), td(d3.format(',.1~f')(tp), 'ff-n'), td('')); tb.append(tr);
  }
  dash.draw('food-rows', (tb) => { fd.tb = tb; renderFood(); });
  document.getElementById('ff-food-pick').addEventListener('change', (e) => { fd.sel = e.target.value; renderFood(); });
  document.getElementById('ff-food-prev').addEventListener('click', () => { const ds = foodDates(); const i = ds.indexOf(fd.sel); if (i > 0) { fd.sel = ds[i - 1]; renderFood(); } });
  document.getElementById('ff-food-next').addEventListener('click', () => { const ds = foodDates(); const i = ds.indexOf(fd.sel); if (i >= 0 && i < ds.length - 1) { fd.sel = ds[i + 1]; renderFood(); } });

  dash.draw('wo-rows', (tb) => {
    tb.replaceChildren();
    const d = dash.data('recentWorkouts');
    const td = (t, cls) => { const c = document.createElement('td'); c.textContent = t; if (cls) c.className = cls; return c; };
    if (d.status !== 'ok' || !d.data || !d.data.length) {
      const tr = document.createElement('tr'); const c = td(d.status === 'loading' ? 'Loading…' : d.status === 'error' ? 'Could not load workouts.' : 'No workouts logged yet. Tell Claude what you did after a session and it goes here.'); c.colSpan = 4; tr.append(c); tb.append(tr); return;
    }
    d.data.forEach((w) => { const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(w.Key);
      tr.append(td(ft.fmtDay(w.Date)), td(w.Type), td(w['Duration (min)'] == null ? '' : ft.int(w['Duration (min)']), 'ff-n'), td(w['What I did'])); tb.append(tr); });
  });
})();
