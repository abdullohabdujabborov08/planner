// 2-yanvar ğoyalari (ilova qismi): vazifa andozalari, uçraşuv xulosasi, eski işlarni tozalaş,
// maxfiy bildiriş tumbleri, qurilmalar röyxati, yangi oy byudjeti taklifi, energiya xulosasi.
// app.js dagi api(), toast(), haptic(), esc(), go(), openSheet(), parseText(), setBusy() dan foydalanadi.
(() => {
  const el = (id) => document.getElementById(id);
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const MONTHS_B = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  const dText = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? (+m[3]) + '-' + MONTHS[+m[2] - 1] : ''; };
  const pad = (n) => String(n).padStart(2, '0');
  const ymdOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayOff = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymdOf(d); };
  const som = (n) => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/,/g, ' ');
  const num = (s) => Number(String(s || '').replace(/[^\d]/g, '')) || 0;
  const tap = (k) => { if (typeof haptic === 'function') haptic(k || 'light'); };
  const X = '<button class="icon-btn" type="button" data-close aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button>';

  function sheet(id, title, icon) {
    let s = el(id);
    if (!s) {
      document.body.insertAdjacentHTML('beforeend', '<div id="' + id + '" class="sheet hidden"><div class="sheet-card y2-card"><i class="grab"></i>' +
        '<div class="sheet-head"><b><svg class="i"><use href="#' + icon + '"/></svg><span></span></b>' + X + '</div><div class="y2-body"></div></div></div>');
      s = el(id);
      s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) s.classList.add('hidden'); });
    }
    s.querySelector('.sheet-head span').textContent = title;
    s.classList.remove('hidden');
    return s.querySelector('.y2-body');
  }
  const wait = (t) => '<p class="y2-muted">' + esc(t || 'Yuklanmoqda…') + '</p>';
  function confirmTap(b, fn, ask) {
    b.onclick = () => {
      if (!b.classList.contains('ask')) {
        const t = b.textContent; b.classList.add('ask'); b.textContent = ask || 'Aniqmi?';
        setTimeout(() => { if (b.isConnected && b.classList.contains('ask')) { b.classList.remove('ask'); b.textContent = t; } }, 3500);
        return;
      }
      b.classList.remove('ask'); fn();
    };
  }
  function fromUrl(key, fn) {
    const q = new URLSearchParams(location.search);
    const v = q.get(key); if (!v) return;
    q.delete(key);
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    setTimeout(() => fn(v), 900);
  }

  // =====================================================================
  // 1) Vazifa andozalari (action 'templates')
  // =====================================================================
  async function openTemplates() {
    const b = sheet('tplSheet', 'Vazifa andozalari', 'i-layers');
    b.innerHTML = wait();
    let list;
    try { const r = await api('templates', { op: 'list' }); if (!r || !r.ok) throw new Error((r && r.error) || 'Yuklanmadi'); list = r.templates || []; } catch (e) { b.innerHTML = wait('⚠️ ' + e.message); return; }
    b.innerHTML = '<p class="y2-muted">Bir xil kunlar uçun tayyor işlar röyxati. Andozani tanlang va qaysi kunga qöşişni ayting.</p>' +
      '<div class="y2-list">' + list.map((t) => '<button type="button" class="y2-row tpl-row" data-id="' + esc(t.id) + '"><span><b>' + esc(t.name) + '</b><small>' + (t.items || []).length + ' ta iş</small></span><svg class="i chev"><use href="#i-next"/></svg></button>').join('') + '</div>' +
      '<p class="y2-hint">Yangi andoza: bir kunning işlarini rejalab, Solihga «şu kungi işlarni "Safar" andozasi qilib saqla» deng.</p>';
    b.querySelectorAll('.tpl-row').forEach((row) => { row.onclick = () => openTemplate(list.find((t) => String(t.id) === row.dataset.id)); });
  }
  function openTemplate(t) {
    if (!t) return;
    const b = sheet('tplSheet', t.name, 'i-layers');
    const rel = (d) => (d === 0 ? 'öşa kuni' : d < 0 ? Math.abs(d) + ' kun oldin' : d + ' kun keyin');
    b.innerHTML = '<div class="y2-list">' + (t.items || []).map((i) => '<div class="y2-row static"><span><b>' + esc(i.title) + '</b><small>' + esc(rel(Number(i.day) || 0)) + (i.start ? ' · ' + esc(i.start) : '') + (i.duration ? ' · ' + i.duration + ' daq' : '') + '</small></span></div>').join('') + '</div>' +
      '<label class="y2-field"><span class="lb">Qaysi kun uçun?</span><input id="tplDate" type="date" value="' + dayOff(1) + '"></label>' +
      '<button id="tplPrev" type="button" class="btn-accent">Körib çiqiş</button>' +
      '<div class="y2-two"><button id="tplBack" type="button" class="btn-ghost">Orqaga</button><button id="tplDel" type="button" class="btn-ghost y2-danger">Öçiriş</button></div>';
    el('tplBack').onclick = openTemplates;
    el('tplPrev').onclick = () => previewTemplate(t, el('tplDate').value);
    confirmTap(el('tplDel'), async () => {
      try { const r = await api('templates', { op: 'delete', id: t.id }); if (!r || !r.ok) throw new Error((r && r.error) || 'Öçirilmadi'); toast('Andoza öçirildi'); openTemplates(); } catch (e) { toast('⚠️ ' + e.message); }
    }, 'Öçirilsinmi?');
  }
  async function previewTemplate(t, date) {
    if (!date) return toast('Kunni tanlang');
    const b = sheet('tplSheet', t.name + ' · ' + dText(date), 'i-layers');
    b.innerHTML = wait('Böş vaqtlarni tekşiryapman…');
    let p;
    try { p = await api('templates', { op: 'preview', id: t.id, date: date }); if (!p || !p.ok) throw new Error((p && p.error) || 'Tekşirib bölmadi'); } catch (e) { b.innerHTML = wait('⚠️ ' + e.message); return; }
    const okN = (p.items || []).filter((i) => i.ok).length;
    b.innerHTML = '<div class="y2-list">' + (p.items || []).map((i) => '<div class="y2-row static' + (i.ok ? '' : ' off') + '"><span><b>' + esc(i.title) + '</b><small>' + esc(dText(i.date)) + (i.start ? ' · ' + esc(i.start) + (i.end ? '–' + esc(i.end) : '') : '') + '</small>' +
      (i.warn ? '<em class="y2-warn">' + esc(i.warn) + '</em>' : '') + '</span>' + (i.ok ? '<svg class="i y2-ok"><use href="#i-check"/></svg>' : '') + '</div>').join('') + '</div>' +
      '<p class="y2-muted">' + okN + ' ta iş qöşiladi' + (okN < (p.items || []).length ? ', qolgani ötkazib yuboriladi' : '') + '.</p>' +
      '<div class="y2-two"><button id="tplBack2" type="button" class="btn-ghost">Orqaga</button><button id="tplApply" type="button" class="btn-accent"' + (okN ? '' : ' disabled') + '>Qöşiş</button></div>';
    el('tplBack2').onclick = () => openTemplate(t);
    el('tplApply').onclick = async () => {
      const bt = el('tplApply'); setBusy(bt, true);
      try {
        const r = await api('templates', { op: 'apply', id: t.id, date: date });
        if (!r || !r.ok) throw new Error((r && r.error) || 'Qöşilmadi');
        tap('success'); toast(r.text || ('✅ ' + (r.added || okN) + ' ta iş qöşildi'));
        el('tplSheet').classList.add('hidden');
        if (typeof loadPlanner === 'function' && location.hash === '#planner') loadPlanner();
      } catch (e) { toast('⚠️ ' + e.message); setBusy(bt, false); }
    };
  }
  function tplButton() {
    const q = document.querySelector('#screen-tasks .quick');
    if (!q || el('qTpl')) return;
    q.insertAdjacentHTML('beforeend', '<button id="qTpl" class="quick-btn" type="button"><svg class="i"><use href="#i-layers"/></svg><span>Andozalar</span></button>');
    el('qTpl').onclick = openTemplates;
  }
  window.openTemplates = openTemplates;

  // =====================================================================
  // 2) Uçraşuvdan keyin xulosa (?xulosa=<taskId>, action 'meetNote')
  // =====================================================================
  let mrec = null;
  async function openMeet(id) {
    const b = sheet('meetSheet', 'Nima kelişdingiz?', 'i-users');
    b.innerHTML = wait();
    let info;
    try { info = await api('meetNote', { id: id, info: true }); if (!info || !info.ok) throw new Error((info && info.error) || 'Uçraşuv topilmadi'); } catch (e) { b.innerHTML = wait('⚠️ ' + e.message); return; }
    b.innerHTML = '<div class="y2-meet"><b>' + esc(info.title || '') + '</b><small>' + esc(dText(info.date)) + (info.start ? ' · ' + esc(info.start) : '') + '</small></div>' +
      '<p class="y2-muted">Qisqa ayting yoki yozing: nima kelişildi, kim nima qiladi, muddat qaçon.</p>' +
      '<div class="y2-rec"><button id="meetMic" type="button" class="y2-mic" aria-label="Ovoz yozib oliş"><svg class="i"><use href="#i-mic"/></svg></button><span id="meetRecT">Bosing va gapiring</span></div>' +
      '<textarea id="meetText" rows="4" maxlength="1500" placeholder="Masalan: Aziz 10-yanvargaça narxlarni yuboradi, men shartnomani tayyorlayman"></textarea>' +
      '<button id="meetSend" type="button" class="btn-accent">Saqlaş</button><div id="meetRes"></div>';
    el('meetSend').onclick = () => { const t = el('meetText').value.trim(); if (t.length < 3) return toast('Bir-ikki gap yozing'); sendMeet(id, { text: t }); };
    el('meetMic').onclick = () => (mrec ? mrec.stop() : recMeet(id));
  }
  async function recMeet(id) {
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Bu qurilmada ovoz yozib bölmaydi — matn bilan yozing');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Mikrofonga ruxsat berilmadi'); }
    const mime = MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm';
    let mr; try { mr = new MediaRecorder(stream, { mimeType: mime }); } catch (e) { mr = new MediaRecorder(stream); }
    const chunks = [], t0 = Date.now(), m = el('meetMic');
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const t = el('meetRecT'); if (t) t.textContent = Math.floor(s / 60) + ':' + pad(s % 60) + ' / 2:00 · tugatganda bosing'; if (s >= 120) mr.stop(); }, 250);
    mr.onstop = () => {
      clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); mrec = null;
      m.classList.remove('on'); m.innerHTML = '<svg class="i"><use href="#i-mic"/></svg>';
      const blob = new Blob(chunks, { type: (mr.mimeType || mime).split(';')[0] });
      if (Date.now() - t0 < 1500 || !blob.size) { el('meetRecT').textContent = 'Juda qisqa — yana bosing'; return; }
      const fr = new FileReader();
      fr.onload = () => sendMeet(id, { audio: { mime: /mp4/.test(blob.type) ? 'audio/mp4' : 'audio/webm', data: String(fr.result).split(',')[1] || '' } });
      fr.readAsDataURL(blob);
    };
    mr.start(1000); mrec = mr; tap();
    m.classList.add('on'); m.innerHTML = '<span class="y2-stop"></span>';
  }
  async function sendMeet(id, payload) {
    const bt = el('meetSend'); setBusy(bt, true, 'Yozyapman…');
    const t = el('meetRecT'); if (t) t.textContent = 'Yozyapman…';
    try {
      const r = await api('meetNote', Object.assign({ id: id }, payload));
      if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi');
      tap('success');
      const props = r.proposals || [];
      el('meetRes').innerHTML = '<div class="y2-sum"><b>🤝 Xulosa</b><p>' + esc(r.summary || r.note || '') + '</p></div>' +
        (props.length ? '<p class="y2-muted">Yangi işlar:</p><div class="y2-list">' + props.map((p, i) => '<div class="y2-row static"><span><b>' + esc(p) + '</b></span><button type="button" class="btn-ghost y2-add" data-i="' + i + '">Qöşiş</button></div>').join('') + '</div>' : '');
      el('meetRes').querySelectorAll('.y2-add').forEach((b) => {
        b.onclick = () => {
          el('meetSheet').classList.add('hidden');
          go('planner'); openSheet();
          const ta = el('taskText'); if (ta) { ta.value = props[+b.dataset.i]; parseText(); }
        };
      });
      el('meetText').value = ''; if (t) t.textContent = 'Saqlandi. Yana qöşsangiz bosing';
      toast('✅ Izohga yozildi');
    } catch (e) { toast('⚠️ ' + e.message); if (t) t.textContent = 'Bosing va gapiring'; } finally { setBusy(bt, false); }
  }

  // =====================================================================
  // 3) Eski keçikkan işlar (?tozalash=1, action 'stale')
  // =====================================================================
  async function openStale() {
    const b = sheet('staleSheet', 'Eski işlarni tozalaş', 'i-list');
    b.innerHTML = wait();
    let r;
    try { r = await api('stale', { op: 'list' }); if (!r || !r.ok) throw new Error((r && r.error) || 'Yuklanmadi'); } catch (e) { b.innerHTML = wait('⚠️ ' + e.message); return; }
    const items = r.items || [];
    if (!items.length) { b.innerHTML = '<p class="y2-muted">14 kundan eski bajarilmagan iş yöq. Hammasi joyida 👍</p>'; return; }
    const ACT = [['move', 'Köçir'], ['cancel', 'Bekor'], ['done', 'Qildim']];
    b.innerHTML = '<p class="y2-muted">' + (r.total || items.length) + ' ta iş 14 kundan beri bajarilmagan. Har biriga nima qilişni tanlang.</p>' +
      '<div class="y2-all"><span>Hammasiga:</span>' + ACT.map((a) => '<button type="button" class="btn-ghost" data-all="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>' +
      '<div class="y2-list">' + items.map((i) => '<div class="y2-row static st-row" data-id="' + esc(i.id) + '"><span><b>' + esc(i.title) + '</b><small>' + esc(dText(i.date)) + (i.start ? ' · ' + esc(i.start) : '') + (i.category ? ' · ' + esc(i.category) : '') + '</small></span>' +
        '<div class="seg y2-seg">' + ACT.map((a, k) => '<button type="button" data-do="' + a[0] + '"' + (k === 0 ? ' class="active"' : '') + '>' + a[1] + '</button>').join('') + '</div></div>').join('') + '</div>' +
      '<label class="y2-field"><span class="lb">Köçirilganlar qaysi kunga?</span><input id="staleDate" type="date" value="' + dayOff(1) + '"></label>' +
      '<button id="staleApply" type="button" class="btn-accent">Qöllaş</button>';
    const setRow = (row, d) => row.querySelectorAll('.y2-seg button').forEach((x) => x.classList.toggle('active', x.dataset.do === d));
    b.querySelectorAll('.st-row .y2-seg button').forEach((x) => { x.onclick = () => setRow(x.closest('.st-row'), x.dataset.do); });
    b.querySelectorAll('[data-all]').forEach((x) => { x.onclick = () => b.querySelectorAll('.st-row').forEach((row) => setRow(row, x.dataset.all)); });
    el('staleApply').onclick = async () => {
      const list = [...b.querySelectorAll('.st-row')].map((row) => ({ id: row.dataset.id, do: (row.querySelector('.y2-seg .active') || {}).dataset.do || 'move' }));
      const bt = el('staleApply'); setBusy(bt, true);
      try {
        const rr = await api('stale', { op: 'apply', items: list, date: el('staleDate').value || undefined });
        if (!rr || !rr.ok) throw new Error((rr && rr.error) || 'Bajarilmadi');
        tap('success'); toast(rr.text || '✅ Tayyor');
        if (rr.left) openStale(); else el('staleSheet').classList.add('hidden');
      } catch (e) { toast('⚠️ ' + e.message); setBusy(bt, false); }
    };
  }
  window.openStale = openStale;

  // =====================================================================
  // 4) Sozlamalar: maxfiy bildiriş, qurilmalar, eski işlar
  // =====================================================================
  function settingsUi(s) {
    if (!s || typeof s.privatePush !== 'boolean') return; // eski server
    const row = el('sQuietRow') || el('sNamoz');
    if (row && !el('sPrivRow')) {
      (row.closest('label') || row).insertAdjacentHTML('afterend', '<label id="sPrivRow" class="switch-row"><span class="lb"><svg class="i"><use href="#i-lock"/></svg>Maxfiy bildirişlar — qulflangan ekranda tafsilot körinmasin</span><input id="sPriv" type="checkbox" class="switch"></label>');
      el('sPriv').onchange = async () => {
        const v = el('sPriv').checked;
        try { const r = await api('settings', { set: { privatePush: v } }); if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi'); toast(v ? '🔒 Bildirişlarda tafsilot yaşiriladi' : 'Bildirişlarda tafsilot körinadi'); } catch (e) { el('sPriv').checked = !v; toast('⚠️ ' + e.message); }
      };
    }
    if (el('sPriv')) el('sPriv').checked = s.privatePush;
    const sh = document.querySelector('#setSheet .sheet-card');
    if (sh && !el('y2Set')) {
      const anchor = el('dySet') || el('hlSet');
      const html = '<div id="y2Set"><h3 class="set-h"><svg class="i"><use href="#i-lock"/></svg>Qurilmalar</h3><p class="hint">Ilovaga qaysi qurilmalardan kirilgan. Tanimaganingizni çiqarib yuboring.</p>' +
        '<div id="devList"></div><button id="devShow" type="button" class="btn-ghost">Qurilmalarni körsatiş</button>' +
        '<h3 class="set-h"><svg class="i"><use href="#i-list"/></svg>Eski işlar</h3><button id="staleOpen" type="button" class="btn-ghost">14 kundan eski bajarilmagan işlar</button></div>';
      if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else sh.insertAdjacentHTML('beforeend', html);
      el('devShow').onclick = loadDevices;
      el('staleOpen').onclick = () => { el('setSheet').classList.add('hidden'); openStale(); };
    }
  }
  function ago(ms) {
    const m = Math.round((Date.now() - Number(ms || 0)) / 60000);
    if (!ms) return '—';
    if (m < 2) return 'hozir';
    if (m < 60) return m + ' daq oldin';
    if (m < 1440) return Math.round(m / 60) + ' soat oldin';
    const d = new Date(Number(ms)); return d.getDate() + '-' + MONTHS[d.getMonth()];
  }
  async function loadDevices() {
    const box = el('devList'), bt = el('devShow');
    setBusy(bt, true);
    try {
      const r = await api('devices', {});
      if (!r || !r.ok) throw new Error((r && r.error) || 'Yuklanmadi');
      bt.classList.add('hidden');
      box.innerHTML = '<div class="y2-list">' + (r.items || []).map((d) => '<div class="y2-row static" data-id="' + esc(d.id) + '"><span><b>' + esc(d.device || 'Nomaʼlum qurilma') + (d.current ? ' <em class="y2-cur">şu qurilma</em>' : '') + '</b>' +
        '<small>' + (d.country ? esc(d.country) + ' · ' : '') + 'oxirgi marta ' + esc(ago(d.lastSeen)) + '</small></span>' +
        (d.current ? '' : '<button type="button" class="btn-ghost y2-danger dev-rm">Çiqariş</button>') + '</div>').join('') + '</div>';
      box.querySelectorAll('.dev-rm').forEach((b) => confirmTap(b, async () => {
        const row = b.closest('.y2-row');
        try { const rr = await api('deviceRevoke', { id: row.dataset.id }); if (!rr || !rr.ok) throw new Error((rr && rr.error) || 'Çiqarilmadi'); row.remove(); tap('success'); toast('Qurilma çiqarildi'); } catch (e) { toast('⚠️ ' + e.message); }
      }, 'Çiqarilsinmi?'));
    } catch (e) { toast('⚠️ ' + e.message); } finally { setBusy(bt, false); }
  }
  document.addEventListener('settings-data', (e) => settingsUi(e.detail));

  // =====================================================================
  // 5) Yangi oy byudjeti taklifi (Moliya ekrani, finance op budgetProposal)
  // =====================================================================
  let bp = null, bpEdit = false;
  async function loadProposal() {
    try { const r = await api('finance', { op: 'budgetProposal' }); bp = r && r.ok ? r.proposal : null; } catch (e) { bp = null; }
    renderProposal();
  }
  function renderProposal() {
    let card = el('bpCard');
    if (!bp || bp.status !== 'new') { if (card) card.remove(); return; }
    const sec = el('screen-finance'); if (!sec) return;
    if (!card) { const bar = sec.querySelector('.bar'); (bar || sec.firstChild).insertAdjacentHTML(bar ? 'afterend' : 'beforebegin', '<section id="bpCard" class="f3-card bp-card"></section>'); card = el('bpCard'); }
    const mm = /^(\d{4})-(\d{2})/.exec(bp.month || ''), bm = /^(\d{4})-(\d{2})/.exec(bp.base || '');
    const mName = mm ? MONTHS_B[+mm[2] - 1] : 'Yangi oy', bName = bm ? MONTHS[+bm[2] - 1] + 'da' : 'ötgan oyda';
    const total = (bp.items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    card.innerHTML = '<div class="bp-head"><b><svg class="i"><use href="#i-chart"/></svg>' + esc(mName) + ' uçun byudjet</b><small>Jami ' + som(total) + ' söm</small></div>' +
      '<p class="y2-muted">Ötgan oy xarajatingizdan +5% qilib hisobladim. Qabul qilsangiz, har kategoriya limitiga aylanadi.</p>' +
      '<div class="bp-list">' + (bp.items || []).map((i, k) => '<div class="bp-row"><span><b>' + esc(i.category) + '</b><small>' + bName + ' ' + som(i.spent) + '</small></span>' +
        (bpEdit ? '<input class="bp-in" inputmode="numeric" data-k="' + k + '" value="' + som(i.amount) + '" aria-label="' + esc(i.category) + ' byudjeti">' : '<em>' + som(i.amount) + '</em>') + '</div>').join('') + '</div>' +
      (bpEdit ? '<p class="y2-hint">0 yozsangiz, şu kategoriyaga limit qöyilmaydi.</p><div class="y2-two"><button id="bpCancel" type="button" class="btn-ghost">Bekor</button><button id="bpSave" type="button" class="btn-accent">Saqlaş</button></div>'
        : '<div class="bp-btns"><button id="bpOk" type="button" class="btn-accent">Qabul</button><button id="bpEdit" type="button" class="btn-ghost">Özgartiriş</button><button id="bpNo" type="button" class="btn-ghost">Kerak emas</button></div>');
    const send = async (payload, bt, okT) => {
      setBusy(bt, true);
      try { const r = await api('finance', Object.assign({ op: 'budgetProposal' }, payload)); if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi'); tap('success'); toast(r.text || okT); bp.status = payload.dismiss ? 'dismissed' : 'accepted'; bpEdit = false; renderProposal(); if (window.loadFinance && !payload.dismiss) window.loadFinance(); } catch (e) { toast('⚠️ ' + e.message); setBusy(bt, false); }
    };
    if (bpEdit) {
      card.querySelectorAll('.bp-in').forEach((i) => { i.oninput = () => { const v = num(i.value); i.value = v ? som(v) : ''; }; });
      el('bpCancel').onclick = () => { bpEdit = false; renderProposal(); };
      el('bpSave').onclick = () => send({ accept: true, items: [...card.querySelectorAll('.bp-in')].map((i) => ({ category: bp.items[+i.dataset.k].category, amount: num(i.value) })) }, el('bpSave'), '✅ Byudjet saqlandi');
    } else {
      el('bpOk').onclick = () => send({ accept: true }, el('bpOk'), '✅ Byudjet qabul qilindi');
      el('bpEdit').onclick = () => { bpEdit = true; renderProposal(); };
      confirmTap(el('bpNo'), () => send({ dismiss: true }, el('bpNo'), 'Taklif yopildi'), 'Aniqmi?');
    }
  }
  function hookFinance() {
    const orig = window.loadFinance;
    if (!orig || orig.__bp) return;
    const w = function () { const r = orig.apply(this, arguments); loadProposal(); return r; };
    w.__bp = true; window.loadFinance = w;
  }

  // =====================================================================
  // 6) Energiya xulosasi (digest.energyInsight — oyiga bir kun)
  // =====================================================================
  function renderInsight(lines) {
    let c = el('eiCard');
    if (!Array.isArray(lines) || !lines.length) { if (c) c.remove(); return; }
    if (!c) {
      const after = el('energyCard') || el('summary'); if (!after) return;
      after.insertAdjacentHTML('afterend', '<div id="eiCard" class="day-card ei-card"></div>'); c = el('eiCard');
    }
    c.innerHTML = '<b class="dc-title"><svg class="i"><use href="#i-sparkles"/></svg>Energiya xulosasi</b>' +
      lines.map((l) => '<p class="dc-text">' + esc(String(l).replace(/^⚡\s*(Energiya xulosasi:\s*)?/, '')) + '</p>').join('') +
      '<small class="y2-muted">Oxirgi 60 kundagi energiya belgilaringizdan</small>';
  }
  document.addEventListener('digest-data', (e) => { const d = e.detail || {}; if ('energyInsight' in d) renderInsight(d.energyInsight); });

  function init() {
    tplButton();
    setTimeout(hookFinance, 0);
    fromUrl('xulosa', openMeet);
    fromUrl('tozalash', () => openStale());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
