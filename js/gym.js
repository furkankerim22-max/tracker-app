/* Gym rules: last time, aims, whether an aim was hit, and the next aim. Works on the rows of the Plan tab. */
(function (root) {
const text = (v) => (v == null ? '' : String(v));
const ft = { text };
function Gym(plan, week, words) {
  const L = words;
  const rowsNow = () => plan.filter((r) => r['Week'] === week);
  const isDone = (r) => /^(yes|true|✓|y)$/i.test(ft.text(r['Done']).trim());
  // The most recent result for the same exercise in ANY session (earlier this week included), by the date it was done.
  const exKey = (n) => ft.text(n).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/s$/, '');
  const doneAt = (x) => { const v = ft.text(x['Date']).trim(); if (/^\d{4,6}(\.\d+)?$/.test(v)) return Number(v); const t = Date.parse(v); return isNaN(t) ? 0 : t / 864e5 + 25569; };
  // Aims for whichever version is in use: the swap has its own (Plan O/P).
  const aimsFor = (r, used) => used ? { w: ft.text(r['Swap aim weight']).trim(), r: ft.text(r['Swap aim reps']).trim() } : { w: ft.text(r['Aim weight']).trim(), r: ft.text(r['Aim reps']).trim() };
  function lastTime(r, name) {
    const d = { data: plan }; const key = exKey(name || ft.text(r['Used swap']).trim() || r['Exercise']); const me = doneAt(r) || 1e9;
    const prev = d.data.filter((x) => x !== r && x.Row !== r.Row && exKey(ft.text(x['Used swap']).trim() || x['Exercise']) === key && isDone(x) && (ft.text(x['Weight']) || ft.text(x['Reps'])) && doneAt(x) <= me);
    if (!prev.length) return null;
    prev.sort((a, b) => doneAt(a) - doneAt(b) || (a.Row || 0) - (b.Row || 0));
    const p = prev[prev.length - 1]; const w = ft.text(p['Weight']).trim(); const rp = ft.text(p['Reps']).trim();
    return { w, rp, label: (w ? (isNaN(Number(w)) ? w : w + ' kg') : '') + (w && rp ? ' · ' : '') + rp };
  }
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
  // The weight one tap of + or - moves to: the next weight that machine really has, judged from what was logged on it.
  const STACK_B = [4.5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59, 64, 68, 73, 77, 82, 86, 91];
  function stepWeight(name, cur, dir) {
    cur = Number(cur); if (!(cur > 0)) return dir > 0 ? '1' : '';
    const k = exKey(name), seen = [], add = (w) => nums(w).forEach((x) => { const v = Number(x); if (v > 0) seen.push(v); });
    plan.forEach((r) => { const u = ft.text(r['Used swap']).trim(); if (exKey(u || ft.text(r['Exercise'])) === k && isDone(r)) add(r['Weight']); });
    const fits = (l) => seen.every((v) => l.includes(v)); let list;
    if (isCable2(name)) list = CABLE2;
    else if (isCable(name) && !(/\bDB\b|dumbbell/i.test(name) && !CABLE.includes(cur))) list = CABLE;
    else if (/dumbbell|\bDB\b|hammer|lateral raises|goblet|kettlebell|swing|carry|lunge|ball|twist/i.test(name) && !/machine/i.test(name)) list = range(1, 8, 1).concat(range(10, 60, 2));
    else if (/smith/i.test(name)) return String(Math.round(Math.max(5, cur + 5 * dir) * 10) / 10);
    else { const a = fits(CABLE2), b = fits(STACK_B); list = a && !b ? CABLE2 : b && !a ? STACK_B : a ? [...new Set(CABLE2.concat(STACK_B))].sort((x, y) => x - y) : null; }
    if (!list) return String(Math.max(1, Math.round((cur + dir) * 10) / 10));
    const nx = dir > 0 ? list.find((v) => v > cur + .05) : list.filter((v) => v < cur - .05).pop();
    return String(nx == null ? cur : nx);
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
  return { rows: rowsNow(), isDone, aimsFor, lastTime, nums, fmtW, kindOf, range, weightOpts, stepWeight, rowedMin, aimStatus, nextAim, sessDone, exKey, doneAt };
}
root.Gym = Gym; if (typeof module !== 'undefined') module.exports = Gym;
})(typeof window !== 'undefined' ? window : globalThis);
