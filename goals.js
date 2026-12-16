// Maqsad agenti ekrani (#goals): haftalik, oylik, yillik va köp yillik maqsadlar, foiz belgilaş,
// «Maqsad topiş» suhbati (kouç) — takliflar faqat «Saqlaş» bosilganda maqsadga aylanadi.
// Server: action 'goals' (op: overview | add | progress | done | drop | reopen | delete | coach | coachSave | coachReset).
// app.js dagi api(), toast(), esc(), go(), confirmAsk(), SCREENS dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;
  let busy = false;

  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7) + '.' + ymd.slice(2, 4);
  const leftText = (n) => (n < 0 ? Math.abs(n) + ' kun keçikdi' : n === 0 ? 'bugun!' : n === 1 ? 'ertaga' : n + ' kun qoldi');

  function buildUi() {
    if (el('screen-goals')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-goals';
    sec.className = 'screen hidden goals';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="gaBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Maqsad agenti</span>' +
      '<button id="gaRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="ga-top"><span class="fin-cap">Faol maqsadlar</span><b id="gaCount">—</b></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-sparkles"/></svg>Maqsad topiş</h2>' +
      '<div class="ga-coach">' +
      '<div id="gaChat" class="ga-chat" aria-live="polite"></div>' +
      '<div id="gaProps" class="ga-props"></div>' +
      '<form id="gaForm" class="ga-say" autocomplete="off">' +
      '<textarea id="gaText" rows="2" maxlength="1500" placeholder="Masalan: avval meni taniş, savollaringni ber"></textarea>' +
      '<button class="btn-accent" id="gaSend" type="submit"><svg class="i"><use href="#i-send"/></svg><span>Yuboriş</span></button></form>' +
      '<button id="gaReset" class="btn-ghost sm" type="button">Suhbatni qaytadan boşlaş</button></div>' +
      '<div id="gaList"></div>' +
      '<details class="ga-manual" id="gaProf"><summary>Solih meni qançalik biladi</summary><div id="gaProfBody" class="ga-src"><p class="empty">Yuklanmoqda…</p></div></details>' +
      '<details class="ga-manual" id="gaSrc"><summary>Agent nimalarga tayanadi</summary><div id="gaSrcBody" class="ga-src"><p class="empty">Yuklanmoqda…</p></div></details>' +
      '<details class="ga-manual"><summary>Qölda qöşiş</summary>' +
      '<form id="gaAdd" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Maqsad</span><input id="gaTitle" maxlength="100" placeholder="Haftasiga 3 marta zalga boriş"></label>' +
      '<label><span class="lb">Muddat turi</span><select id="gaHor"></select></label>' +
      '<label><span class="lb">Qanday ölçaymiz (ixtiyoriy)</span><input id="gaMeasure" maxlength="200" placeholder="3 / 3 marta"></label>' +
      '<label><span class="lb">Muddat sanasi (ixtiyoriy)</span><input id="gaDate" type="date"></label>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Qöşiş</span></button></form></details>' +
      '<h2 class="section"><svg class="i"><use href="#i-check-circle"/></svg>Bajarilganlar</h2><div id="gaDone" class="ga-cards"></div>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('goals') < 0) SCREENS.push('goals');
    el('gaBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('gaRefresh').onclick = () => load();
    el('gaForm').onsubmit = say;
    el('gaAdd').onsubmit = manual;
    el('gaProf').addEventListener('toggle', () => { if (el('gaProf').open) loadProfile(); });
    el('gaSrc').addEventListener('toggle', () => { if (el('gaSrc').open) loadSources(); });
    el('gaReset').onclick = () => confirmAsk('Suhbat tarixi öçirilsinmi? Saqlangan maqsadlar qoladi.', async () => { await api('goals', { op: 'coachReset' }); load(); });
    el('gaText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) el('gaForm').requestSubmit(); });
  }

  async function load() {
    buildUi();
    try {
      const r = await api('goals', { op: 'overview' });
      if (!r || !r.ok) { el('gaCount').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r;
      render();
    } catch (e) { el('gaCount').textContent = 'Internet yöq'; }
  }

  function card(g) {
    const hot = g.left != null && g.left < 0;
    return '<div class="ga-card' + (hot ? ' late' : '') + '">' +
      '<div class="st-main"><b>' + esc(g.title) + '</b>' +
      (g.measure ? '<small>Ölçov: ' + esc(g.measure) + '</small>' : '') +
      (g.why ? '<small>Nega: ' + esc(g.why) + '</small>' : '') +
      (g.deadline ? '<small class="st-due">' + dm(g.deadline) + ' · ' + leftText(g.left) + '</small>' : '') +
      (g.area ? '<small>' + esc(g.area) + '</small>' : '') + '</div>' +
      '<div class="ga-prog"><input type="range" min="0" max="100" step="5" value="' + g.progress + '" data-pr="' + esc(g.id) + '" aria-label="Foiz"><b>' + g.progress + '%</b></div>' +
      '<div class="st-act">' +
      '<button class="btn-accent sm" data-done="' + esc(g.id) + '" type="button">✅ Bajarildi</button>' +
      '<button class="btn-ghost sm" data-drop="' + esc(g.id) + '" type="button">Bekor</button>' +
      '<button class="icon-btn sm" data-del="' + esc(g.id) + '" aria-label="Öçiriş" title="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div></div>';
  }

  function render() {
    el('gaCount').textContent = data.goals.length ? data.goals.length + ' ta' : 'Yöq';
    el('gaHor').innerHTML = data.horizons.slice().reverse().map((h) => '<option value="' + esc(h.horizon) + '">' + esc(h.label) + '</option>').join('');
    el('gaList').innerHTML = data.goals.length ? data.horizons.map((h) => {
      const part = data.goals.filter((g) => g.horizon === h.horizon);
      return part.length ? '<h2 class="section">' + h.icon + ' ' + esc(h.label) + ' maqsadlar</h2><div class="ga-cards">' + part.map(card).join('') + '</div>' : '';
    }).join('') : '<p class="empty">Hali maqsad yöq. Aniq maqsadingiz bölmasa ham mayli — yuqorida yozing, birga topamiz.</p>';
    const L = el('gaList');
    L.querySelectorAll('[data-done]').forEach((b) => { b.onclick = () => act('done', b.dataset.done, 'Tabriklayman! Maqsad bajarildi'); });
    L.querySelectorAll('[data-drop]').forEach((b) => { b.onclick = () => confirmAsk('Maqsad bekor qilinsinmi?', () => act('drop', b.dataset.drop, 'Bekor qilindi')); });
    L.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => confirmAsk('Maqsad öçirilsinmi?', () => act('delete', b.dataset.del, 'Öçirildi')); });
    L.querySelectorAll('[data-pr]').forEach((s) => {
      s.oninput = () => { s.nextElementSibling.textContent = s.value + '%'; };
      s.onchange = async () => { const r = await api('goals', { op: 'progress', id: s.dataset.pr, value: Number(s.value) }); if (!r.ok) toast(r.error || 'Bölmadi'); };
    });
    el('gaDone').innerHTML = data.done.length ? data.done.map((g) =>
      '<div class="ga-card done"><div class="st-main"><b>' + esc(g.title) + '</b><small>' + esc(g.horizonLabel) + '</small></div>' +
      '<div class="st-act"><button class="btn-ghost sm" data-re="' + esc(g.id) + '" type="button">Qayta ochiş</button></div></div>').join('')
      : '<p class="empty">Hali bajarilgan yöq.</p>';
    el('gaDone').querySelectorAll('[data-re]').forEach((b) => { b.onclick = () => act('reopen', b.dataset.re, 'Qayta ochildi'); });
    renderChat();
  }

  function bubble(who, text) { return '<div class="ga-msg ' + who + '">' + esc(text) + '</div>'; }

  function renderChat() {
    const h = data.coach.hist;
    el('gaChat').innerHTML = h.length ? h.map((m) => bubble(m.r === 'u' ? 'me' : 'ai', m.t)).join('')
      : bubble('ai', 'Salom! Aniq maqsadingiz bölmasa ham mayli. Hayotingizda hozir nimani özgartirişni xohlaysiz? Bir-ikki gap bilan yozing.');
    renderProps(data.coach.proposals);
    const c = el('gaChat'); c.scrollTop = c.scrollHeight;
  }

  function renderProps(list) {
    const box = el('gaProps');
    if (!list || !list.length) { box.innerHTML = ''; return; }
    const lbl = { week: 'Haftalik', month: 'Oylik', year: 'Yillik', long: 'Köp yillik' };
    box.innerHTML = '<div class="ga-prop"><b>Taklif etilgan maqsadlar</b>' + list.map((p) =>
      '<div class="ga-pi"><span>' + esc(lbl[p.horizon] || '') + '</span> ' + esc(p.title) + (p.measure ? '<small>Ölçov: ' + esc(p.measure) + '</small>' : '') + (p.deadline ? '<small>Muddat: ' + esc(dm(p.deadline)) + '</small>' : '') + (p.warn && p.warn.length ? '<small class="ga-warn">⚠ ' + esc(p.warn.join('; ')) + '</small>' : '') + '</div>').join('') +
      '<div class="st-act"><button id="gaSave" class="btn-accent sm" type="button">💾 Saqlaş</button><small>Özgartirmoqçi bölsangiz, yozing — yangilayman.</small></div></div>';
    el('gaSave').onclick = saveProps;
  }

  async function say(e) {
    e.preventDefault();
    const text = el('gaText').value.trim();
    if (!text || busy) return;
    busy = true; el('gaSend').disabled = true;
    el('gaChat').insertAdjacentHTML('beforeend', bubble('me', text) + '<div class="ga-msg ai wait" id="gaWait">…</div>');
    el('gaChat').scrollTop = el('gaChat').scrollHeight;
    el('gaText').value = '';
    try {
      const r = await api('goals', { op: 'coach', text });
      if (!r.ok) { toast(r.error || 'Bölmadi'); el('gaText').value = text; }
      await load();
    } catch (err) { toast('Internet yöq'); el('gaText').value = text; const w = el('gaWait'); if (w) w.remove(); }
    busy = false; el('gaSend').disabled = false;
  }

  async function loadProfile() {
    try {
      const r = await api('goals', { op: 'profile' });
      if (!r || !r.ok) { el('gaProfBody').innerHTML = '<p class="empty">Yuklab bölmadi</p>'; return; }
      const n = r.topics.filter((t) => t.fact).length;
      el('gaProfBody').innerHTML = '<p class="hint">Solih suhbatda şularni özingiz aytganingizdan bildi (' + n + '/' + r.topics.length + '). Xato bölsa öçiring.</p>' +
        r.topics.map((t) => '<div class="ga-ex"><b>' + esc(t.title) + '</b><span>' + (t.fact ? esc(t.fact) : 'Hali bilmaydi') + '</span>' + (t.fact ? '<button class="btn-ghost sm" type="button" data-pdel="' + esc(t.id) + '">Öçiriş</button>' : '') + '</div>').join('');
      el('gaProfBody').querySelectorAll('[data-pdel]').forEach((b) => b.addEventListener('click', async () => {
        try { await api('goals', { op: 'profileDel', topic: b.dataset.pdel }); loadProfile(); } catch (e) { toast('Internet yöq'); }
      }));
    } catch (e) { el('gaProfBody').innerHTML = '<p class="empty">Internet yöq</p>'; }
  }

  let srcLoaded = false;
  async function loadSources() {
    if (srcLoaded) return;
    try {
      const r = await api('goals', { op: 'sources' });
      if (!r || !r.ok) { el('gaSrcBody').innerHTML = '<p class="empty">Yuklab bölmadi</p>'; return; }
      srcLoaded = true;
      el('gaSrcBody').innerHTML = '<p class="hint">Solih maqsad topişda şu ekspertlar va usullarga tayanadi. Uydirma raqam yoki iqtibos keltirmaydi.</p>' +
        r.experts.map((x) => '<div class="ga-ex"><b>' + esc(x.who) + '</b><small>' + esc(x.source) + '</small><span>' + esc(x.idea) + '</span></div>').join('') +
        ((r.videos || []).length ? '<h3 class="ga-h3">Videolardan (transkript öqilgan)</h3>' + r.videos.map((v) => '<div class="ga-ex"><b>' + esc(v.teacher) + '</b><small>' + esc(v.title) + '</small><span>' + esc(v.takeaways.slice(0, 3).join(' · ')) + '</span><a href="' + esc(v.url) + '" target="_blank" rel="noopener">Videoni oçiş</a></div>').join('') : '') +
        '<h3 class="ga-h3">Usullar (skill)</h3><div class="ga-sk">' + r.skills.map((x) => '<span title="' + esc(x.when) + '">' + esc(x.title) + '</span>').join('') + '</div>';
    } catch (e) { el('gaSrcBody').innerHTML = '<p class="empty">Internet yöq</p>'; }
  }

  async function saveProps() {
    try {
      const r = await api('goals', { op: 'coachSave' });
      toast(r.ok ? r.saved.length + ' ta maqsad saqlandi' : r.error || 'Bölmadi');
      load();
    } catch (e) { toast('Internet yöq'); }
  }

  async function manual(e) {
    e.preventDefault();
    const title = el('gaTitle').value.trim();
    if (!title) { toast('Maqsad nomini yozing'); return; }
    try {
      const r = await api('goals', { op: 'add', title, horizon: el('gaHor').value, measure: el('gaMeasure').value.trim(), deadline: el('gaDate').value || null });
      if (!r.ok) { toast(r.error || 'Bölmadi'); return; }
      toast(r.dup ? 'Bunday maqsad bor' : 'Maqsad qöşildi');
      el('gaTitle').value = ''; el('gaMeasure').value = ''; el('gaDate').value = '';
      load();
    } catch (err) { toast('Internet yöq'); }
  }

  async function act(op, id, msg) {
    try { const r = await api('goals', { op, id }); toast(r.ok ? msg : r.error || 'Bölmadi'); load(); }
    catch (e) { toast('Internet yöq'); }
  }

  window.loadGoals = load;
  buildUi();
  if (location.hash === '#goals' && (IN_TELEGRAM || getToken())) go('goals', false);
})();
