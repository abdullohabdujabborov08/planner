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
      '<div id="spGo" class="sp-go"><div class="sp-go-txt"><b>🏋 Maşğulot</b><small id="spGoHint">Har töplamdan keyin bitta bosiş — dam taymeri</small></div>' +
      '<button id="spGoBtn" class="btn-accent" type="button">Boşlaş</button></div>' +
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
    el('spGoBtn').onclick = openRun;
  }

  async function load() {
    buildUi();
    flushPending();
    renderGo();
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
    renderGo();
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

  // ---------- Maşğulot rejimi: dam taymeri (Hevy'siz) ----------
  // Holat localStorage'da: ilova yopilib qayta oçilsa ham davom etadi. Vaqt Date.now()dan hisoblanadi (fonda ham aniq).
  const RUN_KEY = 'sp_run', REST_KEY = 'sp_rest', PEND_KEY = 'sp_pend';
  const RESTS = [60, 90, 120, 180];
  let tickT = null, wake = null, actx = null;

  const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const runState = () => readJson(RUN_KEY, null);
  const saveRun = (st) => (st ? localStorage.setItem(RUN_KEY, JSON.stringify(st)) : localStorage.removeItem(RUN_KEY));
  const restSec = () => { const v = Number(localStorage.getItem(REST_KEY)); return RESTS.includes(v) ? v : 90; };
  const clock = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };

  function renderGo() {
    if (!el('spGo')) return;
    const st = runState();
    const today = data && data.week ? data.week.find((d) => d.date === ymd(new Date())) : null;
    el('spGo').classList.toggle('today', !!(today && today.planned && !today.done) || !!st);
    el('spGoBtn').textContent = st ? 'Davom etiş' : 'Boşlaş';
    el('spGoHint').textContent = st ? 'Davom etmoqda · ' + clock(Date.now() - st.start) + ' · ' + st.sets + " ta töplam"
      : today && today.planned && !today.done ? "Bugun zal kuni. Har töplamdan keyin bitta bosiş — dam taymeri" : "Har töplamdan keyin bitta bosiş — dam taymeri";
  }

  function buildRun() {
    if (el('spRun')) return;
    const d = document.createElement('div');
    d.id = 'spRun';
    d.className = 'sp-run hidden';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', 'Maşğulot');
    d.innerHTML =
      '<header class="sp-run-bar"><button id="spRunMin" class="icon-btn" aria-label="Kiçraytiriş" title="Kiçraytiriş"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Maşğulot</span><span id="spRunTotal" class="sp-run-total">0:00</span></header>' +
      '<div class="sp-run-body">' +
      '<div class="sp-run-sets"><b id="spRunSets">0</b><small>töplam</small></div>' +
      '<div id="spRest" class="sp-rest"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="bg" cx="60" cy="60" r="52"/><circle id="spRestArc" class="fg" cx="60" cy="60" r="52"/></svg>' +
      '<div class="sp-rest-txt"><b id="spRestTime">—</b><small id="spRestLbl">Birinçi töplamdan keyin bosing</small></div></div>' +
      '<div id="spRestAdj" class="sp-rest-adj hidden"><button id="spRestMinus" class="btn-ghost sm" type="button">−15 s</button><button id="spRestSkip" class="btn-ghost sm" type="button">Ötkazib yuboriş</button><button id="spRestPlus" class="btn-ghost sm" type="button">+15 s</button></div>' +
      '<button id="spSetDone" class="btn-accent sp-set-done" type="button"><svg class="i"><use href="#i-check"/></svg><span>Töplam tugadi</span></button>' +
      '<div class="sp-rest-pick" role="radiogroup" aria-label="Dam vaqti">' + RESTS.map((r) => '<button type="button" role="radio" data-r="' + r + '">' + (r < 120 ? r + ' s' : (r / 60) + ' daq') + '</button>').join('') + '</div>' +
      '<button id="spSetUndo" class="sp-undo" type="button">Oxirgi töplamni bekor qiliş</button>' +
      '</div>' +
      '<button id="spFinish" class="btn-ghost sp-finish" type="button">Maşğulotni tugatiş</button>';
    document.body.appendChild(d);
    el('spRunMin').onclick = closeRun;
    el('spSetDone').onclick = setDone;
    el('spSetUndo').onclick = setUndo;
    el('spRestMinus').onclick = () => adjRest(-15);
    el('spRestPlus').onclick = () => adjRest(15);
    el('spRestSkip').onclick = () => { const st = runState(); if (st) { st.restEnd = null; saveRun(st); tick(); } };
    d.querySelectorAll('.sp-rest-pick button').forEach((b) => { b.onclick = () => pickRest(Number(b.dataset.r)); });
    el('spFinish').onclick = finishRun;
    document.addEventListener('visibilitychange', () => { if (!document.hidden && runState()) { keepAwake(); tick(); } });
  }

  function unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { actx = null; }
  }

  /** Dam tugadi: qisqa tovuş (3 marta) va titraş */
  function alertRestEnd() {
    try {
      if (actx) {
        [0, 0.28, 0.56].forEach((t, i) => {
          const o = actx.createOscillator(), g = actx.createGain();
          o.frequency.value = i === 2 ? 1175 : 880;
          g.gain.setValueAtTime(0.0001, actx.currentTime + t);
          g.gain.exponentialRampToValueAtTime(0.35, actx.currentTime + t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + 0.2);
          o.connect(g).connect(actx.destination);
          o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.22);
        });
      }
    } catch (e) { /* tovuş yöq — titraş yetadi */ }
    if (IN_TELEGRAM && tg.HapticFeedback) { tg.HapticFeedback.notificationOccurred('success'); setTimeout(() => tg.HapticFeedback.notificationOccurred('warning'), 350); }
    else if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
  }

  async function keepAwake() {
    if (!navigator.wakeLock || wake || document.hidden) return;
    try {
      const w = await navigator.wakeLock.request('screen');
      if (!runState()) { w.release().catch(() => {}); return; }
      wake = w;
      w.addEventListener('release', () => { if (wake === w) wake = null; });
    } catch (e) { /* ruxsat yöq yoki quvvat tejaş rejimi */ }
  }
  function letSleep() { const w = wake; wake = null; if (w) w.release().catch(() => {}); }

  function openRun() {
    buildRun();
    unlockAudio();
    let st = runState();
    if (!st) { st = { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), start: Date.now(), sets: 0, restEnd: null, restLen: restSec(), alerted: false }; saveRun(st); }
    el('spRun').classList.remove('hidden');
    document.body.classList.add('sp-running');
    keepAwake();
    tick();
    clearInterval(tickT);
    tickT = setInterval(tick, 250);
  }

  function closeRun() {
    el('spRun').classList.add('hidden');
    document.body.classList.remove('sp-running');
    clearInterval(tickT); tickT = null;
    renderGo();
  }

  function tick() {
    const st = runState();
    if (!st || !el('spRun')) return;
    const now = Date.now();
    el('spRunTotal').textContent = clock(now - st.start);
    el('spRunSets').textContent = st.sets;
    el('spRun').querySelectorAll('.sp-rest-pick button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.r) === restSec())));
    const arc = el('spRestArc'), C = 2 * Math.PI * 52;
    arc.style.strokeDasharray = C;
    if (st.restEnd) {
      const left = st.restEnd - now;
      if (left <= 0) {
        if (!st.alerted) { st.alerted = true; saveRun(st); alertRestEnd(); }
        el('spRest').className = 'sp-rest ready';
        el('spRestTime').textContent = '0:00';
        el('spRestLbl').textContent = "Tayyor — keyingi töplam";
        arc.style.strokeDashoffset = 0;
        el('spRestAdj').classList.add('hidden');
      } else {
        el('spRest').className = 'sp-rest resting';
        el('spRestTime').textContent = clock(left);
        el('spRestLbl').textContent = 'Dam';
        arc.style.strokeDashoffset = C * (1 - left / (st.restLen * 1000));
        el('spRestAdj').classList.remove('hidden');
      }
    } else {
      el('spRest').className = 'sp-rest';
      el('spRestTime').textContent = st.sets ? '—' : clock(restSec() * 1000);
      el('spRestLbl').textContent = st.sets ? "Töplamni boşlang" : "Birinçi töplamdan keyin bosing";
      arc.style.strokeDashoffset = C;
      el('spRestAdj').classList.add('hidden');
    }
    el('spSetUndo').disabled = !st.sets;
  }

  function setDone() {
    unlockAudio();
    const st = runState();
    if (!st) return;
    st.sets += 1;
    st.restLen = restSec();
    st.restEnd = Date.now() + st.restLen * 1000;
    st.alerted = false;
    saveRun(st);
    if (typeof haptic === 'function') haptic('light');
    keepAwake();
    tick();
  }

  function setUndo() {
    const st = runState();
    if (!st || !st.sets) return;
    st.sets -= 1; st.restEnd = null; saveRun(st); tick();
  }

  function adjRest(sec) {
    const st = runState();
    if (!st || !st.restEnd) return;
    st.restEnd = Math.max(Date.now() + 1000, st.restEnd + sec * 1000);
    st.restLen = Math.max(15, st.restLen + sec);
    st.alerted = false;
    saveRun(st); tick();
  }

  function pickRest(r) {
    localStorage.setItem(REST_KEY, String(r));
    const st = runState();
    // Dam ketayotgan bölsa — yangi vaqt hozirgi damga ham qöllanadi
    if (st && st.restEnd && st.restEnd > Date.now()) { const started = st.restEnd - st.restLen * 1000; st.restLen = r; st.restEnd = Math.max(Date.now() + 1000, started + r * 1000); saveRun(st); }
    tick();
  }

  function finishRun() {
    const st = runState();
    if (!st) return closeRun();
    const min = Math.round((Date.now() - st.start) / 60000);
    confirmAsk('Maşğulotni tugatasizmi? ' + min + ' daqiqa, ' + st.sets + " ta töplam.", async () => {
      const payload = { op: 'session', start_ts: st.start, end_ts: Math.max(Date.now(), st.start + 1000), sets: st.sets, clientId: st.id };
      saveRun(null);
      letSleep();
      closeRun();
      try {
        const r = await api('sport', payload);
        if (!r.ok) throw new Error(r.error || 'Saqlanmadi');
        toast(r.text || 'Saqlandi');
        if (typeof haptic === 'function') haptic('success');
        load();
      } catch (e) {
        const q = readJson(PEND_KEY, []); q.push(payload); localStorage.setItem(PEND_KEY, JSON.stringify(q.slice(-10)));
        toast('Internet yöq — maşğulot saqlab qöyildi, keyin özi yuboriladi');
      }
    });
  }

  /** Internet yöqligida saqlanmay qolgan maşğulotlar (clientId bilan — takror yozilmaydi) */
  async function flushPending() {
    const q = readJson(PEND_KEY, []);
    if (!q.length) return;
    const left = [];
    for (const p of q) { try { const r = await api('sport', p); if (!r.ok && !/noto'g'ri/.test(r.error || '')) left.push(p); } catch (e) { left.push(p); } }
    if (left.length) localStorage.setItem(PEND_KEY, JSON.stringify(left)); else localStorage.removeItem(PEND_KEY);
  }

  window.loadSport = load;
  buildUi();
  if (location.hash === '#sport' && (IN_TELEGRAM || getToken())) go('sport', false);
})();
