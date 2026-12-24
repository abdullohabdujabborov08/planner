// Yangiliklar ekrani (#news): ikki yönaliş (Bitzubi / Tizimlaştiriş), kunlar böyiça maqolalar, manbalar holati.
// Server: action 'news' (op: overview | refresh | setTime | rate). app.js dagi api(), toast(), esc(), go(), SCREENS dan foydalanadi.
// 👍/👎 (2026-12-24): har kartada ikkita tugma; bosilgan tugma tanlangan qoladi, ikkinçi marta bosilsa baho bekor (v = 0).
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;
  let tab = 'sales';
  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7);
  // 👍 / 👎 — Daftar Pro uslubidagi çiziqli ikonka (pastga qaragani — 180° burilgan)
  const THUMB = '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>';
  const UP = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + THUMB + '</svg>';
  const DOWN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(180 12 12)">' + THUMB + '</g></svg>';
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
      '<div id="nwTabs" class="nw-tabs"></div>' +
      '<div id="nwList" class="nw-list"></div>' +
      '<details class="nw-feeds"><summary>Manbalar holati va vaqt</summary><div id="nwFeeds"></div>' +
      '<label class="nw-time"><span>Har kuni soat</span><input id="nwTime" type="time"></label></details>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('news') < 0) SCREENS.push('news');
    el('nwBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('nwRefresh').onclick = refresh;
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

  window.loadNews = load;
})();
