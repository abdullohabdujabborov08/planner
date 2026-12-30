// Ğoya 4-bosqiç — ilova qismi: umumiy qidiruv, yakşanba «Solih xati» kartasi,
// Mac sozlamalari (tayyor buyruqlar, diqqat rejimi, kompyuter vaqti).
// app.js dagi api(), toast(), haptic(), esc(), go(), setView(), loadPlanner(), ymd(), today(), parseYmd() dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const WEEK = ['Ya', 'Du', 'Se', 'Ço', 'Pa', 'Ju', 'Şa'];
  // Bildiriş «Solih xati»ni oçganda (?karta=hafta) — ilova.js parametrni olib taşlamasdan oldin eslab qolamiz
  const wantLetter = new URLSearchParams(location.search).get('karta') === 'hafta';

  // ---------- Ikonkalar ----------
  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym || el('i-search')) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></symbol>' +
      '<symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/></symbol>' +
      '<symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></symbol>' +
      '<symbol id="i-bolt" viewBox="0 0 24 24"><path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/></symbol>' +
      '<symbol id="i-monitor" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/></symbol>');
  }

  // =====================================================================
  // 1) Umumiy qidiruv
  // =====================================================================
  const GROUPS = [
    ['task', 'Vazifalar', 'check-circle'], ['finance', 'Kirim-çiqim', 'wallet'], ['debt', 'Qarzlar', 'users'],
    ['bill', 'Oylik tölovlar', 'repeat'], ['goal', 'Jamğarma maqsadlari', 'target'], ['inbox', 'Keyinroq', 'inbox'], ['live', 'Suhbatlar', 'chat'],
  ];
  let sTimer = null, sReq = 0;

  function buildSearch() {
    const hello = document.querySelector('#screen-home .hello');
    if (!hello || el('searchBtn')) return;
    hello.insertAdjacentHTML('afterend',
      '<button id="searchBtn" class="search-pill" type="button"><svg class="i"><use href="#i-search"/></svg><span>Qidiruv: vazifa, xarajat, qarz, suhbat…</span></button>');
    document.body.insertAdjacentHTML('beforeend',
      '<div id="searchSheet" class="search-sheet hidden" role="dialog" aria-label="Qidiruv">' +
      '<div class="search-top"><label class="search-box"><svg class="i"><use href="#i-search"/></svg>' +
      '<input id="searchInput" type="search" enterkeyhint="search" autocomplete="off" placeholder="Nimani qidiramiz?"></label>' +
      '<button id="searchCancel" class="search-cancel" type="button">Bekor</button></div>' +
      '<div id="searchRes" class="search-res"></div></div>');
    el('searchBtn').onclick = openSearch;
    el('searchCancel').onclick = closeSearch;
    el('searchInput').oninput = () => { clearTimeout(sTimer); sTimer = setTimeout(runSearch, 350); };
    el('searchInput').onkeydown = (e) => { if (e.key === 'Enter') { clearTimeout(sTimer); runSearch(); e.target.blur(); } if (e.key === 'Escape') closeSearch(); };
    hint();
  }

  function hint(text) {
    el('searchRes').innerHTML = '<p class="search-hint">' + esc(text || 'Kamida 2 harf yozing. Vazifalar, xarajatlar, qarzlar, tölovlar, maqsadlar va suhbatlardan qidiraman.') + '</p>';
  }

  function openSearch() {
    el('searchSheet').classList.remove('hidden');
    document.body.classList.add('search-open');
    haptic('light');
    setTimeout(() => el('searchInput').focus(), 50);
  }

  function closeSearch() {
    el('searchSheet').classList.add('hidden');
    document.body.classList.remove('search-open');
    el('searchInput').blur();
  }

  // Avval xom matnni bölaklarga ajratamiz, keyin har bölakni alohida esc() — HTML belgilari buzilmaydi
  function mark(text, q) {
    const raw = String(text || '');
    const words = q.split(/\s+/).filter((w) => w.length >= 2).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!words.length) return esc(raw);
    const re = new RegExp('(' + words.join('|') + ')', 'gi');
    return raw.split(re).map((part, i) => (i % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part))).join('');
  }

  function dateText(d) {
    if (!d) return '';
    const t = ymd(today(0));
    if (d === t) return 'bugun';
    if (d === ymd(today(1))) return 'ertaga';
    if (d === ymd(today(-1))) return 'keça';
    const x = parseYmd(d);
    return x.getDate() + '-' + MONTHS[x.getMonth()] + (d.slice(0, 4) !== t.slice(0, 4) ? ' ' + d.slice(0, 4) : '');
  }

  async function runSearch() {
    const q = el('searchInput').value.trim();
    if (q.length < 2) return hint();
    const req = ++sReq;
    el('searchRes').classList.add('loading');
    try {
      const r = await api('search', { q });
      if (req !== sReq) return;
      if (!r || !r.ok) return hint((r && r.error) || 'Qidirib bölmadi');
      renderResults(r.results || [], q);
    } catch (e) {
      if (req === sReq) hint(e.offline ? 'Internet yöq. Qidiruv internet bilan işlaydi.' : e.message);
    } finally { if (req === sReq) el('searchRes').classList.remove('loading'); }
  }

  function renderResults(list, q) {
    if (!list.length) return hint('«' + q + '» böyiça heç narsa topilmadi.');
    let html = '';
    for (const [type, name, icon] of GROUPS) {
      const items = list.filter((x) => x.type === type);
      if (!items.length) continue;
      html += '<h3 class="search-h"><svg class="i"><use href="#i-' + icon + '"/></svg>' + name + '<span>' + items.length + '</span></h3><div class="search-group">' +
        items.map((x) => '<button type="button" class="search-item" data-type="' + esc(x.type) + '" data-id="' + esc(x.id) + '" data-date="' + esc(x.date || '') + '">' +
          '<span class="si-main"><b>' + mark(x.title, q) + '</b>' + (x.snippet ? '<small>' + mark(x.snippet, q) + '</small>' : '') + '</span>' +
          '<span class="si-date">' + esc(dateText(x.date)) + '</span></button>').join('') + '</div>';
    }
    // Nomi notanish tur bölsa ham körsatamiz
    const other = list.filter((x) => !GROUPS.some((g) => g[0] === x.type));
    if (other.length) html += '<div class="search-group">' + other.map((x) => '<div class="search-item"><span class="si-main"><b>' + mark(x.title, q) + '</b></span></div>').join('') + '</div>';
    el('searchRes').innerHTML = html;
    el('searchRes').querySelectorAll('button.search-item').forEach((b) => { b.onclick = () => openResult(b); });
  }

  // Natija bosildi — tegişli ekran
  function openResult(b) {
    const { type, id, date } = b.dataset;
    haptic('light');
    if (type === 'live') { b.classList.toggle('open'); return; } // suhbat gapi — şu yerda töliq oçiladi
    closeSearch();
    if (type === 'task') return openTask(id, date);
    if (type === 'inbox') { go('home'); const t = el('qInbox'); if (t) t.click(); return; }
    const target = { finance: 'finList', debt: 'f3Debts', bill: 'f3Bills', goal: 'finGoals' }[type];
    if (target) openFinance(target, id);
  }

  function openTask(id, date) {
    const t = ymd(today(0));
    const weekEnd = ymd(today(6));
    if (!date || date === t) setView('day');
    else if (date === ymd(today(1))) setView('tomorrow');
    else if (date > t && date <= weekEnd) setView('week');
    else {
      setView('calendar');
      if (typeof calStart !== 'undefined' && date) { try { calStart = calAnchor(parseYmd(date), calCount); } catch (e) { /* standart */ } }
    }
    go('planner');
    flash('#list [data-id="' + cssId(id) + '"], #cal [data-id="' + cssId(id) + '"]');
  }

  function openFinance(boxId, id) {
    go('finance');
    flash('#' + boxId + ' [data-id="' + cssId(id) + '"]', boxId);
  }

  const cssId = (s) => String(s || '').replace(/["\\]/g, '');

  // Ma'lumot yuklanguncha kutib, topilgan qatorni körsatamiz va bir oz yoritamiz
  function flash(sel, fallbackId) {
    let n = 0;
    const tick = () => {
      const row = document.querySelector(sel);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.add('found');
        setTimeout(() => row.classList.remove('found'), 2400);
        return;
      }
      if (++n < 16) return setTimeout(tick, 250);
      const box = fallbackId && el(fallbackId);
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    setTimeout(tick, 300);
  }

  // =====================================================================
  // 2) Yakşanba «Solih xati»
  // =====================================================================
  function onDigest(d) {
    const old = el('letterCard');
    const lines = d && Array.isArray(d.letter) ? d.letter.filter((l) => String(l).trim()) : [];
    const key = 'sy_letter_' + ymd(today(0));
    if (!lines.length || localStorage.getItem(key) === 'read') { if (old) old.remove(); return; }
    const html = '<article id="letterCard" class="letter-card">' +
      '<div class="letter-head"><span class="letter-ico"><svg class="i"><use href="#i-mail"/></svg></span>' +
      '<span><b>Solih xati</b><small>Hafta xulosasi · ' + esc(dateText(ymd(today(0)))) + '</small></span></div>' +
      '<div class="letter-body">' + lines.map((l) => '<p>' + esc(String(l).replace(/^✉️\s*/, '')) + '</p>').join('') + '</div>' +
      '<div class="letter-foot"><span>— Solih</span><button id="letterRead" class="btn-ghost sm" type="button"><svg class="i"><use href="#i-check"/></svg><span>Öqidim</span></button></div>' +
      '</article>';
    if (old) old.outerHTML = html;
    else {
      const anchor = el('dayCards') || document.querySelector('#screen-home .hello');
      if (!anchor) return;
      anchor.insertAdjacentHTML('afterend', html);
    }
    el('letterRead').onclick = () => {
      try { localStorage.setItem(key, 'read'); } catch (e) { /* joy yöq */ }
      haptic('success');
      el('letterCard').classList.add('bye');
      setTimeout(() => { const c = el('letterCard'); if (c) c.remove(); }, 250);
    };
    if (wantLetter && !onDigest.shown) {
      onDigest.shown = true;
      setTimeout(() => { const c = el('letterCard'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); c.classList.add('flash'); } }, 300);
    }
  }

  // =====================================================================
  // 3) Mac sozlamalari: tayyor buyruqlar, diqqat rejimi, kompyuter vaqti
  // =====================================================================
  // Tayyor buyruqqa faqat xavfsiz amallar (server ham tekşiradi)
  const STEP_ACTIONS = [
    ['open_app', 'Dasturni oçiş', 'target', 'Notes'], ['quit_app', 'Dasturni yopiş', 'target', 'Telegram'],
    ['open_url', 'Saytni oçiş', 'target', 'https://…'], ['notify', 'Bildiriş', 'target', 'Matn'],
    ['volume', 'Ovoz (0–100)', 'value', '30'], ['mute', 'Ovozni öçiriş', '', ''],
    ['say', 'Ovoz bilan aytiş', 'target', 'Matn'],
  ];
  const ACT_NAME = Object.fromEntries(STEP_ACTIONS.map((a) => [a[0], a[1]]));
  const FOCUS_CATS = ['Öqiş', 'Iş', 'Sport', 'Dökon', 'Şaxsiy', 'Boşqa'];
  let macros = {}, defaults = [], focus = { on: false, map: {} };

  function stepText(s) {
    const n = ACT_NAME[s.action] || s.action;
    return n + (s.target ? ': ' + s.target : '') + (s.value != null && s.action === 'volume' ? ' ' + s.value : '');
  }

  function hookMac() {
    const orig = window.openMac;
    if (typeof orig !== 'function' || orig._plus) return false;
    const wrapped = async function () {
      const p = orig.apply(this, arguments);
      buildMacPlus();
      loadMacPlus();
      return p;
    };
    wrapped._plus = true;
    window.openMac = wrapped;
    // Agentlar röyxatidagi tugmalar eski funksiyani ushlab qolgan bölişi mumkin — ularni ham yangilaymiz
    return true;
  }

  function buildMacPlus() {
    const card = document.querySelector('#macSheet .sheet-card');
    if (!card || el('macPlus')) return;
    card.insertAdjacentHTML('beforeend',
      '<div id="macPlus" class="mac-plus">' +
      // Ruxsatlar tekşiruvi
      '<h3 class="set-h"><svg class="i"><use href="#i-lock"/></svg>Mac ruxsatlari</h3>' +
      '<p class="hint small">Solih Mac\'da işlaşi uçun kerakli ruxsatlar. ❌ bölsa «Oçiş» — Mac\'da öşa sahifa oçiladi.</p>' +
      '<div id="mpPerms" class="mp-perms"></div>' +
      '<button id="mpPermBtn" class="btn-ghost" type="button"><svg class="i"><use href="#i-refresh"/></svg><span>Ruxsatlarni tekşir</span></button>' +
      // Tez yoziş tugmasi
      '<div id="mpHkBox" class="hidden"><h3 class="set-h"><svg class="i"><use href="#i-keyboard"/></svg>Tez yoziş tugmasi</h3>' +
      '<p class="hint small">Mac\'da şu tugmalarni bossangiz, Solihga yoziş oynasi darhol oçiladi.</p>' +
      '<div id="mpHk" class="mp-hk"></div></div>' +
      // Kun oynasi (mac op=brief)
      '<div id="mpBrBox" class="hidden"><h3 class="set-h"><svg class="i"><use href="#i-sun"/></svg>Kun oynasi</h3>' +
      '<label class="switch-row"><span class="lb">Mac yoqilganda kun xulosasi oynasi çiqsin</span><input id="mpBrief" type="checkbox" class="switch"></label>' +
      '<div id="mpBrPrev" class="mp-brief"></div>' +
      '<p class="hint small">Mac dasturi 2.3.0 yoki yangisi kerak — eski bölsa Telegram\'da /mac bilan qayta örnating.</p></div>' +
      // Diqqat rejimi
      '<h3 class="set-h"><svg class="i"><use href="#i-target"/></svg>Diqqat rejimi</h3>' +
      '<label class="switch-row"><span class="lb">Vazifa boşlanganda Mac\'ni tayyorlaş</span><input id="mpFocus" type="checkbox" class="switch"></label>' +
      '<p class="hint small">Vazifa vaqti kelganda yoki «Boşladim» bosilganda kategoriyaga mos tayyor buyruq bajariladi.</p>' +
      '<div id="mpMap" class="mp-map"></div>' +
      // Tayyor buyruqlar
      '<h3 class="set-h"><svg class="i"><use href="#i-bolt"/></svg>Tayyor buyruqlar</h3>' +
      '<p class="hint small">Solihga «iş rejimi» deb yozsangiz, bir neçta amal birdan bajariladi.</p>' +
      '<div id="mpList" class="mp-list"></div>' +
      '<details id="mpAdd" class="f3-add"><summary><svg class="i"><use href="#i-plus"/></svg>Yangi tayyor buyruq</summary>' +
      '<form id="mpForm" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Nomi</span><input id="mpName" maxlength="30" placeholder="kino rejimi" required></label>' +
      '<div id="mpSteps" class="mp-steps"></div>' +
      '<button id="mpStepAdd" class="btn-ghost" type="button"><svg class="i"><use href="#i-plus"/></svg><span>Amal qöşiş</span></button>' +
      '<p class="hint small">Köpi bilan 8 ta amal. Terminal, öçiriş kabi jiddiy amallar tayyor buyruqqa qöşilmaydi.</p>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button></form></details>' +
      // Kompyuter vaqti
      '<h3 class="set-h"><svg class="i"><use href="#i-monitor"/></svg>Kompyuter vaqti (7 kun)</h3>' +
      '<label class="switch-row"><span class="lb">Qaysi dastur oldinda turganini hisoblaş</span><input id="mpTrack" type="checkbox" class="switch"></label>' +
      '<div id="mpUsage" class="mp-usage"></div>' +
      '</div>');
    el('mpPermBtn').onclick = checkPerms;
    el('mpBrief').onchange = saveBrief;
    el('mpFocus').onchange = () => saveFocus({ on: el('mpFocus').checked });
    el('mpTrack').onchange = toggleTrack;
    el('mpStepAdd').onclick = () => addStepRow();
    el('mpForm').onsubmit = saveMacro;
    addStepRow();
  }

  async function loadMacPlus() {
    if (!el('macPlus')) return;
    loadPerms();
    loadHotkey();
    loadBrief();
    try {
      const [m, f, u] = await Promise.all([api('mac', { op: 'macros' }), api('mac', { op: 'focus' }), api('mac', { op: 'usage', days: 7 })]);
      if (m && m.ok) { macros = m.macros || {}; defaults = m.defaults || []; renderMacros(); }
      if (f && f.ok) { focus = { on: !!f.on, map: f.map || {} }; renderFocus(); }
      if (u && u.ok) renderUsage(u);
    } catch (e) { el('mpList').innerHTML = '<p class="muted">Internet yöq.</p>'; }
  }

  // --- Tez yoziş tugmasi (mac op=hotkey) ---
  const HK_MODS = [['cmd', '⌘', 'Command'], ['ctrl', '⌃', 'Control'], ['alt', '⌥', 'Option'], ['shift', '⇧', 'Shift']];
  const HK_KEYS = ['space', 'return'].concat('abcdefghijklmnopqrstuvwxyz'.split(''));
  let hk = null, hkEdit = null;
  const hkKeyName = (k) => (k === 'space' ? 'Space' : k === 'return' ? 'Return' : k.toUpperCase());
  function hkParse(s) {
    const parts = String(s || '').toLowerCase().split('+').map((x) => x.trim()).filter(Boolean);
    return { mods: HK_MODS.map((m) => m[0]).filter((m) => parts.includes(m)), key: parts.find((x) => HK_KEYS.includes(x)) || 'space' };
  }
  const hkJoin = (h) => h.mods.concat([h.key]).join('+');
  const hkCaps = (h) => h.mods.map((m) => { const d = HK_MODS.find((x) => x[0] === m); return '<kbd title="' + d[2] + '">' + d[1] + ' ' + d[2] + '</kbd>'; }).join('<i>+</i>') + (h.mods.length ? '<i>+</i>' : '') + '<kbd>' + hkKeyName(h.key) + '</kbd>';

  // ⇧ yolğiz yetmaydi (katta harf yozilganda oçilib ketadi); tizim tugmalari band
  const HK_SYS = ['cmd+c', 'cmd+v', 'cmd+x', 'cmd+z', 'cmd+a', 'cmd+s', 'cmd+q', 'cmd+w', 'cmd+t', 'cmd+n', 'cmd+o', 'cmd+p', 'cmd+f', 'cmd+h', 'cmd+m', 'cmd+space', 'cmd+shift+z', 'cmd+alt+space', 'ctrl+space', 'cmd+shift+3', 'cmd+shift+4', 'cmd+shift+5'];
  function hkCheck(h) {
    if (!h.mods.some((m) => m !== 'shift')) return 'Kamida bitta: ⌘, ⌃ yoki ⌥ ni tanlang (⇧ yolğiz yetmaydi)';
    if (HK_SYS.includes(hkJoin(h))) return 'Bu tugmalar Mac\'da band (masalan nusxalaş) — boşqasini tanlang';
    return '';
  }

  async function loadHotkey() {
    try {
      const r = await api('mac', { op: 'hotkey' });
      if (!r || !r.ok) { el('mpHkBox').classList.add('hidden'); return; } // eski server
      hk = hkParse(r.hotkey || 'alt+space'); hkEdit = null; renderHotkey();
    } catch (e) { /* oflayn */ }
  }

  function renderHotkey() {
    const box = el('mpHk'); if (!box || !hk) return;
    el('mpHkBox').classList.remove('hidden');
    if (!hkEdit) {
      box.innerHTML = '<div class="hk-now">' + hkCaps(hk) + '</div>' +
        '<button id="mpHkEdit" class="btn-ghost" type="button"><svg class="i"><use href="#i-pencil"/></svg><span>Özgartiriş</span></button>' +
        '<p class="hint small">Özgarişni Mac taxminan 5 daqiqada oladi. Mac dasturi 2.2.0 yoki yangisi kerak — eski bölsa Telegram\'da /mac bilan qayta örnating.</p>';
      el('mpHkEdit').onclick = () => { hkEdit = { mods: hk.mods.slice(), key: hk.key }; renderHotkey(); };
      return;
    }
    box.innerHTML = '<div class="hk-now prev">' + hkCaps(hkEdit) + '</div>' +
      '<p class="lb">Birga bosiladigan tugmalar — kamida bittasi ⌘, ⌃ yoki ⌥</p><div class="hk-mods">' +
      HK_MODS.map((m) => '<button type="button" class="hk-mod' + (hkEdit.mods.includes(m[0]) ? ' on' : '') + '" data-m="' + m[0] + '" aria-pressed="' + hkEdit.mods.includes(m[0]) + '"><b>' + m[1] + '</b><span>' + m[2] + '</span></button>').join('') + '</div>' +
      '<label><span class="lb">Asosiy tugma</span><select id="mpHkKey">' + HK_KEYS.map((k) => '<option value="' + k + '"' + (k === hkEdit.key ? ' selected' : '') + '>' + hkKeyName(k) + '</option>').join('') + '</select></label>' +
      (hkCheck(hkEdit) ? '<p class="hk-warn">' + hkCheck(hkEdit) + '</p>' : '') +
      '<div class="fx-acts"><button id="mpHkSave" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button>' +
      '<button id="mpHkCancel" class="btn-ghost" type="button"><span>Bekor</span></button></div>';
    box.querySelectorAll('.hk-mod').forEach((b) => { b.onclick = () => {
      const m = b.dataset.m; hkEdit.mods = hkEdit.mods.includes(m) ? hkEdit.mods.filter((x) => x !== m) : HK_MODS.map((x) => x[0]).filter((x) => x === m || hkEdit.mods.includes(x));
      renderHotkey();
    }; });
    el('mpHkKey').onchange = () => { hkEdit.key = el('mpHkKey').value; renderHotkey(); };
    el('mpHkCancel').onclick = () => { hkEdit = null; renderHotkey(); };
    el('mpHkSave').onclick = saveHotkey;
  }

  async function saveHotkey() {
    const err = hkCheck(hkEdit);
    if (err) return toast(err);
    const b = el('mpHkSave'); b.disabled = true;
    try {
      const r = await api('mac', { op: 'hotkey', hotkey: hkJoin(hkEdit) });
      if (!r || !r.ok) { b.disabled = false; return toast((r && r.error) || 'Saqlanmadi'); }
      hk = hkParse(r.hotkey || hkJoin(hkEdit)); hkEdit = null;
      haptic('success'); toast('Saqlandi — Mac 5 daqiqa içida oladi');
      renderHotkey();
    } catch (e) { b.disabled = false; toast('Internet yöq'); }
  }

  // --- Kun oynasi (mac op=brief) ---
  function renderBrief(r) {
    const box = el('mpBrBox'); if (!box) return;
    if (!r || !r.ok || typeof r.on !== 'boolean') { box.classList.add('hidden'); return; } // eski server
    el('mpBrief').checked = r.on;
    const p = r.preview || {};
    el('mpBrPrev').innerHTML = (p.title || p.text)
      ? '<p class="lb">Namuna</p><div class="mp-brief-card' + (r.on ? '' : ' off') + '">' + (p.title ? '<b>' + esc(p.title) + '</b>' : '') + (p.text ? '<p>' + esc(p.text) + '</p>' : '') + '</div>'
      : '';
    box.classList.remove('hidden');
  }
  async function loadBrief() {
    try { renderBrief(await api('mac', { op: 'brief' })); } catch (e) { /* oflayn */ }
  }
  async function saveBrief() {
    const cb = el('mpBrief'), on = cb.checked;
    cb.disabled = true;
    try {
      const r = await api('mac', { op: 'brief', on });
      if (!r || !r.ok) { cb.checked = !on; return toast((r && r.error) || 'Saqlanmadi'); }
      haptic('success'); toast(on ? 'Kun oynasi yoqildi' : 'Kun oynasi öçirildi');
      renderBrief(Object.assign({ on }, r, { ok: true }));
    } catch (e) { cb.checked = !on; toast('Internet yöq'); } finally { cb.disabled = false; }
  }

  // --- Ruxsatlar ---
  const PERM_ORDER = ['accessibility', 'screen', 'automation', 'fulldisk'];
  let permBusy = false;

  /** Ruxsatlar röyxati: ✅ / ❌ / ❔, ❌ yonida «Oçiş» */
  function renderPerms(r) {
    const box = el('mpPerms');
    if (!box) return;
    if (r && r.old === true) {
      // Mac'dagi Solih dasturi eski: tekşiruv yuborilmaydi, yöriqnomani darhol körsatamiz
      box.innerHTML = '<div class="mp-perm bad"><span class="mk">⚠️</span><div><b>Mac dasturini yangilang</b><small>' +
        esc(r.hint || "Mac'dagi Solih dasturi eski. Telegram'da /mac buyruği bilan qayta örnating.") + '</small></div></div>';
      return;
    }
    const labels = (r && r.labels) || {};
    const last = r && r.last;
    if (!last || !Array.isArray(last.perms)) {
      box.innerHTML = '<p class="muted small">' + (r && r.online === false ? 'Mac hozir ulanmagan.' : 'Hali tekşirilmagan.') + '</p>';
      return;
    }
    const list = last.perms.slice().sort((a, b) => PERM_ORDER.indexOf(a.key) - PERM_ORDER.indexOf(b.key));
    box.innerHTML = list.map((p) => {
      const mark = p.ok === true ? '✅' : p.ok === false ? '❌' : '❔';
      const apps = Array.isArray(p.apps) && p.apps.length ? '<small>' + p.apps.map((a) => (a.ok === true ? '✅ ' : a.ok === false ? '❌ ' : '❔ ') + esc(a.name)).join(' · ') + '</small>' : '';
      const note = p.note ? '<small>' + esc(p.note) + '</small>' : '';
      return '<div class="mp-perm' + (p.ok === false ? ' bad' : '') + '"><span class="mk">' + mark + '</span>' +
        '<div><b>' + esc(labels[p.key] || p.key) + (p.optional ? ' <em>ixtiyoriy</em>' : '') + '</b>' + note + apps + '</div>' +
        (p.ok === false ? '<button type="button" class="btn-ghost mp-open" data-k="' + esc(p.key) + '">Oçiş</button>' : '') + '</div>';
    }).join('') + '<p class="muted small">Tekşirildi: ' + esc(permTime(last.ts)) + '</p>';
    box.querySelectorAll('.mp-open').forEach((b) => { b.onclick = () => openPerm(b); });
  }

  function permTime(ts) {
    const d = new Date(typeof ts === 'number' && ts < 1e12 ? ts * 1000 : ts);
    if (isNaN(d)) return '';
    const p = (n) => String(n).padStart(2, '0');
    return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  async function loadPerms() {
    try { const r = await api('mac', { op: 'perms' }); if (r && r.ok) renderPerms(r); } catch (e) { /* oflayn */ }
  }

  /** Mac'da tekşiruv boşlanadi, har 3 s da natijani kutamiz (30 s gaça) */
  async function checkPerms() {
    if (permBusy) return;
    const btn = el('mpPermBtn');
    permBusy = true; setBusy(btn, true, 'Tekşirilmoqda…');
    try {
      const r0 = await api('mac', { op: 'perms', check: true });
      if (!r0 || !r0.ok) throw new Error((r0 && r0.error) || 'Boşlanmadi');
      if (r0.old === true) { renderPerms(r0); return; }
      if (r0.online === false) { renderPerms(r0); toast('Mac hozir ulanmagan — yoqilganda tekşiriladi'); return; }
      const t0 = r0.last ? r0.last.ts : 0;
      let r = r0;
      for (let i = 0; i < 10; i++) {
        await new Promise((res) => setTimeout(res, 3000));
        r = await api('mac', { op: 'perms' });
        if (r && r.last && r.last.ts !== t0) break;
      }
      renderPerms(r);
      if (r && r.last && r.last.ts !== t0) haptic('success'); else toast('Mac javob bermadi — keyinroq qayta tekşiring');
    } catch (e) { toast('⚠️ ' + e.message); } finally { permBusy = false; setBusy(btn, false); }
  }

  async function openPerm(b) {
    b.disabled = true;
    try {
      const r = await api('mac', { op: 'perms', open: b.dataset.k });
      toast(r && r.ok ? 'Mac\'da sozlama sahifasi oçildi' : '⚠️ ' + ((r && r.error) || 'Oçilmadi'));
    } catch (e) { toast('⚠️ ' + e.message); }
    b.disabled = false;
  }

  // --- Diqqat rejimi ---
  function renderFocus() {
    el('mpFocus').checked = focus.on;
    const names = Object.keys(macros);
    el('mpMap').classList.toggle('off', !focus.on);
    el('mpMap').innerHTML = FOCUS_CATS.map((c) =>
      '<label class="mp-map-row"><span>' + esc(c) + '</span><select data-cat="' + esc(c) + '"><option value="">— heç narsa</option>' +
      names.map((n) => '<option' + (focus.map[c] === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>').join('');
    el('mpMap').querySelectorAll('select').forEach((s) => {
      s.onchange = () => {
        const map = Object.assign({}, focus.map);
        if (s.value) map[s.dataset.cat] = s.value; else delete map[s.dataset.cat];
        saveFocus({ map });
      };
    });
  }

  async function saveFocus(patch) {
    try {
      const r = await api('mac', Object.assign({ op: 'focus' }, patch));
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      focus = { on: !!r.on, map: r.map || focus.map };
      haptic('success');
      if ('on' in patch) toast(focus.on ? 'Diqqat rejimi yoqildi' : 'Diqqat rejimi öçirildi');
      renderFocus();
    } catch (e) { toast('Internet yöq'); renderFocus(); }
  }

  // --- Tayyor buyruqlar ---
  function renderMacros() {
    const names = Object.keys(macros);
    el('mpList').innerHTML = names.length ? names.map((n) =>
      '<div class="mp-macro" data-name="' + esc(n) + '"><div class="mp-macro-main"><b>' + esc(n) + (defaults.indexOf(n) >= 0 ? ' <em>standart</em>' : '') + '</b>' +
      '<small>' + esc((macros[n] || []).map(stepText).join(' · ')) + '</small></div>' +
      '<button class="icon-btn sm" data-a="run" type="button" aria-label="Bajariş" title="Hozir bajariş"><svg class="i"><use href="#i-play"/></svg></button>' +
      '<button class="icon-btn sm" data-a="del" type="button" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>').join('')
      : '<p class="muted">Tayyor buyruq yöq.</p>';
    el('mpList').querySelectorAll('.mp-macro').forEach((row) => {
      const name = row.dataset.name;
      row.querySelector('[data-a="run"]').onclick = (e) => runMacro(e.currentTarget, name);
      const del = row.querySelector('[data-a="del"]');
      del.onclick = () => {
        if (!del.dataset.sure) { del.dataset.sure = '1'; del.classList.add('sure'); haptic('light'); toast('Öçiriş uçun yana bir bor bosing'); setTimeout(() => { delete del.dataset.sure; del.classList.remove('sure'); }, 3000); return; }
        deleteMacro(name);
      };
    });
  }

  async function runMacro(b, name) {
    b.disabled = true;
    try {
      const r = await api('mac', { op: 'macroRun', name });
      if (!r.ok) toast(r.error || 'Bajarilmadi'); else { haptic('success'); toast(r.text || 'Mac\'ga yuborildi'); }
    } catch (e) { toast('Internet yöq'); } finally { b.disabled = false; }
  }

  async function deleteMacro(name) {
    try {
      const r = await api('mac', { op: 'macroDelete', name });
      if (!r.ok) return toast(r.error || 'Öçirilmadi');
      macros = r.macros || macros; haptic('success'); toast('Öçirildi');
      renderMacros(); renderFocus();
    } catch (e) { toast('Internet yöq'); }
  }

  function addStepRow() {
    const box = el('mpSteps');
    if (box.children.length >= 8) return toast('Köpi bilan 8 ta amal');
    const row = document.createElement('div');
    row.className = 'mp-step';
    row.innerHTML = '<select>' + STEP_ACTIONS.map((a) => '<option value="' + a[0] + '">' + esc(a[1]) + '</option>').join('') + '</select>' +
      '<input maxlength="200" autocomplete="off">' +
      '<button class="icon-btn sm" type="button" aria-label="Amalni olib taşlaş"><svg class="i"><use href="#i-x"/></svg></button>';
    const sel = row.querySelector('select'), inp = row.querySelector('input');
    const sync = () => {
      const a = STEP_ACTIONS.find((x) => x[0] === sel.value);
      inp.placeholder = a[3]; inp.classList.toggle('hidden', !a[2]);
      inp.inputMode = a[2] === 'value' ? 'numeric' : 'text';
    };
    sel.onchange = sync; sync();
    row.querySelector('button').onclick = () => { row.remove(); if (!box.children.length) addStepRow(); };
    box.appendChild(row);
  }

  async function saveMacro(e) {
    e.preventDefault();
    const name = el('mpName').value.trim();
    const steps = [];
    for (const row of el('mpSteps').children) {
      const action = row.querySelector('select').value;
      const a = STEP_ACTIONS.find((x) => x[0] === action);
      const v = row.querySelector('input').value.trim();
      if (a[2] && !v) return toast('«' + a[1] + '» uçun qiymat yozing');
      steps.push(a[2] === 'value' ? { action, value: Math.max(0, Math.min(100, Number(v) || 0)) } : a[2] ? { action, target: v } : { action });
    }
    try {
      const r = await api('mac', { op: 'macroSave', name, steps });
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      macros = r.macros || macros;
      haptic('success'); toast('«' + name + '» saqlandi');
      el('mpForm').reset(); el('mpSteps').innerHTML = ''; addStepRow();
      el('mpAdd').open = false;
      renderMacros(); renderFocus();
    } catch (err) { toast('Internet yöq'); }
  }

  // --- Kompyuter vaqti ---
  const hours = (min) => { const h = Math.floor(min / 60), m = min % 60; return h ? h + ' soat' + (m ? ' ' + m + ' daq' : '') : m + ' daq'; };

  function renderUsage(u) {
    el('mpTrack').checked = !!u.tracking;
    const days = u.days || [];
    if (!u.tracking) { el('mpUsage').innerHTML = '<p class="muted">Hisoblaş öçiq. Yoqsangiz, Mac har 5 daqiqada faqat oldindagi dastur nomini yuboradi.</p>'; return; }
    if (!u.total) { el('mpUsage').innerHTML = '<p class="muted">Hali ma\'lumot yöq. Mac ulangan bölsa, bir soatda paydo böladi.</p>'; return; }
    const maxD = Math.max(1, ...days.map((d) => d.minutes));
    const t = ymd(today(0));
    const top = (u.list || []).slice(0, 6);
    const maxL = Math.max(1, ...top.map((x) => x.minutes));
    el('mpUsage').innerHTML =
      '<p class="mp-total"><b>' + hours(u.total) + '</b><span>7 kunda · kuniga ~' + hours(Math.round(u.total / Math.max(1, days.length))) + '</span></p>' +
      '<div class="mp-week">' + days.map((d) => {
        const x = parseYmd(d.date);
        return '<div class="mp-day' + (d.date === t ? ' now' : '') + '" title="' + esc(hours(d.minutes)) + '"><span class="mp-col"><i style="height:' + Math.max(d.minutes ? 4 : 0, Math.round((d.minutes / maxD) * 100)) + '%"></i></span>' +
          '<small>' + WEEK[x.getDay()] + '</small></div>';
      }).join('') + '</div>' +
      '<div class="mp-apps">' + top.map((x) => '<div class="mp-app"><div class="mp-app-t"><span>' + esc(x.label) + '</span><b>' + hours(x.minutes) + '</b></div>' +
        '<div class="progress"><i style="width:' + Math.round((x.minutes / maxL) * 100) + '%"></i></div></div>').join('') + '</div>';
  }

  async function toggleTrack() {
    const on = el('mpTrack').checked;
    try {
      const r = await api('mac', { op: 'usageToggle', on });
      if (!r.ok) throw new Error(r.error);
      haptic('success');
      const u = await api('mac', { op: 'usage', days: 7 });
      if (u && u.ok) renderUsage(u);
    } catch (e) { el('mpTrack').checked = !on; toast('Saqlanmadi'); }
  }

  // ---------- Ulaş ----------
  function init() {
    addIcons();
    buildSearch();
    if (!hookMac()) setTimeout(hookMac, 500);
    document.addEventListener('digest-data', (e) => onDigest(e.detail));
    if (window.lastDigest) onDigest(window.lastDigest);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
