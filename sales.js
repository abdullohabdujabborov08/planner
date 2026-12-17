// Bestseller ekrani (#sales): sotuv eksperti bilan suhbat, tez savollar, maşq rejimi, manbalar.
// Server: action 'sales' (op: overview | chat | reset | sources | stats | stories | storyAdd | storyDel | msg | practice | daily | leads...).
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
      '<div id="slLead" class="ga-props"></div>' +
      '<form id="slForm" class="ga-say" autocomplete="off">' +
      '<textarea id="slText" rows="2" maxlength="1500" placeholder="Masalan: mijoz buxgalter, AI Pro ga qiziqadi. Nimadan boşlayman?"></textarea>' +
      '<button class="btn-accent" id="slSend" type="submit"><svg class="i"><use href="#i-send"/></svg><span>Yuboriş</span></button></form>' +
      '<button id="slReset" class="btn-ghost sm" type="button">Suhbatni qaytadan boşlaş</button></div>' +
      '<div class="ga-top"><span class="fin-cap">Bu hafta</span><b id="slStats">…</b></div>' +
      '<div class="ga-sk"><button type="button" class="sl-q" id="slPrac">🎭 Bugungi maşq</button><label class="sl-q"><input type="checkbox" id="slDaily"> Har kuni 11:30 eslat</label></div><small id="slToday" class="hint"></small>' +
      '<h2 class="section"><svg class="i"><use href="#i-check-circle"/></svg>Mijozlar (javob kutayotgan)</h2><div id="slLeads" class="ga-cards"></div>' +
      '<h2 class="section">✉ Mijozga tayyor xabar</h2><div class="ga-sk" id="slMsgK"></div><div id="slMsgOut" class="ga-msg ai" hidden></div>' +
      '<h2 class="section">🏆 Muvaffaqiyat hikoyalari</h2><div id="slStories" class="ga-cards"></div>' +
      '<form id="slStForm" class="ga-say" autocomplete="off"><input id="slStJob" maxlength="60" placeholder="Kasb (masalan: Buxgalter)"><textarea id="slStText" rows="2" maxlength="400" placeholder="Haqiqiy natija. Ism va telefon yozmang."></textarea><button class="btn-accent" type="submit"><span>Qöşiş</span></button></form>' +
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
    el('slMsgK').innerHTML = MSGK.map((k) => '<button type="button" class="sl-q" data-k="' + k[0] + '">' + esc(k[1]) + '</button>').join('');
    el('slMsgK').onclick = async (e) => {
      const b = e.target.closest('.sl-q'); if (!b) return;
      const o = el('slMsgOut'); o.hidden = false; o.textContent = '…';
      try { const r = await api('sales', { op: 'msg', kind: b.dataset.k, job: '' }); o.textContent = r && r.ok ? r.reply : (r && r.error) || 'Xato'; } catch (x) { o.textContent = 'Internet yöq'; }
    };
    el('slPrac').onclick = async () => {
      if (busy) return; busy = true;
      try { const r = await api('sales', { op: 'practice', daily: true }); if (r && r.ok) { el('slChat').innerHTML = ''; bubble('ai', 'Maşq: ' + r.label + '\n\n' + r.reply); setMode(true); window.scrollTo(0, 0); } else toast((r && r.error) || 'Xato'); } catch (x) { toast('Internet yöq'); }
      busy = false;
    };
    el('slDaily').onchange = async () => { const r = await api('sales', { op: 'daily', on: el('slDaily').checked }); if (r && r.ok) toast(r.on ? 'Kunlik maşq yoqildi' : 'Kunlik maşq öçirildi'); };
    el('slStForm').onsubmit = async (e) => {
      e.preventDefault();
      const r = await api('sales', { op: 'storyAdd', text: el('slStText').value, job: el('slStJob').value });
      if (r && r.ok) { el('slStText').value = ''; el('slStJob').value = ''; toast('Hikoya saqlandi'); loadStories(); } else toast((r && r.error) || 'Xato');
    };
    el('slStories').onclick = async (e) => { const b = e.target.closest('[data-sd]'); if (b) { await api('sales', { op: 'storyDel', id: b.dataset.sd }); loadStories(); } };
    el('slQuick').onclick = (e) => { const b = e.target.closest('.sl-q'); if (b) say(QUICK[+b.dataset.i]); };
  }

  const MSGK = [['ochiq', 'Ochiq darsdan keyin'], ['qayta', 'Qayta aloqa'], ['narx', "Narx e'tirozidan keyin"], ['tolov', 'Joyni band qilişni eslatma']];
  async function loadStories() {
    try { const r = await api('sales', { op: 'stories' }); el('slStories').innerHTML = r && r.ok && r.stories.length ? r.stories.map((x) => '<div class="ga-card"><div class="st-main"><b>' + esc(x.job || 'Bitiruvçi') + '</b><small>' + esc(x.text) + '</small></div><div class="st-act"><button class="btn-ghost" data-sd="' + esc(x.id) + '" type="button">🗑</button></div></div>').join('') : '<p class="empty">Hali yöq. Haqiqiy natija qöşing: agent uni isbot sifatida ayta oladi.</p>'; } catch (e) { /* oflayn */ }
  }

  function bubble(cls, text) {
    const d = document.createElement('div');
    d.className = 'ga-msg ' + cls;
    d.textContent = text;
    el('slChat').appendChild(d);
    el('slChat').scrollTop = el('slChat').scrollHeight;
    return d;
  }

  const LS = { kutmoqda: 'Kutmoqda', yozildi: 'Yozildi', rad: 'Rad etdi' };
  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7);

  function leadCard(l, today) {
    const due = l.followup_on && l.followup_on <= today;
    return '<div class="ga-card' + (due ? ' late' : '') + '" data-id="' + esc(l.id) + '">' +
      '<div class="st-main"><b>' + esc((l.name ? l.name + ' — ' : '') + (l.job || 'Mijoz')) + '</b>' +
      (l.pain ? '<small>Ağriq: ' + esc(l.pain) + '</small>' : '') + (l.objection ? '<small>E\'tiroz: ' + esc(l.objection) + '</small>' : '') +
      '<span class="st-due">' + esc(LS[l.status] || l.status) + (l.followup_on ? ' · qayta aloqa ' + dm(l.followup_on) + (due ? ' (vaqti keldi)' : '') : '') + '</span></div>' +
      (l.status === 'kutmoqda' ? '<div class="st-act"><button class="btn-accent" data-a="prep" type="button">📞 Tayyorla</button><button class="btn-ghost" data-a="yozildi" type="button">✅ Yozildi</button><button class="btn-ghost" data-a="rad" type="button">❌ Rad</button><button class="btn-ghost" data-a="snooze" type="button">+3 kun</button></div>' : '<div class="st-act"><button class="btn-ghost" data-a="snooze" type="button">Qayta aloqa</button><button class="btn-ghost" data-a="delete" type="button">Öçiriş</button></div>') +
      '</div>';
  }

  async function loadLeads() {
    const box = el('slLeads');
    try {
      const r = await api('sales', { op: 'leads' });
      if (!r || !r.ok) { box.innerHTML = '<p class="empty">Yuklab bölmadi</p>'; return; }
      box.innerHTML = r.leads.length ? r.leads.map((l) => leadCard(l, r.today)).join('') : '<p class="empty">Hali mijoz yöq. Suhbatdan keyin qanday ötganini yozing, kartoçka özi tuziladi.</p>';
      box.onclick = leadAction;
    } catch (e) { box.innerHTML = '<p class="empty">Internet yöq</p>'; }
  }

  async function leadAction(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const card = b.closest('.ga-card'); const id = card.dataset.id; const a = b.dataset.a;
    if (a === 'prep') {
      b.disabled = true;
      const w = bubble('ai wait', 'Tayyorlanyapti…');
      try { const r = await api('sales', { op: 'leadPrep', id }); w.remove(); bubble('ai', r && r.ok ? r.reply : (r && r.error) || 'Xato'); } catch (x) { w.remove(); bubble('ai', 'Internet yöq'); }
      b.disabled = false; return;
    }
    const doIt = async () => { const r = await api('sales', { op: 'leadSet', id, what: a, value: a === 'snooze' ? 3 : undefined }); if (r && r.ok) loadLeads(); else toast((r && r.error) || 'Xato'); };
    if (a === 'delete') return confirmAsk('Mijoz öçirilsinmi?', doIt);
    doIt();
  }

  function showLead(l) {
    const box = el('slLead');
    if (!l) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="ga-prop"><div class="ga-pi"><b>📇 Mijoz kartoçkasi</b><span>' + esc((l.name ? l.name + ' — ' : '') + (l.job || '')) + '</span>' +
      (l.pain ? '<small>Ağriq: ' + esc(l.pain) + '</small>' : '') + (l.objection ? '<small>E\'tiroz: ' + esc(l.objection) + '</small>' : '') +
      '<small>' + esc(LS[l.outcome] || '') + (l.followup_days ? ' · ' + l.followup_days + ' kundan keyin eslataman' : '') + '</small></div>' +
      '<div class="st-act"><button class="btn-accent" id="slLeadSave" type="button">💾 Saqlaş</button><button class="btn-ghost" id="slLeadDrop" type="button">Kerak emas</button></div></div>';
    el('slLeadSave').onclick = async () => { const r = await api('sales', { op: 'leadSave' }); if (r && r.ok) { toast('Mijoz saqlandi'); showLead(null); loadLeads(); } else toast((r && r.error) || 'Xato'); };
    el('slLeadDrop').onclick = async () => { await api('sales', { op: 'leadDrop' }); showLead(null); };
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
      showLead(r.lead);
      const st = r.stats;
      el('slStats').textContent = st && st.total ? st.total + ' mijoz · ' + st.yozildi + ' yozildi (' + st.rate + '%)' : 'Hali mijoz saqlanmagan';
      el('slDaily').checked = !!r.daily;
      el('slToday').textContent = r.today ? 'Bugungi maşq mijozi: ' + r.today : '';
      loadLeads();
      loadStories();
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
      else { bubble('ai', r.reply); setMode(r.practice); showLead(r.lead); }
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
  buildUi();
  if (location.hash === '#sales' && (IN_TELEGRAM || getToken())) go('sales', false);
})();
