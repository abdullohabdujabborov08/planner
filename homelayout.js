// Bosh ekranni özi tartiblaş: kartani uzoq bosib sudrash, «Yaşiriş», Sozlamalarda qayta yoqiş.
// Tartib CSS `order` bilan (DOM köçirilmaydi — boşqa fayllarning insertAdjacentHTML'i buzilmaydi).
(() => {
  const LS = 'sy_home_layout';
  const CARDS = [
    ['search', '#searchBtn', 'Qidiruv'],
    ['day', '#dayCards', 'Kun kartalari'],
    ['top', '#topCard', 'Eng muhim iş'],
    ['summary', '#summary', 'Bugungi vazifalar'],
    ['energy', '#energyCard', 'Energiya'],
    ['queue', '#queueHome', 'Navbatdagi işlar'],
    ['now', '#nowBtn', 'Hozir nima qilay?'],
    ['add', '#qAdd', 'Yangi vazifa'],
    ['folders', '#screen-home > .folders', 'Papkalar'],
    ['push', '#pushBox', 'Bildirişlar']
  ];
  const KEYS = CARDS.map((c) => c[0]);
  const home = () => document.getElementById('screen-home');
  const node = (k) => { const c = CARDS.find((x) => x[0] === k); return c ? document.querySelector(c[1]) : null; };
  const label = (k) => (CARDS.find((x) => x[0] === k) || [])[2] || k;

  function clean(l) {
    const ok = (a) => Array.isArray(a) ? a.filter((k, i) => KEYS.includes(k) && a.indexOf(k) === i) : [];
    const order = ok(l && l.order);
    KEYS.forEach((k) => { if (!order.includes(k)) order.splice(KEYS.indexOf(k), 0, k); });
    return { order, hidden: ok(l && l.hidden), ts: (l && +l.ts) || 0, dirty: !!(l && l.dirty) };
  }
  let lay = clean((() => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } })());

  // ---------- Qöllaş ----------
  function apply() {
    const h = home(); if (!h) return;
    h.classList.add('hl-flex');
    lay.order.forEach((k, i) => {
      const n = node(k); if (!n) return;
      n.style.order = String(10 + i * 2);
      n.dataset.hl = k;
      n.classList.toggle('hl-off', lay.hidden.includes(k));
    });
    // Juft kartalar: «Hozir» kartasi tugmasi bilan birga yuradi
    const nc = document.getElementById('nowCard'), nb = node('now');
    if (nc && nb) { nc.style.order = String(+nb.style.order + 1); nc.classList.toggle('hl-off', lay.hidden.includes('now')); }
    const ih = document.getElementById('installHint2'); if (ih) ih.style.order = '90';
  }

  let saveT = 0;
  const store = () => localStorage.setItem(LS, JSON.stringify(lay));
  function save() {
    lay.ts = Date.now(); lay.dirty = true; // serverga yetguncha «dirty»
    store();
    clearTimeout(saveT);
    saveT = setTimeout(push, 800);
    renderSettings();
  }
  // Serverga yuboriş; internet yöq bölsa dirty qoladi va keyin qayta yuboriladi
  async function push() {
    if (typeof api !== 'function' || !lay.dirty) return;
    const sent = lay.ts;
    try {
      const r = await api('settings', { set: { homeLayout: { order: lay.order, hidden: lay.hidden } } });
      if (r && r.ok && lay.ts === sent) { lay.dirty = false; store(); }
    } catch (e) { /* oflayn — keyinroq */ }
  }
  window.addEventListener('online', () => setTimeout(push, 1000));

  // Serverdan kelgan tartib (telefon va Mac bir xil bölsin)
  function fromServer(hl) {
    if (!hl || typeof hl !== 'object') return;
    const n = clean(hl);
    if (JSON.stringify([n.order, n.hidden]) === JSON.stringify([lay.order, lay.hidden])) return;
    if (lay.dirty) { push(); return; } // mahalliy özgariş hali serverga yetmagan — u ustun
    if (dragging || editing || Date.now() - lay.ts < 15000) return;
    lay = { order: n.order, hidden: n.hidden, ts: Date.now(), dirty: false };
    store();
    apply(); renderSettings();
  }
  document.addEventListener('settings-data', (e) => fromServer(e.detail && e.detail.homeLayout));
  document.addEventListener('digest-data', (e) => fromServer(e.detail && e.detail.homeLayout));

  // ---------- Tartiblaş rejimi ----------
  let editing = false, dragging = null;

  function buildBar() {
    if (document.getElementById('hlBar')) return;
    const h = home(); if (!h) return;
    h.insertAdjacentHTML('afterbegin',
      '<div id="hlBar" class="hl-bar hidden"><span><b>Bosh ekranni tartiblaş</b><small>Kartani sudrab joyini özgartiring</small></span>' +
      '<button id="hlDone" class="btn-accent sm" type="button"><svg class="i"><use href="#i-check"/></svg><span>Tayyor</span></button></div>');
    document.getElementById('hlDone').onclick = () => setEdit(false);
  }

  function setEdit(on) {
    editing = on;
    const h = home(); if (!h) return;
    buildBar();
    h.classList.toggle('hl-edit', on);
    document.getElementById('hlBar').classList.toggle('hidden', !on);
    KEYS.forEach((k) => {
      const n = node(k); if (!n) return;
      let b = n.querySelector(':scope > .hl-hide');
      if (on && !b && n.offsetHeight > 0) {
        n.insertAdjacentHTML('beforeend', '<span class="hl-hide" role="button" tabindex="0" aria-label="' + label(k) + ' — yaşiriş"><svg class="i"><use href="#i-x"/></svg>Yaşiriş</span>');
      } else if (!on && b) b.remove();
    });
    if (on && navigator.vibrate) navigator.vibrate(15);
  }

  function hideCard(k) {
    if (!lay.hidden.includes(k)) lay.hidden.push(k);
    apply(); save();
    if (typeof toast === 'function') toast('«' + label(k) + '» yaşirildi — Sozlamalarda qayta yoqiş mumkin');
  }

  // Tartiblaş rejimida kartalarning öz bosilişi işlamasin
  document.addEventListener('click', (e) => {
    if (!editing) { if (justDragged) { e.preventDefault(); e.stopPropagation(); justDragged = false; } return; }
    const h = home(); if (!h || !h.contains(e.target)) return;
    if (e.target.closest('#hlBar')) return;
    const hb = e.target.closest('.hl-hide');
    const card = e.target.closest('[data-hl]');
    if (card && card.closest('#screen-home') === h) { e.preventDefault(); e.stopPropagation(); }
    if (hb && card) hideCard(card.dataset.hl);
  }, true);

  // ---------- Uzoq bosiş va sudrash ----------
  const LONG = 480, SLOP = 9;
  let press = null, justDragged = false;

  function cardOf(t) {
    const c = t && t.closest && t.closest('[data-hl]');
    return c && c.parentElement === home() && !c.classList.contains('hl-off') ? c : null;
  }

  function onDown(e) {
    if (e.button > 0) return;
    const c = cardOf(e.target); if (!c || e.target.closest('.hl-hide')) return;
    press = { c, id: e.pointerId, x: e.clientX, y: e.clientY, t: 0 };
    if (editing) { startDrag(e); return; }
    press.t = setTimeout(() => { if (!press) return; setEdit(true); startDrag(e, true); }, LONG);
  }

  function onMove(e) {
    if (!press || e.pointerId !== press.id) return;
    if (!dragging) {
      if (Math.abs(e.clientX - press.x) > SLOP || Math.abs(e.clientY - press.y) > SLOP) { clearTimeout(press.t); press = null; }
      return;
    }
    e.preventDefault();
    dragging.py = e.clientY;
    moveDrag();
  }

  function startDrag(e, fromLong) {
    const c = press.c;
    const items = visibleCards();
    dragging = { c, y0: press.y, py: press.y, top0: c.offsetTop, sy0: window.scrollY, idx: items.indexOf(c), moved: false };
    c.classList.add('hl-drag');
    try { c.setPointerCapture(press.id); } catch (er) { /* eski brauzer */ }
    if (fromLong && navigator.vibrate) navigator.vibrate(20);
    tick();
  }

  function visibleCards() {
    const h = home();
    return lay.order.map(node).filter((n) => n && n.parentElement === h && !n.classList.contains('hl-off') && n.offsetHeight > 0);
  }

  function moveDrag() {
    const d = dragging; if (!d) return;
    const dy = d.py - d.y0 + (window.scrollY - d.sy0);
    if (Math.abs(dy) > 4) d.moved = true;
    // Barmoq qaysi kartaning örtasidan ötganini topamiz
    const items = visibleCards().filter((n) => n !== d.c);
    const centre = d.top0 + dy + d.c.offsetHeight / 2;
    let at = items.length;
    for (let i = 0; i < items.length; i++) { const n = items[i]; if (centre < n.offsetTop + n.offsetHeight / 2) { at = i; break; } }
    const cur = visibleCards().indexOf(d.c);
    if (at !== cur) {
      const before = items[at] ? items[at].dataset.hl : null;
      const k = d.c.dataset.hl;
      const ord = lay.order.filter((x) => x !== k);
      let pos = before ? ord.indexOf(before) : ord.length;
      // yaşirin kartalar oxirida qolsin
      if (!before) { const lastVis = items[items.length - 1]; pos = lastVis ? ord.indexOf(lastVis.dataset.hl) + 1 : ord.length; }
      ord.splice(pos, 0, k);
      lay.order = ord;
      // FLIP: qolgan kartalar yangi joyiga silliq sirğanadi
      const old = items.map((n) => n.offsetTop);
      apply();
      items.forEach((n, i) => {
        const dlt = old[i] - n.offsetTop; if (!dlt) return;
        n.style.transition = 'none'; n.style.transform = 'translateY(' + dlt + 'px)';
        requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = ''; });
      });
    }
    d.c.style.transform = 'translateY(' + (d.top0 + dy - d.c.offsetTop) + 'px)';
  }

  // Ekran çetiga yaqin sudralsa özi aylansin
  function tick() {
    const d = dragging; if (!d) return;
    const vh = window.innerHeight, edge = 70;
    let v = 0;
    if (d.py < edge) v = -Math.ceil((edge - d.py) / 6);
    else if (d.py > vh - edge - 80) v = Math.ceil((d.py - (vh - edge - 80)) / 6);
    if (v) { window.scrollBy(0, v); moveDrag(); }
    requestAnimationFrame(tick);
  }

  function onUp(e) {
    if (press && e && e.pointerId !== press.id) return;
    if (press) clearTimeout(press.t);
    const d = dragging;
    press = null; dragging = null;
    if (!d) return;
    d.c.classList.remove('hl-drag');
    d.c.style.transform = '';
    justDragged = true; setTimeout(() => { justDragged = false; }, 350);
    if (d.moved) save();
  }

  function bind() {
    const h = home(); if (!h || h.dataset.hlBound) return;
    h.dataset.hlBound = '1';
    h.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    // iPhone: sudrash paytida sahifa aylanmasin
    window.addEventListener('touchmove', (e) => { if (dragging) e.preventDefault(); }, { passive: false });
    h.addEventListener('contextmenu', (e) => { if (cardOf(e.target)) e.preventDefault(); });
  }

  // ---------- Sozlamalar: yaşirilgan kartalar ----------
  function renderSettings() {
    const sh = document.querySelector('#setSheet .sheet-card'); if (!sh) return;
    let box = document.getElementById('hlSet');
    if (!box) {
      sh.insertAdjacentHTML('beforeend', '<div id="hlSet" class="hl-set"></div>');
      box = document.getElementById('hlSet');
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.show) { lay.hidden = lay.hidden.filter((k) => k !== b.dataset.show); apply(); save(); }
        else if (b.id === 'hlReset') { lay = clean(null); apply(); save(); }
        else if (b.id === 'hlEditBtn') { document.getElementById('setSheet').classList.add('hidden'); if (typeof go === 'function') go('home'); setTimeout(() => setEdit(true), 150); }
      });
    }
    const hid = lay.hidden;
    box.innerHTML = '<h3 class="set-h"><svg class="i"><use href="#i-grid"/></svg>Bosh ekran</h3>' +
      '<p class="hint">Kartani uzoq bosib turing — tartiblaş rejimi oçiladi. Tartib telefon va Mac\'da bir xil saqlanadi.</p>' +
      (hid.length
        ? '<div class="hl-list">' + hid.map((k) => '<div class="hl-row"><span>' + label(k) + '</span><button class="btn-ghost sm" type="button" data-show="' + k + '"><svg class="i"><use href="#i-plus"/></svg><span>Körsatiş</span></button></div>').join('') + '</div>'
        : '<p class="hint hl-none">Yaşirilgan karta yöq.</p>') +
      '<div class="hl-acts"><button id="hlEditBtn" class="btn-ghost" type="button"><svg class="i"><use href="#i-grid"/></svg><span>Tartiblaş</span></button>' +
      '<button id="hlReset" class="btn-ghost" type="button"><svg class="i"><use href="#i-refresh"/></svg><span>Asl tartib</span></button></div>';
  }
  document.addEventListener('settings-data', () => setTimeout(renderSettings, 0));

  function init() { apply(); bind(); renderSettings(); if (lay.dirty) setTimeout(push, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
  // Keyin qöşiladigan kartalar (energiya, navbat, hozir) uçun yana bir marta
  window.addEventListener('load', () => setTimeout(apply, 300));
  window.homeLayout = { apply, setEdit, get: () => lay };
})();
