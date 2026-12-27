window.ft = {
  num(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return null;
    if (typeof v === 'object') { if ('number' in v) return v.number; if ('value' in v) return ft.num(v.value); return null; }
    const n = parseFloat(String(v).replace(/,/g, ''));
    return isNaN(n) ? null : n;
  },
  day(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') { return v > 20000 && v < 90000 ? new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10) : null; }
    if (typeof v === 'object') { if (v.date) return String(v.date).slice(0, 10); if (v.dateTime) return String(v.dateTime).slice(0, 10); if ('value' in v) return ft.day(v.value); return null; }
    const s = String(v).trim();
    let m = s.match(/^(\d{4}-\d{2}-\d{2})/); if (m) return m[1];
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return null;
  },
  text(v) { if (v == null) return ''; if (typeof v === 'object') { if ('shown' in v) return String(v.shown); if ('value' in v) return ft.text(v.value); if (v.date) return v.date; return ''; } return String(v); },
  today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  addDays(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
  fmtDay(s) { return d3.utcFormat('%a %-d %b')(new Date(s + 'T00:00:00Z')); },
  int: d3.format(',.0f')
};

dash.calc('days', {
  title: 'Days', inputs: ['daily', 'workouts'],
  // Weights kcal (Workouts column F) counts in the deficit; +200 on the target deficit those days, because the Gym food target already includes 200 for lifting.
  fn: (daily, workouts) => { const wk = {}; (workouts || []).forEach((w) => { const d = ft.day(w['Date']); const k = ft.num(w['Weights kcal']); if (d && k > 0) wk[d] = (wk[d] || 0) + k; }); return daily.map((r) => ({
    date: ft.day(r['Date']), dayType: ft.text(r['Day type']) || 'Normal',
    calories: ft.num(r['Calories']), protein: ft.num(r['Protein (g)']), target: ft.num(r['Target kcal']), left: ft.num(r['Left (kcal)']),
    steps: ft.num(r['Steps']), stepsKcal: ft.num(r['Steps kcal']), net: ft.num(r['Net kcal']), weight: ft.num(r['Weight (kg)']), workout: ft.num(r['Workout (min)']), cardio: ft.num(r['Cardio kcal']), weights: wk[ft.day(r['Date'])] || 0
  })).filter((r) => r.date).map((r) => Object.assign(r, { deficit: r.calories > 0 ? CFG.base + (r.stepsKcal || 0) + (r.cardio || 0) + r.weights - r.calories : null, tdef: r.target ? CFG.base + 320 - r.target + (r.weights > 0 && r.dayType === 'Gym' ? 150 : 0) : 0, sbonus: Math.max(0, Math.round((r.stepsKcal || 0) - 320)), cbonus: Math.round(r.cardio || 0), bonus: Math.max(0, Math.round((r.stepsKcal || 0) - 320)) + Math.round(r.cardio || 0) })).map((r) => Object.assign(r, { earned: r.target != null ? r.target + r.bonus : null })); }
});

dash.calc('latest', {
  title: 'Latest logged day', inputs: ['days'],
  fn: (days) => { const t = ft.today(); const now = days.find((d) => d.date === t); if (now) return [now]; const logged = days.filter((d) => d.date <= t && d.calories > 0); return logged.length ? [logged[logged.length - 1]] : []; }
});

dash.calc('goals', {
  title: 'Goals', inputs: ['targets'],
  fn: (targets) => { const get = (name) => { const r = targets.find((x) => ft.text(x['Setting']).trim() === name); return r ? ft.num(r['Value']) : null; }; return [{ protein: get('Protein target (g)'), maintenance: get('Maintenance (kcal)') }]; }
});

dash.calc('week', {
  title: 'Last 7 days', inputs: ['days', 'workouts'],
  fn: (days, workouts) => {
    const t = ft.today(); const start = ft.addDays(t, -6);
    const inWin = days.filter((d) => d.date >= start && d.date <= t);
    const ate = inWin.filter((d) => d.calories > 0); const walked = inWin.filter((d) => d.steps > 0);
    const avg = (a, k) => (a.length ? Math.round(d3.mean(a, (x) => x[k])) : null);
    const wo = workouts.filter((w) => { const d = ft.day(w['Date']); return d && d >= start && d <= t; }).length;
    const defSum = ate.length ? Math.round(d3.sum(ate, (x) => x.deficit)) : null;
    const tgtSum = ate.length ? Math.round(d3.sum(ate, (x) => x.tdef)) : null;
    return [{ avgCalories: avg(ate, 'calories'), avgProtein: avg(ate, 'protein'), avgSteps: avg(walked, 'steps'), workouts: wo, daysLogged: ate.length, deficitSum: defSum, fatKg: defSum == null ? null : defSum / 7700, targetSum: tgtSum }];
  }
});

dash.calc('thisweek', {
  title: 'This week (Mon–Sun)', inputs: ['days'],
  fn: (days) => {
    const t = ft.today(); const d = new Date(t + 'T00:00:00Z'); const mon = ft.addDays(t, -((d.getUTCDay() + 6) % 7));
    const ate = days.filter((x) => x.date >= mon && x.date <= t && x.calories > 0);
    const defSum = Math.round(d3.sum(ate, (x) => x.deficit));
    const sun = ft.addDays(mon, 6);
    const tgtSum = Math.round(d3.sum(days.filter((x) => x.date >= mon && x.date <= sun), (x) => x.tdef));
    const loggedTgt = Math.round(d3.sum(ate, (x) => x.tdef));
    return [{ weekStart: mon, daysLogged: ate.length, deficitSum: defSum, targetSum: tgtSum, loggedTarget: loggedTgt, bank: defSum - loggedTgt, fatKg: defSum / 7700 }];
  }
});

dash.calc('calib', {
  title: 'True maintenance and goal projection',
  inputs: ['days'],
  fn: (days) => {
    const t = ft.today();
    const w = days.filter((d) => d.weight != null && d.date <= t);
    const use = w.slice(1);
    const out = { weighIns: w.length, used: use.length, ready: false };
    if (use.length < 3) return [out];
    const t0 = Date.parse(use[0].date + 'T00:00:00Z');
    const xs = use.map((d) => (Date.parse(d.date + 'T00:00:00Z') - t0) / 864e5), ys = use.map((d) => d.weight);
    const mx = d3.mean(xs), my = d3.mean(ys);
    const slope = d3.sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / d3.sum(xs.map((x) => (x - mx) * (x - mx)));
    const start = use[0].date, end = use[use.length - 1].date;
    const ate = days.filter((d) => d.date >= start && d.date < end && d.calories > 0);
    if (!ate.length) return [out];
    const avgIn = d3.mean(ate, (d) => d.calories);
    const model = d3.mean(ate, (d) => CFG.base + (d.stepsKcal || 0) + (d.cardio || 0) + (d.weights || 0));
    const trueTdee = avgIn - slope * 7700;
    const rateWk = -slope * 7;
    const trendKg = my + slope * (xs[xs.length - 1] - mx);
    let weeks = null, eta = null;
    if (rateWk > 0.05 && CFG.goalKg && trendKg > CFG.goalKg) { weeks = (trendKg - CFG.goalKg) / rateWk; eta = ft.addDays(end, Math.round(weeks * 7)); }
    return [Object.assign(out, { ready: true, days: ate.length, avgIntake: Math.round(avgIn), modelTdee: Math.round(model), trueTdee: Math.round(trueTdee), diff: Math.round(trueTdee - model), rateWk: Math.round(rateWk * 100) / 100, trendKg: Math.round(trendKg * 10) / 10, weeksToGoal: weeks == null ? null : Math.round(weeks), eta: eta })];
  }
});

dash.calc('foodDay', {
  title: 'Food on the latest day', inputs: ['food', 'latest'],
  fn: (food, latest) => { const d = latest && latest[0] ? latest[0].date : null; return d ? food.filter((r) => ft.day(r['Date']) === d) : []; }
});

dash.calc('recentWorkouts', {
  title: 'Recent workouts', inputs: ['workouts'],
  fn: (workouts) => workouts.map((w, i) => ({ Key: (ft.day(w['Date']) || '') + '#' + i, Date: ft.day(w['Date']), Type: ft.text(w['Type']), 'Duration (min)': ft.num(w['Duration (min)']), 'What I did': ft.text(w['What I did']) }))
    .filter((w) => w.Date).sort((a, b) => (a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : 0)).slice(0, 10)
});
