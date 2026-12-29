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
          '<p class="hint">Vazifalaringiz va kirim-çiqimlaringiz bitta ZIP faylda (jadval körinişida) — zaxira uçun.</p>' +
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

  async function onSettings() {
    if (!setBox()) return;
    try {
      const r = await api('ramadan', { op: 'get' });
      if (r && r.ok) { ram = r.ramadan || null; renderRamSet(); }
    } catch (e) { /* oflayn */ }
  }
  document.addEventListener('settings-data', () => setTimeout(onSettings, 0));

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
      if (!r || !r.ok || !r.b64) { if (r && !r.needPassword) pass.select(); return toast('⚠️ ' + ((r && r.error) || 'Yuklab bölmadi')); }
      pass.value = ''; form.classList.add('hidden');
      const bin = atob(r.b64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const name = r.filename || 'solih.zip', mime = r.mime || 'application/zip';
      const blob = new Blob([u8], { type: mime });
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
