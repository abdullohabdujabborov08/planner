// Moliyaviy agent ekrani (#finance): oy xulosasi, kirim-çiqim qöşiş, kategoriyalar, jamğarma maqsadlari,
// oxirgi yozuvlar va iPhone SMS ulaş yöriqnomasi.
// app.js dagi api(), toast(), haptic(), esc(), go(), SCREENS dan foydalanadi. Server: action 'finance' (op: ...).
(function () {
  const el = (id) => document.getElementById(id);
  let data = null;
  let kind = 'out';

  // Böşliq — bölinmaydigan (raqam ikki qatorga bölinib ketmasin)
  const money = (n) => (n < 0 ? '−' : '') + String(Math.abs(Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0söm';
  const short = (n) => { n = Math.abs(Number(n) || 0); return n >= 1e6 ? (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' mln' : n >= 1e3 ? Math.round(n / 1e3) + ' ming' : String(n); };
  const amountOf = (s) => { const n = Number(String(s || '').replace(/[^\d]/g, '')); return n > 0 ? n : 0; };

  function buildUi() {
    if (el('screen-finance')) return;
    const sec = document.createElement('section');
    sec.id = 'screen-finance';
    sec.className = 'screen hidden fin';
    sec.innerHTML =
      '<header class="bar">' +
      '<button id="finBack" class="icon-btn" aria-label="Orqaga" title="Orqaga"><svg class="i"><use href="#i-back"/></svg></button>' +
      '<span class="title">Moliyaviy agent</span>' +
      '<button id="finRefresh" class="icon-btn" aria-label="Yangilaş" title="Yangilaş"><svg class="i"><use href="#i-refresh"/></svg></button>' +
      '</header>' +
      '<div class="fin-month">' +
      '<span class="fin-cap">Bu oy</span>' +
      '<div class="fin-nums"><div><small>Kirim</small><b id="finIn">—</b></div><div><small>Çiqim</small><b id="finOut">—</b></div><div><small>Qoldiq</small><b id="finLeft">—</b></div></div>' +
      '<p id="finSalary" class="fin-salary hidden"></p>' +
      '<p id="finToday" class="fin-today"></p>' +
      '</div>' +
      '<div id="finBal" class="fin-bal">' +
      '<div class="fin-bal-top"><b>Qoldiq tekşiruvi</b><span id="finBalLast"></span></div>' +
      '<p id="finBalInfo" class="fin-bal-info"></p>' +
      '<div id="finLimit" class="fin-limit hidden"><div class="progress"><i id="finLimitBar"></i></div><small id="finLimitText"></small></div>' +
      '<form id="finBalForm" class="fin-bal-form" autocomplete="off"><input id="finBalAmount" placeholder="Masalan: 2 mln naqd, kartada 100 ming, 300$"><button class="btn-ghost sm" type="submit">Tekşiriş</button></form>' +
      '<p id="finBalRes" class="fin-bal-res hidden"></p><div id="finGap" class="fin-gap hidden"></div>' +
      '<details class="fin-bal-set"><summary>Sozlamalar</summary>' +
      '<div class="row"><label><span class="lb">Jamğarma</span><input id="fsSavings" inputmode="numeric" placeholder="1 000 000"></label>' +
      '<label><span class="lb">Söraş</span><select id="fsEvery"><option value="1">Har kuni</option><option value="2">Har 2 kunda</option><option value="3">Har 3 kunda</option></select></label></div>' +
      '<div class="row"><label><span class="lb">Kunlik limit</span><input id="fsDay" inputmode="numeric" placeholder="—"></label>' +
      '<label><span class="lb">Haftalik limit</span><input id="fsWeek" inputmode="numeric" placeholder="700 000"></label></div>' +
      '<button id="fsSave" class="btn-ghost" type="button">Saqlaş</button></details>' +
      '</div>' +
      '<form id="finForm" class="fin-form" autocomplete="off">' +
      '<div class="seg fin-kind"><button type="button" data-k="out" class="active">Çiqim</button><button type="button" data-k="in">Kirim</button></div>' +
      '<div class="row"><label><span class="lb">Summa</span><input id="finAmount" inputmode="numeric" placeholder="50 000" required></label>' +
      '<label><span class="lb">Karta</span><select id="finCard"></select></label></div>' +
      '<div class="row"><label><span class="lb">Kategoriya</span><select id="finCat"></select></label>' +
      '<label><span class="lb">Izoh</span><input id="finNote" maxlength="80" placeholder="Tuşlik"></label></div>' +
      '<button id="finSave" class="btn-accent" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Yoziş</span></button>' +
      '</form>' +
      '<h2 class="section"><svg class="i"><use href="#i-list"/></svg>Kategoriyalar (bu oy)</h2><div id="finCats" class="fin-cats"></div>' +
      '<h2 class="section"><svg class="i"><use href="#i-target"/></svg>Jamğarma maqsadlari</h2><div id="finGoals" class="fin-goals"></div>' +
      '<form id="finGoalForm" class="fin-form fin-goal-form" autocomplete="off">' +
      '<div class="row"><label><span class="lb">Maqsad</span><input id="fgTitle" maxlength="60" placeholder="Telefon" required></label>' +
      '<label><span class="lb">Summa</span><input id="fgTarget" inputmode="numeric" placeholder="5 000 000" required></label></div>' +
      '<div class="row"><label><span class="lb">Valyuta</span><select id="fgCur"><option value="UZS">söm</option><option value="USD">dollar ($)</option><option value="EUR">yevro (€)</option><option value="RUB">rubl (₽)</option></select></label>' +
      '<label><span class="lb">Muddat</span><input id="fgDeadline" type="date"></label></div>' +
      '<div class="row">' +
      '<label class="fin-btn-cell"><button class="btn-ghost" type="submit"><svg class="i"><use href="#i-plus"/></svg><span>Maqsad qöşiş</span></button></label></div>' +
      '</form>' +
      '<h2 class="section"><svg class="i"><use href="#i-clock"/></svg>Oxirgi yozuvlar</h2><div id="finList" class="fin-list"></div>' +
      '<div class="install fin-sms"><b><svg class="i"><use href="#i-send"/></svg>Bank SMS\'larini avtomatik olış</b>' +
      '<span>iPhone «Qisqa buyruqlar» (Shortcuts) bank SMS\'ini Solihga yuboradi, siz heç narsa kiritmaysiz.</span>' +
      '<button id="finSmsBtn" class="btn-ghost" type="button"><svg class="i"><use href="#i-info"/></svg><span>Qanday ulaş</span></button>' +
      '<div id="finSmsHelp" class="fin-sms-help hidden"></div></div>';
    document.body.appendChild(sec);
    if (typeof SCREENS !== 'undefined' && SCREENS.indexOf('finance') < 0) SCREENS.push('finance');

    el('finBack').onclick = () => (history.length > 1 ? history.back() : go('home'));
    el('finRefresh').onclick = () => load();
    // Navbatdagi moliya yozuvlari yuborilganda ekranni yangilaymiz
    document.addEventListener('queue-finance-sent', () => { if (location.hash === '#finance') load(); });
    sec.querySelectorAll('.fin-kind button').forEach((b) => {
      b.onclick = () => { kind = b.dataset.k; sec.querySelectorAll('.fin-kind button').forEach((x) => x.classList.toggle('active', x === b)); fillCats(); };
    });
    el('finAmount').oninput = (e) => { const n = amountOf(e.target.value); e.target.value = n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : ''; };
    ['fgTarget', 'finBalAmount', 'fsSavings', 'fsDay', 'fsWeek'].forEach((id) => { el(id).oninput = el('finAmount').oninput; });
    el('finBalForm').onsubmit = checkBalance;
    el('fsSave').onclick = saveBalSettings;
    el('finForm').onsubmit = save;
    el('finGoalForm').onsubmit = addGoal;
    el('finSmsBtn').onclick = smsHelp;
  }

  function fillCats() {
    const cats = data ? (kind === 'in' ? data.inCats : data.outCats) : (kind === 'in' ? ['Maoş', 'Bonus', 'Ötkazma', 'Boşqa'] : ['Oziq-ovqat', 'Ovqat (kafe)', 'Transport', 'Boşqa']);
    el('finCat').innerHTML = cats.map((c) => '<option>' + esc(c) + '</option>').join('');
    const cards = data ? data.cards : ['Uzum', 'UzCard', 'Humo', 'Naqd'];
    if (!el('finCard').options.length) el('finCard').innerHTML = '<option value="">—</option>' + cards.map((c) => '<option>' + esc(c) + '</option>').join('');
  }

  async function load(keepResult) {
    buildUi();
    fillCats();
    if (!keepResult) { el('finBalRes').classList.add('hidden'); el('finGap').classList.add('hidden'); }
    try {
      const r = await api('finance', { op: 'overview' });
      if (!r || !r.ok) { el('finToday').textContent = (r && r.error) || 'Yuklab bölmadi'; return; }
      data = r;
      fillCats();
      render();
      renderBalance();
      // fin3.js (qarz, tölovlar, byudjet, grafik) şu hodisani tinglaydi
      document.dispatchEvent(new CustomEvent('finance-data', { detail: r }));
    } catch (e) { el('finToday').textContent = 'Internet yöq. Keyinroq yangilang.'; }
  }

  function render() {
    const m = data.month, d = data.today;
    el('finIn').textContent = short(m.in);
    el('finOut').textContent = short(m.out);
    el('finLeft').textContent = (m.in - m.out < 0 ? '−' : '') + short(m.in - m.out);
    el('finLeft').classList.toggle('neg', m.in - m.out < 0);
    const sal = m.salary + m.bonus - m.fine;
    el('finSalary').classList.toggle('hidden', !(m.salary || m.bonus || m.fine));
    el('finSalary').textContent = 'Maoş: ' + money(m.salary) + (m.bonus ? ' + bonus ' + money(m.bonus) : '') + (m.fine ? ' − jarima ' + money(m.fine) : '') + ' = ' + money(sal);
    el('finToday').textContent = d.count ? 'Bugun: çiqim ' + money(d.out) + (d.in ? ', kirim ' + money(d.in) : '') : 'Bugun hali yozuv yöq. Solihga «50 ming tuşlikka ketdi» deb yozsangiz ham böladi.';

    const cats = Object.entries(m.cats || {}).sort((a, b) => b[1] - a[1]);
    const max = cats.length ? cats[0][1] : 1;
    el('finCats').innerHTML = cats.length ? cats.map(([c, s]) => '<div class="fin-cat"><span>' + esc(c) + '</span><b>' + money(s) + '</b><i style="width:' + Math.max(4, Math.round((s / max) * 100)) + '%"></i></div>').join('') : '<p class="muted">Bu oy çiqim yöq.</p>';

    el('finGoals').innerHTML = data.goals.length ? data.goals.map((g) =>
      '<div class="fin-goal" data-id="' + esc(g.id) + '"><div class="fin-goal-top"><b>' + esc(g.title) + '</b><span>' + g.percent + '%</span></div>' +
      '<div class="progress"><i style="width:' + g.percent + '%"></i></div>' +
      '<small>' + goalSum(g) + (g.perMonth ? ' · oyiga ' + money(g.perMonth) + ' (' + esc(g.deadline) + ' gaça)' : '') + '</small>' +
      '<div class="fin-goal-act"><input inputmode="numeric" placeholder="Qança qöşasiz?"><button class="btn-ghost sm" data-a="add" type="button">Qöşiş</button><button class="icon-btn sm" data-a="del" type="button" aria-label="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div></div>').join('')
      : '<p class="muted">Hali maqsad yöq. Masalan: Telefon — 5 000 000 söm, 4 oyda.</p>';
    el('finGoals').querySelectorAll('.fin-goal').forEach((box) => {
      box.querySelector('[data-a="add"]').onclick = () => deposit(box.dataset.id, amountOf(box.querySelector('input').value));
      box.querySelector('[data-a="del"]').onclick = () => removeGoal(box.dataset.id);
    });

    el('finList').innerHTML = data.list.length ? data.list.map((x) => {
      const bad = !x.parsed;
      return '<div class="fin-row' + (bad ? ' bad' : '') + '" data-id="' + esc(x.id) + '">' +
        '<div class="fin-row-main"><b>' + (bad ? '⚠️ Tekşiriş kerak' : esc(x.note || x.merchant || x.category)) + '</b>' +
        '<small>' + esc(x.date.slice(8, 10) + '.' + x.date.slice(5, 7)) + ' · ' + esc(bad ? (x.raw || '').slice(0, 90) : x.category + (x.card ? ', ' + x.card : '') + (x.source === 'sms' ? ' · SMS' : '')) + '</small></div>' +
        '<span class="fin-amt ' + x.kind + '">' + (bad ? '' : (x.kind === 'in' ? '+' : '−') + short(x.amount)) + '</span>' +
        '<button class="icon-btn sm" type="button" aria-label="Öçiriş"><svg class="i"><use href="#i-x"/></svg></button></div>';
    }).join('') : '<p class="muted">Yozuvlar şu yerda çiqadi.</p>';
    el('finList').querySelectorAll('.fin-row').forEach((row) => { row.querySelector('button').onclick = () => removeTx(row.dataset.id); });
  }

  // Valyuta maqsadi: «$300 / $1 000 · ≈ 3,8 mln söm» (kurs bölmasa faqat valyutada)
  const CUR = { USD: '$', EUR: '€', RUB: '₽' };
  function goalSum(g) {
    const c = g.currency && g.currency !== 'UZS' ? g.currency : '';
    if (!c) return money(g.saved) + ' / ' + money(g.target);
    const f = (n) => (CUR[c] || c + ' ') + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return f(g.saved) + ' / ' + f(g.target) + (g.targetUzs ? ' · ≈\u00a0' + short(g.savedUzs || 0) + ' / ' + short(g.targetUzs) + ' söm' : '');
  }

  const fmt = (n) => (n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '');
  const GAP_OUT = ['Oziq-ovqat', 'Ovqat (kafe)', 'Transport', 'Aloqa', 'Kiyim', 'Ötkazma', 'Boşqa'];
  const GAP_IN = ['Maoş', 'Bonus', 'Ötkazma', 'Boşqa'];

  // Qoldiq kartoçkasi: kutilgan qoldiq, jamğarma, limit va sozlamalar
  function renderBalance() {
    const b = data.balance;
    if (!b) return;
    el('finBalInfo').textContent = b.set
      ? 'Yozuvlar böyiça hozir: ' + money(b.expected) + (b.savings ? ' (jamğarma ' + money(b.savings) + ', işlatişga ' + money(b.free) + ')' : '') + '.'
      : 'Hozir jami qança pulingiz bor (kartalar + naqd)? Bir marta kiriting, keyin Solih keçqurunlari söraydi.';
    // Valyuta (dollar, yevro) — söm qoldiğiga qöşilmaydi, alohida körsatiladi
    if (b.fxLines && b.fxLines.length) el('finBalInfo').textContent += '\n' + b.fxLines.join('\n');
    el('finBalLast').textContent = b.lastCheck ? 'oxirgi: ' + b.lastCheck.slice(8, 10) + '.' + b.lastCheck.slice(5, 7) : '';
    const lim = b.limitWeek || b.limitDay;
    el('finLimit').classList.toggle('hidden', !lim);
    if (lim) {
      const spent = b.limitWeek ? b.spentWeek : b.spentDay;
      el('finLimitBar').style.width = Math.min(100, Math.round((spent / lim) * 100)) + '%';
      el('finLimitBar').classList.toggle('over', spent > lim);
      el('finLimitText').textContent = (b.limitWeek ? 'Bu hafta: ' : 'Bugun: ') + money(spent) + ' / ' + money(lim) + (b.warn ? ' · ' + b.warn : '');
    }
    el('fsSavings').value = fmt(b.savings); el('fsDay').value = fmt(b.limitDay); el('fsWeek').value = fmt(b.limitWeek);
    el('fsEvery').value = String(b.every || 1);
  }

  async function checkBalance(e) {
    e.preventDefault();
    const raw = el('finBalAmount').value;
    if (!amountOf(raw) && raw.trim() !== '0') return toast('Summani kiriting');
    // Matn ham yuboriladi: server naqd + karta + valyutani özi ajratadi
    const r = await api('finance', { op: 'balance', amount: amountOf(raw), text: raw });
    if (!r.ok) return toast(r.error || 'Saqlanmadi');
    el('finBalAmount').value = '';
    showResult(r.text, r.kind === 'gap' ? 'out' : r.kind === 'extra' ? 'in' : null);
    load(true);
  }

  // Farq bölsa — kategoriya tugmalari (bosilsa qolgan summa şu kategoriyaga yoziladi)
  function showResult(text, gapKind) {
    el('finBalRes').textContent = text;
    el('finBalRes').classList.remove('hidden');
    const box = el('finGap');
    box.classList.toggle('hidden', !gapKind);
    if (!gapKind) { box.innerHTML = ''; return; }
    box.innerHTML = (gapKind === 'in' ? GAP_IN : GAP_OUT).map((c) => '<button type="button" class="chip">' + esc(c) + '</button>').join('');
    box.querySelectorAll('button').forEach((b) => {
      b.onclick = async () => {
        const r = await api('finance', { op: 'gap', category: b.textContent });
        if (!r.ok) return toast(r.text || r.error || 'Saqlanmadi');
        haptic('success');
        showResult(r.text, r.left ? gapKind : null);
        load(true);
      };
    });
  }

  async function saveBalSettings() {
    const r = await api('finance', { op: 'balSettings', savings: amountOf(el('fsSavings').value), limitDay: amountOf(el('fsDay').value) || null, limitWeek: amountOf(el('fsWeek').value) || null, every: Number(el('fsEvery').value) });
    if (!r.ok) return toast(r.error || 'Saqlanmadi');
    toast('Saqlandi'); load(true);
  }

  async function save(e) {
    e.preventDefault();
    const amount = amountOf(el('finAmount').value);
    if (!amount) return toast('Summani kiriting');
    const b = el('finSave'); b.disabled = true;
    // clientId: oflayn navbatdan qayta yuborilganda server ikki marta yozmasin
    const payload = { op: 'add', amount, kind, category: el('finCat').value, card: el('finCard').value, note: el('finNote').value.trim(), clientId: Date.now() + '-' + Math.random().toString(36).slice(2, 8), at: Date.now() };
    const sign = (kind === 'in' ? '+' : '−') + money(amount);
    try {
      const r = await api('finance', payload);
      if (!r.ok) return toast(r.error || 'Saqlanmadi');
      haptic('success');
      toast(sign + ' yozildi');
      showNotes(r.notes);
      el('finAmount').value = ''; el('finNote').value = '';
      load();
    } catch (err) {
      if (err.offline && typeof window.queueApi === 'function') {
        // Internet yöq: yozuv navbatga tuşadi, internet qaytganda özi yuboriladi
        window.queueApi('finance', payload, sign + ' ' + (payload.category || ''));
        haptic('success');
        toast(sign + ' navbatga qöyildi, internet qaytganda yuboriladi');
        el('finAmount').value = ''; el('finNote').value = '';
      } else toast('Internet yöq, keyinroq urinib köring');
    } finally { b.disabled = false; }
  }

  // Server izohlari (byudjet ogohlantirişi, tölov belgilandi, maoş taqsimoti) — ketma-ket toast
  function showNotes(notes) {
    (Array.isArray(notes) ? notes : []).filter(Boolean).slice(0, 3)
      .forEach((n, i) => setTimeout(() => toast(String(n)), 1800 * (i + 1)));
  }
  window.finShowNotes = showNotes;

  async function addGoal(e) {
    e.preventDefault();
    const target = amountOf(el('fgTarget').value);
    const r = await api('finance', { op: 'goalAdd', title: el('fgTitle').value.trim(), target, deadline: el('fgDeadline').value || null, currency: el('fgCur').value });
    if (!r.ok) return toast(r.error || 'Saqlanmadi');
    el('fgTitle').value = ''; el('fgTarget').value = ''; el('fgDeadline').value = ''; el('fgCur').value = 'UZS';
    toast(r.goal && r.goal.perMonth ? 'Oyiga ' + money(r.goal.perMonth) + ' ajrating' : 'Maqsad qöşildi');
    load();
  }

  async function deposit(id, amount) {
    if (!amount) return toast('Summani kiriting');
    const r = await api('finance', { op: 'goalDeposit', id, amount });
    if (!r.ok) return toast(r.error || 'Saqlanmadi');
    haptic('success'); toast(r.text.split('\n')[0]); load();
  }

  async function removeGoal(id) {
    if (!confirmBox('Maqsadni öçiraymi?')) return;
    await api('finance', { op: 'goalDelete', id }); load();
  }

  async function removeTx(id) {
    if (!confirmBox('Yozuvni öçiraymi?')) return;
    const r = await api('finance', { op: 'delete', id });
    if (r.ok) { toast('Öçirildi'); load(); }
  }

  // Telegram Mini App'da window.confirm işlamasligi mumkin — unda sörämasdan bajaramiz
  function confirmBox(q) { try { return window.confirm(q); } catch (e) { return true; } }

  async function smsHelp() {
    const box = el('finSmsHelp');
    if (!box.classList.contains('hidden')) { box.classList.add('hidden'); return; }
    let link = '';
    try { const r = await api('shortcutToken'); if (r.ok) link = String(r.url).replace(/\/shortcut$/, '/fin') + '?k=' + r.token; } catch (e) { /* oflayn */ }
    box.innerHTML = '<ol>' +
      '<li>«Qisqa buyruqlar» (Shortcuts) → <b>Avtomatizatsiya</b> → <b>+</b> → <b>Xabar</b> (Message).</li>' +
      '<li><b>Xabar matnida bor</b>: <code>UZS</code> (yoki bank nomi: HUMO, UZCARD, Uzum). <b>Darhol işga tuşirilsin</b> ni tanlang.</li>' +
      '<li>Amal: <b>URL tarkibini olış</b> (Get Contents of URL) → pastdagi havola. Usul: <b>POST</b>, Tana: <b>JSON</b>, maydon <code>text</code> = <b>Shortcut Input</b> (xabar matni).</li>' +
      '<li>Saqlang. Endi bank SMS kelişi bilan Solih uni özi yozadi. Bank xabari bölmagan SMS (kod, reklama) yozilmaydi.</li></ol>' +
      (link ? '<div class="fin-link"><code>' + esc(link) + '</code><button id="finCopy" class="btn-ghost sm" type="button">Nusxalaş</button></div><small>Havolani heç kimga bermang.</small>' : '<small>Havolani olib bölmadi, internetni tekşiring.</small>');
    box.classList.remove('hidden');
    const c = el('finCopy');
    if (c) c.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => toast('Nusxalandi')).catch(() => toast('Nusxalab bölmadi')); };
  }

  // ---------- Kompyuter agenti: holat va örnatiş oynasi ----------
  async function openMac() {
    let sh = el('macSheet');
    if (!sh) {
      document.body.insertAdjacentHTML('beforeend',
        '<div id="macSheet" class="sheet hidden"><div class="sheet-card"><i class="grab"></i>' +
        '<div class="sheet-head"><b><svg class="i"><use href="#i-keyboard"/></svg>Kompyuter agenti</b>' +
        '<button id="macClose" class="icon-btn" aria-label="Yopiş" title="Yopiş"><svg class="i"><use href="#i-x"/></svg></button></div>' +
        '<p id="macState" class="fin-bal-info"></p>' +
        '<p class="hint">Solihga yozing: «Mac\'da Telegram\'ni oç», «ekranda nima bor?», «rezyume faylimni top», «ovozni 30 qil». Jiddiy amallar (terminal, öçiriş) tasdiq bilan.</p>' +
        '<div class="install"><b>Ulaş (bir marta)</b><span>1) Mac\'da Terminal\'ni oçib, şu buyruqni qöying va Enter bosing:</span>' +
        '<div class="fin-link"><code id="macCmd">…</code><button id="macCopy" class="btn-ghost sm" type="button">Nusxalaş</button></div>' +
        '<span>2) Tizim sozlamalari → Maxfiylik va xavfsizlik: «Ekranni yoziş» va «Universal kiriş» böliminda osascript\'ga ruxsat bering.</span><small>Buyruqni heç kimga bermang.</small></div>' +
        '</div></div>');
      sh = el('macSheet');
      el('macClose').onclick = () => sh.classList.add('hidden');
      sh.onclick = (e) => { if (e.target === sh) sh.classList.add('hidden'); };
      el('macCopy').onclick = () => { const t = el('macCmd').textContent; navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('Nusxalandi')).catch(() => toast('Nusxalab bölmadi')); };
    }
    sh.classList.remove('hidden');
    el('macState').textContent = 'Tekşirilmoqda…';
    try {
      const r = await api('mac', { op: 'token' });
      if (!r.ok) { el('macState').textContent = r.error || 'Yuklab bölmadi'; return; }
      el('macCmd').textContent = r.command;
      el('macState').textContent = r.online ? '✅ Mac ulangan' + (r.info ? ' · ' + r.info : '') : r.lastSeen ? '⏸ Mac hozir öçiq yoki Solih Mac işlamayapti.' : 'Mac hali ulanmagan.';
    } catch (e) { el('macState').textContent = 'Internet yöq.'; }
  }
  window.openMac = openMac;

  window.loadFinance = load;
  buildUi();
  if (location.hash === '#finance' && (IN_TELEGRAM || getToken())) go('finance', false);
})();
