(function () {
  let lang = 'en';
  try { lang = localStorage.getItem('ff-lang') === 'tr' ? 'tr' : 'en'; } catch (e) {}
  const btn = document.getElementById('ff-lang');
  btn.textContent = lang === 'tr' ? 'EN' : 'TR';
  btn.addEventListener('click', () => { try { localStorage.setItem('ff-lang', lang === 'tr' ? 'en' : 'tr'); } catch (e) {} location.reload(); });
  if (lang !== 'tr') return;

  document.documentElement.lang = 'tr';
  d3.formatDefaultLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['₺', ''] });
  d3.timeFormatDefaultLocale({ dateTime: '%a %e %b %X %Y', date: '%d.%m.%Y', time: '%H:%M:%S', periods: ['', ''],
    days: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], shortDays: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
    months: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
    shortMonths: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'] });

  const T = {
    'Reports': 'Raporlar', 'Weekly': 'Haftalık', 'Monthly': 'Aylık', 'Verdict': 'Genel yorum', 'Went well': 'İyi gidenler', 'To fix': 'Düzelecekler', 'Focus next': 'Sıradaki odak',
    'Weight change': 'Kilo değişimi', 'Avg calories': 'Ort. kalori', 'Avg protein': 'Ort. protein', 'Avg steps': 'Ort. adım', 'Fat lost (from deficit)': 'Yakılan yağ (açıktan)', 'Gym sessions': 'Gym seansı',
    'Deficit ÷ 7,700 kcal per kg': 'Açık ÷ kg başına 7.700 kcal', 'Plan: 3 a week': 'Plan: haftada 3', 'Weekly bank': 'Haftalık birikim', 'kcal vs target · Mon–today': 'hedefe göre kcal · Pzt–bugün',
    'Calories vs day target (incl. steps + cardio)': 'Kalori / günün hedefi (adım + kardiyo dahil)', 'Daily deficit vs target deficit': 'Günlük açık / hedef açık', 'Steps (dashed line = 8,000)': 'Adım (kesikli çizgi = 8.000)', 'Protein (dashed line = 140 g)': 'Protein (kesikli çizgi = 140 g)', 'Monday weigh-ins': 'Pazartesi tartıları', 'Gym this week': 'Bu haftanın gym seansları', 'Week by week': 'Hafta hafta',
    'Your real numbers': 'Gerçek rakamların', 'Goal weight projected': 'Hedef kiloya tahmini tarih', 'Protein (g)': 'Protein (g)', 'g to go': 'g kaldı', '🏋️ Gym day': '🏋️ Gym günü',
    'Connect the app to your Google Sheet. You only do this once on this phone.': "Uygulamayı Google Sheet'ine bağla. Bu telefonda bir kere yapman yeterli.", 'Web app link (ends in /exec)': 'Web app linki (/exec ile biter)', 'Passcode': 'Şifre', 'Connect': 'Bağlan', 'Cancel': 'Vazgeç', 'Both are kept only on this phone.': 'İkisi de sadece bu telefonda kalır.',
    'Session': 'Seans', 'Exercise': 'Egzersiz', 'Reps': 'Tekrar', 'Week': 'Hafta', 'Bank': 'Birikim',
    'Today': 'Bugün', 'Trends': 'Gidişat', 'Food': 'Yemek', 'Log': 'Ekle',
    'Saves straight into your Google Sheet, and the page updates. You can still just tell Claude.': "Direkt Google Sheet'ine kaydedilir, sayfa da güncellenir. İstersen yine Claude'a yazabilirsin.",
    'Quick add for today:': 'Bugüne hızlı ekle:', 'Quick add for today. Anything else, tell Claude.': "Bugüne hızlı ekle. Gerisini Claude'a yaz.", 'Drinks & shakes': 'İçecekler ve shake', 'Snacks & supplements': 'Atıştırmalık ve takviye', 'Meals': 'Yemekler', '👟 Steps': '👟 Adım', 'Save steps': 'Adımı kaydet', 'Added ✓ Saved to your Google Sheet.': "Eklendi ✓ Google Sheet'e kaydedildi.",
    'Office cappuccino · 95 kcal': 'Ofis cappuccino · 95 kcal',
    "Pepe's rice box + extra chicken · 656 kcal": "Pepe's rice box + ekstra tavuk · 656 kcal",
    'Food or drink': 'Yiyecek / içecek', 'Date': 'Tarih', 'Meal': 'Öğün', 'What': 'Ne', 'Source': 'Kaynak', 'Add food': 'Ekle',
    'Steps, day type and weight': 'Adım, gün tipi ve kilo', 'Steps': 'Adım', 'Day type': 'Gün tipi', 'Weight (kg)': 'Kilo (kg)', 'Save day': 'Kaydet',
    'Workout': 'Antrenman', 'Type': 'Tür', 'Minutes': 'Dakika', 'What I did': 'Ne yaptım', 'Add workout': 'Antrenman ekle',
    'Saving…': 'Kaydediliyor…', 'Saved to your Google Sheet.': "Google Sheet'e kaydedildi.",
    "That wasn't saved. Check that Google Sheets is connected and try again, or tell Claude.": "Kaydedilemedi. Google Sheets bağlı mı bak, tekrar dene ya da Claude'a yaz.",
    "That date is outside the Daily tab (8 Dec 2026 to 31 Dec 2027). Ask Claude to add more days.": "Bu tarih Daily sekmesinde yok (8 Ara 2026 – 31 Ara 2027). Claude'dan yeni gün eklemesini iste.",
    'Today so far': 'Bugün şu ana kadar', 'Calories eaten': 'Yenen kalori', 'Target': 'Hedef', '· left': '· kalan', 'Goal': 'Hedef',
    'About': 'Yaklaşık', 'kcal burned · goal 8,000': 'kcal yakıldı · hedef 8.000', 'Net calories': 'Net kalori', 'Eaten minus steps': 'Yenen eksi adım',
    'Deficit so far': 'Şu anki açık', '~2,420 desk-day burn + steps − eaten': '~2.420 masa başı yakım + adım − yenen',
    'Workout (min)': 'Antrenman (dk)', 'Logged in the Workouts tab': 'Workouts sekmesinden',
    'Last 7 days': 'Son 7 gün', 'Avg calories a day': 'Günlük ort. kalori', 'Over': '', 'logged days': 'kayıtlı gün üzerinden',
    'Avg protein a day (g)': 'Günlük ort. protein (g)', 'Avg steps a day': 'Günlük ort. adım', 'Workouts': 'Antrenmanlar', 'Aim for 2–3 a week': 'Haftada 2–3 hedef',
    'Calories vs target': 'Kalori / hedef', "Last 14 days. The line on each bar is that day's target including steps and cardio; orange bars went over it by more than 100 kcal.": 'Son 14 gün. Çubuktaki çizgi o günün hedefi (adım ve kardiyo dahil); turuncu çubuklar hedefi 100 kcal üzerinde aşmış.',
    'Protein vs goal': 'Protein / hedef', 'Last 14 days, grams a day. The dashed line is your goal.': 'Son 14 gün, günlük gram. Kesikli çizgi hedefin.',
    'Steps vs goal': 'Adım / hedef', 'Last 14 days. The dashed line is the 8,000 daily minimum; green bars hit it.': 'Son 14 gün. Kesikli çizgi günlük 8.000 minimum; yeşil çubuklar hedefi tutturmuş.',
    'Weight': 'Kilo', 'Weekly weigh-ins, first thing in the morning.': 'Haftalık tartı, sabah ilk iş.',
    'Food on': 'Yenenler ·', 'Any of the last 14 days with food logged.': 'Son 14 günden kayıt olan herhangi bir gün.', 'Item': 'Ne',
    'Recent workouts': 'Son antrenmanlar', 'Total': 'Toplam', 'Loading…': 'Yükleniyor…',
    'Nothing logged in the last 14 days.': 'Son 14 günde kayıt yok.', 'Nothing logged yet.': 'Henüz kayıt yok.',
    'Could not load the food log.': 'Food log yüklenemedi.', 'Could not load the daily log.': 'Günlük kayıt yüklenemedi.', 'Could not load workouts.': 'Antrenmanlar yüklenemedi.',
    'No workouts logged yet. Tell Claude what you did after a session and it goes here.': "Henüz antrenman yok. Antrenmandan sonra Claude'a ne yaptığını yaz, buraya düşer.",
    'No weigh-ins yet.': 'Henüz tartı yok.',
    'Breakfast': 'Kahvaltı', 'Lunch': 'Öğle', 'Dinner': 'Akşam', 'Snack': 'Ara öğün', 'Drink': 'İçecek',
    'Official': 'Resmi', 'Label': 'Etiket', 'Estimate': 'Tahmin',
    'Weights': 'Ağırlık', 'Cardio': 'Kardiyo', 'Weights + cardio': 'Ağırlık + kardiyo', 'Sport': 'Spor', 'Long walk': 'Uzun yürüyüş', 'Other': 'Diğer',
    "What's left": 'Kalan', 'kcal ·': 'kcal ·', 'g protein to go': 'g protein daha', 'Deficit, last 7 days': 'Son 7 günün açığı',
    'kg of fat (7,700 kcal per kg) · includes today so far': 'kg yağ (kg başına 7.700 kcal) · bugün dahil', 'sıkım · 60 kcal each': 'sıkım · tanesi 60 kcal', 'Add': 'Ekle',
    '☕ White Americano · 30 kcal': '☕ White Americano · 30 kcal', '🥯 B Bagel double chicken & tomato · 490 kcal': '🥯 B Bagel çift tavuk & domates · 490 kcal',
    "🍗 Pepe's rice box + extra chicken · 656 kcal": "🍗 Pepe's rice box + ekstra tavuk · 656 kcal", '💧 Sunna collagen · 36 kcal': '💧 Sunna kolajen · 36 kcal',
    'Day by day': 'Gün gün', 'This week so far': 'Bu hafta şu ana kadar', 'kcal deficit ≈': 'kcal açık ≈', 'kg fat': 'kg yağ', 'Last 14 days, newest first. Green hit the target, orange missed it.': 'Son 14 gün, en yenisi üstte. Yeşil hedefi tutmuş, turuncu kaçırmış.',
    'Day': 'Gün', 'Deficit': 'Açık', 'Normal': 'Normal', 'Light': 'Hafif', 'Gym': 'Gym', 'Normal · so far': 'Normal · şu ana kadar', 'Light · so far': 'Hafif · şu ana kadar', 'Gym · so far': 'Gym · şu ana kadar', 'Free': 'Serbest', 'Free · so far': 'Serbest · şu ana kadar', 'Workout plan': 'Antrenman planı',
    "This week's sessions. Pick any day, swipe to switch. Fill in what you did and tap Save.": 'Bu haftanın seansları. İstediğin gün yap, kaydırarak geç. Yaptığını yaz, Kaydet\'e bas.',
    "That wasn't saved. Check that Google Sheets is connected and try again, or tell Claude.": "Kaydedilemedi. Google Sheets bağlı mı bak, tekrar dene ya da Claude'a yaz.", '/ 8,000': '/ 8.000'
  };
  const RX = [
    [/^One weigh-in so far: (.+) kg on (.+)\. The trend line appears after your next weigh-in\.$/, 'Şimdilik tek tartı: $2, $1 kg. Grafik bir sonraki tartıdan sonra çıkacak.'],
    [/ steps(?= \/|$)/, ' adım']
  ];
  const PH = { 'e.g. Greek yoghurt 200 g': 'ör. Yunan yoğurdu 200 g', 'e.g. chest and back': 'ör. göğüs ve sırt' };

  function fix(node) {
    const p = node.parentNode; if (!p || /^(OPTION|SCRIPT|STYLE)$/.test(p.nodeName)) return;
    const raw = node.nodeValue, key = raw.trim(); if (!key) return;
    let out = null;
    if (Object.prototype.hasOwnProperty.call(T, key)) out = raw.replace(key, T[key]);
    else { let s = raw; RX.forEach(([re, to]) => { s = s.replace(re, to); }); if (s !== raw) out = s; }
    if (out != null && out !== raw) node.nodeValue = out;
  }
  function walk(root) {
    if (root.nodeType === 3) { fix(root); return; }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const list = [];
    while ((n = w.nextNode())) list.push(n); list.forEach(fix);
  }

  const lead = document.getElementById('ff-takeaway');
  if (lead) {
    const b = (k) => lead.querySelector('[data-draw="' + k + '"]');
    const parts = [b('t-day'), ': ', b('t-cal'), ' / ', b('t-target'), ' kcal yedin, protein ', b('t-pro'), ' / ', b('t-pgoal'), ' g.'];
    lead.replaceChildren(...parts.map((x) => (typeof x === 'string' ? document.createTextNode(x) : x)));
  }
  document.querySelectorAll('input[placeholder]').forEach((i) => { if (PH[i.placeholder]) i.placeholder = PH[i.placeholder]; });
  walk(document.body);
  new MutationObserver((ms) => ms.forEach((m) => {
    if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(walk);
  })).observe(document.body, { childList: true, characterData: true, subtree: true });
})();
