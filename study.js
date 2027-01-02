// Öqiş agenti ekrani (#study): ochiq topşiriq va imtihonlar (muddat, bloklar progressi), guruhdan nusxalangan xabarni
// qöyib karta yasaş, bloklarga böliş, haftalik xulosa. Server: action 'study' (op: overview | add | plan | done | reopen | delete).
// app.js dagi api(), toast(), esc(), go(), confirmAsk(), SCREENS dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;

  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7);
  const mins = (n) => (n >= 60 ? Math.floor(n / 60) + ' soat' + (n % 60 ? ' ' + (n % 60) + ' daq' : '') : n + ' daq');
  const leftText = (n) => (n < 0 ? Math.abs(n) + ' kun keçikdi' : n === 0 ? 'bugun!' : n === 1 ? 'ertaga' : n + ' kun qoldi');

  function buildUi() {
    if (el('screen-study')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-study';
    sec.className = 'screen hidden study';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="stBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Öqiş agenti</span>' +
      '<button id="stRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="st-top"><span class="fin-cap">Ochiq topşiriqlar</span><b id="stCount">—</b></div>' +
      '<div id="stReview" class="st-review hidden"></div>' +
      '<div id="stRv" class="st-rv hidden" role="dialog" aria-label="Takrorlaş"></div>' +
      '<form id="stPaste" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Guruhdan xabarni qöyiş</span><textarea id="stText" rows="3" maxlength="600" placeholder="Fan: Matematika&#10;Topşiriq: 5-mavzu misollari&#10;Muddat: 25.12"></textarea></label>' +
      '<small class="hint">Xabarni nusxalab qöying — fan, muddat va turini özim topaman. Telegramda esa xabarni botga uzating (forward).</small>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Kartaga aylantir</span></button></form>' +
      '<div id="stList" class="st-list"></div>' +
      '<details class="st-manual"><summary>Qölda qöşiş</summary>' +
      '<form id="stForm" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Nomi</span><input id="stTitle" maxlength="90" placeholder="Algoritmlar: referat"></label>' +
      '<label><span class="lb">Fan (ixtiyoriy)</span><input id="stCourse" maxlength="60" placeholder="Matematika"></label>' +
      '<label><span class="lb">Turi</span><select id="stKind"></select></label>' +
      '<label><span class="lb">Muddat</span><input id="stDate" type="date"></label>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Qöşiş</span></button></form></details>' +
      '<h2 class="section"><svg class="i"><use href="#i-sparkles"/></svg>Haftalik xulosa</h2><pre id="stWeek" class="st-week"></pre>' +
      '<h2 class="section"><svg class="i"><use href="#i-check-circle"/></svg>Topşirilganlar</h2><div id="stDone" class="st-list"></div>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('study') < 0) SCREENS.push('study');
    el('stBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('stRefresh').onclick = () => load();
    el('stPaste').onsubmit = paste;
    el('stForm').onsubmit = manual;
  }

  async function load() {
    buildUi();
    try {
      const r = await api('study', { op: 'overview' });
      if (!r || !r.ok) { el('stCount').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r;
      render();
    } catch (e) { el('stCount').textContent = 'Internet yöq'; }
  }

  function render() {
    el('stCount').textContent = data.items.length ? data.items.length + ' ta' : 'Yöq';
    el('stKind').innerHTML = data.kinds.map((k) => '<option value="' + esc(k.kind) + '">' + esc(k.label) + '</option>').join('');
    el('stList').innerHTML = data.items.length ? data.items.map((it) => {
      const cls = it.left < 0 ? 'late' : it.left <= 1 ? 'hot' : it.left <= 3 ? 'soon' : '';
      const p = it.progress;
      return '<div class="st-card ' + cls + '">' +
        '<div class="st-main"><b>' + esc(it.title) + '</b>' +
        '<small>' + esc(it.kindLabel) + (it.course ? ' · ' + esc(it.course) : '') + ' · ' + mins(it.est_min) + '</small>' +
        '<small class="st-due">' + dm(it.deadline) + ' · ' + leftText(it.left) + '</small>' +
        (p ? '<div class="st-bar"><i style="width:' + Math.round(p.done * 100 / p.total) + '%"></i></div><small>Bloklar ' + p.done + ' / ' + p.total + '</small>' : (it.planned ? '' : '<small class="st-hint">Hali bloklarga bölinmagan</small>')) +
        (it.canCards ? '<small class="st-hint">🧠 ' + (it.cards ? it.cards + ' ta takrorlaş kartasi' : 'Takrorlaş kartalari yöq') + '</small>' : '') +
        '</div><div class="st-act">' +
        (it.canCards ? '<button class="btn-ghost sm" data-topic="' + esc(it.id) + '" type="button">🧠 ' + (it.cards ? 'Mavzuni yangilaş' : 'Mavzu qöşiş') + '</button>' : '') +
        (it.planned ? '' : '<button class="btn-accent sm" data-plan="' + esc(it.id) + '" type="button">🧩 Bloklarga böl</button>') +
        '<button class="btn-ghost sm" data-done="' + esc(it.id) + '" type="button">✅ Topşirildi</button>' +
        '<button class="icon-btn sm" data-del="' + esc(it.id) + '" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button>' +
        '</div>' +
        (it.canCards ? '<form class="st-topic hidden" data-tform="' + esc(it.id) + '"><textarea rows="5" maxlength="6000" placeholder="Konspekt, ma\'ruza matni yoki imtihon savollarini qöying"></textarea>' +
          '<small class="hint">AI shu matndan 10–20 ta savol-javob kartasi yasaydi. Kuniga 5 daqiqa: 1, 3, 7, 14 kundan keyin qayta söraladi.</small>' +
          '<button class="btn-accent" type="submit"><span>Kartalar yasaş</span></button></form>' : '') +
        '</div>';
    }).join('') : '<p class="empty">Ochiq topşiriq yöq. Guruhdan xabarni yuqoridagi maydonga qöying.</p>';
    el('stList').querySelectorAll('[data-topic]').forEach((b) => { b.onclick = () => { const f = el('stList').querySelector('[data-tform="' + b.dataset.topic + '"]'); f.classList.toggle('hidden'); if (!f.classList.contains('hidden')) f.querySelector('textarea').focus(); }; });
    el('stList').querySelectorAll('[data-tform]').forEach((f) => { f.onsubmit = (e) => topic(e, f); });
    renderReview();
    el('stList').querySelectorAll('[data-plan]').forEach((b) => { b.onclick = () => plan(b.dataset.plan); });
    el('stList').querySelectorAll('[data-done]').forEach((b) => { b.onclick = () => act('done', b.dataset.done, 'Topşirildi deb belgilandi'); });
    el('stList').querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => confirmAsk('Karta va rejadagi bloklari öçirilsinmi?', () => act('delete', b.dataset.del, 'Öçirildi')); });
    el('stWeek').textContent = data.weekly || '';
    el('stDone').innerHTML = data.done.length ? data.done.map((it) =>
      '<div class="st-card done"><div class="st-main"><b>' + esc(it.title) + '</b><small>' + esc(it.kindLabel) + ' · ' + dm(it.deadline) + '</small></div>' +
      '<div class="st-act"><button class="btn-ghost sm" data-re="' + esc(it.id) + '" type="button">Qayta ochiş</button></div></div>').join('')
      : '<p class="empty">Hali topşirilgan yöq.</p>';
    el('stDone').querySelectorAll('[data-re]').forEach((b) => { b.onclick = () => act('reopen', b.dataset.re, 'Qayta ochildi'); });
  }

  async function paste(e) {
    e.preventDefault();
    const text = el('stText').value.trim();
    if (!text) { toast('Xabarni qöying'); return; }
    await add({ text }, () => { el('stText').value = ''; });
  }

  async function manual(e) {
    e.preventDefault();
    const title = el('stTitle').value.trim(), deadline = el('stDate').value;
    if (!title || !deadline) { toast('Nom va muddatni töldiring'); return; }
    await add({ title, deadline, course: el('stCourse').value.trim(), kind: el('stKind').value }, () => { el('stTitle').value = ''; el('stCourse').value = ''; });
  }

  async function add(body, done) {
    try {
      const r = await api('study', Object.assign({ op: 'add' }, body));
      if (!r.ok) { toast(r.error || 'Qöşilmadi'); return; }
      done();
      toast(r.dup ? 'Bu karta oldin bor edi' : '📚 Karta qöşildi: ' + dm(r.item.deadline));
      if (typeof haptic === 'function') haptic('success');
      load();
    } catch (ex) { toast('Internet yöq'); }
  }

  // ---------- Takrorlaş kartalari ----------

  function renderReview() {
    const rv = data.review || { due: 0, left: 0, done: 0 };
    const box = el('stReview');
    if (rv.left > 0) {
      box.innerHTML = '<div><b>🧠 Bugun takrorlaş</b><small>' + rv.left + ' ta karta · ~' + Math.max(1, Math.ceil(rv.left / 2)) + ' daqiqa</small></div><button id="stRvStart" class="btn-accent sm" type="button">Boşlaş</button>';
      el('stRvStart').onclick = startReview;
    } else if (rv.done > 0) box.innerHTML = '<div><b>✓ Bugungi takrorlaş bajarildi</b><small>' + rv.done + ' ta karta. Ertaga davom etamiz.</small></div>';
    box.classList.toggle('hidden', !(rv.left > 0 || rv.done > 0));
  }

  async function topic(e, f) {
    e.preventDefault();
    const text = f.querySelector('textarea').value.trim();
    if (text.length < 40) { toast('Matn juda qisqa — konspekt yoki savollarni qöying'); return; }
    const btn = f.querySelector('button'); btn.disabled = true; btn.firstChild.textContent = 'Yasalmoqda…';
    try {
      const r = await api('study', { op: 'topic', id: f.dataset.tform, text });
      toast(r.ok ? '🧠 ' + r.count + ' ta karta yasaldi' : r.error || 'Bölmadi');
      if (r.ok) { if (typeof haptic === 'function') haptic('success'); load(); }
    } catch (ex) { toast('Internet yöq'); }
    btn.disabled = false; btn.firstChild.textContent = 'Kartalar yasaş';
  }

  let rvCards = [], rvIdx = 0, rvKnown = 0;
  async function startReview() {
    try {
      const r = await api('study', { op: 'review' });
      if (!r.ok || !r.cards.length) { toast((r && r.error) || 'Bugun karta yöq'); load(); return; }
      rvCards = r.cards; rvIdx = 0; rvKnown = 0;
      el('stRv').classList.remove('hidden');
      showCard();
    } catch (e) { toast('Internet yöq'); }
  }

  function showCard() {
    const box = el('stRv');
    if (rvIdx >= rvCards.length) {
      box.innerHTML = '<div class="st-rv-card"><b>Bugungi takrorlaş tugadi 🎉</b><p>' + rvKnown + ' / ' + rvCards.length + ' tasini bildingiz. Bilmaganlar ertaga yana çiqadi.</p><button id="stRvClose" class="btn-accent" type="button">Yopiş</button></div>';
      el('stRvClose').onclick = () => { box.classList.add('hidden'); load(); };
      return;
    }
    const c = rvCards[rvIdx];
    box.innerHTML = '<div class="st-rv-card"><div class="st-rv-top"><small>' + esc(c.title) + '</small><small>' + (rvIdx + 1) + ' / ' + rvCards.length + '</small></div>' +
      '<p class="st-rv-q">' + esc(c.q) + '</p><p id="stRvA" class="st-rv-a hidden">' + esc(c.a) + '</p>' +
      '<button id="stRvShow" class="btn-accent" type="button">Javobni körsat</button>' +
      '<div id="stRvBtns" class="st-rv-btns hidden"><button id="stRvNo" class="btn-ghost" type="button">❌ Bilmadim</button><button id="stRvYes" class="btn-accent" type="button">✅ Bildim</button></div>' +
      '<button id="stRvStop" class="st-rv-stop" type="button">Keyinroq</button></div>';
    el('stRvShow').onclick = () => { el('stRvA').classList.remove('hidden'); el('stRvBtns').classList.remove('hidden'); el('stRvShow').classList.add('hidden'); };
    el('stRvYes').onclick = () => answer(c, true);
    el('stRvNo').onclick = () => answer(c, false);
    el('stRvStop').onclick = () => { box.classList.add('hidden'); load(); };
  }

  async function answer(c, known) {
    try {
      const r = await api('study', { op: 'answer', card: c.id, known });
      if (!r.ok) { toast(r.error || 'Saqlanmadi'); return; }
      if (known) rvKnown++;
      rvIdx++;
      showCard();
    } catch (e) { toast('Internet yöq'); }
  }

  async function plan(id) {
    try {
      const r = await api('study', { op: 'plan', id });
      toast(r.ok ? '🧩 ' + r.parts + ' ta blok rejaga qöyildi' : r.error || 'Bölmadi');
      if (r.ok && typeof haptic === 'function') haptic('success');
      load();
    } catch (e) { toast('Internet yöq'); }
  }

  async function act(op, id, msg) {
    try { const r = await api('study', { op, id }); toast(r.ok ? msg : r.error || 'Bölmadi'); load(); }
    catch (e) { toast('Internet yöq'); }
  }

  window.loadStudy = load;
  buildUi();
  if (location.hash === '#study' && (IN_TELEGRAM || getToken())) go('study', false);
})();
