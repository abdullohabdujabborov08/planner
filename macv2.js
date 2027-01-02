// Mac v2 — ilova qutisi (appInbox): Mac natijalari Solih suhbat oynasiga tüşadi; fayl kartasi, yuklab oliş,
// Ha/Yöq tasdiq tugmalari va qizil «Töxta». app.js dagi api(), getToken(), toast(), haptic() dan foydalanadi.
(function () {
  const LAST_KEY = 'sy_inbox_last', PEND_KEY = 'sy_inbox_pend';
  const $ = (id) => document.getElementById(id);
  const imgCache = new Map();  // fayl id → blob URL
  let busy = false, timer = null;

  const getLast = () => Number(localStorage.getItem(LAST_KEY) || 0);
  const getPend = () => { try { return JSON.parse(localStorage.getItem(PEND_KEY) || '[]'); } catch (e) { return []; } };
  const setPend = (a) => { try { localStorage.setItem(PEND_KEY, JSON.stringify(a.slice(-30))); } catch (e) { /* */ } };
  const talkOpen = () => $('talk') && !$('talk').classList.contains('hidden');
  const fsize = (n) => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const mk = (tag, cls, txt) => { const d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; };
  const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + n); s.appendChild(u); return s; };
  const scrollEnd = () => { const l = $('talkLog'); l.scrollTop = l.scrollHeight; };

  function bubble(text, cls) { const d = mk('div', 'tmsg ' + (cls || 'bot'), text); $('talkLog').appendChild(d); scrollEnd(); return d; }

  async function fetchFile(id) {
    const r = await api('macFile', { id });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Fayl topilmadi');
    const bin = atob(r.data); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { blob: new Blob([u], { type: r.mime || 'application/octet-stream' }), name: r.name || 'fayl' };
  }

  async function download(file, btn) {
    btn.disabled = true;
    try {
      const f = await fetchFile(file.id);
      const url = URL.createObjectURL(f.blob);
      const a = document.createElement('a'); a.href = url; a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      haptic('success');
    } catch (e) { toast('⚠️ ' + e.message); }
    btn.disabled = false;
  }

  /** Tugma bosildi (mc:y / mc:n): server javobi suhbatga yoziladi */
  async function press(row, data, label) {
    row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try {
      const r = await api('chat', { button: data });
      if (r && r.noCode) { row.remove(); (r.messages || []).forEach((m) => bubble(m.text, 'bot')); if (!(r.messages || []).length && r.error) bubble(r.error, 'bot'); return; }
      if (!r || !r.ok) throw new Error((r && r.error) || 'Javob kelmadi');
      row.remove(); haptic('light');
      // Jiddiy Mac amali: server kalit jumlani söraydi — kod maydoni, keyin macConfirm
      if (r.needCode && r.macId) { (r.messages || []).forEach((m) => bubble(m.text, 'bot')); macCode(r.macId); return; }
      (r.messages || []).forEach((m) => {
        // Javobda yana tugmalar bölsa (masalan pf:s → fakt + Ha/Yöq) — tugmalari bilan
        if (m.buttons && m.buttons.length) render({ id: 'r' + Date.now(), text: m.text, buttons: m.buttons });
        else bubble(m.text, 'bot');
        // Qulf yopiq: kod söralsa — şu yerda kiritib, tugmani qayta bosamiz
        if (/^pf:/.test(data) && /^🔒/.test(String(m.text || ''))) codeAsk(data, label);
      });
    } catch (e) { row.querySelectorAll('button').forEach((b) => { b.disabled = false; }); toast('⚠️ ' + e.message); }
  }

  /** Jiddiy Mac amali uçun kalit jumla maydoni */
  function macCode(id) {
    const f = mk('form', 'tconf mac-code'); f.autocomplete = 'off';
    const inp = mk('input'); inp.type = 'password'; inp.placeholder = 'Kalit jumla'; inp.setAttribute('aria-label', 'Kalit jumla');
    const bt = mk('button', 'yes', 'Tasdiqlaş'); bt.type = 'submit';
    const no = mk('button', 'no', 'Bekor'); no.type = 'button';
    f.appendChild(inp); f.appendChild(bt); f.appendChild(no);
    no.onclick = async () => { no.disabled = true; try { const r = await api('macConfirm', { id: id, yes: false }); f.remove(); (r && r.messages || []).forEach((m) => bubble(m.text, 'bot')); if (!(r && r.messages && r.messages.length)) bubble('Bekor qilindi', 'bot'); } catch (e) { no.disabled = false; toast('⚠️ ' + e.message); } };
    f.onsubmit = async (e) => {
      e.preventDefault(); const code = inp.value.trim(); if (!code) return inp.focus();
      bt.disabled = true;
      try {
        const r = await api('macConfirm', { id: id, yes: true, code: code });
        inp.value = '';
        if (r && r.needCode) {
          if (r.blocked) { f.remove(); bubble(r.error || 'Köp xato — 15 daqiqadan keyin qayta urinib köring', 'bot'); return; }
          bt.disabled = false; return toast(r.error || '🔒 Kalit jumla notöğri');
        }
        if (!r || !r.ok) throw new Error((r && r.error) || 'Tasdiq ötmadi');
        f.remove(); haptic('success');
        (r.messages || []).forEach((m) => bubble(m.text, 'bot'));
      } catch (er) { bt.disabled = false; toast('⚠️ ' + er.message); }
    };
    $('talkLog').appendChild(f); scrollEnd(); inp.focus();
  }

  /** Maxfiy kod maydoni (portret savollari uçun): to'g'ri bölsa tugma qayta yuboriladi */
  function codeAsk(data, label) {
    const f = mk('form', 'tconf mac-code'); f.autocomplete = 'off';
    const inp = mk('input'); inp.type = 'password'; inp.placeholder = 'Maxfiy kod'; inp.setAttribute('aria-label', 'Maxfiy kod');
    const bt = mk('button', 'yes', 'Oçiş'); bt.type = 'submit';
    f.appendChild(inp); f.appendChild(bt);
    f.onsubmit = async (e) => {
      e.preventDefault(); const code = inp.value.trim(); if (!code) return inp.focus();
      bt.disabled = true;
      try {
        const r = await api('chat', { text: 'kod: ' + code });
        const t = String((r && r.messages && r.messages[0] && r.messages[0].text) || (r && r.error) || '');
        inp.value = '';
        if (!t.startsWith('🔓')) { bt.disabled = false; return toast(t || '🔒 Kod notöğri'); }
        f.remove();
        const row = mk('div', 'tconf mac-btns'); $('talkLog').appendChild(row);
        press(row, data, label);
      } catch (er) { bt.disabled = false; toast('⚠️ ' + er.message); }
    };
    $('talkLog').appendChild(f); scrollEnd(); inp.focus();
  }

  /** Bitta qutidagi xabarni suhbat oynasiga çiqaradi */
  function render(it) {
    const wrap = mk('div', 'mac-item'); wrap.dataset.inbox = it.id;
    const txt = it.kind === 'eslatma' && !/^⏰/.test(it.text || '') ? '⏰ Yetib bormagan eslatma: ' + (it.text || '') : (it.text || '');
    const pfAsk = (it.buttons || []).some((r) => r.some((b) => /^pf:/.test(b.data || '')));
    wrap.appendChild(mk('div', 'tmsg bot' + (it.kind === 'eslatma' ? ' mac-remind' : '') + (pfAsk ? ' pf-ask' : ''), txt));
    if (it.file) {
      const f = it.file, card = mk('div', 'fcard');
      if (/^image\//.test(f.mime || '')) {
        const img = mk('img', 'fimg'); img.alt = '';
        if (imgCache.has(f.id)) img.src = imgCache.get(f.id);
        else fetchFile(f.id).then((x) => { const u = URL.createObjectURL(x.blob); imgCache.set(f.id, u); img.src = u; }).catch(() => img.remove());
        card.appendChild(img);
      }
      const row = mk('div', 'frow'); row.appendChild(icon('note'));
      const t = mk('div'); t.appendChild(mk('b', '', f.name || 'fayl')); t.appendChild(mk('span', '', fsize(f.size))); row.appendChild(t);
      const bt = mk('button', 'fdl'); bt.type = 'button'; bt.appendChild(icon('download')); bt.appendChild(document.createTextNode('Yuklab oliş'));
      bt.onclick = () => download(f, bt); row.appendChild(bt); card.appendChild(row); wrap.appendChild(card);
    }
    (it.buttons || []).forEach((r) => {
      const row = mk('div', 'tconf mac-btns');
      r.forEach((b) => {
        const bt = mk('button', /^(mc|pf):y/.test(b.data) ? 'yes' : /^(mc|pf):n/.test(b.data) ? 'no' : '', b.text); bt.type = 'button';
        bt.onclick = () => press(row, b.data, b.text); row.appendChild(bt);
      });
      wrap.appendChild(row);
    });
    $('talkLog').appendChild(wrap); scrollEnd();
  }

  function flushPending() {
    const p = getPend(); if (!p.length || !talkOpen()) return;
    setPend([]); p.forEach(render);
  }

  /** Qutini söraydi; suhbat oçiq bölsa darhol çiqaradi, aks holda saqlab, bildiriş körsatadi */
  async function poll() {
    if (busy || document.hidden || !getToken()) return schedule();
    busy = true;
    try {
      const r = await api('appInbox', { since: getLast() });
      if (r && r.ok) {
        const fresh = (r.items || []).filter((x) => x.id > getLast());
        const last = r.last != null ? Number(r.last) : (fresh.length ? fresh[fresh.length - 1].id : getLast());
        localStorage.setItem(LAST_KEY, String(Math.max(getLast(), last || 0)));
        if (fresh.length) {
          if (talkOpen()) { fresh.forEach(render); haptic('light'); }
          else { setPend(getPend().concat(fresh)); haptic('light'); const lx = fresh[fresh.length - 1];
            const pf = (lx.buttons || []).some((r) => r.some((b) => /^pf:/.test(b.data || ''))) || /^🧭/.test(lx.text || '');
            toast((lx.kind === 'eslatma' ? '⏰ ' : pf ? '' : '💻 Mac: ') + String(lx.text || 'yangi xabar').slice(0, 60)); }
        }
      }
    } catch (e) { /* oflayn — keyingi safar */ }
    busy = false;
    schedule();
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(poll, talkOpen() ? 2500 : 15000); };

  function init() {
    if ($('talkStop')) $('talkStop').onclick = async () => {
      haptic('medium');
      try { const r = await api('chat', { text: 'Solih, töxta' }); (r.messages || []).forEach((m) => bubble(m.text, 'bot')); }
      catch (e) { toast('⚠️ ' + e.message); }
    };
    // Suhbat oynasi oçilganda saqlangan xabarlar çiqadi
    if ($('talk')) new MutationObserver(() => { if (talkOpen()) { setTimeout(flushPending, 50); clearTimeout(timer); timer = setTimeout(poll, 300); } }).observe($('talk'), { attributes: true, attributeFilter: ['class'] });
    timer = setTimeout(poll, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
