// Yangiliklar ekrani (#news): ikki yönaliş (Bitzubi / Tizimlaştiriş), kunlar böyiça maqolalar, manbalar holati.
// Server: action 'news' (op: overview | refresh | setTime). app.js dagi api(), toast(), esc(), go(), SCREENS dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;
  let tab = 'sales';
  const dm = (ymd) => ymd.slice(8) + '.' + ymd.slice(5, 7);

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
          '<a class="nw-open" href="' + esc(i.link) + '" target="_blank" rel="noopener noreferrer">Asl maqolani oçiş</a></div></article>';
      }).join('') + '<p class="nw-note">Maqolalar Siz uçun saralangan, xulosalarni sun\'iy intellekt yozgan: muhim bölsa, asl maqolani oçib tekşiring.</p>';
    }
    el('nwList').querySelectorAll('.nw-card').forEach((c) => {
      const tgl = (e) => { if (e.target.closest('a')) return; c.classList.toggle('open'); };
      c.onclick = tgl;
      c.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tgl(e); } };
    });
    const f = data.feeds && data.feeds.status;
    el('nwFeeds').innerHTML = f ? f.map((s) => '<div class="nw-feed ' + (s.ok ? 'ok' : 'bad') + '"><span>' + esc(s.source) + '</span><i>' + (s.ok ? 'işlayapti' : esc(s.error || 'xato')) + '</i></div>').join('') : '<p class="nw-empty">Hali tekşirilmagan.</p>';
    const t = data.tick;
    el('nwFeeds').innerHTML = '<p class="nw-note">' + (t ? 'Oxirgi avtomatik yig\'iş: ' + esc(t.day) + ', ' + new Date(t.at).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' }) + '. Bugungi maqola: ' + t.today + ', bildiriş: ' + (t.push ? 'ilovaga yetdi (' + t.push + ')' : 'yuborilmadi') + (t.note ? ' (' + esc(t.note) + ')' : '') : 'Avtomatik yig\'iş hali bölmagan (' + (new Date().toTimeString().slice(0, 5) < data.time ? 'bugun' : 'ertaga') + ' ' + esc(data.time) + ' da).') + '</p>' + el('nwFeeds').innerHTML;
    el('nwTime').value = data.time || '09:20';
  }

  window.loadNews = load;
})();
