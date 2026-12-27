/* All the numbers. Nothing here touches the screen, so it can be tested on its own. */
(function (root) {
const num = (v) => { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, '')); return isNaN(n) ? null : n; };
const iso = (v) => (v == null ? '' : String(v).trim().slice(0, 10));
const utc = (s) => new Date(s + 'T00:00:00Z');
const addDays = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const monday = (s) => addDays(s, -((utc(s).getUTCDay() + 6) % 7));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
const mean = (a, k) => (a.length ? sum(a, k) / a.length : null);
const DAY_TYPES = ['Gym', 'Normal', 'Light', 'Free'];

function targets(rows) {
  const get = (re) => { const r = rows.find((x) => re.test(String(x['Setting'] || '').trim())); return r ? num(r['Value']) : null; };
  const free = get(/^free day target/i);
  return { Gym: get(/^gym day target/i), Normal: get(/^normal day target/i), Light: get(/^light day target/i), Free: free,
    protein: get(/^protein target/i), perK: get(/^steps kcal per/i) || 40, goalKg: get(/^goal weight/i), stepGoal: 8000,
    // The Free day target is maintenance at 8,000 steps, so the desk-day burn is that minus 320 kcal of steps.
    base: free == null ? null : free - 320 };
}

// One row per day, worked out from the food log itself so a new food counts at once.
function days(view, T) {
  const food = {}, lift = {};
  view.food.forEach((f) => { const d = iso(f['Date']); if (!d) return; const o = (food[d] = food[d] || { k: 0, p: 0 }); o.k += num(f['Calories']) || 0; o.p += num(f['Protein (g)']) || 0; });
  view.workouts.forEach((w) => { const d = iso(w['Date']), k = num(w['Weights kcal']); if (d && k > 0) lift[d] = (lift[d] || 0) + k; });
  return view.daily.filter((r) => iso(r['Date'])).map((r) => {
    const date = iso(r['Date']), type = DAY_TYPES.includes(r['Day type']) ? r['Day type'] : 'Normal', f = food[date];
    const steps = num(r['Steps']), stepsKcal = steps == null ? 0 : Math.round(steps * T.perK / 1000);
    const cardio = num(r['Cardio kcal']) || 0, weights = lift[date] || 0, target = T[type], calories = f ? f.k : null;
    const stepBonus = Math.max(0, stepsKcal - 320), bonus = stepBonus + Math.round(cardio), logged = calories > 0;
    return { date, type, logged, calories: calories || 0, protein: f ? f.p : 0, steps, stepsKcal, cardio, weights, target, stepBonus, bonus,
      earned: target == null ? null : target + bonus, weight: num(r['Weight (kg)']),
      deficit: logged ? T.base + stepsKcal + cardio + weights - calories : null,
      targetDeficit: target ? T.base + 320 - target + (weights > 0 && type === 'Gym' ? 150 : 0) : 0 };
  });
}

function thisWeek(ds, t) {
  const mon = monday(t), sun = addDays(mon, 6), ate = ds.filter((d) => d.date >= mon && d.date <= t && d.logged);
  const deficit = Math.round(sum(ate, 'deficit')), soFar = Math.round(sum(ate, 'targetDeficit'));
  return { start: mon, days: ate.length, deficit, target: Math.round(sum(ds.filter((d) => d.date >= mon && d.date <= sun), 'targetDeficit')), bank: deficit - soFar, fatKg: deficit / 7700 };
}

function last7(ds, workouts, t) {
  const start = addDays(t, -6), w = ds.filter((d) => d.date >= start && d.date <= t), ate = w.filter((d) => d.logged), walked = w.filter((d) => d.steps > 0);
  const deficit = Math.round(sum(ate, 'deficit'));
  return { days: ate.length, deficit, fatKg: deficit / 7700, calories: mean(ate, 'calories'), protein: mean(ate, 'protein'), steps: mean(walked, 'steps'),
    workouts: workouts.filter((x) => { const d = iso(x['Date']); return d >= start && d <= t; }).length };
}

// Weight trend (skipping the first weigh-in, which is mostly water) against what was eaten.
function realNumbers(ds, T, t) {
  const w = ds.filter((d) => d.weight != null && d.date <= t), use = w.slice(1), out = { ready: false, used: use.length };
  if (use.length < 3) return out;
  const t0 = utc(use[0].date), xs = use.map((d) => (utc(d.date) - t0) / 864e5), ys = use.map((d) => d.weight), n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) * (x - mx), 0);
  const end = use[n - 1].date, ate = ds.filter((d) => d.date >= use[0].date && d.date < end && d.logged);
  if (!ate.length) return out;
  const model = ate.reduce((s, d) => s + T.base + d.stepsKcal + d.cardio + d.weights, 0) / ate.length, real = mean(ate, 'calories') - slope * 7700;
  const rate = -slope * 7, now = my + slope * (xs[n - 1] - mx); let weeks = null, eta = null;
  if (rate > 0.05 && T.goalKg && now > T.goalKg) { weeks = (now - T.goalKg) / rate; eta = addDays(end, Math.round(weeks * 7)); }
  return Object.assign(out, { ready: true, days: ate.length, model: Math.round(model), real: Math.round(real), diff: Math.round(real - model), rate, now, weeks: weeks == null ? null : Math.round(weeks), eta });
}

// The weigh-in that starts a week: Monday, or Tuesday when Monday was missed.
function weighDay(ds, w) { const has = (x) => ds.some((d) => d.date === x && d.weight != null), t = addDays(w, 1); return !has(w) && has(t) ? t : w; }

// Every Monday to Sunday week and every month with food logged.
function periods(ds, plan) {
  const kg = ds.filter((d) => d.weight != null), out = [], gym = {};
  const lastBy = (lim, after) => kg.filter((x) => x.date <= lim && (!after || x.date > after)).pop() || null;
  const firstIn = (a, b) => kg.find((x) => x.date >= a && x.date <= b) || null;
  plan.forEach((r) => { if (/^yes$/i.test(String(r['Done'] || '').trim())) { const w = iso(r['Week']); (gym[w] = gym[w] || new Set()).add(r['Session']); } });
  const build = (type, key, start, end, s0, lim, sessions) => {
    const d = ds.filter((x) => x.logged && x.date >= start && x.date <= end); if (!d.length) return;
    const e0 = s0 ? lastBy(lim, s0.date) : null, deficit = Math.round(d.reduce((s, x) => s + Math.round(x.deficit), 0)), target = Math.round(sum(d, 'targetDeficit'));
    out.push({ type, key, start, end, days: d.length, calories: mean(d, 'calories'), earned: mean(d, 'earned'), protein: mean(d, 'protein'), proteinDays: d.filter((x) => Math.round(x.protein) >= 140).length,
      steps: mean(d, 'steps'), stepDays: d.filter((x) => x.steps >= 8000).length, deficit, target, bank: deficit - target, fatKg: deficit / 7700,
      startKg: s0 ? s0.weight : null, endKg: e0 ? e0.weight : null, change: s0 && e0 ? Math.round((e0.weight - s0.weight) * 10) / 10 : null, gym: sessions });
  };
  [...new Set(ds.filter((d) => d.logged).map((d) => monday(d.date)))].sort().forEach((w) => { const e = addDays(w, 6); build('week', w, w, e, lastBy(weighDay(ds, w)) || firstIn(w, e), weighDay(ds, addDays(w, 7)), gym[w] ? gym[w].size : 0); });
  [...new Set(ds.filter((d) => d.logged).map((d) => d.date.slice(0, 7)))].sort().forEach((m) => {
    const s = m + '-01', e = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10);
    build('month', m, s, e, lastBy(addDays(s, 5)) || firstIn(s, e), addDays(e, 6), Object.keys(gym).filter((w) => w >= s && w <= e).reduce((n, w) => n + gym[w].size, 0));
  });
  return out;
}

// Changes made on the phone, laid over what the sheet last said, so the screen is right before they are sent.
const same = (f, o) => iso(f['Date']) === o.date && String(f['Item']) === o.item && (num(f['Calories']) || 0) === (o.kcal || 0) && (num(f['Protein (g)']) || 0) === (o.protein || 0);
function overlay(data, ops) {
  const v = Object.assign({}, data), copy = {}, own = (k) => { if (!copy[k]) { v[k] = v[k].slice(); copy[k] = true; } return v[k]; };
  const patch = (k, i, o) => { if (i >= 0) own(k)[i] = Object.assign({}, v[k][i], o); };
  const day = (d) => v.daily.findIndex((r) => iso(r['Date']) === d);
  const find = (o) => { let b = -1; v.food.forEach((f, i) => { if (same(f, o) && (b < 0 || Math.abs((f.Row || 1e6) - o.row) <= Math.abs((v.food[b].Row || 1e6) - o.row))) b = i; }); return b; };
  ops.forEach((o) => {
    if (o.action === 'food') own('food').push({ Row: null, op: o.id, 'Date': o.date, 'Meal': o.meal, 'Item': o.item, 'Calories': o.kcal, 'Protein (g)': o.protein, 'Source': o.source, 'Notes': o.notes });
    else if (o.action === 'foodEdit') patch('food', find(o.old), { 'Calories': o.kcal, 'Protein (g)': o.protein });
    else if (o.action === 'foodDelete') { const i = find(o.old); if (i >= 0) own('food').splice(i, 1); }
    else if (o.action === 'steps') patch('daily', day(o.date), { 'Steps': o.steps });
    else if (o.action === 'weight') patch('daily', day(o.date), { 'Weight (kg)': o.weight });
    else if (o.action === 'dayType') patch('daily', day(o.date), { 'Day type': o.dayType });
    else if (o.action === 'plan') patch('plan', v.plan.findIndex((r) => r.Row === o.row && r['Exercise'] === o.exercise), { 'Used swap': o.usedSwap, 'Weight': o.weight, 'Reps': o.reps, 'Done': o.done ? 'Yes' : '', 'Date': o.done ? o.date : '' });
  });
  return v;
}

const Calc = { num, iso, utc, addDays, monday, today, sum, mean, DAY_TYPES, targets, days, thisWeek, last7, realNumbers, weighDay, periods, overlay };
root.Calc = Calc; if (typeof module !== 'undefined') module.exports = Calc;
})(typeof window !== 'undefined' ? window : globalThis);
