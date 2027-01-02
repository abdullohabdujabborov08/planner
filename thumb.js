// Bir qöl bilan boşqariş: eng köp işlatiladigan amallar (Solih, «Hozir nima qilay?», Qöşiş) bosh barmoq yetadigan
// pastki qismda — pastki panel ustida suzuvçi tugmalar. «Hozir nima qilay?» javobi pastdan oçiladigan varaqda.
// Bosh ekran tartibiga (homelayout) tegmaydi: tugmalar alohida, ekran kartalari öz joyida qoladi.
(function () {
  const el = (id) => document.getElementById(id);
  const KEY = 'sy_thumb'; // '0' — öçirilgan
  const on = () => localStorage.getItem(KEY) !== '0';
  let dock = null, sheet = null, nowHome = null;

  function build() {
    if (el('thDock')) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div id="thDock" class="th-dock hidden" role="toolbar" aria-label="Tez amallar">' +
      '<button id="thSolih" type="button" class="th-btn" aria-label="Solih bilan gaplaşiş"><svg class="i"><use href="#i-wave"/></svg><span>Solih</span></button>' +
      '<button id="thNow" type="button" class="th-btn" aria-label="Hozir nima qilay?"><svg class="i"><use href="#i-sparkles"/></svg><span>Hozir</span></button>' +
      '<button id="thAdd" type="button" class="th-btn th-main" aria-label="Yangi vazifa"><svg class="i"><use href="#i-plus"/></svg><span>Qöşiş</span></button>' +
      '</div>' +
      '<div id="thSheet" class="sheet hidden"><div class="sheet-card th-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-sparkles"/></svg>Hozir nima qilay?</b><button id="thClose" class="icon-btn" aria-label="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<div id="thBody"></div></div></div>');
    dock = el('thDock'); sheet = el('thSheet');
    el('thSolih').onclick = () => { tap(); const t = el('talkBtn'); if (t) t.click(); };
    el('thAdd').onclick = () => { tap(); const q = el('qAdd'); if (q) q.click(); else if (typeof go === 'function') go('planner'); };
    el('thNow').onclick = openNow;
    el('thClose').onclick = closeNow;
    sheet.onclick = (e) => { if (e.target === sheet) closeNow(); };
  }

  function tap() { if (typeof haptic === 'function') haptic('light'); }

  // «Hozir nima qilay?» kartasini (now.js) vaqtinça pastki varaqqa köçiramiz, yopilganda joyiga qaytaramiz
  function openNow() {
    const card = el('nowCard'), btn = el('nowBtn');
    if (!card || !btn) { if (typeof toast === 'function') toast('Bu imkoniyat hali yuklanmadi'); return; }
    tap();
    nowHome = { parent: card.parentNode, next: card.nextSibling };
    el('thBody').appendChild(card);
    sheet.classList.remove('hidden');
    btn.click(); // now.js: yangi taklif söraydi va kartani töldiradi
    watch(card);
  }
  let mo = null;
  function watch(card) {
    if (mo) mo.disconnect();
    // Karta özi yopilsa (× yoki «Qildim»), varaq ham yopiladi
    mo = new MutationObserver(() => { if (card.classList.contains('hidden') && !sheet.classList.contains('hidden')) closeNow(); });
    mo.observe(card, { attributes: true, attributeFilter: ['class'] });
  }
  function closeNow() {
    if (mo) { mo.disconnect(); mo = null; }
    sheet.classList.add('hidden');
    const card = el('nowCard');
    if (card && nowHome && nowHome.parent) {
      card.classList.add('hidden');
      nowHome.parent.insertBefore(card, nowHome.next && nowHome.next.parentNode === nowHome.parent ? nowHome.next : null);
    }
    nowHome = null;
  }

  // Tugmalar faqat pastki panel bor ekranlarda (bosh, vazifalar, agentlar)
  function sync() {
    if (!dock) return;
    const edit = !!document.querySelector('#screen-home.hl-edit');
    const show = on() && !edit && document.body.classList.contains('has-tabbar') && !document.body.classList.contains('search-open');
    dock.classList.toggle('hidden', !show);
    document.body.classList.toggle('th-on', show);
    const nb = el('thNow'); if (nb) nb.classList.toggle('hidden', !el('nowBtn'));
  }

  // Sozlamalar: yoqiş / öçiriş
  function settings() {
    const sh = document.querySelector('#setSheet .sheet-card');
    if (!sh || el('thSet')) return;
    sh.insertAdjacentHTML('beforeend',
      '<h3 class="set-h"><svg class="i"><use href="#i-plus"/></svg>Bir qöl bilan</h3>' +
      '<label id="thSet" class="switch-row"><span class="lb">Asosiy tugmalar pastda (Solih, Hozir, Qöşiş)</span><input id="thSw" type="checkbox" class="switch"></label>');
    el('thSw').checked = on();
    el('thSw').onchange = () => { localStorage.setItem(KEY, el('thSw').checked ? '1' : '0'); sync(); };
  }

  function init() {
    build();
    sync();
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const home = el('screen-home'); if (home) new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('hashchange', () => { if (sheet && !sheet.classList.contains('hidden')) closeNow(); });
    document.addEventListener('settings-data', () => { settings(); const s = el('thSw'); if (s) s.checked = on(); });
    setTimeout(settings, 1500);
    setTimeout(sync, 1500); // now.js tugmasi keyin qurilishi mumkin
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
