// Ovozli kundalik: keçqurun «Kun haqida 1 daqiqa» — ovoz yoki matn, server 3–5 qatorli kundalik yozadi.
// Yakşanba haftalik xulosa. Hammasi kalit jumla qulfi ortida (server {locked:true} qaytarsa kod söraladi).
// app.js dagi api(), toast(), haptic(), esc() dan foydalanadi. Server: action 'diary'.
(() => {
  const el = (id) => document.getElementById(id);
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const WD = ['Yakşanba', 'Duşanba', 'Seşanba', 'Çorşanba', 'Payşanba', 'Juma', 'Şanba'];
  const dText = (d, wd) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); if (!m) return '';
    const x = new Date(+m[1], +m[2] - 1, +m[3]);
    return (wd ? WD[x.getDay()] + ', ' : '') + (+m[3]) + '-' + MONTHS[+m[2] - 1];
  };
  const MAX_SEC = 120, MAX_B64 = 3 * 1024 * 1024;
  let info = null;      // digest.diary
  let tab = 'today', busy = false, pending = null, rec = null;

  // ---------- Server bilan gaplaşiş (qulfni hisobga olib) ----------
  async function call(op, payload, code) {
    const body = Object.assign({ op: op }, payload || {});
    if (code) body.code = code;
    const r = await api('diary', body);
    if (r && r.locked) { pending = { op: op, payload: payload }; showLock(r); return null; }
    if (!r || !r.ok) throw new Error((r && r.error) || 'Javob kelmadi');
    return r;
  }

  // ---------- Varaq ----------
  function sheet() {
    let s = el('dySheet');
    if (!s) {
      document.body.insertAdjacentHTML('beforeend', '<div id="dySheet" class="sheet hidden"><div class="sheet-card dy-card"><i class="grab"></i>' +
        '<div class="sheet-head"><b><svg class="i"><use href="#i-mic"/></svg>Kundalik</b><button class="icon-btn" type="button" data-close aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
        '<div class="seg dy-seg" role="tablist"><button type="button" data-t="today">Bugun</button><button type="button" data-t="list">Kunlar</button><button type="button" data-t="week">Hafta</button></div>' +
        '<div id="dyBody" class="dy-body"></div></div></div>');
      s = el('dySheet');
      s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) close(); });
      s.querySelectorAll('.dy-seg button').forEach((b) => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    }
    return s;
  }
  function open(t) { stopRec(true); tab = t || 'today'; sheet().classList.remove('hidden'); render(); }
  function close() { stopRec(true); const s = el('dySheet'); if (s) s.classList.add('hidden'); }
  window.openDiary = open;

  function body(html) { el('dyBody').innerHTML = html; }
  function render() {
    sheet().querySelectorAll('.dy-seg button').forEach((b) => b.classList.toggle('active', b.dataset.t === tab));
    if (tab === 'today') return renderToday();
    if (tab === 'list') return renderList();
    return renderWeek();
  }
  const wait = (t) => '<p class="dy-wait">' + esc(t || 'Yuklanmoqda…') + '</p>';

  // Kayfiyat: 5 katakli şkala + söz
  function mood(e) {
    const n = Math.max(0, Math.min(5, +e.mood || 0));
    let bars = ''; for (let i = 1; i <= 5; i++) bars += '<i class="' + (i <= n ? 'on m' + n : '') + '"></i>';
    return '<span class="dy-mood" aria-label="Kayfiyat ' + n + ' / 5"><span class="dy-bars">' + bars + '</span>' + esc(e.moodText || '') + '</span>';
  }
  function entryHtml(e, opts) {
    opts = opts || {};
    return '<article class="dy-entry" data-date="' + esc(e.date) + '"><header><b>' + esc(dText(e.date, true)) + '</b>' + mood(e) + '</header>' +
      '<ul>' + (e.lines || []).map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>' +
      (opts.del ? '<button type="button" class="dy-del btn-ghost">Öçiriş</button>' : '') + '</article>';
  }

  // ---------- Bugun: yozib oliş ----------
  async function renderToday() {
    body(wait());
    const day = (info && info.day) || '';
    let entry = null;
    try { const r = await call('get', day ? { date: day } : {}); if (!r) return; entry = r.entry || null; } catch (e) { body(wait('⚠️ ' + e.message)); return; }
    if (tab !== 'today') return;
    body((entry ? entryHtml(entry) + '<p class="dy-hint">Yana nimadir qöşmoqçi bölsangiz, gapiring — bitta yozuvga birlaşadi.</p>' : '<p class="dy-lead">Bugun qanday ötdi? Bir daqiqa gapiring: nima yaxşi böldi, nima qiyin böldi, ertaga nima qilmoqçisiz.</p>') +
      '<div class="dy-rec"><button id="dyMic" type="button" class="dy-mic" aria-label="Yozib olişni boşlaş"><svg class="i"><use href="#i-mic"/></svg></button>' +
      '<div class="dy-rec-t"><b id="dyRecT">Bosing va gapiring</b><small id="dyRecS">2 daqiqagaça · ovoz saqlanmaydi, faqat matn</small></div></div>' +
      '<button id="dyTextBtn" type="button" class="btn-ghost dy-textbtn">Yozib qöyiş</button>' +
      '<div id="dyTextBox" class="dy-textbox hidden"><textarea id="dyText" rows="4" maxlength="1500" placeholder="Bugun…"></textarea><button id="dyTextSend" type="button" class="btn-accent">Saqlaş</button></div>' +
      '<p id="dyHeard" class="dy-heard hidden"></p>');
    el('dyMic').onclick = () => (rec ? stopRec(false) : startRec());
    el('dyTextBtn').onclick = () => { el('dyTextBox').classList.toggle('hidden'); el('dyText').focus(); };
    el('dyTextSend').onclick = () => { const t = el('dyText').value.trim(); if (t.length < 3) return toast('Bir-ikki gap yozing'); send({ text: t }); };
  }

  async function startRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Bu qurilmada ovoz yozib bölmaydi — matn bilan yozing'); el('dyTextBox').classList.remove('hidden'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { toast('Mikrofonga ruxsat berilmadi'); return; }
    const mime = MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm';
    let mr;
    try { mr = new MediaRecorder(stream, { mimeType: mime }); } catch (e) { mr = new MediaRecorder(stream); }
    const chunks = [];
    rec = { mr: mr, stream: stream, chunks: chunks, t0: Date.now(), mime: (mr.mimeType || mime).split(';')[0], timer: 0, cancel: false };
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      const r = rec; rec = null;
      r.stream.getTracks().forEach((t) => t.stop()); clearInterval(r.timer);
      if (r.cancel) return;
      const blob = new Blob(r.chunks, { type: r.mime });
      if (Date.now() - r.t0 < 1500 || !blob.size) { setRecUi(false); toast('Juda qisqa — yana bir bor gapiring'); return; }
      const fr = new FileReader();
      fr.onload = () => {
        const b64 = String(fr.result).split(',')[1] || '';
        if (b64.length > MAX_B64) { setRecUi(false); toast('Ovoz juda uzun — 2 daqiqagaça bölsin'); return; }
        send({ audio: { mime: /mp4|m4a|aac/.test(r.mime) ? 'audio/mp4' : 'audio/webm', data: b64 } });
      };
      fr.readAsDataURL(blob);
    };
    mr.start(1000);
    if (typeof haptic === 'function') haptic('light');
    setRecUi(true);
    rec.timer = setInterval(() => {
      const s = Math.floor((Date.now() - rec.t0) / 1000);
      const t = el('dyRecT'); if (t) t.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' / 2:00';
      if (s >= MAX_SEC) stopRec(false);
    }, 250);
  }
  function stopRec(cancel) {
    if (!rec) return;
    rec.cancel = !!cancel;
    try { rec.mr.stop(); } catch (e) { /* */ }
  }
  function setRecUi(on) {
    const m = el('dyMic'); if (!m) return;
    m.classList.toggle('on', on);
    m.setAttribute('aria-label', on ? 'Töxtatiş va yuboriş' : 'Yozib olişni boşlaş');
    m.innerHTML = on ? '<span class="dy-stop"></span>' : '<svg class="i"><use href="#i-mic"/></svg>';
    el('dyRecT').textContent = on ? '0:00 / 2:00' : 'Bosing va gapiring';
    el('dyRecS').textContent = on ? 'Tugatganda yana bosing' : '2 daqiqagaça · ovoz saqlanmaydi, faqat matn';
  }

  async function send(payload, code) {
    if (busy) return; busy = true;
    const t = el('dyRecT'); if (t) t.textContent = 'Yozyapman…';
    const m = el('dyMic'); if (m) { m.disabled = true; m.innerHTML = '<span class="dy-spin"></span>'; }
    try {
      const day = info && info.day;
      const r = await call('add', Object.assign({}, payload, day ? { date: day } : {}), code);
      if (!r) return;
      if (typeof haptic === 'function') haptic('success');
      if (info) info.show = false;
      const c = el('dyHome'); if (c) c.remove();
      await renderToday();
      if (r.heard) { const h = el('dyHeard'); if (h) { h.textContent = 'Eşitganim: «' + r.heard + '»'; h.classList.remove('hidden'); } }
      toast('📔 Kundalikka yozildi');
    } catch (e) { toast('⚠️ ' + e.message); if (m) { m.disabled = false; setRecUi(false); } } finally { busy = false; }
  }

  // ---------- Kunlar ----------
  async function renderList() {
    body(wait());
    let items;
    try { const r = await call('list', { limit: 30 }); if (!r) return; items = r.items || []; } catch (e) { body(wait('⚠️ ' + e.message)); return; }
    if (tab !== 'list') return;
    if (!items.length) { body('<p class="dy-lead">Hali yozuv yöq. «Bugun» bölimida bir daqiqa gapiring.</p>'); return; }
    body('<div class="dy-list">' + items.map((e) => entryHtml(e, { del: true })).join('') + '</div>');
    el('dyBody').querySelectorAll('.dy-del').forEach((b) => {
      b.onclick = async () => {
        if (!b.classList.contains('ask')) { b.classList.add('ask'); b.textContent = 'Öçirilsinmi?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('ask'); b.textContent = 'Öçiriş'; } }, 3500); return; }
        const art = b.closest('.dy-entry');
        try { const r = await call('delete', { date: art.dataset.date }); if (!r) return; art.remove(); toast('Öçirildi'); } catch (e) { toast('⚠️ ' + e.message); }
      };
    });
  }

  // ---------- Hafta ----------
  async function renderWeek() {
    body(wait());
    let w;
    try { const r = await call('week', {}); if (!r) return; w = r.week; } catch (e) { body(wait('⚠️ ' + e.message)); return; }
    if (tab !== 'week') return;
    if (!w) { body('<p class="dy-lead">Haftalik xulosa yakşanba keçqurun (20:30 dan keyin) tayyor böladi.</p>'); return; }
    const blk = (cls, t, v) => (v ? '<div class="dy-wk ' + cls + '"><b>' + t + '</b><p>' + esc(v) + '</p></div>' : '');
    body('<p class="dy-hint">' + esc(dText(w.week)) + ' bilan tugagan hafta</p>' +
      blk('good', 'Nimadan mamnun bölding', w.pleased) + blk('hard', 'Nima qiyin böldi', w.hard) + blk('tip', 'Keyingi haftaga maslahat', w.advice));
    try { localStorage.setItem('sy_dy_week', w.week); } catch (e) { /* */ }
    const c = el('dyHome'); if (c && c.dataset.kind === 'week') c.remove();
  }

  // ---------- Qulf ----------
  function showLock(r) {
    sheet().classList.remove('hidden');
    body('<div class="dy-lock"><span class="dy-lock-ico"><svg class="i"><use href="#i-lock"/></svg></span>' +
      '<p>' + esc(r.blocked ? 'Köp marta xato kiritildi. 15 daqiqadan keyin qayta urinib köring.' : (r.error || 'Kundalik qulflangan. Kalit jumlani kiriting.').replace(/^🔒\s*/, '')) + '</p>' +
      (r.blocked ? '' : '<form id="dyCodeForm" class="dy-code"><input id="dyCode" type="password" autocomplete="off" placeholder="Kalit jumla"><button type="submit" class="btn-accent">Oçiş</button></form>') + '</div>');
    const f = el('dyCodeForm'); if (!f) return;
    el('dyCode').focus();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const code = el('dyCode').value.trim(); if (!code) return;
      const p = pending; pending = null;
      if (!p) return render();
      if (p.op === 'add') { send(p.payload, code); return; }
      try { const rr = await call(p.op, p.payload, code); if (rr) render(); } catch (err) { toast('⚠️ ' + err.message); }
    };
  }

  // ---------- Bosh ekran kartasi ----------
  function homeCard() {
    const old = el('dyHome');
    const weekNew = info && info.weekReady && localStorage.getItem('sy_dy_week') !== lastSunday();
    const kind = info && info.show ? 'day' : weekNew ? 'week' : '';
    if (!kind) { if (old) old.remove(); return; }
    const html = '<button id="dyHome" class="dy-home" type="button" data-kind="' + kind + '"><span class="dy-home-ico"><svg class="i"><use href="#i-mic"/></svg></span>' +
      '<span class="dy-home-t"><b>' + (kind === 'day' ? 'Kun haqida 1 daqiqa' : 'Haftalik kundalik xulosasi tayyor') + '</b><small>' + (kind === 'day' ? 'Gapiring — Solih 3–5 qatorli kundalik yozadi' : 'Nimadan mamnun bölding, nima qiyin böldi') + '</small></span>' +
      '<svg class="i chev"><use href="#i-next"/></svg></button>';
    if (old) old.outerHTML = html;
    else { const s = el('summary'); if (!s) return; s.insertAdjacentHTML('beforebegin', html); }
    el('dyHome').onclick = () => open(kind === 'day' ? 'today' : 'week');
  }
  function lastSunday() {
    const d = new Date(); d.setDate(d.getDate() - d.getDay());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  document.addEventListener('digest-data', (e) => {
    const d = e.detail || {};
    if (!('diary' in d)) return; // eski server
    info = d.diary;
    homeCard();
  });

  // ---------- Sozlamalar ----------
  async function settings() {
    const sh = document.querySelector('#setSheet .sheet-card'); if (!sh) return;
    let st;
    try { const r = await api('diary', { op: 'status' }); if (!r || !r.ok || typeof r.on !== 'boolean') return; st = r; } catch (e) { return; }
    let box = el('dySet');
    if (!box) {
      const anchor = el('hlSet');
      const html = '<div id="dySet" class="dy-set"></div>';
      if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else sh.insertAdjacentHTML('beforeend', html);
      box = el('dySet');
    }
    box.innerHTML = '<h3 class="set-h"><svg class="i"><use href="#i-mic"/></svg>Ovozli kundalik</h3>' +
      '<label class="switch-row"><span class="lb">Keçqurun «Kun haqida 1 daqiqa» eslatmasi</span><input id="dySw" type="checkbox" class="switch"' + (st.on ? ' checked' : '') + '></label>' +
      '<div class="dy-set-row"><label><span class="lb">Eslatma vaqti</span><input id="dyTime" type="time" value="' + esc(st.time || '') + '"></label>' +
      '<button id="dyOpen" type="button" class="btn-ghost">' + (st.locked ? '🔒 ' : '') + 'Kundalikni oçiş</button></div>';
    const save = async (p) => { try { const r = await api('diary', Object.assign({ op: 'settings' }, p)); if (!r || !r.ok) throw new Error((r && r.error) || 'Saqlanmadi'); toast('✅ Saqlandi'); } catch (e) { toast('⚠️ ' + e.message); } };
    el('dySw').onchange = () => save({ on: el('dySw').checked });
    el('dyTime').onchange = () => { if (el('dyTime').value) save({ time: el('dyTime').value }); };
    el('dyOpen').onclick = () => { const s = el('setSheet'); if (s) s.classList.add('hidden'); open('today'); };
  }
  document.addEventListener('settings-data', settings);

  // Push'dan kelganda: ./?karta=kundalik#home
  function fromUrl() {
    const q = new URLSearchParams(location.search);
    if (q.get('karta') !== 'kundalik') return;
    q.delete('karta');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    setTimeout(() => open(new Date().getDay() === 0 && new Date().getHours() >= 20 ? 'week' : 'today'), 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromUrl); else fromUrl();
})();
