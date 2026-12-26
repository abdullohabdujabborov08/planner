// Yangiliklar ekrani (#news): ikki yönaliş (Bitzubi / Tizimlaştiriş), kunlar böyiça maqolalar, manbalar holati.
// Server: action 'news' (op: overview | refresh | setTime | rate | tts). app.js dagi api(), toast(), esc(), go(), SCREENS dan foydalanadi.
// 👍/👎 (2026-12-24): har kartada ikkita tugma; bosilgan tugma tanlangan qoladi, ikkinçi marta bosilsa baho bekor (v = 0).
// «Tingla» (2026-12-26): bugungi eng foydali 3 ta yangilik Solih ovozida (Gemini TTS, Puck). Audio kuniga bir marta
// yasaladi va qurilmada (IndexedDB, har foydalanuvçiga alohida) saqlanadi — qayta bosilganda serverga bormaydi.
// Pauza va töxtatiş bor. Jonli suhbat oçilsa yoki ovozli buyruq yozilsa — pauza; ilovadan çiqilsa — töxtaydi.
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;
  let tab = 'sales';
  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7);
  // 👍 / 👎 — Daftar Pro uslubidagi çiziqli ikonka (pastga qaragani — 180° burilgan)
  const THUMB = '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>';
  const UP = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + THUMB + '</svg>';
  const DOWN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(180 12 12)">' + THUMB + '</g></svg>';
  // «Tingla» ikonkalari (çiziqli, Daftar Pro)
  const svg = (p) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const IC_PLAY = svg('<path d="M8 5.5v13l10.5-6.5z"/>');
  const IC_PAUSE = svg('<path d="M9 5.5v13M15 5.5v13"/>');
  const IC_STOP = svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>');
  const rateHtml = (i) => '<div class="nw-rate" role="group" aria-label="Bu maqola Sizga foydali böldimi?">' +
    '<button type="button" class="nw-rb up' + (i.rate === 1 ? ' on' : '') + '" data-v="1" aria-pressed="' + (i.rate === 1) + '" title="Foydali: şunga öxşaşini köproq beraman">' + UP + '<span>Foydali</span></button>' +
    '<button type="button" class="nw-rb down' + (i.rate === -1 ? ' on' : '') + '" data-v="-1" aria-pressed="' + (i.rate === -1) + '" title="Kerak emas: bunga öxşaşini kamroq beraman">' + DOWN + '<span>Kerak emas</span></button></div>';

  function buildUi() {
    if (el('screen-news')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-news';
    sec.className = 'screen hidden news';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="nwBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Yangiliklar</span>' +
      '<button id="nwRefresh" class="icon-btn" aria-label="Hozir yangilaş" title="Hozir yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div id="nwListen" class="nw-listen" role="group" aria-label="Yangiliklarni tinglaş">' +
      '<button id="nwPlay" class="nw-play" type="button" aria-label="Tinglaş">' + IC_PLAY + '</button>' +
      '<div class="nw-pl-info"><b id="nwPlTitle">Tingla</b><small id="nwPlSub" aria-live="polite"></small>' +
      '<div class="nw-prog" aria-hidden="true"><i id="nwPlBar"></i></div></div>' +
      '<button id="nwStop" class="nw-stop" type="button" aria-label="Töxtatiş" title="Töxtatiş">' + IC_STOP + '</button></div>' +
      '<div id="nwTabs" class="nw-tabs"></div>' +
      '<div id="nwList" class="nw-list"></div>' +
      '<details class="nw-feeds"><summary>Manbalar holati va vaqt</summary><div id="nwFeeds"></div>' +
      '<label class="nw-time"><span>Har kuni soat</span><input id="nwTime" type="time"></label></details>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('news') < 0) SCREENS.push('news');
    el('nwBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('nwRefresh').onclick = refresh;
    el('nwPlay').onclick = onListen;
    el('nwStop').onclick = stopListen;
    watchListen();
    el('nwTime').onchange = async () => {
      const r = await api('news', { op: 'setTime', time: el('nwTime').value });
      toast(r && r.ok ? r.text : (r && r.error) || 'Saqlanmadi');
    };
  }

  async function load() {
    buildUi();
    try {
      const r = await api('news', { op: 'overview' });
      if (!r || !r.ok) { el('nwList').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r;
      render();
      loadSaved(curUser());
    } catch (e) { el('nwList').textContent = 'Internet yöq'; }
  }

  async function refresh() {
    const b = el('nwRefresh');
    b.disabled = true;
    toast('Manbalar tekşirilmoqda…');
    try {
      const r = await api('news', { op: 'refresh' });
      toast(r && r.ok ? r.text : (r && r.error) || 'Xato');
      await load();
    } catch (e) { toast('Internet yöq'); }
    b.disabled = false;
  }

  function render() {
    renderListen();
    el('nwTabs').innerHTML = data.topics.map((t) => {
      const n = data.items.filter((i) => i.topic === t.id && i.day === data.today).length;
      return '<button class="nw-tab' + (t.id === tab ? ' on' : '') + '" data-t="' + esc(t.id) + '">' + esc(t.label) + (n ? ' <b>' + n + '</b>' : '') + '</button>';
    }).join('');
    el('nwTabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    const items = data.items.filter((i) => i.topic === tab);
    if (!items.length) {
      el('nwList').innerHTML = '<p class="nw-empty">Hali maqola yöq. Har kuni soat ' + esc(data.time) + ' da Sizga foydali va tuşunarli maqolalarni saralab qöyaman (yönalişga 5 tagaça). Hoziroq körmoqçi bölsangiz, yuqoridagi yangilaş tugmasini bosing.</p>';
    } else {
      let last = '';
      el('nwList').innerHTML = items.map((i) => {
        const head = i.day !== last ? '<h2 class="section">' + (i.day === data.today ? 'Bugun' : dm(i.day)) + '</h2>' : '';
        last = i.day;
        return head + '<article class="nw-card" data-id="' + esc(i.id) + '" tabindex="0">' +
          '<small>' + esc(i.source) + (i.pub ? ' · ' + dm(i.pub) : '') + '</small>' +
          '<b>' + esc(i.title) + '</b>' +
          '<div class="nw-body">' +
          (i.summary ? '<p class="nw-sum">' + esc(i.summary) + '</p>' : '<p class="nw-raw">Xulosa tayyorlanmadi, asl maqolani oçing.</p>') +
          (i.why ? '<p class="nw-why"><span>Siz uçun kiçik qadam</span>' + esc(i.why) + '</p>' : '') +
          '<a class="nw-open" href="' + esc(i.link) + '" target="_blank" rel="noopener noreferrer">Asl maqolani oçiş</a></div>' +
          rateHtml(i) + '</article>';
      }).join('') + '<p class="nw-note">Maqolalar Siz uçun saralangan, xulosalarni sun\'iy intellekt yozgan: muhim bölsa, asl maqolani oçib tekşiring. «Foydali» yoki «Kerak emas»ni bossangiz, keyingi kunlar saralaş Sizga moslaşadi.</p>';
    }
    el('nwList').querySelectorAll('.nw-card').forEach((c) => {
      // Havola va baho tugmalari kartani yopib-oçmaydi; klaviatura faqat kartaning özida (tugmadagi Space tugmaniki)
      c.onclick = (e) => { if (e.target.closest('a, button')) return; c.classList.toggle('open'); };
      c.onkeydown = (e) => { if (e.target !== c) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.classList.toggle('open'); } };
      c.querySelectorAll('.nw-rb').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); rate(c, b); }; });
    });
    const f = data.feeds && data.feeds.status;
    el('nwFeeds').innerHTML = f ? f.map((s) => '<div class="nw-feed ' + (s.ok ? 'ok' : 'bad') + '"><span>' + esc(s.source) + '</span><i>' + (s.ok ? 'işlayapti' : esc(s.error || 'xato')) + '</i></div>').join('') : '<p class="nw-empty">Hali tekşirilmagan.</p>';
    const t = data.tick;
    el('nwFeeds').innerHTML = '<p class="nw-note">' + (t ? 'Oxirgi avtomatik yig\'iş: ' + esc(t.day) + ', ' + new Date(t.at).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' }) + '. Bugungi maqola: ' + t.today + ', bildiriş: ' + (t.push ? 'ilovaga yetdi (' + t.push + ')' : 'yuborilmadi') + (t.note ? ' (' + esc(t.note) + ')' : '') : 'Avtomatik yig\'iş hali bölmagan (' + (new Date().toTimeString().slice(0, 5) < data.time ? 'bugun' : 'ertaga') + ' ' + esc(data.time) + ' da).') + '</p>' + el('nwFeeds').innerHTML;
    el('nwTime').value = data.time || '09:20';
  }

  /** Tugma holati (tanlangan / yöq) va data'dagi baho */
  function setRate(card, it, v) {
    it.rate = v;
    card.querySelectorAll('.nw-rb').forEach((b) => { const on = Number(b.dataset.v) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  }

  /** 👍 / 👎: darhol körinadi, server rad etsa yoki internet bölmasa — oldingi holatga qaytadi */
  async function rate(card, btn) {
    const it = data && data.items.find((x) => x.id === card.dataset.id);
    if (!it || card.dataset.busy) return;
    const want = Number(btn.dataset.v);
    const prev = it.rate || 0;
    const next = prev === want ? 0 : want; // ikkinçi marta bosilsa — bekor
    card.dataset.busy = '1';
    setRate(card, it, next);
    try {
      const r = await api('news', { op: 'rate', id: it.id, v: next });
      if (!r || !r.ok) { setRate(card, it, prev); toast((r && r.error) || 'Baho saqlanmadi'); }
      else toast(r.text);
    } catch (e) { setRate(card, it, prev); toast('Internet yöq, baho saqlanmadi'); }
    delete card.dataset.busy;
  }

  // ---------- «Tingla» ----------
  const AUDIO_DB = 'solih-news';
  const AUDIO_KEY = 'u:';
  let player = null;  // bitta <audio> (iOS: bir marta foydalanuvçi bosişida «uyğotiladi»)
  let clip = null;    // { day, ids, url } — şu kungi tayyor audio
  let pstate = 'idle'; // idle | loading | playing | paused
  let dbReady = null; // qurilmadagi audio (foydalanuvçi böyiça bir marta öqiladi)
  let dbFor = '';     // dbReady qaysi foydalanuvçiniki

  // Audio kimniki: maqola id'si «<foydalanuvçi>:<versiya>:<xeş>» — bitta telefonda ikki kişi kirsa, aralaşmasin
  const ownerOf = (id) => String(id || '').split(':')[0];
  const curUser = () => (data && data.items && data.items.length ? ownerOf(data.items[0].id) : '');
  const isReady = () => !!(clip && data && clip.day === data.today && clip.uid && clip.uid === curUser());
  // Mikrofon band: Solih bilan jonli suhbat (body.talk-open) yoki ovozli buyruq (#micBtn.rec) — yangilik eşitilmasin
  const micBusy = () => document.body.classList.contains('talk-open') || !!(el('micBtn') && el('micBtn').classList.contains('rec'));
  const loggedOut = () => { const l = el('screen-login'); return !!(l && !l.classList.contains('hidden')); };

  const mmss = (t) => (isFinite(t) && t > 0 ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00');
  const listenCount = () => (data ? Math.min(3, data.items.filter((i) => i.day === data.today && i.rate !== -1).length) : 0);

  /** Holatga qarab tugma, yozuv va çiziq */
  function renderListen() {
    const box = el('nwListen');
    if (!box) return;
    const a = player;
    const n = listenCount();
    const ready = isReady();
    box.className = 'nw-listen ' + pstate + (pstate === 'playing' || pstate === 'paused' ? ' on' : '');
    const btn = el('nwPlay');
    btn.innerHTML = pstate === 'playing' ? IC_PAUSE : IC_PLAY;
    btn.setAttribute('aria-label', pstate === 'playing' ? 'Pauza' : pstate === 'paused' ? 'Davom ettiriş' : 'Tinglaş');
    btn.disabled = pstate === 'loading' || (pstate === 'idle' && !n && !ready);
    const cnt = ready && clip.ids.length ? clip.ids.length : n || 3;
    let title = 'Tingla';
    let sub = ready ? 'Bugungi ' + cnt + ' ta yangilik tayyor, darhol eşitasiz' : 'Bugungi ' + cnt + ' ta foydali yangilik, 1–2 daqiqa';
    if (pstate === 'idle' && !n && !ready) sub = 'Bugungi yangiliklar soat ' + ((data && data.time) || '09:20') + ' da tayyor böladi';
    if (pstate === 'loading') { title = 'Tayyorlanmoqda…'; sub = 'Solih öqib bermoqda, 20–40 soniya'; }
    if (pstate === 'playing' || pstate === 'paused') {
      title = pstate === 'playing' ? 'Tinglanmoqda' : 'Pauzada';
      sub = mmss(a && a.currentTime) + (a && isFinite(a.duration) ? ' / ' + mmss(a.duration) : '');
    }
    el('nwPlTitle').textContent = title;
    el('nwPlSub').textContent = sub;
    el('nwPlBar').style.width = a && isFinite(a.duration) && a.duration > 0 ? Math.min(100, (a.currentTime / a.duration) * 100).toFixed(1) + '%' : '0%';
  }

  function setP(st) { pstate = st; renderListen(); }

  /** Bitta audio element: holat hodisalari (qulf ekranidan boşqarilsa ham) şu yerda */
  function audioEl() {
    if (player) return player;
    player = new Audio();
    player.preload = 'auto';
    // iOS «uyğotiş» jimligi (silentUrl) holatga ta'sir qilmaydi — faqat haqiqiy audio
    const real = () => !!(clip && player.src === clip.url);
    player.addEventListener('playing', () => { if (real()) setP('playing'); });
    // Qulf ekranidan «play» bosilsa ham — suhbat paytida çalinmaydi
    player.addEventListener('play', () => { if (real() && micBusy()) player.pause(); });
    player.addEventListener('pause', () => { if (real() && pstate !== 'loading') setP(player.ended || player.currentTime === 0 ? 'idle' : 'paused'); });
    player.addEventListener('ended', () => { if (!real()) return; player.currentTime = 0; setP('idle'); });
    player.addEventListener('timeupdate', () => { if (real() && (pstate === 'playing' || pstate === 'paused')) renderListen(); });
    player.addEventListener('error', () => {
      if (pstate === 'loading' || !real()) return;
      // Saqlangan audio buzilgan bölsa — keyingi safar qayta yasaladi
      const uid = clip.uid;
      clip = null; dbPut(uid, null); setP('idle'); toast('Audio öqilmadi, qayta urinib köring');
    });
    return player;
  }

  /** 16-bit mono WAV sarlavhasi (Gemini sarlavhasiz PCM bersa) */
  function wavWrap(pcm, rate) {
    const h = new DataView(new ArrayBuffer(44));
    const w = (o, t) => { for (let i = 0; i < 4; i++) h.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true);
    h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true);
    h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
    const out = new Uint8Array(44 + pcm.length);
    out.set(new Uint8Array(h.buffer), 0); out.set(pcm, 44);
    return out;
  }

  // iOS: ovoz faqat bosişdan keyin çalinadi. Server 20–40 s javob bergunça bosiş «eskiradi», şuning uçun
  // bosilgan zahoti öşa elementda qisqa jimlik çalinadi — keyin haqiqiy audio ruxsatsiz boşlanadi
  let silentUrl = '';
  function unlock(a) {
    if (!silentUrl) silentUrl = URL.createObjectURL(new Blob([wavWrap(new Uint8Array(1600), 8000)], { type: 'audio/wav' }));
    try {
      a.muted = true;
      a.src = silentUrl;
      const p = a.play();
      // Haqiqiy audio allaqaçon qöyilgan bölsa — unga tegilmaydi
      if (p && p.then) p.then(() => { if (a.src === silentUrl) { a.pause(); a.muted = false; } }, () => { if (a.src === silentUrl) a.muted = false; });
    } catch (e) { a.muted = false; }
  }

  function b64Bytes(s) {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /** Server javobi { ok, day, ids, gemini } → { day, ids, type, buf } (WAV) */
  function toClip(r) {
    const cand = ((r.gemini && r.gemini.candidates) || [])[0] || {};
    const parts = ((cand.content && cand.content.parts) || []).filter((p) => p.inlineData && p.inlineData.data);
    if (!parts.length) throw new Error('Ovoz kelmadi, keyinroq urinib köring');
    const first = b64Bytes(parts[0].inlineData.data);
    let bytes = first;
    const riff = first[0] === 0x52 && first[1] === 0x49 && first[2] === 0x46 && first[3] === 0x46;
    if (!riff) {
      // Sarlavhasiz PCM (audio/L16;rate=24000): bölaklarni qöşib WAV qilamiz
      const all = parts.length > 1 ? parts.map((p) => b64Bytes(p.inlineData.data)) : [first];
      const pcm = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
      let o = 0;
      for (const x of all) { pcm.set(x, o); o += x.length; }
      const rate = Number((String(parts[0].inlineData.mimeType || '').match(/rate=(\d+)/) || [])[1]) || 24000;
      bytes = wavWrap(pcm, rate);
    }
    const ids = r.ids || [];
    return { uid: ownerOf(ids[0]), day: r.day, ids, type: 'audio/wav', buf: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  }

  // IndexedDB: bitta yozuv — oxirgi foydalanuvçining bugungi audiosi (kalit 'u:<id>'). Xato bölsa jim — audio faqat şu sessiyada
  function dbOpen() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open(AUDIO_DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('audio');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  }
  async function dbGet(uid) {
    if (!uid) return null;
    try {
      const db = await dbOpen();
      return await new Promise((res) => { const q = db.transaction('audio').objectStore('audio').get(AUDIO_KEY + uid); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
    } catch (e) { return null; }
  }
  /** v bölsa — boşqa yozuvlar öçirilib, faqat şu saqlanadi (telefonda ~5 MB dan oşmasin); v = null — öçiriş */
  async function dbPut(uid, v) {
    if (!uid) return;
    try {
      const db = await dbOpen();
      await new Promise((res) => { const t = db.transaction('audio', 'readwrite'); const st = t.objectStore('audio'); if (v) { st.clear(); st.put(v, AUDIO_KEY + uid); } else st.delete(AUDIO_KEY + uid); t.oncomplete = res; t.onerror = res; t.onabort = res; });
    } catch (e) { /* jim */ }
  }

  function useClip(c) {
    if (clip && clip.url) URL.revokeObjectURL(clip.url);
    clip = { uid: c.uid, day: c.day, ids: c.ids || [], url: URL.createObjectURL(new Blob([c.buf], { type: c.type || 'audio/wav' })) };
  }

  /** Qurilmadagi audio (foydalanuvçi böyiça bir marta): bugungisi bölsa, bosilganda serverga bormay darhol çalinadi */
  function loadSaved(uid) {
    if (!uid) return Promise.resolve();
    if (dbFor !== uid || !dbReady) {
      dbFor = uid;
      dbReady = dbGet(uid).then((c) => { if (c && c.uid === uid && c.day && c.buf && !(clip && clip.uid === uid)) { useClip(c); renderListen(); } }).catch(() => {});
    }
    return dbReady;
  }

  async function startClip() {
    const a = audioEl();
    if (a.src !== clip.url) a.src = clip.url;
    a.muted = false;
    try {
      await a.play();
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: 'Bugungi yangiliklar', artist: 'Solih', album: 'Personal App' });
          navigator.mediaSession.setActionHandler('play', () => { if (!micBusy()) a.play().catch(() => {}); });
          navigator.mediaSession.setActionHandler('pause', () => a.pause());
          navigator.mediaSession.setActionHandler('stop', stopListen);
        } catch (e) { /* ba'zi amallar qöllanmaydi */ }
      }
    } catch (e) {
      // Brauzer avtomatik çalişga ruxsat bermadi — audio tayyor, yana bir bosiş kifoya
      setP('idle');
      toast('Ovoz tayyor — tinglaş uçun yana bir bosing');
    }
  }

  /** «Tingla» tugmasi: çal / pauza / davom ettiriş */
  async function onListen() {
    const a = audioEl();
    if (pstate === 'loading') return;
    if (pstate === 'playing') { a.pause(); return; }
    if (pstate === 'paused') { if (!micBusy()) a.play().catch(() => {}); return; }
    if (micBusy()) return;
    // Bugungi audio tayyor — play() şu bosişning özida (iOS ruxsati uçun kutişsiz)
    if (isReady()) return startClip();
    unlock(a);
    setP('loading');
    try {
      await loadSaved(curUser());
      if (!isReady()) {
        const r = await api('news', { op: 'tts' });
        if (!r || !r.ok) throw new Error((r && r.error) || 'Ovoz tayyorlanmadi');
        const c = toClip(r);
        useClip(c);
        dbPut(c.uid, c);
      }
      setP('idle');
      // Kutiş paytida ilovadan çiqilgan, Solih bilan suhbat oçilgan yoki ovozli buyruq yozilayotgan bölsa — özi boşlanmaydi
      if (loggedOut() || !isReady()) return;
      if (micBusy()) { toast('Yangiliklar ovozi tayyor: suhbatdan keyin «Tingla»ni bosing'); return; }
      await startClip();
    } catch (e) {
      setP('idle');
      toast(e.offline ? 'Internet yöq, ovoz tayyorlanmadi' : e.message || 'Ovoz tayyorlanmadi');
    }
  }

  function stopListen() {
    if (!player) return;
    player.pause();
    try { player.currentTime = 0; } catch (e) { /* hali yuklanmagan */ }
    setP('idle');
  }

  /**
   * Bir marta (ekran birinçi oçilganda): suhbat oçilsa yoki ovozli buyruq yozilsa — pauza (mikrofon yangilikni
   * eşitib, Solih unga javob bermasin); kiriş ekrani çiqsa (çiqiş yoki muddat tugaşi) — töxtatiş va xotiradan
   * öçiriş, keyingi foydalanuvçiga qolmasin. suhbat.js / app.js'ga tegilmaydi — faqat class'lar kuzatiladi.
   */
  let watching = false;
  function watchListen() {
    if (watching || typeof MutationObserver === 'undefined') return;
    watching = true;
    const onMic = () => { if (player && pstate === 'playing' && micBusy()) player.pause(); };
    const opts = { attributes: true, attributeFilter: ['class'] };
    new MutationObserver(onMic).observe(document.body, opts);
    if (el('micBtn')) new MutationObserver(onMic).observe(el('micBtn'), opts);
    if (el('screen-login')) new MutationObserver(() => {
      if (!loggedOut()) return;
      stopListen();
      if (clip && clip.url) URL.revokeObjectURL(clip.url);
      clip = null; dbReady = null; dbFor = '';
      if (player) { player.removeAttribute('src'); try { player.load(); } catch (e) { /* jim */ } }
    }).observe(el('screen-login'), opts);
  }

  window.loadNews = load;
})();
