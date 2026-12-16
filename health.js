// Salomatlik agenti ekrani (#health): bugungi kaloriya/oqsil/uglevod/yoğ, suv, ovqatni rasmga olib tahlil qiliş,
// qöşimchalar (vitamin) va tavsiyalar. app.js dagi api(), toast(), esc(), go(), haptic(), SCREENS dan foydalanadi.
// Server: action 'health' (op: overview | analyze | save | deleteMeal | water | suppAdd | suppLog | suppStop | goal).
(function () {
  const el = (id) => document.getElementById(id);
  const thousands = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const uz = (n) => String(Math.round((Number(n) || 0) * 10) / 10).replace('.', ',');
  let data = null;
  let pending = null; // tahlil natijasi (hali saqlanmagan): { meal, scale, source }

  function addCameraIcon() {
    if (el('i-camera')) return;
    const sym = document.querySelector('svg symbol');
    if (!sym || !sym.parentNode) return;
    sym.parentNode.insertAdjacentHTML('beforeend', '<symbol id="i-camera" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>');
  }

  // Rasm telefonda kiçraytiriladi (≤1280px, JPEG) — tez yuklanadi va 4 MB çegarasidan oşmaydi
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Rasmni oçib bölmadi')); };
      img.src = url;
    });
  }

  function buildUi() {
    if (el('screen-health')) return;
    addCameraIcon();
    const sec = document.createElement('section');
    sec.id = 'screen-health';
    sec.className = 'screen hidden health';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="hlBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Salomatlik agenti</span>' +
      '<button id="hlRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="hl-today"><div class="hl-top"><span class="fin-cap">Bugun</span><b id="hlKcal">—</b></div>' +
      '<div id="hlBars" class="hl-bars"></div><small id="hlGoalHint" class="hint"></small></div>' +
      '<div class="hl-cam"><label class="btn-accent hl-photo"><input id="hlCam" type="file" accept="image/*" capture="environment"><svg class="i"><use href="#i-camera"/></svg><span>Ovqatni rasmga olış</span></label>' +
      '<label class="btn-ghost hl-photo"><input id="hlGal" type="file" accept="image/*"><span>Galereyadan</span></label></div>' +
      '<form id="hlForm" class="fin-form" autocomplete="off"><label><span class="lb">Yoki yozing</span><input id="hlText" maxlength="200" placeholder="tuşlikka 2 ta somsa va çoy"></label>' +
      '<button class="btn-ghost" type="submit"><svg class="i"><use href="#i-sparkles"/></svg><span>Hisoblaş</span></button></form>' +
      '<div id="hlResult" class="hl-result hidden"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-sparkles"/></svg>Tavsiyalar</h2><div id="hlAdvice" class="hl-advice"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-clock"/></svg>Bugungi ovqatlar</h2><div id="hlMeals" class="fin-list"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-bell"/></svg>Qöşimchalar (vitamin)</h2><div id="hlSupps" class="hl-supps"></div>' +
      '<form id="hlSuppForm" class="fin-form" autocomplete="off"><div class="hl-suppadd"><label><span class="lb">Nomi</span><input id="hlSuppName" maxlength="40" placeholder="Vitamin D"></label>' +
      '<label><span class="lb">Vaqti</span><input id="hlSuppTime" type="time" value="09:00"></label></div>' +
      '<button class="btn-ghost" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Qöşiş va eslatma</span></button>' +
      '<small class="hint">Kreatin Sport agentida: u yerda seriya hisoblanadi. Qöşimcha vaqtida ilovaga eslatma keladi.</small></form>' +
      '<h2 class="section"><svg class="i"><use href="#i-list"/></svg>Hafta</h2><pre id="hlWeek" class="hl-week"></pre>' +
      '<details class="sp-manual"><summary>Maqsadni qölda sozlaş</summary><form id="hlGoalForm" class="fin-form" autocomplete="off">' +
      '<div class="hl-suppadd"><label><span class="lb">Kaloriya</span><input id="hlGKcal" inputmode="numeric" placeholder="2800"></label><label><span class="lb">Oqsil (g)</span><input id="hlGProt" inputmode="numeric" placeholder="150"></label></div>' +
      '<small class="hint">Böş qoldirsangiz — vazningizdan avtomatik hisoblanadi (taxminiy). Bu tibbiy tavsiya emas.</small>' +
      '<button class="btn-ghost" type="submit"><span>Saqlaş</span></button></form></details>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('health') < 0) SCREENS.push('health');
    el('hlBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('hlRefresh').onclick = () => load();
    el('hlCam').onchange = onFile; el('hlGal').onchange = onFile;
    el('hlForm').onsubmit = onText;
    el('hlSuppForm').onsubmit = addSupp;
    el('hlGoalForm').onsubmit = saveGoal;
  }

  async function load() {
    buildUi();
    try {
      const r = await api('health', { op: 'overview' });
      if (!r || !r.ok) { el('hlKcal').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r; render();
    } catch (e) { el('hlKcal').textContent = 'Internet yöq'; }
  }

  function bar(label, v, max, unit) {
    const p = max > 0 ? Math.min(100, Math.round((v / max) * 100)) : 0;
    return '<div class="hl-bar"><div class="hl-bar-top"><span>' + label + '</span><b>' + uz(v) + (max ? ' / ' + thousands(max) : '') + ' ' + unit + '</b></div><div class="hl-track"><i style="width:' + p + '%"></i></div></div>';
  }

  function render() {
    const t = data.target, tot = data.totals;
    el('hlKcal').textContent = thousands(tot.kcal) + (t.ok ? ' / ' + thousands(t.kcal) : '') + ' kkal';
    el('hlBars').innerHTML = (t.ok ? bar('Oqsil', tot.protein, t.protein, 'g') + bar('Uglevod', tot.carbs, t.carbs, 'g') + bar('Yoğ', tot.fat, t.fat, 'g') + bar('Suv', data.water, t.water, 'ml')
      : bar('Oqsil', tot.protein, 0, 'g') + bar('Uglevod', tot.carbs, 0, 'g') + bar('Yoğ', tot.fat, 0, 'g') + bar('Suv', data.water, 0, 'ml')) +
      '<div class="hl-water"><button class="btn-ghost sm" data-w="250" type="button">💧 +250</button><button class="btn-ghost sm" data-w="500" type="button">💧 +500</button></div>';
    el('hlBars').querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => water(Number(b.dataset.w)); });
    el('hlGoalHint').textContent = t.ok ? 'Maqsad: ' + t.goal.toLowerCase() + (data.gym ? ' · bugun zal kuni' : '') + '. Hamma son taxminiy.' : t.reason;
    el('hlAdvice').innerHTML = data.advice.map((a) => '<p>' + esc(a) + '</p>').join('');
    el('hlMeals').innerHTML = data.meals.length ? data.meals.map((m) =>
      '<div class="fin-row"><div class="fin-row-main"><b>' + esc(m.title) + '</b><small>' + new Date(m.ts).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' }) + ' · ' + m.kcal + ' kkal · oqsil ' + uz(m.protein) + ' g</small></div>' +
      '<button class="icon-btn sm" data-del="' + m.id + '" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>').join('')
      : '<p class="empty">Bugun hali ovqat yozilmagan. Rasmga oling yoki yozing.</p>';
    el('hlMeals').querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => delMeal(b.dataset.del); });
    el('hlSupps').innerHTML = data.supps.length ? data.supps.map((s) =>
      '<div class="hl-supp"><div class="fin-row-main"><b>' + esc(s.name) + '</b><small>' + esc(s.time) + (s.streak ? ' · ' + s.streak + ' kun ketma-ket' : '') + '</small></div>' +
      '<button class="btn-ghost sm" data-log="' + esc(s.id) + '" type="button"' + (s.today ? ' disabled' : '') + '>' + (s.today ? '✓ Içildi' : '💊 Içdim') + '</button>' +
      '<button class="icon-btn sm" data-stop="' + esc(s.id) + '" aria-label="Olib taşlaş" title="Olib taşlaş"><svg class="i"><use href="#i-x"/></svg></button></div>').join('')
      : '<p class="empty">Qöşimcha yöq. Pastda vitamin qöşib, eslatma vaqtini tanlang.</p>';
    el('hlSupps').querySelectorAll('[data-log]').forEach((b) => { b.onclick = () => act({ op: 'suppLog', id: b.dataset.log }, '💊 Belgilandi'); });
    el('hlSupps').querySelectorAll('[data-stop]').forEach((b) => { b.onclick = () => act({ op: 'suppStop', id: b.dataset.stop }, 'Olib taşlandi'); });
    el('hlWeek').textContent = data.week;
  }

  async function act(payload, okText) {
    try {
      const r = await api('health', payload);
      if (!r.ok) { toast(r.error || 'Bajarilmadi'); return r; }
      haptic('success'); toast(okText); load(); return r;
    } catch (e) { toast('Internet yöq, keyinroq urinib köring'); return { ok: false }; }
  }
  const water = (ml) => act({ op: 'water', ml }, '💧 +' + ml + ' ml');
  const delMeal = (id) => act({ op: 'deleteMeal', id }, 'Öçirildi');

  function addSupp(e) {
    e.preventDefault();
    const name = el('hlSuppName').value.trim();
    if (!name) return toast('Nomini yozing');
    act({ op: 'suppAdd', name, time: el('hlSuppTime').value || '09:00' }, '💊 Qöşildi').then((r) => { if (r && r.ok) el('hlSuppName').value = ''; });
  }
  function saveGoal(e) {
    e.preventDefault();
    act({ op: 'goal', kcal: el('hlGKcal').value, protein: el('hlGProt').value }, 'Maqsad saqlandi');
  }

  async function analyze(payload, source) {
    el('hlResult').classList.remove('hidden');
    el('hlResult').innerHTML = '<p class="hl-wait">Solih tahlil qilyapti…</p>';
    try {
      const r = await api('health', Object.assign({ op: 'analyze' }, payload));
      if (!r.ok) { el('hlResult').innerHTML = '<p class="hl-err">' + esc(r.error || 'Tahlil bölmadi') + '</p>'; return; }
      pending = { meal: r.meal, scale: 1, source };
      renderResult();
    } catch (e) { el('hlResult').innerHTML = '<p class="hl-err">' + (e.offline ? 'Internet yöq. Keyinroq urinib köring.' : esc(e.message || 'Xato')) + '</p>'; }
  }

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { await analyze({ image: await shrink(f), mime: 'image/jpeg' }, 'photo'); } catch (err) { toast(err.message || 'Rasm xato'); }
  }
  function onText(e) {
    e.preventDefault();
    const text = el('hlText').value.trim();
    if (text) analyze({ text }, 'app');
  }

  function renderResult() {
    const m = pending.meal, k = pending.scale;
    const sc = (v) => v * k;
    el('hlResult').innerHTML = '<b>🍽 ' + esc(m.title) + '</b>' +
      '<div class="hl-macros"><span><b>' + thousands(sc(m.kcal)) + '</b> kkal</span><span><b>' + uz(sc(m.protein)) + '</b> g oqsil</span><span><b>' + uz(sc(m.carbs)) + '</b> g uglevod</span><span><b>' + uz(sc(m.fat)) + '</b> g yoğ</span></div>' +
      (m.items.length > 1 ? '<ul>' + m.items.map((x) => '<li>' + esc(x.name) + (x.grams ? ' ~' + Math.round(x.grams * k) + ' g' : '') + ' — ' + Math.round(x.kcal * k) + ' kkal</li>').join('') + '</ul>' : '') +
      '<small class="hint">' + (m.confidence === 'low' || m.question ? '🤔 ' + esc(m.question || 'Aniq emas — porsiyani tuzating.') : 'Taxminiy: porsiya kattaligi rasmdan aniq bilinmaydi.') + '</small>' +
      '<div class="hl-scale">' + [[0.5, '½'], [1, '1×'], [1.5, '1,5×'], [2, '2×']].map((x) => '<button class="btn-ghost sm' + (k === x[0] ? ' on' : '') + '" data-k="' + x[0] + '" type="button">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="row"><button id="hlSave" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Yoz</span></button><button id="hlCancel" class="btn-ghost" type="button"><span>Bekor</span></button></div>';
    el('hlResult').querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { pending.scale = Number(b.dataset.k); renderResult(); }; });
    el('hlCancel').onclick = () => { pending = null; el('hlResult').classList.add('hidden'); };
    el('hlSave').onclick = async () => {
      el('hlSave').disabled = true;
      const r = await act({ op: 'save', meal: pending.meal, scale: pending.scale, source: pending.source }, '✅ Yozildi');
      if (r && r.ok) { pending = null; el('hlResult').classList.add('hidden'); el('hlText').value = ''; } else el('hlSave').disabled = false;
    };
  }

  window.loadHealth = load;
  buildUi();
  if (location.hash === '#health' && (IN_TELEGRAM || getToken())) go('health', false);
})();
