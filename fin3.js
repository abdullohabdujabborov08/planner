// Moliya 3-bosqiç ekranlari (#finance içida): oylik xulosa grafigi, kategoriya byudjeti,
// oylik tölovlar, qarz daftari va çek rasmini yuklaş (tasdiq bilan).
// fin.js 'finance-data' hodisasini yuboradi — şunda 'monthly' sörovi bilan hammasini yangilaymiz.
// app.js dagi api(), toast(), haptic(), esc(), ymd(), today() dan foydalanadi.
(function () {
  const el = (id) => document.getElementById(id);
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const num = (n) => String(Math.abs(Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const money = (n) => (n < 0 ? '−' : '') + num(n) + ' söm';
  const short = (n) => { const a = Math.abs(Number(n) || 0); return a >= 1e6 ? (Math.round(a / 1e5) / 10).toString().replace('.', ',') + ' mln' : a >= 1e3 ? Math.round(a / 1e3) + ' ming' : String(Math.round(a)); };
  const amountOf = (s) => { const n = Number(String(s || '').replace(/[^\d]/g, '')); return n > 0 ? n : 0; };
  const listOf = (x) => (Array.isArray(x) ? x : (x && Array.isArray(x.list) ? x.list : []));
  const dm = (d) => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) : '');
  const OUT_CATS = ['Oziq-ovqat', 'Ovqat (kafe)', 'Transport', 'Aloqa', 'Kiyim', 'Kommunal', 'Söğliq', 'Ta\'lim', 'Sport', 'Köngiloçar', 'Boşqa'];

  let month = null;      // grafikda körsatilayotgan oy (YYYY-MM), null — şu oy
  let outCats = OUT_CATS; // overview'dan keladi
  let debtDir = 'gave';
  let busy = false;

  // ---------- Ikonkalar ----------
  function addIcons() {
    const sym = document.querySelector('svg symbol');
    if (!sym || el('i-camera')) return;
    sym.parentNode.insertAdjacentHTML('beforeend',
      '<symbol id="i-camera" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></symbol>' +
      '<symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/></symbol>' +
      '<symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21 20c0-2.6-1.6-4.8-4-5.6"/></symbol>' +
      '<symbol id="i-wallet" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/></symbol>');
  }

  // ---------- Qurilma: bölimlar ----------
  function buildUi() {
    const sec = el('screen-finance');
    if (!sec || el('f3Month')) return;
    addIcons();
    // Çek rasmi tugmasi — kirim-çiqim formasida
    el('finSave').insertAdjacentHTML('beforebegin',
      '<button id="f3Receipt" class="btn-ghost f3-receipt" type="button"><svg class="i"><use href="#i-camera"/></svg><span>Çek rasmidan yoziş</span></button>' +
      '<input id="f3File" type="file" accept="image/*" class="hidden">');

    // Eski «Kategoriyalar» röyxati grafikka almaşadi
    const oldH = el('finCats').previousElementSibling;
    if (oldH && oldH.tagName === 'H2') oldH.classList.add('hidden');
    el('finCats').classList.add('hidden');

    el('finCats').insertAdjacentHTML('afterend',
      // Oy oxirigaça taxmin (faqat joriy oy)
      '<section id="f3Fc" class="f3-card f3-fc hidden"></section>' +
      // Kiçik, lekin tez-tez xarajatlar (joriy oy)
      '<section id="f3Small" class="f3-card f3-small hidden"></section>' +
      // Dollar kursi ogohlantirişi
      '<section id="f3Fx" class="f3-card f3-fx hidden"></section>' +
      // Oylik xulosa
      '<section id="f3Month" class="f3-card">' +
      '<div class="f3-head"><b><svg class="i"><use href="#i-chart"/></svg><span id="f3MonthT">Oylik xulosa</span></b>' +
      '<span class="f3-nav"><button id="f3Prev" class="icon-btn sm" type="button" aria-label="Oldingi oy"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<button id="f3Next" class="icon-btn sm" type="button" aria-label="Keyingi oy"><svg class="i"><use href="#i-next"/></svg></button></span></div>' +
      '<div id="f3Sum" class="f3-sum"></div>' +
      '<div id="f3Chart" class="f3-chart"></div>' +
      '<p class="f3-legend"><i class="now"></i>şu oy <i class="prev"></i>ötgan oy</p>' +
      '</section>' +
      // Byudjet
      '<h2 class="section"><svg class="i"><use href="#i-target"/></svg>Kategoriya byudjeti</h2>' +
      '<div id="f3Budgets" class="f3-list"></div>' +
      '<details class="f3-add"><summary><svg class="i"><use href="#i-plus"/></svg>Byudjet belgilaş</summary>' +
      '<form id="f3BudForm" class="fin-form" autocomplete="off"><div class="row">' +
      '<label><span class="lb">Kategoriya</span><select id="f3BudCat"></select></label>' +
      '<label><span class="lb">Oylik limit</span><input id="f3BudAmt" inputmode="numeric" placeholder="1 500 000"></label></div>' +
      '<p class="hint small">0 yozsangiz byudjet olib taşlanadi.</p>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button></form></details>' +
      // Oylik tölovlar
      '<h2 class="section"><svg class="i"><use href="#i-repeat"/></svg>Oylik tölovlar</h2>' +
      '<div id="f3Bills" class="f3-list"></div>' +
      '<details class="f3-add"><summary><svg class="i"><use href="#i-plus"/></svg>Tölov qöşiş</summary>' +
      '<form id="f3BillForm" class="fin-form" autocomplete="off">' +
      '<label><span class="lb">Nomi</span><input id="f3BillTitle" maxlength="40" placeholder="Internet" required></label>' +
      '<div class="row"><label><span class="lb">Summa</span><input id="f3BillAmt" inputmode="numeric" placeholder="120 000" required></label>' +
      '<label><span class="lb">Har oy, kuni</span><input id="f3BillDay" type="number" min="1" max="31" inputmode="numeric" placeholder="5" required></label></div>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Qöşiş</span></button></form></details>' +
      // Qarz daftari
      '<h2 class="section"><svg class="i"><use href="#i-users"/></svg>Qarz daftari</h2>' +
      '<div id="f3DebtSum" class="f3-debtsum"></div>' +
      '<div id="f3Debts" class="f3-list"></div>' +
      '<details class="f3-add"><summary><svg class="i"><use href="#i-plus"/></svg>Qarz yoziş</summary>' +
      '<form id="f3DebtForm" class="fin-form" autocomplete="off">' +
      '<div class="seg f3-dir"><button type="button" data-d="gave" class="active">Men berdim</button><button type="button" data-d="took">Men oldim</button></div>' +
      '<div class="row"><label><span class="lb">Kim</span><input id="f3DebtWho" maxlength="40" placeholder="Aziz" required></label>' +
      '<label><span class="lb">Summa</span><input id="f3DebtAmt" inputmode="numeric" placeholder="200 000" required></label></div>' +
      '<label><span class="lb">Qaytariş muddati</span><input id="f3DebtDue" type="date"></label>' +
      '<p class="hint small">Muddat bölsa, öşa kuni 10:00 da eslataman.</p>' +
      '<button class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Yoziş</span></button></form></details>');

    // Çek tasdiği oynasi
    document.body.insertAdjacentHTML('beforeend',
      '<div id="f3Sheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
      '<div class="sheet-head"><b><svg class="i"><use href="#i-camera"/></svg>Çekni tekşiring</b>' +
      '<button id="f3Close" class="icon-btn" type="button" aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
      '<div class="f3-rc"><img id="f3Img" alt="Çek rasmi"><p id="f3RcState" class="hint"></p></div>' +
      '<form id="f3RcForm" class="fin-form hidden" autocomplete="off">' +
      '<div class="row"><label><span class="lb">Summa</span><input id="f3RcAmt" inputmode="numeric" required></label>' +
      '<label><span class="lb">Sana</span><input id="f3RcDate" type="date"></label></div>' +
      '<div class="row"><label><span class="lb">Dökon</span><input id="f3RcShop" maxlength="60"></label>' +
      '<label><span class="lb">Kategoriya</span><select id="f3RcCat"></select></label></div>' +
      '<button id="f3RcSave" class="btn-accent" type="submit"><svg class="i"><use href="#i-check"/></svg><span>Töğri, yoziş</span></button>' +
      '<button id="f3RcNo" class="btn-ghost" type="button">Bekor qiliş</button></form></div></div>');

    const fmtInput = (e) => { const n = amountOf(e.target.value); e.target.value = n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : ''; };
    ['f3BudAmt', 'f3BillAmt', 'f3DebtAmt', 'f3RcAmt'].forEach((id) => { el(id).oninput = fmtInput; });
    el('f3Prev').onclick = () => shiftMonth(-1);
    el('f3Next').onclick = () => shiftMonth(1);
    el('f3BudForm').onsubmit = saveBudget;
    el('f3BillForm').onsubmit = addBill;
    el('f3DebtForm').onsubmit = addDebt;
    sec.querySelectorAll('.f3-dir button').forEach((b) => {
      b.onclick = () => { debtDir = b.dataset.d; sec.querySelectorAll('.f3-dir button').forEach((x) => x.classList.toggle('active', x === b)); };
    });
    el('f3Receipt').onclick = () => el('f3File').click();
    el('f3File').onchange = onReceiptFile;
    el('f3Close').onclick = closeReceipt;
    el('f3RcNo').onclick = closeReceipt;
    el('f3Sheet').onclick = (e) => { if (e.target === el('f3Sheet')) closeReceipt(); };
    el('f3RcForm').onsubmit = saveReceipt;
    fillCatSelects();
  }

  function fillCatSelects() {
    const opts = outCats.map((c) => '<option>' + esc(c) + '</option>').join('');
    ['f3BudCat', 'f3RcCat'].forEach((id) => { const s = el(id); if (s) { const v = s.value; s.innerHTML = opts; if (v) s.value = v; } });
  }

  // ---------- Ma'lumot ----------
  function curMonth() { return ymd(today()).slice(0, 7); }

  function shiftMonth(d) {
    const [y, m] = (month || curMonth()).split('-').map(Number);
    const x = new Date(y, m - 1 + d, 1);
    const next = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
    if (next > curMonth()) return;
    month = next === curMonth() ? null : next;
    haptic('light');
    load();
  }

  async function load() {
    buildUi();
    if (busy) return;
    busy = true;
    el('f3Month').classList.add('loading');
    try {
      const r = await api('finance', month ? { op: 'monthly', month } : { op: 'monthly' });
      if (!r || !r.ok) { el('f3Sum').innerHTML = '<p class="muted">' + esc((r && r.error) || 'Yuklab bölmadi') + '</p>'; return; }
      renderMonth(r);
      renderForecast(month ? null : r.forecast);
      renderSmall(month ? null : r.small);
      if (!month) loadFx();
      // Byudjet, tölov va qarz — doim şu oy böyiça (ötgan oyni körayotganda ham)
      if (!month) { renderBudgets(listOf(r.budgets)); renderBills(listOf(r.bills)); renderDebts(r.debts || {}); }
      else if (!el('f3Bills').dataset.done) {
        const [b, bl, d] = await Promise.all([api('finance', { op: 'budgets' }), api('finance', { op: 'bills' }), api('finance', { op: 'debts' })]);
        renderBudgets(listOf(b)); renderBills(listOf(bl)); renderDebts(d || {});
      }
    } catch (e) {
      el('f3Sum').innerHTML = '<p class="muted">Internet yöq. Keyinroq yangilang.</p>';
    } finally { busy = false; el('f3Month').classList.remove('loading'); }
  }

  // ---------- Oylik xulosa grafigi ----------
  function pct(now, prev) {
    if (!prev) return '';
    const p = Math.round(((now - prev) / prev) * 100);
    return p === 0 ? 'ötgan oydek' : (p > 0 ? '+' : '−') + Math.abs(p) + '% ötgan oyga nisbatan';
  }

  function renderMonth(r) {
    const [y, m] = String(r.month || month || curMonth()).split('-').map(Number);
    el('f3MonthT').textContent = MONTHS[m - 1][0].toUpperCase() + MONTHS[m - 1].slice(1) + ' ' + y;
    el('f3Next').disabled = !month;
    const prev = r.prev || {};
    const rate = r.saveRate;
    el('f3Sum').innerHTML =
      '<div><small>Kirim</small><b>' + short(r.in) + '</b><em>' + esc(pct(r.in, prev.in)) + '</em></div>' +
      '<div><small>Çiqim</small><b>' + short(r.out) + '</b><em>' + esc(pct(r.out, prev.out)) + '</em></div>' +
      '<div><small>Jamğarildi</small><b class="' + (rate != null && rate < 0 ? 'neg' : '') + '">' + (rate == null ? '—' : rate + '%') + '</b><em>' + (r.net ? (r.net < 0 ? '−' : '+') + short(r.net) : '') + '</em></div>';
    const cats = (r.cats || []).filter((c) => c.amount || c.prev).sort((a, b) => b.amount - a.amount).slice(0, 8);
    const max = Math.max(1, ...cats.map((c) => Math.max(c.amount || 0, c.prev || 0)));
    el('f3Chart').innerHTML = cats.length ? cats.map((c) => {
      const d = (c.amount || 0) - (c.prev || 0);
      const diff = c.prev ? (d > 0 ? '+' : d < 0 ? '−' : '') + short(d) : 'yangi';
      return '<div class="f3-bar"><div class="f3-bar-t"><span>' + esc(c.category) + '</span><b>' + short(c.amount) + '</b>' +
        '<em class="' + (d > 0 && c.prev ? 'up' : d < 0 ? 'down' : '') + '">' + esc(diff) + '</em></div>' +
        '<div class="f3-track"><i class="now" style="width:' + Math.round(((c.amount || 0) / max) * 100) + '%"></i>' +
        '<i class="prev" style="width:' + Math.round(((c.prev || 0) / max) * 100) + '%"></i></div></div>';
    }).join('') : '<p class="muted">Bu oyda çiqim yöq.</p>';
  }

  // ---------- Oy oxirigaça taxmin ----------
  function renderForecast(f) {
    const box = el('f3Fc');
    if (!f) { box.classList.add('hidden'); return; }
    const over = (f.budgets || []).filter((b) => b.over > 0).sort((a, b) => b.over - a.over);
    const left = f.left;
    box.innerHTML =
      '<div class="f3-head"><b><svg class="i"><use href="#i-target"/></svg><span>Oy oxirigaça taxmin</span></b></div>' +
      '<div class="fc-big"><b>' + money(f.projected || 0) + '</b><small>jami çiqim</small></div>' +
      '<p class="fc-line">Hozir ' + money(f.spent || 0) + ' · kuniga ≈ ' + money(f.daily || 0) + '</p>' +
      (f.billsLeftSum > 0 ? '<p class="fc-line">Yana oylik tölovlar: ' + money(f.billsLeftSum) + '</p>' : '') +
      ((f.billsLeft || []).some((b) => b.overdue) ? '<p class="fc-late">Muddati ötgan: ' + (f.billsLeft || []).filter((b) => b.overdue).map((b) => esc(b.title) + ' (' + money(b.amount) + ')').join(', ') + '</p>' : '') +
      (left != null ? '<p class="fc-left ' + (left < 0 ? 'neg' : 'pos') + '">' + (left < 0 ? 'Yetmaydi: ' + money(-left) : 'Qoladi ≈ ' + money(left)) +
        (f.incomeBasis === 'prev_salary' ? '<small>ötgan oy maoşi böyiça</small>' : '') + '</p>' : '') +
      (over.length ? '<div class="fc-over">' + over.map((b) => '<p><i></i>' + esc(b.category) + ': ≈ ' + money(b.projected) + ' / ' + money(b.limit) + '</p>').join('') + '</div>' : '') +
      (f.early ? '<p class="fc-early">Oy endi boşlandi — taxmin hali aniq emas</p>' : '');
    box.classList.remove('hidden');
  }

  // ---------- Kiçik, lekin tez-tez ----------
  function renderSmall(items) {
    const box = el('f3Small');
    const list = Array.isArray(items) ? items.filter((x) => x && x.label).slice(0, 5) : [];
    if (!list.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.innerHTML =
      '<div class="f3-head"><b><svg class="i"><use href="#i-repeat"/></svg><span>Kiçik, lekin tez-tez</span></b></div>' +
      '<p class="sm-lead">Oxirgi 30 kun: bittasi arzon, lekin yil davomida yiğilib boradi.</p>' +
      list.map((x) => '<div class="sm-row"><div class="sm-t"><b>' + esc(x.label) + '</b>' +
        '<small>' + (Number(x.count) || 0) + ' marta · kuniga ≈ ' + esc(short(x.daily)) + '</small></div>' +
        '<div class="sm-y"><b>≈ ' + esc(short(x.yearly)) + '</b><small>yiliga</small></div></div>').join('');
    box.classList.remove('hidden');
  }

  // ---------- Dollar kursi ogohlantirişi ----------
  let fx = null, fxEdit = false;
  // MB sanasi «29.12.2026» yoki «2026-12-29» bölişi mumkin → «29.12»
  function fxDate(d) {
    const s = String(d || '');
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[3] + '.' + m[2];
    m = /^(\d{1,2})\.(\d{1,2})\.\d{2,4}/.exec(s); if (m) return m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0');
    return '';
  }
  async function loadFx() {
    try {
      const r = await api('finance', { op: 'fxAlert' });
      if (!r || !r.ok) { el('f3Fx').classList.add('hidden'); return; } // eski server — karta yöq
      fx = r; renderFx();
    } catch (e) { /* oflayn — karta oldingidek qoladi */ }
  }

  function renderFx() {
    const box = el('f3Fx'); if (!fx) return;
    const a = fx.alert;
    const rate = fx.rate ? num(fx.rate) + ' söm' : '—';
    let state = '';
    if (a && a.fired) state = '<p class="fx-state fired"><svg class="i"><use href="#i-bell"/></svg>' + num(a.fired.rate) + ' da ' + (a.fired.dir === 'below' ? 'tuşdi' : 'oşdi') + ' — kuzatuv tugadi, qayta qöying</p>';
    else if (a) state = '<p class="fx-state on"><i></i>Kuzatilmoqda · har kuni 10:30 da tekşiriladi</p>';
    const lims = a ? '<div class="fx-lims">' +
      (a.below ? '<div><small>Tuşsa</small><b>' + num(a.below) + '</b></div>' : '') +
      (a.above ? '<div><small>Oşsa</small><b>' + num(a.above) + '</b></div>' : '') + '</div>' : '';
    box.innerHTML =
      '<div class="f3-head"><b><svg class="i"><use href="#i-bell"/></svg><span>Dollar kursi</span></b></div>' +
      '<div class="fx-rate"><b>' + rate + '</b><small>1 $ · Markaziy bank' + (fx.rateDate ? ', ' + esc(fxDate(fx.rateDate)) : '') + '</small></div>' +
      lims + state +
      (fxEdit
        ? '<form id="fxForm" class="fx-form" autocomplete="off"><div class="row">' +
          '<label><span class="lb">Tuşsa (söm)</span><input id="fxBelow" inputmode="numeric" placeholder="12 900" value="' + (a && a.below ? num(a.below) : '') + '"></label>' +
          '<label><span class="lb">Oşsa (söm)</span><input id="fxAbove" inputmode="numeric" placeholder="13 200" value="' + (a && a.above ? num(a.above) : '') + '"></label></div>' +
          '<p class="hint small">Bittasini yozsangiz ham böladi. Kurs çegaradan ötsa — bitta bildiriş keladi.</p>' +
          '<div class="fx-acts"><button class="btn-accent" type="submit"><svg class="i"><use href="#i-check"/></svg><span>Saqlaş</span></button>' +
          '<button id="fxCancel" class="btn-ghost" type="button"><span>Bekor</span></button></div></form>'
        : '<div class="fx-acts">' + (a
          ? '<button id="fxEdit" class="btn-ghost" type="button"><svg class="i"><use href="#i-pencil"/></svg><span>Özgartiriş</span></button>' +
            '<button id="fxOff" class="btn-ghost del" type="button"><svg class="i"><use href="#i-x"/></svg><span>Öçiriş</span></button>'
          : '<button id="fxEdit" class="btn-ghost" type="button"><svg class="i"><use href="#i-bell"/></svg><span>Kursni kuzatiş</span></button>') + '</div>');
    box.classList.remove('hidden');
    if (el('fxEdit')) el('fxEdit').onclick = () => { fxEdit = true; renderFx(); setTimeout(() => el('fxBelow') && el('fxBelow').focus(), 50); };
    if (el('fxCancel')) el('fxCancel').onclick = () => { fxEdit = false; renderFx(); };
    if (el('fxOff')) el('fxOff').onclick = () => confirmTap(el('fxOff'), () => saveFx({ clear: true }, 'Kurs kuzatuvi öçirildi'));
    if (el('fxForm')) el('fxForm').onsubmit = (e) => {
      e.preventDefault();
      const below = amountOf(el('fxBelow').value), above = amountOf(el('fxAbove').value);
      if (!below && !above) return toast('Kamida bitta çegarani yozing');
      if (below && above && below >= above) return toast('«Tuşsa» qiymati «Oşsa»dan kiçik bölsin');
      const p = {}; if (below) p.below = below; if (above) p.above = above;
      saveFx(p, 'Kurs kuzatilmoqda');
    };
  }

  async function saveFx(p, okText) {
    try {
      const r = await api('finance', Object.assign({ op: 'fxAlert' }, p));
      if (!r || !r.ok) return toast((r && r.error) || 'Saqlanmadi');
      fx = Object.assign({}, fx, r); fxEdit = false;
      if (p.clear) fx.alert = null;
      toast(okText); if (typeof haptic === 'function') haptic('success');
      renderFx();
    } catch (e) { toast('Internet yöq'); }
  }

  // ---------- Byudjet ----------
  function level(p) { return p >= 100 ? 'over' : p >= 80 ? 'warn' : ''; }

  function renderBudgets(list) {
    el('f3Budgets').innerHTML = list.length ? list.map((b) => {
      const p = b.percent != null ? b.percent : (b.limit ? Math.round((b.spent / b.limit) * 100) : 0);
      const left = b.limit - b.spent;
      return '<div class="f3-row f3-bud ' + level(p) + '"><div class="f3-row-top"><b>' + esc(b.category) + '</b><span>' + p + '%</span></div>' +
        '<div class="progress"><i style="width:' + Math.min(100, p) + '%"></i></div>' +
        '<small>' + money(b.spent) + ' / ' + money(b.limit) + ' · ' + (left >= 0 ? 'qoldi ' + short(left) : 'oşdi ' + short(-left)) + '</small></div>';
    }).join('') : '<p class="muted">Byudjet yöq. Masalan: Ovqat (kafe) — oyiga 800 000 söm. 80% da ogohlantiraman.</p>';
  }

  async function saveBudget(e) {
    e.preventDefault();
    const amount = amountOf(el('f3BudAmt').value);
    try {
      const r = await api('finance', { op: 'budgetSet', category: el('f3BudCat').value, amount });
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      haptic('success'); toast(r.text || 'Saqlandi');
      el('f3BudAmt').value = '';
      el('f3BudForm').closest('details').open = false;
      load();
    } catch (err) { toast('Internet yöq, keyinroq urinib köring'); }
  }

  // ---------- Oylik tölovlar ----------
  function renderBills(list) {
    el('f3Bills').dataset.done = '1';
    const t = ymd(today());
    const items = list.slice().sort((a, b) => (a.paid - b.paid) || String(a.date).localeCompare(String(b.date)));
    el('f3Bills').innerHTML = items.length ? items.map((b) => {
      const late = !b.paid && b.date && b.date < t;
      const soon = !b.paid && b.date && b.date >= t && b.date <= ymd(today(3));
      return '<div class="f3-row f3-line' + (b.paid ? ' done' : '') + (late ? ' late' : '') + '" data-id="' + esc(b.id) + '">' +
        '<span class="f3-day"><b>' + esc(String(b.day || (b.date || '').slice(8, 10))) + '</b><small>kuni</small></span>' +
        '<div class="f3-main"><b>' + esc(b.title) + '</b><small>' + money(b.amount) + ' · ' +
        (b.paid ? 'tölandi' : late ? 'muddati ötdi (' + dm(b.date) + ')' : soon ? 'yaqinda: ' + dm(b.date) : dm(b.date)) + '</small></div>' +
        (b.paid ? '<span class="f3-ok"><svg class="i"><use href="#i-check-circle"/></svg></span>'
          : '<button class="btn-ghost sm" data-a="paid" type="button">Tölandi</button>') +
        '<button class="icon-btn sm" data-a="del" type="button" aria-label="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>';
    }).join('') : '<p class="muted">Har oy tölanadigan narsalar: internet, telefon, ijara, kredit. Kuni kelganda eslataman.</p>';
    el('f3Bills').querySelectorAll('.f3-row').forEach((row) => {
      const id = row.dataset.id;
      const p = row.querySelector('[data-a="paid"]');
      if (p) p.onclick = () => act(p, { op: 'billPaid', id }, 'Tölandi deb belgilandi', true);
      row.querySelector('[data-a="del"]').onclick = (ev) => confirmTap(ev.currentTarget, () => act(null, { op: 'billDelete', id }, 'Öçirildi'));
    });
  }

  async function addBill(e) {
    e.preventDefault();
    const day = Number(el('f3BillDay').value);
    if (!(day >= 1 && day <= 31)) return toast('Kun 1 dan 31 gaça');
    try {
      const r = await api('finance', { op: 'billAdd', title: el('f3BillTitle').value.trim(), amount: amountOf(el('f3BillAmt').value), day });
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      haptic('success'); toast(r.text || 'Qöşildi');
      el('f3BillForm').reset();
      el('f3BillForm').closest('details').open = false;
      load();
    } catch (err) { toast('Internet yöq, keyinroq urinib köring'); }
  }

  // ---------- Qarz daftari ----------
  function renderDebts(d) {
    const list = listOf(d);
    const t = ymd(today());
    el('f3DebtSum').innerHTML = (d.gave || d.took) ?
      '<div class="gave"><small>Sizga qaytariladi</small><b>' + money(d.gave || 0) + '</b></div>' +
      '<div class="took"><small>Siz qaytarasiz</small><b>' + money(d.took || 0) + '</b></div>' : '';
    const items = list.slice().sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
    el('f3Debts').innerHTML = items.length ? items.map((x) => {
      const late = x.due && x.due < t;
      return '<div class="f3-row f3-line' + (late ? ' late' : '') + '" data-id="' + esc(x.id) + '">' +
        '<span class="f3-dir-ico ' + x.dir + '"><svg class="i"><use href="#i-arrow"/></svg></span>' +
        '<div class="f3-main"><b>' + esc(x.person) + '</b><small>' + (x.dir === 'gave' ? 'sizdan oldi' : 'sizga berdi') +
        (x.due ? ' · ' + (late ? 'muddat ötdi: ' : 'muddat: ') + dm(x.due) : '') + '</small></div>' +
        '<span class="f3-amt">' + short(x.amount) + '</span>' +
        '<button class="btn-ghost sm" data-a="close" type="button">Qaytdi</button></div>';
    }).join('') : '<p class="muted">Qarz yöq. Kimgadir pul bersangiz yoki olsangiz şu yerga yozing.</p>';
    el('f3Debts').querySelectorAll('.f3-row').forEach((row) => {
      const b = row.querySelector('[data-a="close"]');
      b.onclick = () => confirmTap(b, () => act(b, { op: 'debtClose', id: row.dataset.id }, 'Qarz yopildi', true));
    });
  }

  async function addDebt(e) {
    e.preventDefault();
    try {
      const r = await api('finance', { op: 'debtAdd', dir: debtDir, person: el('f3DebtWho').value.trim(), amount: amountOf(el('f3DebtAmt').value), due: el('f3DebtDue').value || null });
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      haptic('success'); toast(r.text || 'Yozildi');
      el('f3DebtForm').reset();
      el('f3DebtForm').closest('details').open = false;
      load();
    } catch (err) { toast('Internet yöq, keyinroq urinib köring'); }
  }

  // ---------- Umumiy ----------
  // Ikkinçi bosişda bajariladi (window.confirm Telegram'da işlamasligi mumkin)
  function confirmTap(b, fn) {
    if (b.dataset.sure) { delete b.dataset.sure; return fn(); }
    b.dataset.sure = '1';
    b.classList.add('sure');
    const old = b.innerHTML;
    if (b.classList.contains('btn-ghost')) b.textContent = 'Aniqmi?';
    haptic('light');
    setTimeout(() => { if (b.isConnected && b.dataset.sure) { delete b.dataset.sure; b.classList.remove('sure'); b.innerHTML = old; } }, 3000);
  }

  async function act(b, payload, okText, all) {
    if (b) b.disabled = true;
    try {
      const r = await api('finance', payload);
      if (!r.ok) { toast(r.error || 'Bajarilmadi'); if (b) b.disabled = false; return; }
      haptic('success'); toast(r.text || okText);
      // Tölov / qarz kirim-çiqimga ta'sir qiladi — butun ekranni yangilaymiz
      if (all && window.loadFinance) window.loadFinance(); else load();
    } catch (e) { toast('Internet yöq, keyinroq urinib köring'); if (b) b.disabled = false; }
  }

  // ---------- Çek rasmi ----------
  // Rasm telefonda kiçraytiriladi (≤1600px, JPEG) — tez yuklanadi va 4 MB çegarasidan oşmaydi
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Rasmni oçib bölmadi')); };
      img.src = url;
    });
  }

  async function onReceiptFile() {
    const f = el('f3File').files && el('f3File').files[0];
    el('f3File').value = '';
    if (!f) return;
    fillCatSelects();
    el('f3RcForm').classList.add('hidden');
    el('f3RcState').textContent = 'Çek öqilmoqda…';
    el('f3Sheet').classList.remove('hidden');
    try {
      const data = await shrink(f);
      el('f3Img').src = data;
      const r = await api('finance', { op: 'receipt', image: data, mime: 'image/jpeg' });
      if (!r.ok) { el('f3RcState').textContent = r.error || 'Çekni öqib bölmadi. Summani qölda yozing.'; return showRcForm({}); }
      el('f3RcState').textContent = 'Solih şularni topdi. Tekşirib, kerak bölsa tuzating:';
      showRcForm(r);
    } catch (e) {
      el('f3RcState').textContent = e.offline ? 'Internet yöq. Çekni keyinroq yuklang.' : (e.message || 'Xato');
    }
  }

  function showRcForm(r) {
    el('f3RcAmt').value = r.amount ? String(r.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '';
    el('f3RcDate').value = r.date || ymd(today());
    el('f3RcShop').value = r.merchant || '';
    if (r.category && outCats.indexOf(r.category) >= 0) el('f3RcCat').value = r.category;
    el('f3RcForm').classList.remove('hidden');
    if (!r.amount) el('f3RcAmt').focus();
  }

  function closeReceipt() {
    el('f3Sheet').classList.add('hidden');
    el('f3Img').removeAttribute('src');
  }

  async function saveReceipt(e) {
    e.preventDefault();
    const amount = amountOf(el('f3RcAmt').value);
    if (!amount) return toast('Summani kiriting');
    const shop = el('f3RcShop').value.trim();
    const b = el('f3RcSave'); b.disabled = true;
    try {
      const r = await api('finance', {
        op: 'add', amount, kind: 'out', category: el('f3RcCat').value, card: el('finCard') ? el('finCard').value : '',
        note: 'Çek' + (shop ? ': ' + shop : ''), date: el('f3RcDate').value || undefined,
        clientId: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      });
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      haptic('success'); toast('−' + money(amount) + ' yozildi');
      if (window.finShowNotes) window.finShowNotes(r.notes);
      closeReceipt();
      if (window.loadFinance) window.loadFinance();
    } catch (err) { toast('Internet yöq, keyinroq urinib köring'); } finally { b.disabled = false; }
  }

  // ---------- Ulaş ----------
  document.addEventListener('finance-data', (e) => {
    const d = e.detail || {};
    if (Array.isArray(d.outCats) && d.outCats.length) outCats = d.outCats;
    buildUi();
    fillCatSelects();
    load();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUi);
  else buildUi();
})();
