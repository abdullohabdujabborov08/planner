// Sport agenti ekrani (#sport): bu haftaning zal kunlari, kreatin seriyasi, zal qolib ketsa köçiriş taklifi,
// mashq yoziş, og'irlik ösişi (mini grafik), oxirgi maşğulotlar va Hevy'dan fayl yuklaş.
// app.js dagi api(), toast(), esc(), go(), confirmAsk(), SCREENS dan foydalanadi. Server: action 'sport' (op: ...).
(function () {
  const el = (id) => document.getElementById(id);
  const DAYS = ['Du', 'Se', 'Ço', 'Pa', 'Ju', 'Şa', 'Ya'];
  let data = null;

  const kg = (n) => (Math.round(Number(n) * 10) / 10).toString().replace('.', ',') + ' kg';
  const thousands = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const dayText = (ymd) => {
    const [y, m, d] = ymd.split('-').map(Number);
    const t = new Date(); const td = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    const diff = Math.round((new Date(y, m - 1, d) - td) / 86400000);
    if (diff === 0) return 'Bugun';
    if (diff === -1) return 'Keça';
    if (diff === 1) return 'Ertaga';
    return d + '-' + MONTHS[m - 1];
  };

  function buildUi() {
    if (el('screen-sport')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-sport';
    sec.className = 'screen hidden sport';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="spBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Sport agenti</span>' +
      '<button id="spRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="sp-week">' +
      '<div class="sp-week-top"><span class="fin-cap">Bu hafta</span><b id="spWeekCount">—</b></div>' +
      '<div id="spDays" class="sp-days"></div>' +
      '<div class="sp-cr"><div><small>Kreatin</small><b id="spCr">—</b></div><button id="spCrBtn" class="btn-ghost sm" type="button">💊 Bugun içdim</button></div>' +
      '</div>' +
      '<div id="spMiss" class="sp-miss hidden"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-sparkles"/></svg>Oxirgi maşğulot tahlili</h2><div id="spAn" class="sp-an"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-target"/></svg>Tana ölçamlari</h2><div id="spBody" class="sp-body"></div>' +
      '<form id="spBodyForm" class="fin-form" autocomplete="off"><div id="spBodyFields" class="sp-bfields"></div>' +
      '<small id="spBodyHint" class="hint"></small>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Ölçamni saqlaş</span></button></form>' +
      '<details class="sp-manual"><summary>Mashqni qölda yoziş (ixtiyoriy)</summary>' +
      '<form id="spForm" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Bugungi mashqlar</span><input id="spText" maxlength="300" placeholder="jim 55 kg 4x7, tyaga 50x10x3"></label>' +
      '<small class="hint">Og\'irlik kg, setlar × takror. «50x10x3» — 50 kg, 10 tadan, 3 set.</small>' +
      '<div class="row"><button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Yoziş</span></button>' +
      '<button id="spMark" class="btn-ghost" type="button"><svg class="i"><use href="#i-check"/></svg><span>Zalga bordim</span></button></div>' +
      '</form></details>' +
      '<h2 class="section"><svg class="i"><use href="#i-arrow"/></svg>Og\'irlik ösişi (90 kun)</h2><div id="spProg" class="sp-prog"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-clock"/></svg>Oxirgi maşğulotlar</h2><div id="spList" class="fin-list"></div>' +
      '<div class="install sp-hevy"><b><svg class="i"><use href="#i-download"/></svg>Hevy\'dan olib keliş</b>' +
      '<span>Hevy ilovasida: Profil → Settings → Export &amp; Import Data → Export workouts. Kelgan CSV faylni şu yerga yuklang — takrorlari özi taşlanadi.</span>' +
      '<label class="btn-ghost sp-file"><input id="spFile" type="file" accept=".csv,.json,.txt,text/csv,application/json"><span>Fayl tanlaş</span></label>' +
      '<button id="spSync" class="btn-ghost hidden" type="button"><svg class="i"><use href="#i-refresh"/></svg><span>Hevy bilan sinxronlaş</span></button>' +
      '<small id="spHevyInfo" class="hint"></small></div>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('sport') < 0) SCREENS.push('sport');

    el('spBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('spRefresh').onclick = () => load();
    el('spForm').onsubmit = add;
    el('spBodyForm').onsubmit = saveBody;
    el('spMark').onclick = () => add(null, true);
    el('spCrBtn').onclick = creatine;
    el('spFile').onchange = importFile;
    el('spSync').onclick = sync;
  }

  async function load() {
    buildUi();
    try {
      const r = await api('sport', { op: 'overview' });
      if (!r || !r.ok) { el('spWeekCount').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r;
      render();
    } catch (e) { el('spWeekCount').textContent = 'Internet yöq'; }
  }

  function render() {
    const today = ymd(new Date());
    el('spWeekCount').textContent = 'Zal ' + data.done + ' / ' + Math.max(data.planned, data.done);
    el('spDays').innerHTML = data.week.map((d, i) => {
      const st = d.done ? 'done' : d.planned ? (d.date < today ? 'miss' : 'plan') : 'rest';
      const t = d.done ? '✓' : d.planned ? (d.date < today ? '✕' : d.at || '•') : '·';
      return '<div class="sp-day ' + st + (d.date === today ? ' now' : '') + '"><small>' + DAYS[i] + '</small><b>' + esc(t) + '</b></div>';
    }).join('');
    const cr = data.creatine;
    el('spCr').textContent = cr.tracked ? cr.streak + ' kun ketma-ket' : 'Hali belgilanmagan';
    el('spCrBtn').disabled = !!cr.todayDone;
    el('spCrBtn').textContent = cr.todayDone ? '✓ Bugun içildi' : '💊 Bugun içdim';

    const m = data.missed;
    const box = el('spMiss');
    if (m) {
      box.classList.remove('hidden');
      box.innerHTML = '<b>🏋 Bugun zal qoldi</b>' + (m.to ? '<span>' + esc(dayText(m.to)) + ' ' + esc(m.at) + ' ga köçiraymi?' + (m.clash && m.clash.length ? ' Şu vaqtda: ' + esc(m.clash.join(', ')) : '') + '</span><button id="spMove" class="btn-accent sm" type="button">Ha, köçir</button>' : '<span>Ertaga va indin ham zal bor — keyingisini qoldirmang.</span>');
      if (m.to) el('spMove').onclick = () => move(m);
    } else box.classList.add('hidden');

    renderAnalysis();
    renderBody();
    el('spProg').innerHTML = data.progress.length ? data.progress.map((p) => {
      const cls = p.delta > 0 ? 'up' : p.delta < 0 ? 'down' : '';
      return '<div class="sp-ex"><div class="sp-ex-main"><b>' + esc(p.name) + '</b><small>' + p.count + ' marta · eng oğiri ' + kg(p.best) + '</small></div>' +
        spark(p.points) + '<div class="sp-ex-num"><b>' + kg(p.last) + '</b><small class="' + cls + '">' + (p.count > 1 ? (p.delta > 0 ? '+' : '') + kg(p.delta) : 'yangi') + '</small></div></div>';
    }).join('') : '<p class="empty">Hali ma\'lumot yöq. Mashq yozing yoki Hevy faylini yuklang.</p>';

    el('spList').innerHTML = data.workouts.length ? data.workouts.map((w) =>
      '<div class="fin-row sp-w"><div class="fin-row-main"><b>' + esc(w.title || 'Zal') + '</b>' +
      '<small>' + esc(dayText(w.date)) + ' · ' + (w.source === 'hevy' ? 'Hevy' : w.source === 'chat' ? 'suhbat' : 'ilova') + (w.sets ? ' · ' + w.sets + ' set · ' + thousands(w.volume) + ' kg' : '') + '</small>' +
      (w.exercises && w.exercises.length ? '<small class="sp-w-ex">' + w.exercises.map((e) => esc(e.name) + (e.top ? ' ' + kg(e.top) : '') + ' × ' + e.reps + (e.sets > 1 ? ' × ' + e.sets : '')).join(' · ') + '</small>' : '') +
      '</div><button class="icon-btn sm" data-del="' + esc(w.id) + '" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>').join('')
      : '<p class="empty">Maşğulotlar hali yöq.</p>';
    el('spList').querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => del(b.dataset.del); });

    el('spSync').classList.toggle('hidden', !data.hevyKey);
    el('spHevyInfo').textContent = data.hevyKey ? 'Hevy kaliti ulangan: har 3 soatda özi yangilanadi.' : 'Hevy API faqat Pro obunada beriladi, şuning uçun hozircha fayl orqali. Fayl yuklangaç, tahlil Telegram\'ga özi keladi.';
  }

  const num = (n) => String(n).replace('.', ',');
  const sgn = (n) => (n > 0 ? '+' : '') + num(n);

  function renderAnalysis() {
    const a = data.analysis;
    el('spAn').innerHTML = a ? '<div class="sp-an-card"><b>' + esc(a.title) + '</b><small>' + esc(dayText(a.date)) + '</small>' +
      '<div class="sp-an-nums"><div><small>Vaqt</small><b>' + (a.dur ? a.dur + ' daq' : '—') + '</b></div><div><small>Set</small><b>' + a.sets + '</b></div>' +
      '<div><small>Hajm</small><b>' + thousands(a.volume) + '\u00a0kg</b>' + (a.pct != null ? '<small class="' + (a.pct > 0 ? 'up' : a.pct < 0 ? 'down' : '') + '">' + (a.pct > 0 ? '+' : '') + a.pct + '%</small>' : '') + '</div></div>' +
      a.lifts.slice(0, 4).map((l) => '<div class="sp-an-lift"><span>' + esc(l.name) + '</span><b>' + kg(l.top) + (l.delta ? ' <small class="' + (l.delta > 0 ? 'up' : 'down') + '">' + sgn(l.delta) + '</small>' : '') + (l.pr ? ' 🔥' : '') + '</b></div>').join('') + '</div>'
      : '<p class="empty">Tahlil uçun Hevy ma\'lumoti kerak. Pastdagi «Hevy\'dan olib keliş» orqali eksport faylini yuklang.</p>';
  }

  function renderBody() {
    const list = data.body || [];
    el('spBody').innerHTML = list.length ? list.map((x) =>
      '<div class="sp-bi"><div class="sp-bi-main"><b>' + esc(x.label) + '</b><small>' + esc(dayText(x.date)) + '</small></div>' + spark(x.points.map((p) => ({ w: p.v }))) +
      '<div class="sp-ex-num"><b>' + num(x.value) + '\u00a0' + x.unit + '</b><small class="' + (x.week > 0 ? 'up' : x.week < 0 ? 'down' : '') + '">' +
      (x.week != null ? 'hafta ' + sgn(x.week) : 'hafta —') + (x.month != null ? ' · oy ' + sgn(x.month) : '') + '</small></div></div>').join('')
      : '<p class="empty">Ölçamlar hali yöq. Vazn, bo\'y, yelka kengligi kabilarni kiriting — hafta va oy özgarişi hisoblanadi.</p>';
    const cur = {}; list.forEach((x) => { cur[x.kind] = x.value; });
    el('spBodyFields').innerHTML = (data.bodyKinds || []).map((k) => '<label><span class="lb">' + esc(k.label) + ' (' + k.unit + ')</span><input data-k="' + k.kind + '" inputmode="decimal" placeholder="' + (cur[k.kind] != null ? num(cur[k.kind]) : '—') + '"></label>').join('');
    const age = data.weightAge;
    el('spBodyHint').textContent = age == null ? 'Haftada bir marta (masalan yakşanba) vaznni yozib boring.' : age >= 7 ? '⚠️ Vazn ' + age + ' kundan beri yozilmagan.' : 'Oxirgi vazn ' + (age === 0 ? 'bugun' : age + ' kun oldin') + ' yozilgan. Böş qoldirilganlar özgarmaydi.';
  }

  async function saveBody(e) {
    e.preventDefault();
    const items = [...el('spBodyFields').querySelectorAll('input')].map((i) => ({ kind: i.dataset.k, value: Number(String(i.value).replace(',', '.')) })).filter((x) => x.value > 0);
    if (!items.length) { toast('Kamida bitta ölçam kiriting'); return; }
    try {
      const r = await api('sport', { op: 'bodyAdd', items });
      if (!r.ok) { toast(r.error || 'Saqlanmadi'); return; }
      toast('⚖️ Saqlandi: ' + r.saved.length + ' ta ölçam');
      if (typeof haptic === 'function') haptic('success');
      load();
    } catch (ex) { toast('Internet yöq'); }
  }

  /** Mini grafik: maşğulotlardagi eng oğir iş seti */
  function spark(pts) {
    if (!pts || pts.length < 2) return '<i class="sp-spark"></i>';
    const W = 72, H = 26, ws = pts.map((p) => p.w), lo = Math.min(...ws), hi = Math.max(...ws), span = hi - lo || 1;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + (i * W / (pts.length - 1)).toFixed(1) + ' ' + (H - 3 - (p.w - lo) / span * (H - 6)).toFixed(1)).join(' ');
    return '<svg class="sp-spark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  async function add(e, mark) {
    if (e) e.preventDefault();
    const text = el('spText').value.trim();
    if (!mark && !text) { toast('Mashqni yozing'); return; }
    try {
      const r = await api('sport', { op: 'add', text, mark: !!mark });
      if (!r.ok) { toast(r.error || 'Yozilmadi'); return; }
      el('spText').value = '';
      toast(r.text.split('\n').slice(0, 3).join(' '));
      if (typeof haptic === 'function') haptic('success');
      load();
    } catch (ex) { toast('Internet yöq'); }
  }

  async function creatine() {
    try { const r = await api('sport', { op: 'creatine' }); if (r.ok) { toast('💊 Seriya: ' + r.creatine.streak + ' kun'); load(); } else toast(r.error || 'Bölmadi'); }
    catch (e) { toast('Internet yöq'); }
  }

  async function move(m) {
    try { const r = await api('sport', { op: 'move', date: m.to, at: m.at, dur: m.dur }); toast(r.ok ? r.text : r.error || 'Bölmadi'); if (r.ok) load(); }
    catch (e) { toast('Internet yöq'); }
  }

  function del(id) {
    confirmAsk('Bu maşğulot öçirilsinmi?', async () => {
      try { const r = await api('sport', { op: 'delete', id }); toast(r.ok ? 'Öçirildi' : r.error || 'Bölmadi'); load(); }
      catch (e) { toast('Internet yöq'); }
    });
  }

  async function sync() {
    try { const r = await api('sport', { op: 'sync' }); toast(r.ok ? 'Hevy: ' + r.added + ' ta yangi' : r.error || 'Bölmadi'); if (r.ok) load(); }
    catch (e) { toast('Internet yöq'); }
  }

  // ---------- Hevy faylini öqiş (CSV yoki JSON) → Hevy API körinişidagi röyxat ----------

  /** Qöştirnoqli CSV qatorlari (vergul yoki nuqta-vergul / tab) */
  function parseCsv(text) {
    const first = text.split('\n')[0];
    const sep = first.split('\t').length > first.split(',').length ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }

  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  /** «14 Dec 2026, 08:20» yoki ISO → ISO (telefon vaqt zonasida) */
  function toIso(s) {
    s = String(s || '').trim();
    const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (m && MON[m[2].toLowerCase()] != null) return new Date(+m[3], MON[m[2].toLowerCase()], +m[1], +m[4], +m[5]).toISOString();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (iso && !/Z|[+-]\d{2}:?\d{2}$/.test(s)) return new Date(+iso[1], +iso[2] - 1, +iso[3], +iso[4], +iso[5]).toISOString();
    const t = Date.parse(s);
    return isFinite(t) ? new Date(t).toISOString() : null;
  }

  function fromCsv(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) return [];
    const h = rows[0].map((x) => x.trim().toLowerCase());
    const col = (n) => h.indexOf(n);
    const iT = col('title'), iS = col('start_time'), iE = col('end_time'), iX = col('exercise_title'), iY = col('set_type'), iKg = col('weight_kg'), iLb = col('weight_lbs'), iR = col('reps');
    if (iS < 0 || iX < 0 || iR < 0) throw new Error('Bu Hevy fayli emas (start_time, exercise_title, reps ustunlari yöq)');
    const map = new Map();
    for (const r of rows.slice(1)) {
      const start = toIso(r[iS]);
      if (!start) continue;
      const key = start + '|' + (iT >= 0 ? r[iT] : '');
      if (!map.has(key)) map.set(key, { id: 'csv:' + start, title: iT >= 0 ? r[iT] : 'Hevy', start_time: start, end_time: iE >= 0 ? toIso(r[iE]) : null, exercises: [] });
      const w = map.get(key);
      const name = String(r[iX] || '').trim();
      if (!name) continue;
      let ex = w.exercises[w.exercises.length - 1];
      if (!ex || ex.title !== name) { ex = { title: name, sets: [] }; w.exercises.push(ex); }
      const kgv = iKg >= 0 && r[iKg] !== '' ? Number(String(r[iKg]).replace(',', '.')) : iLb >= 0 && r[iLb] !== '' ? Number(String(r[iLb]).replace(',', '.')) * 0.4536 : 0;
      ex.sets.push({ type: iY >= 0 ? String(r[iY]).trim().toLowerCase() : 'normal', weight_kg: isFinite(kgv) ? kgv : 0, reps: Number(r[iR]) || 0 });
    }
    return [...map.values()];
  }

  async function importFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const info = el('spHevyInfo');
    try {
      const text = await f.text();
      let list;
      if (/^\s*[[{]/.test(text)) { const j = JSON.parse(text); list = Array.isArray(j) ? j : j.workouts || []; }
      else list = fromCsv(text);
      if (!list.length) { toast('Faylda maşğulot topilmadi'); return; }
      let added = 0, dup = 0;
      for (let i = 0; i < list.length; i += 40) {
        info.textContent = 'Yuklanmoqda… ' + Math.min(i + 40, list.length) + ' / ' + list.length;
        const r = await api('sport', { op: 'import', workouts: list.slice(i, i + 40) });
        if (!r.ok) throw new Error(r.error || 'Yuklab bölmadi');
        added += r.added; dup += r.dup;
      }
      toast('Hevy: ' + added + ' ta yangi');
      await load();
      info.textContent = '✅ ' + added + ' ta yangi maşğulot' + (dup ? ', ' + dup + ' tasi oldin bor edi' : '') + '.';
    } catch (ex) { info.textContent = '⚠️ ' + ex.message; }
  }

  window.loadSport = load;
  buildUi();
  if (location.hash === '#sport' && (IN_TELEGRAM || getToken())) go('sport', false);
})();
