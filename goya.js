// 14 ğoya — ilova qismi. A: kunning asosiy işi (Top-1), ob-havo, iPhone kalendari (ICS), Siri.
// B: Boşladim/Tugatdim, katta işni qadamlarga böliş, «Keyinroq» qutisi (Inbox).
// Server javoblarini api() orqali kuzatamiz: yangi maydon kelmasa, ekran qismi yaşirin qoladi.
(function () {
  const el = (id) => document.getElementById(id);
  const state = { today: null, weather: null, settings: null };

  // ---------- Ma'lumot: app.js / ilova.js yuboradigan hodisalar ----------
  function onToday(day) {
    if (!day || day.date !== ymd(today(0))) return;
    state.today = day;
    renderTop();
  }
  function onDigest(d) {
    if (!d || !('weather' in d)) return;
    state.weather = d.weather;
    renderWeather();
  }
  function onSettings(s) { state.settings = s; renderLinks(); }

  // ---------- Ikonkalar ----------
  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym || el('i-cloud')) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-cloud" viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.1 9.4 4.3 4.3 0 0 0 7 18z"/></symbol>' +
      '<symbol id="i-rain" viewBox="0 0 24 24"><path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.1 5.4 4.3 4.3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></symbol>' +
      '<symbol id="i-snow" viewBox="0 0 24 24"><path d="M7 14h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.1 5.4 4.3 4.3 0 0 0 7 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01"/></symbol>' +
      '<symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></symbol>' +
      '<symbol id="i-play" viewBox="0 0 24 24"><path d="M7 5v14l11-7z"/></symbol>' +
      '<symbol id="i-inbox" viewBox="0 0 24 24"><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/></symbol>' +
      '<symbol id="i-star" viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></symbol>');
  }

  // ---------- Bosh sahifa: Top-1 kartasi va ob-havo ----------
  function buildHome() {
    el('summary').insertAdjacentHTML('beforebegin',
      '<button id="topCard" class="top-card hidden" type="button"></button>');
    document.querySelector('.hello').insertAdjacentHTML('beforeend',
      '<span id="weather" class="weather hidden"></span>');
    document.body.insertAdjacentHTML('beforeend',
      '<div id="topSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-star"/></svg>Bugungi asosiy iş</b>' +
      '<button id="topClose" class="icon-btn" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<p class="hint">Bugun eng muhim bitta işni tanlang. Solih uni kun davomida alohida eslatadi.</p>' +
      '<div id="topList" class="top-list"></div></div></div>');
    el('topCard').onclick = onTopCard;
    el('topClose').onclick = closePicker;
    el('topSheet').onclick = (e) => { if (e.target.id === 'topSheet') closePicker(); };
  }

  const candidates = () => (state.today ? state.today.items : [])
    .filter((x) => x.kind === 'task' && x.group !== 'prayer' && x.status !== 'Bekor');

  function renderTop() {
    const card = el('topCard');
    if (!card || !state.today) return;
    const top = state.today.items.find((x) => x.top);
    const list = candidates();
    if (!top && !list.length) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    card.classList.toggle('empty', !top);
    card.classList.toggle('done', !!(top && top.status === 'Bajarildi'));
    card.innerHTML = top
      ? '<span class="top-ico"><svg class="i"><use href="#i-star"/></svg></span>' +
        '<span class="top-t"><small>Bugungi asosiy iş</small><b>' + esc(top.title) + '</b>' +
        '<em>' + (top.status === 'Bajarildi' ? 'Bajarildi — barakalla!' : esc(top.start) + '–' + esc(top.end)) + '</em></span>' +
        '<svg class="i chev"><use href="#i-next"/></svg>'
      : '<span class="top-ico"><svg class="i"><use href="#i-star"/></svg></span>' +
        '<span class="top-t"><b>Bugungi asosiy işni tanlang</b><em>Eng muhim bitta iş — kun şu atrofida quriladi</em></span>' +
        '<svg class="i chev"><use href="#i-plus"/></svg>';
  }

  function onTopCard() {
    const top = state.today && state.today.items.find((x) => x.top);
    if (top) { setView('day'); go('planner'); return; }
    openPicker();
  }

  function openPicker() {
    const list = candidates();
    el('topList').innerHTML = list.length
      ? list.map((x) => '<button class="top-pick" data-id="' + esc(x.id) + '"><span class="time">' + esc(x.start) + '</span><b>' + esc(x.title) + '</b>' +
        (x.top ? '<svg class="i"><use href="#i-check"/></svg>' : '') + '</button>').join('')
      : '<p class="bolim-empty">Bugun vazifa yöq.</p>';
    el('topList').querySelectorAll('.top-pick').forEach((b) => { b.onclick = () => pick(b); });
    el('topSheet').classList.remove('hidden');
  }
  function closePicker() { el('topSheet').classList.add('hidden'); }

  async function pick(b) {
    setBusy(b, true);
    try {
      const r = await api('setTop', { id: b.dataset.id, date: ymd(today(0)) });
      if (!r.ok) throw new Error(r.error || 'Saqlanmadi');
      haptic('success');
      state.today.items.forEach((x) => { x.top = x.id === b.dataset.id; });
      renderTop();
      closePicker();
      toast('✅ Asosiy iş tanlandi');
    } catch (e) {
      toast('⚠️ ' + e.message);
      setBusy(b, false);
    }
  }

  // Reja menyusidan ham çaqiriladi (app.js toggleMenu)
  window.setTopTask = async function (it) {
    try {
      const r = await api('setTop', { id: it.id, date: it._date || ymd(today(0)) });
      if (!r.ok) throw new Error(r.error || 'Saqlanmadi');
      haptic('success');
      toast('✅ Asosiy iş tanlandi');
    } catch (e) { toast('⚠️ ' + e.message); }
    loadPlanner();
  };

  function renderWeather() {
    const w = state.weather;
    const box = el('weather');
    if (!box) return;
    if (!w || w.temp == null) { box.classList.add('hidden'); return; }
    const icon = { rain: 'rain', snow: 'snow', cloud: 'cloud', sun: 'sun' }[w.kind] || 'cloud';
    box.innerHTML = '<svg class="i"><use href="#i-' + icon + '"/></svg><b>' + Math.round(w.temp) + '°</b>' + (w.text ? '<span>' + esc(w.text) + '</span>' : '');
    box.title = w.warn || '';
    box.classList.toggle('warn', !!w.warn);
    box.classList.remove('hidden');
  }

  // ---------- Sozlamalar: iPhone kalendari va Siri ----------
  function buildSettings() {
    const save = el('sSave');
    if (!save) return;
    save.insertAdjacentHTML('afterend',
      '<div id="sLinks" class="hidden">' +
      '<h3 class="set-h"><svg class="i"><use href="#i-calendar"/></svg>iPhone kalendari</h3>' +
      '<p class="hint">Vazifalaringiz iPhone «Calendar» ilovasi, qulf ekrani vidjeti va Apple Watch\'da körinadi.</p>' +
      '<a id="sIcsOpen" class="btn-accent link-btn" href="#"><svg class="i"><use href="#i-plus"/></svg><span>iPhone kalendariga qöşiş</span></a>' +
      '<button id="sIcsCopy" class="btn-ghost" type="button"><svg class="i"><use href="#i-copy"/></svg><span>Havolani nusxalaş</span></button>' +
      '<p class="hint small">Havola maxfiy: uni boşqalarga bermang.</p>' +
      '<div id="sShortBox" class="hidden">' +
      '<h3 class="set-h"><svg class="i"><use href="#i-mic"/></svg>Siri orqali vazifa qöşiş</h3>' +
      '<ol class="steps">' +
      '<li>iPhone\'da <b>Shortcuts (Команды)</b> ilovasini oçing → <b>+</b>.</li>' +
      '<li><b>Dictate Text</b> (Диктовать текст) amalini qöşing.</li>' +
      '<li><b>Get Contents of URL</b> qöşing: manzilga pastdagi havolani qöying, Method — <b>POST</b>, Body — <b>JSON</b>: <code>text</code> = Dictated Text, <code>token</code> = pastdagi kalit.</li>' +
      '<li>Nomini <b>«Solihga ayt»</b> qiling. Endi «Hey Siri, Solihga ayt» deysiz.</li></ol>' +
      '<button id="sShortUrl" class="btn-ghost" type="button"><svg class="i"><use href="#i-copy"/></svg><span>Havolani nusxalaş</span></button>' +
      '<button id="sShortTok" class="btn-ghost" type="button"><svg class="i"><use href="#i-lock"/></svg><span>Kalitni nusxalaş</span></button>' +
      '</div></div>');
    el('sIcsCopy').onclick = () => copy(state.settings && state.settings.icsUrl, 'Havola nusxalandi');
    el('sShortUrl').onclick = () => copy(state.settings && state.settings.shortcutUrl, 'Havola nusxalandi');
    el('sShortTok').onclick = () => copy(state.settings && state.settings.shortcutToken, 'Kalit nusxalandi');
  }

  function renderLinks() {
    const s = state.settings || {};
    const box = el('sLinks');
    if (!box) return;
    box.classList.toggle('hidden', !s.icsUrl && !s.shortcutUrl);
    if (s.icsUrl) el('sIcsOpen').href = String(s.icsUrl).replace(/^https?:/, 'webcal:');
    el('sIcsOpen').classList.toggle('hidden', !s.icsUrl);
    el('sIcsCopy').classList.toggle('hidden', !s.icsUrl);
    el('sShortBox').classList.toggle('hidden', !s.shortcutUrl);
  }

  async function copy(text, msg) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      haptic('success');
      toast('✅ ' + msg);
    } catch (e) {
      window.prompt('Nusxalang:', text);
    }
  }


  // ================= B bosqiç =================

  // ---------- Boşladim / Tugatdim ----------
  window.timeAct = async function (it, action, row) {
    haptic('light');
    if (row && action === 'finish') row.classList.add('done');
    try {
      const r = await api(action, { id: it.id });
      if (!r.ok) throw new Error(r.error || 'Bajarilmadi');
      haptic('success');
      toast(action === 'start' ? '✅ Boşlandi — omad!' : '✅ Tugadi' + (r.actualMin ? ': ' + minText(r.actualMin) + ' ketdi' : ''));
    } catch (e) { toast('⚠️ ' + e.message); }
    loadPlanner();
  };

  // ---------- Katta işni qadamlarga böliş ----------
  let stepsTask = null;
  let steps = [];
  function buildSteps() {
    document.body.insertAdjacentHTML('beforeend',
      '<div id="stepsSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-list"/></svg><span id="stepsTitle">Qadamlar</span></b>' +
      '<button id="stepsClose" class="icon-btn" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<p class="hint">Solih işni kiçik qadamlarga böldi. Keraksizini öçiring, nomini tuzating — keyin «Vazifa qiliş».</p>' +
      '<div id="stepsList" class="steps-list"></div>' +
      '<button id="stepsSave" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Vazifa qiliş</span></button>' +
      '</div></div>');
    el('stepsClose').onclick = closeSteps;
    el('stepsSheet').onclick = (e) => { if (e.target.id === 'stepsSheet') closeSteps(); };
    el('stepsSave').onclick = saveSteps;
  }
  function closeSteps() { el('stepsSheet').classList.add('hidden'); }

  window.openSteps = async function (it) {
    stepsTask = it;
    steps = [];
    el('stepsTitle').textContent = it.title;
    el('stepsList').innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>';
    el('stepsSave').disabled = true;
    el('stepsSheet').classList.remove('hidden');
    try {
      const r = await api('steps', { id: it.id });
      if (!r.ok) throw new Error(r.error || 'Taklif olinmadi');
      steps = (r.steps || []).map((x) => ({ title: x.title, min: x.min || 30, on: true }));
      renderSteps();
    } catch (e) {
      el('stepsList').innerHTML = '<div class="error">' + ico('alert', 'xs') + esc(e.message) + '</div>';
    }
  };

  function renderSteps() {
    el('stepsList').innerHTML = steps.map((x, i) =>
      '<div class="step-row' + (x.on ? '' : ' off') + '" data-i="' + i + '">' +
      '<button class="step-chk" type="button" aria-label="Tanlaş">' + ico('check') + '</button>' +
      '<input class="step-t" value="' + esc(x.title) + '" maxlength="80">' +
      '<span class="step-min">' + minText(x.min) + '</span></div>').join('') ||
      '<p class="bolim-empty">Taklif yöq.</p>';
    el('stepsList').querySelectorAll('.step-row').forEach((row) => {
      const i = Number(row.dataset.i);
      row.querySelector('.step-chk').onclick = () => { steps[i].on = !steps[i].on; renderSteps(); };
      row.querySelector('.step-t').oninput = (e) => { steps[i].title = e.target.value; };
    });
    el('stepsSave').disabled = !steps.some((x) => x.on && x.title.trim());
  }

  async function saveSteps() {
    const b = el('stepsSave');
    const list = steps.filter((x) => x.on && x.title.trim()).map((x) => ({ title: x.title.trim(), min: x.min }));
    setBusy(b, true, 'Saqlanmoqda…');
    try {
      const r = await api('stepsSave', { id: stepsTask.id, steps: list });
      if (!r.ok) throw new Error(r.error || 'Saqlanmadi');
      haptic('success');
      toast('✅ ' + list.length + ' ta qadam rejaga qöşildi');
      closeSteps();
      loadPlanner();
    } catch (e) { toast('⚠️ ' + e.message); } finally { setBusy(b, false); }
  }

  // ---------- «Keyinroq» qutisi (Inbox) ----------
  function buildInbox() {
    const quick = document.querySelector('.quick');
    quick.classList.add('quick-4');
    quick.insertAdjacentHTML('beforeend',
      '<button id="qInbox" class="quick-btn" type="button"><svg class="i"><use href="#i-inbox"/></svg><span>Keyinroq</span><em id="inboxCount" class="q-count hidden"></em></button>');
    document.body.insertAdjacentHTML('beforeend',
      '<div id="inboxSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-inbox"/></svg>Keyinroq</b>' +
      '<button id="inboxClose" class="icon-btn" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<p class="hint">Sanasiz ğoya va işlar. Böş vaqt çiqsa, Solih özi taklif qiladi.</p>' +
      '<form id="inboxForm" class="inbox-form"><input id="inboxInput" autocomplete="off" maxlength="200" placeholder="Masalan: kitob öqiş, velosiped tuzatiş">' +
      '<button class="btn-accent" type="submit" aria-label="Qöşiş"><svg class="i"><use href="#i-plus"/></svg></button></form>' +
      '<div id="inboxList" class="inbox-list"></div></div></div>');
    el('qInbox').onclick = openInbox;
    el('inboxClose').onclick = closeInbox;
    el('inboxSheet').onclick = (e) => { if (e.target.id === 'inboxSheet') closeInbox(); };
    el('inboxForm').onsubmit = addInbox;
  }

  function openInbox() {
    el('inboxSheet').classList.remove('hidden');
    el('inboxList').innerHTML = '<div class="skel"></div>';
    loadInbox();
  }
  function closeInbox() { el('inboxSheet').classList.add('hidden'); }

  async function loadInbox() {
    try {
      const r = await api('inbox');
      if (!r.ok) throw new Error(r.error || 'Yuklanmadi');
      renderInbox(r.items || []);
    } catch (e) {
      el('inboxList').innerHTML = '<div class="error">' + ico('alert', 'xs') + esc(e.message) + '</div>';
    }
  }

  function renderInbox(items) {
    const c = el('inboxCount');
    c.textContent = items.length;
    c.classList.toggle('hidden', !items.length);
    el('inboxList').innerHTML = items.length
      ? items.map((x) => '<div class="inbox-row" data-id="' + esc(x.id) + '"><span class="bolim-t"><b>' + esc(x.title) + '</b>' +
        (x.note ? '<em>' + esc(x.note) + '</em>' : '') + '</span>' +
        '<button class="inbox-act" data-a="plan" type="button" aria-label="Rejaga qöşiş" title="Rejaga qöşiş"><svg class="i"><use href="#i-calendar"/></svg></button>' +
        '<button class="inbox-act" data-a="del" type="button" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>').join('')
      : '<p class="bolim-empty">Quti böş. Esga kelgan narsani tepaga yozing.</p>';
    el('inboxList').querySelectorAll('.inbox-act').forEach((b) => { b.onclick = () => inboxAct(b); });
  }

  async function addInbox(e) {
    e.preventDefault();
    const t = el('inboxInput').value.trim();
    if (!t) return;
    el('inboxInput').value = '';
    try {
      const r = await api('inboxAdd', { text: t });
      if (!r.ok) throw new Error(r.error || 'Qöşilmadi');
      haptic('success');
      loadInbox();
    } catch (err) { toast('⚠️ ' + err.message); el('inboxInput').value = t; }
  }

  async function inboxAct(b) {
    const row = b.closest('.inbox-row');
    const id = row.dataset.id;
    if (b.dataset.a === 'del' && !b.classList.contains('ask')) {
      b.classList.add('ask');
      b.innerHTML = '<span>Öçirilsinmi?</span>';
      setTimeout(() => { if (b.isConnected) { b.classList.remove('ask'); b.innerHTML = ico('x'); } }, 3500);
      return;
    }
    setBusy(b, true);
    try {
      const r = await api(b.dataset.a === 'plan' ? 'inboxPlan' : 'inboxDelete', { id });
      if (!r.ok) throw new Error(r.error || 'Bajarilmadi');
      haptic('success');
      if (b.dataset.a === 'plan') toast('✅ ' + (r.text || 'Rejaga qöşildi'));
      loadInbox();
    } catch (e) { toast('⚠️ ' + e.message); setBusy(b, false); }
  }

  function init() {
    addIcons();
    buildHome();
    buildSettings();
    buildSteps();
    buildInbox();
    document.addEventListener('today-data', (e) => onToday(e.detail));
    document.addEventListener('digest-data', (e) => onDigest(e.detail));
    document.addEventListener('settings-data', (e) => onSettings(e.detail));
    // Bu fayl yuklanguncha kelgan ma'lumot
    if (window.lastToday) onToday(window.lastToday);
    if (window.lastDigest) onDigest(window.lastDigest);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
