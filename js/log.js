/* Log tab and the day-type pill: everything here saves to the Google Sheet. */
(function () {
  const show = (id, text) => { document.querySelectorAll('#ff-saving, #ff-saved, #ff-failed').forEach((p) => { p.hidden = p.id !== id; }); if (text) document.getElementById(id).textContent = text; };
  const lock = (on) => document.querySelectorAll('#ff-log button').forEach((b) => { b.disabled = on; });
  async function run(jobs) {
    show('ff-saving'); lock(true);
    try { for (const j of jobs) await api.save(j); show('ff-saved'); return true; }
    catch (e) { show('ff-failed', (document.documentElement.lang === 'tr' ? 'Kaydedilemedi: ' : 'Not saved: ') + e.message); return false; }
    finally { lock(false); dash.refresh(); }
  }
  const food = (meal, item, kcal, protein, source, notes) => ({ action: 'food', date: ft.today(), meal, item, kcal, protein, source, notes: notes || 'Logged from the app' });

  const QUICK = {
    amer: () => [food('Drink', 'Office white americano (Franke A600)', 30, 2, 'Estimate')],
    ufit: () => [food('Drink', 'UFIT High Protein Milkshake Chocolate 330 ml', 182, 30, 'Label')],
    ufit5: () => [food('Drink', 'UFIT High Protein Milkshake Chocolate 500 ml (new recipe)', 295, 50, 'Label')],
    arlas: () => [food('Drink', 'Arla Protein Chocolate shake 482 ml', 246, 26, 'Label')],
    hblack: () => [food('Breakfast', 'Huel Black Edition Strawberry Banana 500 ml', 400, 35, 'Label')],
    arlay: () => [food('Snack', 'Arla Protein Peach & Raspberry yoghurt pouch 200 g', 140, 20, 'Label')],
    coll: () => [food('Drink', 'Sunna halal collagen, 1 scoop with water', 36, 10, 'Label')],
    mvan: () => [food('Snack', 'Müller x Myprotein Vanilla yogurt 210 g', 145, 20.4, 'Label')],
    mpud: () => [food('Snack', 'Müller x Myprotein Chocolate pudding 200 g', 172, 20, 'Label')],
    bagel: () => [food('Lunch', 'B Bagel double chicken & tomato bagel (no cheese)', 490, 48, 'Estimate')],
    pepes: () => [food('Dinner', "Pepe's Chick 'N' Rice", 556, 31.2, 'Official'), food('Dinner', "Pepe's extra chicken", 100, 22, 'Official')]
  };
  document.querySelectorAll('#ff-quick .ff-q').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.q !== 'ck') { run(QUICK[b.dataset.q]()); return; }
    const inp = document.getElementById('ff-ck-n'), n = Math.round(Number(inp.value));
    if (!(n >= 1 && n <= 60)) { inp.focus(); return; }
    if (await run([food('Dinner', 'Etli çiğ köfte, ' + n + ' sıkım', n * 60, Math.round(n * 2.5 * 10) / 10, 'Estimate', n + ' sıkım × ~60 kcal / ~2.5 g protein (~30 g each, Adıyaman usulü with oil, ~195 kcal/100 g) · logged from the app')])) inp.value = '';
  }));

  const f = document.getElementById('ff-f-day'), date = f.elements.namedItem('date'), steps = f.elements.namedItem('steps');
  date.value = ft.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !steps.value) date.value = ft.today(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!date.value || steps.value === '') return;
    if (await run([{ action: 'steps', date: date.value, steps: Number(steps.value) }])) { steps.value = ''; date.value = ft.today(); }
  });

  const dt = document.getElementById('ff-dt');
  dt.addEventListener('change', async () => {
    dt.disabled = true;
    try { await api.save({ action: 'dayType', date: ft.today(), dayType: dt.value }); }
    catch (e) { alert(e.message); }
    dt.disabled = false; dt.blur(); dash.refresh();
  });
})();

/* The arrow above Today: it flies as protein and steps fill up, and lands when both goals are met. */
(function () {
  dash.draw('arrow', (el) => {
    const l = dash.data('latest'), g = dash.data('goals'), r = l.status === 'ok' && l.data[0], goal = g.status === 'ok' && g.data[0] && g.data[0].protein;
    const today = r && r.date === ft.today();
    const p = today && goal ? (Math.min(1, (r.protein || 0) / goal) + Math.min(1, (r.steps || 0) / 8000)) / 2 : 0;
    el.style.setProperty('--fly', p.toFixed(3)); el.classList.toggle('hit', p >= 1);
    el.setAttribute('aria-label', Math.round(p * 100) + '%');
  });
})();

/* Tabs */
(function () {
  const panels = document.querySelectorAll('.ff-panel'), tabs = document.querySelectorAll('.ff-tab'), sc = document.querySelector('.ff');
  function go(name) {
    panels.forEach((p) => p.classList.toggle('ff-off', p.dataset.tab !== name));
    tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.go === name ? 'true' : 'false'));
    sc.scrollTop = 0;
  }
  tabs.forEach((t) => t.addEventListener('click', () => go(t.dataset.go)));
  go('today');
  const food = document.getElementById('ff-food'); let sx = null, sy = null;
  food.addEventListener('touchstart', (e) => { if (e.target.closest('select, button')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  food.addEventListener('touchend', (e) => {
    if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const b = document.getElementById(dx > 0 ? 'ff-food-prev' : 'ff-food-next'); if (!b.disabled) b.click();
  }, { passive: true });
})();
