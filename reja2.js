// Rejalaştiruvçi qöşimçalari: yotiş maslahati, Ramazon taklifi, ma'lumotlarni yuklab oliş.
// app.js dagi api(), toast(), haptic(), esc(), IN_TELEGRAM dan foydalanadi.
(() => {
  const el = (id) => document.getElementById(id);
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const dText = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? (+m[3]) + '-' + MONTHS[+m[2] - 1] : ''; };
  const hm = (t) => (/^\d{1,2}:\d{2}/.test(String(t || '')) ? String(t).slice(0, 5) : '');

  function sheet(id, inner) {
    let s = el(id);
    if (!s) {
      document.body.insertAdjacentHTML('beforeend', '<div id="' + id + '" class="sheet hidden"><div class="sheet-card"></div></div>');
      s = el(id);
      s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) s.classList.add('hidden'); });
    }
    s.querySelector('.sheet-card').innerHTML = '<i class="grab"></i>' + inner;
    s.classList.remove('hidden');
    return s;
  }
  const closeBtn = '<button class="icon-btn" type="button" data-close aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button>';

  // =====================================================================
  // 1) Yotiş maslahati («Reja tayyor» bosilgandan keyin)
  // =====================================================================
  window.showBedtime = function (b) {
    if (!b || !hm(b.bed)) return;
    const rows = [
      hm(b.wake) && ['i-sunrise', 'Turiş', hm(b.wake)],
      hm(b.bomdod) && ['i-moon', 'Bomdod', hm(b.bomdod)],
      hm(b.leave) && ['i-arrow', /çiq/i.test(String(b.text || '')) ? 'Uydan çiqiş' : 'Boşlaniş', hm(b.leave)]
    ].filter(Boolean);
    sheet('bedSheet',
      '<div class="sheet-head"><b><svg class="i"><use href="#i-moon"/></svg>Yotiş vaqti</b>' + closeBtn + '</div>' +
      '<div class="bed-big"><b>' + hm(b.bed) + '</b><small>gaça yotsangiz' + (b.sleepH ? ' — ' + esc(String(b.sleepH).replace('.', ',')) + ' soat uyqu' : '') + '</small></div>' +
      (b.firstTitle ? '<p class="bed-first">Ertangi birinçi iş: <b>' + esc(b.firstTitle) + '</b></p>' : '') +
      (rows.length ? '<div class="bed-rows">' + rows.map((r) => '<div><svg class="i"><use href="#' + r[0] + '"/></svg><span>' + r[1] + '</span><b>' + r[2] + '</b></div>').join('') + '</div>' : '') +
      (b.text ? '<p class="bed-text">' + esc(String(b.text).replace(/^🌙\s*/, '').replace(/(\d)\.(\d)(?=\s*soat)/g, '$1,$2')) + '</p>' : '') +
      '<button class="btn-accent" type="button" data-close><svg class="i"><use href="#i-check"/></svg><span>Tuşunarli</span></button>');
  };

  // =====================================================================
  // 2) Ramazon taklifi
  // =====================================================================
  let ram = null, ramBusy = false;

  function onDigest(d) {
    const r = d && d.ramadan;
    const card = el('ramCard');
    if (!r || r.status !== 'offered') { if (card) card.remove(); return; }
    const html = '<button id="ramCard" class="ram-card" type="button">' +
      '<span class="ram-ico"><svg class="i"><use href="#i-moon"/></svg></span>' +
      '<span class="ram-t"><b>Ramazon yaqinlaşmoqda</b><small>' + esc(dText(r.start)) + ' – ' + esc(dText(r.end)) + ' · Kun tartibini moslaymi?</small></span>' +
      '<svg class="i chev"><use href="#i-next"/></svg></button>';
    if (card) card.outerHTML = html;
    else { const h = document.querySelector('#screen-home .hello'); if (!h) return; h.insertAdjacentHTML('afterend', html); }
    el('ramCard').onclick = openRamadan;
    if (window.homeLayout) window.homeLayout.apply();
  }
  document.addEventListener('digest-data', (e) => onDigest(e.detail));

  async function openRamadan() {
    try {
      const r = await api('ramadan', { op: 'get' });
      if (!r || !r.ok || !r.ramadan) return toast('⚠️ ' + ((r && r.error) || 'Ramazon ma\'lumoti olinmadi'));
      if (!r.ramadan.status || r.ramadan.status === 'none') { const c = el('ramCard'); if (c) c.remove(); return toast('Ramazon uçun moslanadigan narsa yöq'); }
      ram = r.ramadan; renderRamadan();
    } catch (e) { toast('Internet yöq'); }
  }

  function renderRamadan() {
    const r = ram; if (!r) return;
    const items = Array.isArray(r.items) ? r.items : [];
    const line = (x) => (typeof x === 'string' ? x : x && (x.text || x.title || (x.from ? hm(x.from) + (x.to ? '–' + hm(x.to) : '') : ''))) || '';
    const accepted = r.status === 'accepted';
    sheet('ramSheet',
      '<div class="sheet-head"><b><svg class="i"><use href="#i-moon"/></svg>Ramazon jadvali</b>' + closeBtn + '</div>' +
      '<p class="hint">' + esc(dText(r.start)) + ' – ' + esc(dText(r.end)) + '. ' + (accepted ? 'Kun tartibi Ramazonga moslangan.' : 'Solih kun tartibingizga şularni qöşişni taklif qiladi:') + '</p>' +
      // from — hozirgi vaqt (oraliq), to — Ramazondagi yangi vaqt; to:null — özgarmaydi
      '<div class="ram-list">' + items.map((x) => '<div class="ram-row"><span class="ram-tt"><b>' + esc(x.title || '') + '</b>' +
        '<span class="ram-when">' + (x.to
          ? (x.from ? '<s>' + esc(x.from) + '</s><svg class="i"><use href="#i-next"/></svg>' : '') + '<em>' + esc(x.to) + '</em>'
          : (x.from ? '<em class="same">' + esc(x.from) + '</em>' : '')) + '</span>' +
        (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span></div>').join('') + '</div>' +
      ((line(r.sleep) || line(r.iftar)) ? '<div class="ram-notes">' +
        (line(r.iftar) ? '<p><svg class="i"><use href="#i-clock"/></svg>Iftorlik: ' + esc(line(r.iftar)) + '</p>' : '') +
        (line(r.sleep) ? '<p><svg class="i"><use href="#i-moon"/></svg>Uyqu: ' + esc(line(r.sleep)) + '</p>' : '') + '</div>' : '') +
      (accepted
        ? '<button id="ramUndo" class="btn-ghost del" type="button"><svg class="i"><use href="#i-x"/></svg><span>Ramazon jadvalini bekor qiliş</span></button>'
        : '<div class="ram-acts"><button id="ramYes" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Ha, moslang</span></button>' +
          '<button id="ramNo" class="btn-ghost" type="button"><span>Yöq</span></button></div>'));
    if (el('ramYes')) el('ramYes').onclick = () => ramAct('accept');
    if (el('ramNo')) el('ramNo').onclick = () => ramAct('decline');
    if (el('ramUndo')) el('ramUndo').onclick = () => ramAct('undo');
  }

  async function ramAct(op) {
    if (ramBusy) return; ramBusy = true;
    try {
      const r = await api('ramadan', { op });
      if (!r || !r.ok) return toast('⚠️ ' + ((r && r.error) || 'Bajarilmadi'));
      toast(r.text || 'Bajarildi'); haptic('success');
      ram = r.ramadan || ram;
      const c = el('ramCard'); if (c) c.remove();
      el('ramSheet').classList.add('hidden');
      renderRamSet();
    } catch (e) { toast('Internet yöq'); } finally { ramBusy = false; }
  }

  // Push'dan kelganda: ./?ramazon=1#home
  function fromUrl() {
    const q = new URLSearchParams(location.search);
    if (q.get('ramazon') !== '1') return;
    q.delete('ramazon');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    setTimeout(openRamadan, 900);
  }

  // =====================================================================
  // 3) Sozlamalar: Ramazon holati va «Ma'lumotlarimni yuklab oliş»
  // =====================================================================
  function setBox() {
    const sh = document.querySelector('#setSheet .sheet-card'); if (!sh) return null;
    let box = el('rjSet');
    if (!box) {
      // Bosh ekran bölimidan oldin (bölsa)
      const hl = el('hlSet');
      const html = '<div id="rjSet" class="rj-set"><div id="rjRam"></div>' +
        (IN_TELEGRAM ? '' :
          '<h3 class="set-h"><svg class="i"><use href="#i-download"/></svg>Ma\'lumotlarim</h3>' +
          '<p class="hint">Hamma vazifa, xarajat va sozlamalar bitta ZIP faylda (jadval körinişida) — zaxira uçun.</p>' +
          '<form id="rjExpForm" class="rj-exp hidden" autocomplete="off"><label><span class="lb">Ilova paroli</span>' +
          '<input id="rjExpPass" type="password" autocomplete="current-password" placeholder="Xavfsizlik uçun parolni kiriting"></label></form>' +
          '<button id="rjExport" class="btn-ghost" type="button"><svg class="i"><use href="#i-download"/></svg><span>Ma\'lumotlarimni yuklab oliş</span></button>') +
        '</div>';
      if (hl) hl.insertAdjacentHTML('beforebegin', html); else sh.insertAdjacentHTML('beforeend', html);
      box = el('rjSet');
      if (el('rjExport')) {
        el('rjExport').onclick = doExport;
        el('rjExpForm').onsubmit = (e) => { e.preventDefault(); doExport(); };
      }
    }
    return box;
  }

  function renderRamSet() {
    const b = el('rjRam'); if (!b) return;
    if (!ram || ram.status !== 'accepted') { b.innerHTML = ''; return; }
    b.innerHTML = '<h3 class="set-h"><svg class="i"><use href="#i-moon"/></svg>Ramazon</h3>' +
      '<p class="hint">Kun tartibi Ramazonga moslangan (' + esc(dText(ram.start)) + ' – ' + esc(dText(ram.end)) + ').</p>' +
      '<button id="rjRamUndo" class="btn-ghost del" type="button"><svg class="i"><use href="#i-x"/></svg><span>Ramazon jadvalini bekor qiliş</span></button>';
    el('rjRamUndo').onclick = () => ramAct('undo');
  }

  // ---------- «Men haqimda» portreti (memory op=portrait) ----------
  let ptBusy = false;
  function ptBox() {
    let b = el('ptSet');
    if (!b) { const box = el('rjSet'); if (!box) return null; box.insertAdjacentHTML('afterbegin', '<div id="ptSet" class="pt-set hidden"></div>'); b = el('ptSet'); }
    return b;
  }
  function renderPortrait(r) {
    const b = ptBox(); if (!b) return;
    // eski server (portretni bilmaydi: ok:false yoki text yöq) — bölim yöq
    if (!r || (!r.locked && (!r.ok || typeof r.text !== 'string'))) { b.classList.add('hidden'); return; }
    const head = '<h3 class="set-h"><svg class="i"><use href="#i-user"/></svg>Men haqimda</h3>';
    if (r.locked) {
      b.innerHTML = head + '<p class="hint pt-lock"><svg class="i"><use href="#i-lock"/></svg>Bu bölim maxfiy kod bilan oçiladi.</p>' +
        '<form id="ptCodeForm" class="pt-code" autocomplete="off"><input id="ptCode" type="password" autocomplete="off" placeholder="Maxfiy kod" aria-label="Maxfiy kod">' +
        '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-lock"/></svg><span>Oçiş</span></button></form>';
      el('ptCodeForm').onsubmit = (e) => { e.preventDefault(); unlockPortrait(); };
      b.classList.remove('hidden'); return;
    }
    const max = Number(r.max) || 4000;
    b.innerHTML = head +
      '<p class="hint">Solih javoblarini şunga moslaydi: kimsiz, nimani yoqtirasiz, qanday gapirişini xohlaysiz. Maxfiy kod qöyilgan bölsa, faqat u bilan oçiladi.</p>' +
      '<textarea id="ptText" class="pt-text" rows="7" maxlength="' + max + '" placeholder="Masalan: kasbim, kun tartibim, qiziqişlarim. Qisqa va aniq javob yoqadi."></textarea>' +
      '<p class="pt-count"><span id="ptCount">0</span> / ' + max + '</p>' +
      '<div class="pt-acts"><button id="ptSave" class="btn-accent" type="button"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button>' +
      '<button id="ptClear" class="btn-ghost del" type="button"><svg class="i"><use href="#i-x"/></svg><span>Öçiriş</span></button></div>';
    const t = el('ptText'); t.value = r.text || '';
    const cnt = () => { el('ptCount').textContent = t.value.length; };
    t.oninput = cnt; cnt();
    el('ptSave').onclick = () => savePortrait({ text: t.value.trim() }, 'Saqlandi — Solih endi şunga qaraydi');
    el('ptClear').onclick = () => {
      const c = el('ptClear');
      if (!c.dataset.sure) { c.dataset.sure = '1'; c.querySelector('span').textContent = 'Aniqmi?'; setTimeout(() => { if (c.isConnected) { delete c.dataset.sure; c.querySelector('span').textContent = 'Öçiriş'; } }, 3000); return; }
      savePortrait({ clear: true }, 'Portret öçirildi');
    };
    b.classList.remove('hidden');
  }
  // Kod serverga suhbat orqali yuboriladi: «kod: …» → javob 🔓 bilan boşlansa oçildi
  async function unlockPortrait() {
    const inp = el('ptCode'); const code = inp.value.trim();
    if (!code) { inp.focus(); return toast('Kodni kiriting'); }
    if (ptBusy) return; ptBusy = true;
    try {
      const r = await api('chat', { text: 'kod: ' + code });
      const txt = String((r && Array.isArray(r.messages) && r.messages[0] && r.messages[0].text) || (r && r.error) || '');
      inp.value = '';
      if (!txt.startsWith('🔓')) { inp.focus(); return toast(txt || '🔒 Kod notöğri'); }
      haptic('success');
      ptBusy = false;
      renderPortrait(await api('memory', { op: 'portrait' }));
    } catch (e) { toast('⚠️ ' + ((e && e.message) || 'Internet yöq')); } finally { ptBusy = false; }
  }

  async function savePortrait(p, okText) {
    if (ptBusy) return; ptBusy = true;
    try {
      const r = await api('memory', Object.assign({ op: 'portrait' }, p));
      if (!r || !r.ok || typeof r.text !== 'string') { if (r && r.locked) renderPortrait(r); return toast('⚠️ ' + ((r && r.error) || 'Saqlanmadi')); }
      toast(okText); haptic('success'); renderPortrait(r);
    } catch (e) { toast('⚠️ ' + ((e && e.message) || 'Internet yöq')); } finally { ptBusy = false; }
  }

  async function onSettings() {
    if (!setBox()) return;
    api('memory', { op: 'portrait' }).then(renderPortrait).catch(() => {});
    try {
      const r = await api('ramadan', { op: 'get' });
      if (r && r.ok) { ram = r.ramadan || null; renderRamSet(); }
    } catch (e) { /* oflayn */ }
  }
  document.addEventListener('settings-data', () => setTimeout(onSettings, 0));

  // ---------- ZIP yiğiş (Rejalaştiruvçining zip-client.js, kutubxonasiz, STORE) ----------
  let crcTable = null;
  function crc32(buf) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
    }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function makeZip(files, when) {
    const enc = new TextEncoder();
    const d = new Date((when || Date.now()) + 5 * 3600000);
    const dosTime = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
    const dosDate = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
    const parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
      h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + size;
    }
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(e.buffer)]);
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let pos = 0;
    for (const p of all) { out.set(p, pos); pos += p.length; }
    return out;
  }

  /** out — api export javobi. Yuklab olinadigan Blob qaytaradi */
  function exportToZipBlob(out) {
    const enc = new TextEncoder();
    const zip = makeZip(out.files.map(function (f) { return { name: f.name, data: enc.encode(f.csv) }; }));
    return new Blob([zip], { type: 'application/zip' });
  }

  let expBusy = false;
  const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Mac/.test(u) ? 'Mac' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : 'Brauzer'; };

  async function doExport() {
    if (expBusy) return;
    const form = el('rjExpForm'), pass = el('rjExpPass');
    // 1-bosiş: parol maydoni oçiladi; 2-bosiş: yuboriladi
    if (form.classList.contains('hidden')) { form.classList.remove('hidden'); pass.focus(); return; }
    if (!pass.value) { pass.focus(); return toast('Parolni kiriting'); }
    const b = el('rjExport'); expBusy = true; b.disabled = true;
    const lbl = b.querySelector('span'); const old = lbl.textContent; lbl.textContent = 'Tayyorlanmoqda…';
    try {
      const r = await api('export', { password: pass.value, device: deviceName() });
      const okFiles = r && r.ok && Array.isArray(r.files) && r.files.some((f) => typeof f.csv === 'string');
      if (!r || !r.ok || (!okFiles && !r.b64)) { if (r && !r.needPassword) pass.select(); return toast('⚠️ ' + ((r && r.error) || 'Yuklab bölmadi')); }
      pass.value = ''; form.classList.add('hidden');
      const name = r.filename || 'solih.zip', mime = 'application/zip';
      let blob;
      if (okFiles) blob = exportToZipBlob({ files: r.files.filter((f) => typeof f.csv === 'string') });
      else { // eski format: tayyor ZIP base64'da
        const bin = atob(r.b64); const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        blob = new Blob([u8], { type: mime });
      }
      let shared = false;
      try {
        const f = new File([blob], name, { type: mime });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); shared = true; }
      } catch (e) { if (e && e.name === 'AbortError') shared = true; }
      if (!shared) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      const rows = (r.files || []).reduce((s, f) => s + (Number(f.rows) || 0), 0);
      toast('Tayyor: ' + name + (rows ? ' · ' + rows + ' ta yozuv' : ''));
    } catch (e) { toast('⚠️ ' + ((e && e.message) || 'Internet yöq')); } finally { expBusy = false; b.disabled = false; lbl.textContent = old; }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromUrl); else fromUrl();
})();
