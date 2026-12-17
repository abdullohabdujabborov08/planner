// Bestseller ekrani (#sales): sotuv eksperti bilan suhbat, tez savollar, maşq rejimi, manbalar.
// Server: action 'sales' (op: overview | chat | reset | sources).
// app.js dagi api(), toast(), esc(), go(), confirmAsk(), SCREENS dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  let busy = false;
  let practice = false;
  const QUICK = ["Mijoz «qimmat» dedi", "«O'ylab köraman» dedi", "Mijoz ağrığini qanday aniqlayman?", "Maşq qilamiz"];

  function buildUi() {
    if (el('screen-sales')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-sales';
    sec.className = 'screen hidden goals sales';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="slBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Bestseller</span>' +
      '<button id="slRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="ga-top"><span class="fin-cap">Sotuv eksperti</span><b id="slMode">Maslahat</b></div>' +
      '<div class="ga-coach">' +
      '<div id="slQuick" class="ga-sk"></div>' +
      '<div id="slChat" class="ga-chat sl-chat" aria-live="polite"></div>' +
      '<form id="slForm" class="ga-say" autocomplete="off">' +
      '<textarea id="slText" rows="2" maxlength="1500" placeholder="Masalan: mijoz buxgalter, AI Pro ga qiziqadi. Nimadan boşlayman?"></textarea>' +
      '<button class="btn-accent" id="slSend" type="submit"><svg class="i"><use href="#i-send"/></svg><span>Yuboriş</span></button></form>' +
      '<button id="slReset" class="btn-ghost sm" type="button">Suhbatni qaytadan boşlaş</button></div>' +
      '<details class="ga-manual" id="slSrc"><summary>Agent nimalarga tayanadi</summary><div id="slSrcBody" class="ga-src"><p class="empty">Yuklanmoqda…</p></div></details>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('sales') < 0) SCREENS.push('sales');
    el('slBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('slRefresh').onclick = () => load();
    el('slForm').onsubmit = (e) => { e.preventDefault(); say(el('slText').value); };
    el('slSrc').addEventListener('toggle', () => { if (el('slSrc').open) loadSources(); });
    el('slReset').onclick = () => confirmAsk('Suhbat tarixi öçirilsinmi?', async () => { await api('sales', { op: 'reset' }); load(); });
    el('slText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) el('slForm').requestSubmit(); });
    el('slQuick').innerHTML = QUICK.map((q, i) => '<button type="button" class="sl-q" data-i="' + i + '">' + esc(q) + '</button>').join('');
    el('slQuick').onclick = (e) => { const b = e.target.closest('.sl-q'); if (b) say(QUICK[+b.dataset.i]); };
  }

  function bubble(cls, text) {
    const d = document.createElement('div');
    d.className = 'ga-msg ' + cls;
    d.textContent = text;
    el('slChat').appendChild(d);
    el('slChat').scrollTop = el('slChat').scrollHeight;
    return d;
  }

  function setMode(p) { practice = !!p; el('slMode').textContent = practice ? 'Maşq (men — mijoz)' : 'Maslahat'; }

  async function load() {
    buildUi();
    try {
      const r = await api('sales', { op: 'overview' });
      if (!r || !r.ok) { el('slMode').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      el('slChat').innerHTML = '';
      if (!r.hist.length) bubble('ai', "Salom! Men sotuv ekspertiman. Mijoz e'tirozi, ağrığini aniqlaş yoki kursni mijozga bog'laş haqida yozing. «Maşq qilamiz» desangiz, men mijoz bölaman.");
      r.hist.forEach((m) => bubble(m.r === 'u' ? 'me' : 'ai', m.t));
      setMode(r.practice);
    } catch (e) { el('slMode').textContent = 'Internet yöq'; }
  }

  async function say(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    busy = true;
    el('slSend').disabled = true;
    el('slText').value = '';
    bubble('me', text);
    const w = bubble('ai wait', '…');
    try {
      const r = await api('sales', { op: 'chat', text });
      w.remove();
      if (!r || !r.ok) { bubble('ai', (r && r.error) || 'Xato. Qayta urinib köring.'); }
      else { bubble('ai', r.reply); setMode(r.practice); }
    } catch (e) { w.remove(); bubble('ai', 'Internet yöq. Qayta urinib köring.'); }
    busy = false;
    el('slSend').disabled = false;
  }

  async function loadSources() {
    const body = el('slSrcBody');
    try {
      const r = await api('sales', { op: 'sources' });
      if (!r || !r.ok) { body.innerHTML = '<p class="empty">Yuklab bölmadi</p>'; return; }
      body.innerHTML =
        '<p class="hint">Metodikalar ochiq manbalardan, ustoz xulosalari NotebookLM orqali qöşiladi. Raqam va hikoyalar ustoz misoli sifatida aytiladi.</p>' +
        '<h3 class="ga-h3">Metodikalar</h3>' + r.methods.map((m) => '<div class="ga-ex"><b>' + esc(m.name) + '</b><small>' + esc(m.who) + '</small><span>' + esc(m.idea) + '</span></div>').join('') +
        '<h3 class="ga-h3">Ustozlar xulosalari</h3>' + (r.videos.length ? r.videos.map((v) => '<div class="ga-ex"><b>' + esc(v.who) + ' — ' + esc(v.title) + '</b><span>' + esc(v.summary) + '</span></div>').join('') : '<p class="empty">Hali yöq</p>') +
        '<h3 class="ga-h3">E\'tirozlar</h3><div class="ga-sk">' + r.objections.map((o) => '<span>' + esc(o.title) + '</span>').join('') + '</div>' +
        '<p class="hint">Kurs ma\'lumotlari: ' + (r.courses ? r.courses + ' ta kiritilgan' : 'hali kiritilmagan') + '.</p>';
    } catch (e) { body.innerHTML = '<p class="empty">Internet yöq</p>'; }
  }

  window.loadSales = load;
})();
