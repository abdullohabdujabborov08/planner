// Personal App — ilovaning özida: kun kartalari (ertalab / keçqurun / hafta), Solih bilan yozma suhbat,
// sozlamalar (ism, vaqtlar, parol, Face ID) va Face ID bilan kiriş.
// app.js dagi api(), toast(), haptic(), esc(), go(), setBusy(), getToken(), setToken(), loadHome() dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  const CHAT_KEY = 'sy_chat';
  const CHAT_MAX = 60;
  const DEVICE = /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Kompyuter';
  const canPasskey = () => !IN_TELEGRAM && !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  const b64u = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
  const unb64u = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const hmNow = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const signedIn = () => IN_TELEGRAM || !!getToken();

  // ---------- Ikonkalar va joylar ----------

  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></symbol>' +
      '<symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></symbol>' +
      '<symbol id="i-face" viewBox="0 0 24 24"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0"/></symbol>');
  }

  const btnIcon = (id, icon, label) => '<button id="' + id + '" class="icon-btn" aria-label="' + label + '" title="' + label + '"><svg class="i"><use href="#i-' + icon + '"/></svg></button>';

  function buildUi() {
    // Bosh ekran: sarlavhaga yozişiş va sozlamalar tugmalari
    const homeBar = document.querySelector('#screen-home .bar');
    el('logoutBtn').insertAdjacentHTML('beforebegin', btnIcon('setBtn', 'gear', 'Sozlamalar'));
    homeBar.classList.add('bar-ilova');
    // Rejalaştiruvçi: yozişiş tugmasi
    // Kun kartalari — salomlaşuvdan keyin
    document.querySelector('#screen-home .hello').insertAdjacentHTML('afterend', '<div id="dayCards"></div>');
    // Tezkor tugmalar: 4-tugma — yozişiş
    // Kiriş ekrani: Face ID va parol maslahati
    el('loginBtn').insertAdjacentHTML('afterend',
      '<button type="button" id="pkLoginBtn" class="btn-ghost pk-login hidden"><svg class="i"><use href="#i-face"/></svg><span>Face ID bilan kiriş</span></button>');
    el('loginErr').insertAdjacentHTML('afterend',
      '<p class="hint login-tip">Parol yöqmi? Telegram\'da Solih botiga <b>/parol 123456</b> yozing yoki bot menyusidagi «Reja» → «Sozlamalar»\'dan qöying.</p>');

    document.body.insertAdjacentHTML('beforeend',
      // Yozma suhbat oynasi
      '<div id="chatSheet" class="sheet hidden"><div class="sheet-card chat-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-chat"/></svg>Solih bilan yozişiş</b>' +
      '<button id="chatStop" class="icon-btn chat-stop" aria-label="Töxta" title="Mac\'ni töxtat"><svg class="i"><use href="#i-ban"/></svg></button>' +
      '<button id="chatClose" class="icon-btn" aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<div id="chatList" class="chat-list"></div>' +
      '<form id="chatForm" class="chat-form"><input id="chatInput" autocomplete="off" placeholder="Masalan: dökonni 17 ga köçir">' +
      '<button type="submit" id="chatSend" class="btn-accent chat-send" aria-label="Yuboriş"><svg class="i"><use href="#i-send"/></svg></button></form>' +
      '</div></div>' +
      // Sozlamalar oynasi
      '<div id="setSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-gear"/></svg>Sozlamalar</b>' +
      '<button id="setClose" class="icon-btn" aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<label><span class="lb"><svg class="i"><use href="#i-sparkles"/></svg>Solih sizga qanday murojaat qilsin?</span><input id="sName" maxlength="40" placeholder="Masalan: Abdulloh"></label>' +
      '<div class="row"><label><span class="lb"><svg class="i"><use href="#i-sunrise"/></svg>Ertalabki reja</span><input id="sMorning" type="time"></label>' +
      '<label><span class="lb"><svg class="i"><use href="#i-moon"/></svg>Keçki hisobot</span><input id="sEvening" type="time"></label></div>' +
      '<label><span class="lb"><svg class="i"><use href="#i-calendar"/></svg>Ertangi reja eslatmasi</span><input id="sPlan" type="time"></label>' +
      '<label class="switch-row"><span class="lb"><svg class="i"><use href="#i-moon"/></svg>Namoz vaqtlari kun rejasida</span><input id="sNamoz" type="checkbox" class="switch"></label>' +
      '<button id="sSave" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button>' +
      '<h3 class="set-h"><svg class="i"><use href="#i-lock"/></svg>Ilovaga kiriş</h3>' +
      '<p id="sPassState" class="hint"></p>' +
      '<label><span class="lb">Yangi parol</span><input id="sPass" type="password" autocomplete="new-password" placeholder="Kamida 6 belgi, böş joysiz"></label>' +
      '<button id="sPassBtn" class="btn-ghost" type="button"><svg class="i"><use href="#i-lock"/></svg><span>Parolni saqlaş</span></button>' +
      '<div id="sPkBox" class="hidden"><p id="sPkState" class="hint pk-state"></p>' +
      '<button id="sPkBtn" class="btn-ghost" type="button"><svg class="i"><use href="#i-face"/></svg><span>Face ID bilan kirişni yoqiş</span></button>' +
      '<button id="sPkDel" class="btn-ghost del hidden" type="button"><svg class="i"><use href="#i-x"/></svg><span>Face ID kirişini öçiriş</span></button></div>' +
      '</div></div>');
  }

  // ---------- Kun kartalari ----------

  let cardReq = 0;

  async function loadCards() {
    if (!signedIn()) return;
    const my = ++cardReq;
    let d;
    try { d = await api('digest'); } catch (e) { return; }
    if (my !== cardReq || !d || !d.ok) return;
    window.lastDigest = d;
    document.dispatchEvent(new CustomEvent('digest-data', { detail: d }));
    const now = hmNow();
    const evening = now >= d.evening || now < '04:00';
    let html = '';
    if (d.missed && now < '12:00') {
      html += '<div class="day-card"><b class="dc-title"><svg class="i"><use href="#i-calendar"/></svg>Keça ertangi reja tasdiqlanmadi</b>' +
        '<p class="dc-text">Bugungi vazifalarni bir kör çiqing: vaqtlari töğrimi?</p>' +
        '<button class="btn-ghost dc-plan" type="button"><svg class="i"><use href="#i-list"/></svg><span>Körib çiqiş</span></button></div>';
    }
    if (evening && (d.left.length || !d.energy)) {
      html += '<div id="cardKech" class="day-card"><b class="dc-title"><svg class="i"><use href="#i-moon"/></svg>Kun yakuni</b>' +
        '<p class="dc-text dc-stat"><span><svg class="i xs"><use href="#i-check-circle"/></svg>Bajarildi: ' + d.done + '</span><span><svg class="i xs"><use href="#i-clock"/></svg>Qolgan: ' + d.left.length + (d.left.length ? ' — belgilab çiqing' : '') + '</span></p>' +
        d.left.map((t) => '<div class="dc-task" data-id="' + esc(t.id) + '"><span><em>' + esc(t.start) + '</em> ' + esc(t.title) + '</span>' +
          '<span class="dc-acts"><button data-a="done" title="Bajarildi" aria-label="Bajarildi"><svg class="i"><use href="#i-check"/></svg></button><button data-a="tomorrow" title="Ertaga" aria-label="Ertaga"><svg class="i"><use href="#i-arrow"/></svg></button><button data-a="delete" title="Bekor" aria-label="Bekor"><svg class="i"><use href="#i-ban"/></svg></button></span></div>').join('') +
        '<p class="dc-text dc-en"><svg class="i xs"><use href="#i-sparkles"/></svg>Bugungi energiyangiz:</p><div class="energy">' +
        [1, 2, 3, 4, 5].map((n) => '<button data-e="' + n + '" class="' + (d.energy === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>';
    }
    if (evening && d.weekly) {
      html += '<div id="cardHafta" class="day-card"><b class="dc-title"><svg class="i"><use href="#i-target"/></svg>' + esc(d.weekly[0].replace(/^📊\s*/, '')) + '</b>' +
        d.weekly.slice(1).map((l) => '<p class="dc-text">' + esc(l) + '</p>').join('') + '</div>';
    }
    const box = el('dayCards');
    box.innerHTML = html;
    box.querySelectorAll('.dc-plan').forEach((b) => { b.onclick = openTodayPlan; });
    box.querySelectorAll('.dc-task button').forEach((b) => { b.onclick = () => taskAct(b); });
    box.querySelectorAll('.energy button').forEach((b) => { b.onclick = () => setEnergy(b); });
    focusCardFromUrl();
  }

  function openTodayPlan() {
    const q = new URLSearchParams(location.search);
    q.set('reja', 'bugun');
    location.href = location.pathname + '?' + q.toString() + '#home';
  }

  async function taskAct(b) {
    const row = b.closest('.dc-task');
    const action = b.dataset.a;
    row.classList.add('busy');
    try {
      const r = await api(action, { id: row.dataset.id });
      if (!r.ok) throw new Error(r.error || 'Bajarilmadi');
      haptic('success');
      toast(action === 'done' ? '✅ Bajarildi' : action === 'tomorrow' ? '➡️ Ertaga köçirildi' : '✖️ Bekor qilindi');
      loadHome();
    } catch (e) {
      row.classList.remove('busy');
      toast('⚠️ ' + e.message);
    }
  }

  async function setEnergy(b) {
    try {
      const r = await api('energy', { value: Number(b.dataset.e) });
      if (!r.ok) throw new Error(r.error);
      haptic('success');
      toast('✅ ' + r.text);
      loadCards();
    } catch (e) { toast('⚠️ ' + e.message); }
  }

  /** Bildiriş bosilganda (?karta=kech | hafta) — öşa kartaga olib boradi */
  function focusCardFromUrl() {
    const q = new URLSearchParams(location.search);
    const k = q.get('karta');
    if (!k) return;
    const card = el(k === 'hafta' ? 'cardHafta' : 'cardKech');
    if (!card) return;
    q.delete('karta');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('flash');
  }

  // ---------- Yozma suhbat ----------

  let chat = [];
  let chatBusy = false;
  let chatChanged = false;

  function chatLoad() {
    try { chat = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]'); } catch (e) { chat = []; }
    if (!chat.length) chat.push({ who: 'bot', text: 'Salom! Menga oddiy gap bilan yozing:\n• «ertaga 15:00 da dökonga boraman»\n• «bugun nima rejam bor?»\n• «dökonni 17 ga köçir», «zalni bajardim»\n• «ertaga darsim 9 da boşlanadi»\nBuyruqlar: /bugun, /ertaga, /takroriy', buttons: [] });
  }
  function chatSave() {
    chat = chat.slice(-CHAT_MAX);
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat)); } catch (e) { /* xotira yöq */ }
  }

  function chatRender() {
    const list = el('chatList');
    list.innerHTML = chat.map((m, i) => '<div class="msg ' + m.who + '"><div class="bubble">' + esc(m.text) + '</div>' +
      (m.file ? '<div class="fcard" data-fid="' + esc(m.file.id) + '">' + (/^image\//.test(m.file.mime || '') ? '<img class="fimg" alt="">' : '') +
        '<div class="frow"><svg class="i"><use href="#i-note"/></svg><div><b>' + esc(m.file.name || 'fayl') + '</b><span>' + fsize(m.file.size) + '</span></div>' +
        '<button type="button" class="fdl"><svg class="i"><use href="#i-download"/></svg>Yuklab oliş</button></div></div>' : '') +
      (m.buttons && m.buttons.length && !m.used ? '<div class="msg-btns">' + m.buttons.map((row) => '<div class="msg-row">' +
        row.map((b) => '<button data-i="' + i + '" data-d="' + esc(b.data) + '">' + esc(b.text) + '</button>').join('') + '</div>').join('') + '</div>' : '') +
      '</div>').join('') + (chatBusy ? '<div class="msg bot"><div class="bubble typing">Solih yozyapti…</div></div>' : '');
    list.querySelectorAll('.msg-btns button').forEach((b) => { b.onclick = () => chatButton(b); });
    if (window.macAfterRender) window.macAfterRender(list);
    list.scrollTop = list.scrollHeight;
  }
  const fsize = (n) => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  /** Ilova qutisidan (appInbox) kelgan xabarlarni suhbatga qöşadi; yangilari sonini qaytaradi */
  window.chatInject = function (items) {
    if (!items || !items.length) return 0;
    chatLoad();
    items.forEach((it) => chat.push({ who: 'bot', text: it.text || '', buttons: it.buttons || [], file: it.file || null, inbox: it.id }));
    chatSave();
    if (!el('chatSheet').classList.contains('hidden')) chatRender();
    return items.length;
  };
  window.chatIsOpen = () => !!el('chatSheet') && !el('chatSheet').classList.contains('hidden');
  window.chatStopMac = () => chatSend({ text: 'Solih, töxta' }, '⛔ Töxta');

  async function chatSend(payload, echo) {
    if (chatBusy) return;
    chat.push({ who: 'me', text: echo, buttons: [] });
    chatBusy = true;
    chatRender();
    try {
      const r = await api('chat', payload);
      if (!r.ok) throw new Error(r.error || 'Javob kelmadi');
      (r.messages || []).forEach((m) => chat.push({ who: 'bot', text: m.text, buttons: m.buttons || [] }));
      chatChanged = true;
    } catch (e) {
      chat.push({ who: 'bot', text: 'Xatolik: ' + e.message, buttons: [] });
    } finally {
      chatBusy = false;
      chatSave();
      chatRender();
    }
  }

  function chatButton(b) {
    const m = chat[Number(b.dataset.i)];
    if (!m || m.used) return;
    m.used = true; // Telegram'dagidek: tugma bir marta bosiladi
    haptic('light');
    chatSend({ button: b.dataset.d }, b.textContent);
  }

  function openChat() {
    if (!signedIn()) return;
    chatLoad();
    chatChanged = false;
    el('chatSheet').classList.remove('hidden');
    chatRender();
    if (!/iPhone|iPad|Android/.test(navigator.userAgent)) el('chatInput').focus();
  }

  function closeChat() {
    el('chatSheet').classList.add('hidden');
    if (!chatChanged) return;
    const r = currentRoute();
    if (r === 'home') loadHome();
    if (r === 'planner') loadPlanner();
  }

  // ---------- Sozlamalar ----------

  let regOpts = null;

  async function openSettings() {
    el('setSheet').classList.remove('hidden');
    el('sPass').value = '';
    try {
      const r = await api('settings');
      if (!r.ok) throw new Error(r.error);
      fillSettings(r.settings);
    } catch (e) { toast('⚠️ ' + e.message); }
    if (canPasskey()) prefetchReg();
  }

  function fillSettings(s) {
    document.dispatchEvent(new CustomEvent('settings-data', { detail: s }));
    el('sName').value = s.name || '';
    el('sMorning').value = s.morning;
    el('sEvening').value = s.evening;
    el('sPlan').value = s.plan;
    el('sNamoz').checked = s.namoz !== false;
    el('sPassState').textContent = s.hasPassword ? 'Parol örnatilgan. Yangisini yozsangiz, boşqa qurilmalardan çiqib ketiladi.' : 'Parol hali yöq — alohida ilovaga (bosh ekrandan) kiriş uçun qöying.';
    const pk = el('sPkBox');
    pk.classList.toggle('hidden', !canPasskey());
    el('sPkState').textContent = s.passkeys ? 'Face ID bilan kiriş yoqilgan (' + s.passkeys + ' ta qurilma).' : 'Face ID yoqilsa, ilovaga parolsiz, yuzingiz bilan kirasiz.';
    el('sPkDel').classList.toggle('hidden', !s.passkeys);
  }

  async function saveSettings() {
    const b = el('sSave');
    setBusy(b, true, 'Saqlanmoqda…');
    try {
      const r = await api('settings', { set: { name: el('sName').value, morning: el('sMorning').value, evening: el('sEvening').value, plan: el('sPlan').value, namoz: el('sNamoz').checked } });
      if (!r.ok) throw new Error(r.error);
      fillSettings(r.settings);
      haptic('success');
      toast('✅ Saqlandi');
    } catch (e) { toast('⚠️ ' + e.message); } finally { setBusy(b, false); }
  }

  async function savePassword() {
    const pass = el('sPass').value;
    if (pass.length < 6 || /\s/.test(pass)) { toast('⚠️ Parol kamida 6 belgi, böş joysiz bölsin'); return; }
    const b = el('sPassBtn');
    setBusy(b, true, 'Saqlanmoqda…');
    try {
      const r = await api('setPassword', { password: pass });
      if (!r.ok) throw new Error(r.error);
      if (r.token) setToken(r.token); // şu qurilma kirgan holda qoladi
      el('sPass').value = '';
      haptic('success');
      toast(r.text || '✅ Parol saqlandi');
      const s = await api('settings');
      if (s.ok) fillSettings(s.settings);
    } catch (e) { toast('⚠️ ' + e.message); } finally { setBusy(b, false); }
  }

  async function prefetchReg() {
    try { const r = await api('pkRegOptions'); regOpts = r.ok ? r : null; } catch (e) { regOpts = null; }
  }

  /** iPhone talabi: Face ID oynasi tugma bosilişi bilan darhol çaqiriladi (oldindan await yöq) */
  function enablePasskey() {
    const o = regOpts;
    if (!o) { toast('⏳ Bir soniyadan keyin yana bosing'); prefetchReg(); return; }
    regOpts = null;
    navigator.credentials.create({ publicKey: {
      challenge: unb64u(o.challenge),
      rp: { name: 'Personal App', id: o.rpId },
      user: { id: unb64u(o.userId), name: o.userName, displayName: o.userName },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
      excludeCredentials: (o.exclude || []).map((id) => ({ type: 'public-key', id: unb64u(id) })),
      attestation: 'none',
      timeout: 60000
    } }).then((cred) => api('pkRegister', {
      id: b64u(cred.rawId), clientDataJSON: b64u(cred.response.clientDataJSON), attestationObject: b64u(cred.response.attestationObject), device: DEVICE
    })).then((r) => {
      if (!r.ok) throw new Error(r.error);
      haptic('success');
      toast('✅ Face ID bilan kiriş yoqildi');
      return api('settings').then((s) => { if (s.ok) fillSettings(s.settings); });
    }).catch((e) => {
      toast('⚠️ ' + (e && e.name === 'NotAllowedError' ? 'Face ID bekor qilindi' : e && e.name === 'InvalidStateError' ? 'Bu qurilmada Face ID allaqaçon yoqilgan' : (e && e.message) || 'Face ID yoqilmadi'));
    }).finally(prefetchReg);
  }

  function removePasskey() {
    confirmAsk('Face ID bilan kirişni öçirasizmi? Keyin parol bilan kirasiz.', async () => {
      try {
        const r = await api('pkRemove');
        if (!r.ok) throw new Error(r.error);
        toast('Face ID kirişi öçirildi');
        const s = await api('settings');
        if (s.ok) fillSettings(s.settings);
      } catch (e) { toast('⚠️ ' + e.message); }
    });
  }

  // ---------- Face ID bilan kiriş ----------

  let loginOpts = null;

  async function prefetchLogin() {
    if (!canPasskey() || getToken()) return;
    try { const r = await api('pkLoginOptions'); loginOpts = r.ok ? r : null; } catch (e) { loginOpts = null; }
  }

  function passkeyLogin() {
    const o = loginOpts;
    const err = el('loginErr');
    err.classList.add('hidden');
    if (!o) { toast('⏳ Bir soniyadan keyin yana bosing'); prefetchLogin(); return; }
    loginOpts = null;
    navigator.credentials.get({ publicKey: { challenge: unb64u(o.challenge), rpId: o.rpId, userVerification: 'required', timeout: 60000 } })
      .then((cred) => api('pkLogin', {
        id: b64u(cred.rawId), clientDataJSON: b64u(cred.response.clientDataJSON),
        authenticatorData: b64u(cred.response.authenticatorData), signature: b64u(cred.response.signature)
      }))
      .then((r) => {
        if (!r.ok) throw new Error(r.error || 'Kiriş bölmadi');
        setToken(r.token);
        haptic('success');
        go('home');
      })
      .catch((e) => {
        err.textContent = e && e.name === 'NotAllowedError' ? 'Face ID bekor qilindi yoki bu qurilmada yoqilmagan.' : (e && e.message) || 'Kiriş bölmadi';
        err.classList.remove('hidden');
        prefetchLogin();
      });
  }

  // ---------- Işga tuşiriş ----------

  function init() {
    addIcons();
    buildUi();
    el('chatClose').onclick = closeChat;
    el('chatStop').onclick = () => { haptic('medium'); window.chatStopMac(); };
    el('chatSheet').onclick = (e) => { if (e.target.id === 'chatSheet') closeChat(); };
    el('chatForm').onsubmit = (e) => {
      e.preventDefault();
      const t = el('chatInput').value.trim();
      if (!t || chatBusy) return;
      el('chatInput').value = '';
      chatSend({ text: t }, t);
    };
    el('setBtn').onclick = openSettings;
    el('setClose').onclick = () => el('setSheet').classList.add('hidden');
    el('setSheet').onclick = (e) => { if (e.target.id === 'setSheet') el('setSheet').classList.add('hidden'); };
    el('sSave').onclick = saveSettings;
    el('sPassBtn').onclick = savePassword;
    el('sPkBtn').onclick = enablePasskey;
    el('sPkDel').onclick = removePasskey;
    if (canPasskey()) {
      el('pkLoginBtn').classList.remove('hidden');
      el('pkLoginBtn').onclick = passkeyLogin;
      prefetchLogin();
      setInterval(() => { if (!getToken()) prefetchLogin(); }, 4 * 60000); // challenge 5 daqiqa yaşaydi
    }
    if (IN_TELEGRAM) el('installHint').classList.add('hidden');

    // Bosh ekran yangilanganda kartalar ham yangilansin
    const origLoadHome = window.loadHome;
    window.loadHome = function () { const r = origLoadHome.apply(this, arguments); loadCards(); return r; };
    if (currentRoute() === 'home') loadCards();
  }

  init();
})();
